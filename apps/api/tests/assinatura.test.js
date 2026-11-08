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

  it('upgrade: gestor pede, admins recebem o aviso e o admin troca o plano', async () => {
    const e = await empresa();
    const admin = await usuario('admin', { cpf: null });
    const maior = await prisma.plano.upsert({ where: { nome: 'Profissional' }, update: {}, create: { nome: 'Profissional', preco_mensal_centavos: 11900, comissao_percentual: 6 } });
    const lista = await api().get('/api/v1/assinatura/planos').set(bearer(e.gestor.token));
    expect(lista.body.data.map((p) => p.id)).toContain(maior.id);

    const pedido = await api().post('/api/v1/assinatura/upgrade').set(bearer(e.gestor.token)).send({ plano_id: maior.id });
    expect(pedido.status).toBe(200);
    const avisos = await api().get('/api/v1/notificacoes').set(bearer(admin.token));
    expect(avisos.body.data.some((n) => n.tipo === 'upgrade_solicitado' && n.link === `/admin/empresas/${e.id}`)).toBe(true);

    const troca = await api().patch(`/api/v1/admin/empresas/${e.id}`).set(bearer(admin.token)).send({ status: 'aprovada', plano_id: maior.id });
    expect(troca.body.data.assinatura.plano.nome).toBe('Profissional');
    expect((await api().post('/api/v1/assinatura/upgrade').set(bearer(e.gestor.token)).send({ plano_id: maior.id })).status).toBe(409);
  });
});
