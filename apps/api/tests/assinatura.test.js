import { describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { api, bearer, empresa, espacoPublicavel, membro, usuario } from './ajuda.js';

const ver = (t) => api().get('/api/v1/assinatura').set(bearer(t));

describe('assinatura e faturas', () => {
  it('teste ativo: mostra plano e uso, e a primeira fatura vence no fim do teste', async () => {
    const e = await empresa();
    const res = await ver(e.gestor.token);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'em_teste', plano: { nome: 'Essencial' }, uso: { membros: 1 } });
    expect(res.body.data.faturas).toHaveLength(1);
    expect(res.body.data.faturas[0]).toMatchObject({ situacao: 'aberta', valor_centavos: 4900 });
    // chamar de novo não duplica
    expect((await ver(e.gestor.token)).body.data.faturas).toHaveLength(1);
  });

  it('teste vencido: gera as mensalidades atrasadas como vencidas e a próxima em aberto', async () => {
    const e = await empresa();
    await prisma.assinatura_empresa.update({ where: { empresa_id: e.id }, data: { teste_ate: new Date(Date.now() - 45 * 864e5) } });
    const { faturas } = (await ver(e.gestor.token)).body.data;
    expect(faturas.map((f) => f.situacao)).toEqual(['aberta', 'vencida', 'vencida']);
  });

  it('cancelar agenda para o fim do período; manter desfaz; atendente não mexe', async () => {
    const e = await empresa();
    const atendente = await membro(e.id, 'atendente');
    expect((await ver(atendente.token)).status).toBe(403);
    await ver(e.gestor.token); // gera a primeira fatura

    const c = await api().post('/api/v1/assinatura/cancelar').set(bearer(e.gestor.token)).send({ motivo: 'teste' });
    expect(c.status).toBe(200);
    expect(new Date(c.body.data.cancela_em).getTime()).toBeGreaterThan(Date.now());
    expect(c.body.data.faturas[0].situacao).toBe('cancelada');
    expect((await api().post('/api/v1/assinatura/cancelar').set(bearer(e.gestor.token)).send({})).status).toBe(409);

    const m = await api().post('/api/v1/assinatura/manter').set(bearer(e.gestor.token));
    expect(m.body.data).toMatchObject({ cancela_em: null });
    expect(m.body.data.faturas[0].situacao).toBe('aberta');
  });

  it('cancelamento vencido tira o espaço da vitrine e vira definitivo', async () => {
    const e = await empresa();
    const espaco = await espacoPublicavel(e.id);
    await prisma.assinatura_empresa.update({ where: { empresa_id: e.id }, data: { cancela_em: new Date(Date.now() - 1000) } });
    expect((await api().get(`/api/v1/publico/espacos/${espaco.id}`)).status).toBe(404);
    expect((await ver(e.gestor.token)).body.data.status).toBe('cancelada');
  });

  it('admin dá baixa: fatura paga e assinatura ativa até o fim do período', async () => {
    const e = await empresa();
    const admin = await usuario('admin', { cpf: null });
    const [f] = (await ver(e.gestor.token)).body.data.faturas;
    expect((await api().patch(`/api/v1/admin/faturas/${f.id}`).set(bearer(e.gestor.token)).send({ status: 'paga' })).status).toBe(403);
    const res = await api().patch(`/api/v1/admin/faturas/${f.id}`).set(bearer(admin.token)).send({ status: 'paga' });
    expect(res.status).toBe(200);
    const depois = (await ver(e.gestor.token)).body.data;
    expect(depois.status).toBe('ativa');
    expect(depois.faturas.find((x) => x.id === f.id).situacao).toBe('paga');
  });

  it('contratar: troca na hora, respeita limites, reativa cancelada e avisa o admin', async () => {
    const e = await empresa();
    const admin = await usuario('admin', { cpf: null });
    const maior = await prisma.plano.upsert({ where: { nome: 'Premium Teste' }, update: {}, create: { nome: 'Premium Teste', preco_mensal_centavos: 11900, comissao_percentual: 6 } });
    const mini = await prisma.plano.upsert({ where: { nome: 'Mini' }, update: {}, create: { nome: 'Mini', preco_mensal_centavos: 1900, comissao_percentual: 9, limite_espacos: 0 } });
    await espacoPublicavel(e.id);
    await ver(e.gestor.token);
    const contratar = (plano_id) => api().post('/api/v1/assinatura/contratar').set(bearer(e.gestor.token)).send({ plano_id });

    expect((await contratar(mini.id)).body.erro.codigo).toBe('limite_excedido');
    const ok = await contratar(maior.id);
    expect(ok.status).toBe(200);
    expect(ok.body.data.plano.nome).toBe('Premium Teste');
    expect(ok.body.data.faturas[0]).toMatchObject({ valor_centavos: 11900, plano_nome: 'Premium Teste' });
    expect((await contratar(maior.id)).status).toBe(409);
    const avisos = await api().get('/api/v1/notificacoes').set(bearer(admin.token));
    expect(avisos.body.data.some((n) => n.tipo === 'plano_contratado' && n.link === `/admin/empresas/${e.id}`)).toBe(true);

    await prisma.assinatura_empresa.update({ where: { empresa_id: e.id }, data: { status: 'cancelada' } });
    const volta = await contratar(maior.id);
    expect(volta.body.data.status).toBe('ativa');
  });

  it('comprovante: só da própria empresa', async () => {
    const [a, b] = await Promise.all([empresa(), empresa()]);
    const [f] = (await ver(a.gestor.token)).body.data.faturas;
    const doc = await api().get(`/api/v1/assinatura/faturas/${f.id}`).set(bearer(a.gestor.token));
    expect(doc.body.data).toMatchObject({ id: f.id, empresa: { cnpj: expect.any(String) } });
    expect((await api().get(`/api/v1/assinatura/faturas/${f.id}`).set(bearer(b.gestor.token))).status).toBe(404);
  });
});
