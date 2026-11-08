import { beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { api, bearer, empresa, usuario } from './ajuda.js';

let admin, e;
const como = (t) => (rota) => api().get(`/api/v1${rota}`).set(bearer(t));

beforeAll(async () => {
  admin = await usuario('admin', { cpf: null });
  e = await empresa();
});

describe('administração: financeiro, clientes e documentos', () => {
  it('só o admin acessa', async () => {
    for (const rota of ['/admin/financeiro', '/admin/faturas', '/admin/clientes', '/admin/documentos']) {
      expect((await como(e.gestor.token)(rota)).status).toBe(403);
    }
  });

  it('financeiro gera as faturas devidas e soma o recebido depois da baixa', async () => {
    await prisma.assinatura_empresa.update({ where: { empresa_id: e.id }, data: { teste_ate: new Date(Date.now() - 864e5) } });
    const antes = (await como(admin.token)('/admin/financeiro')).body.data;
    const vencidas = (await como(admin.token)('/admin/faturas?situacao=vencida')).body.data.filter((f) => f.empresa.id === e.id);
    expect(vencidas).toHaveLength(1);
    await api().patch(`/api/v1/admin/faturas/${vencidas[0].id}`).set(bearer(admin.token)).send({ status: 'paga' });
    const depois = (await como(admin.token)('/admin/financeiro')).body.data;
    expect(depois.recebido_mes.total - antes.recebido_mes.total).toBe(4900);
    expect(depois.receita_mensal_recorrente).toBeGreaterThanOrEqual(4900);
  });

  it('clientes: CPF mascarado e busca por nome', async () => {
    const c = await usuario('cliente', { nome: 'Joana Buscável' });
    const lista = (await como(admin.token)('/admin/clientes?q=buscável')).body;
    const achado = lista.data.find((x) => x.id === c.id);
    expect(achado.cpf).toMatch(/^\*\*\*\.\d{3}\.\d{3}-\*\*$/);
    expect((await como(admin.token)(`/admin/clientes/${c.id}`)).body.data).toMatchObject({ id: c.id, ultimas_reservas: [] });
  });

  it('documentos: admin recusa com motivo e o gestor vê o resultado e o aviso', async () => {
    const d = await prisma.documento_empresa.create({ data: { empresa_id: e.id, tipo: 'cartao_cnpj', nome_arquivo: 'cnpj.pdf', caminho: `${e.id}/teste.pdf` } });
    expect((await como(admin.token)('/admin/documentos?status=pendente')).body.meta.pendentes).toBeGreaterThanOrEqual(1);
    const semMotivo = await api().patch(`/api/v1/admin/documentos/${d.id}`).set(bearer(admin.token)).send({ status: 'recusado' });
    expect(semMotivo.status).toBe(422);
    await api().patch(`/api/v1/admin/documentos/${d.id}`).set(bearer(admin.token)).send({ status: 'recusado', observacao: 'Ilegível' });
    const meus = (await como(e.gestor.token)('/empresa/documentos')).body.data;
    expect(meus[0]).toMatchObject({ status: 'recusado', observacao: 'Ilegível' });
    expect((await como(e.gestor.token)('/notificacoes')).body.data[0].tipo).toBe('documento_analisado');
    // outra empresa não abre nem remove
    const outra = await empresa();
    expect((await api().delete(`/api/v1/empresa/documentos/${d.id}`).set(bearer(outra.gestor.token))).status).toBe(404);
  });
});
