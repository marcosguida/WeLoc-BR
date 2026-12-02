import { beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { agoraLocal } from '../src/lib/datas.js';
import { percentualReembolso, planoReembolso } from '../src/modulos/reservas/cancelar.js';
import { api, bearer, empresa, espacoReservavel, reservar, usuario } from './ajuda.js';

let E, espaco, cliente;
const daqui = (dias) => agoraLocal().add(dias, 'day').format('YYYY-MM-DD');
const post = (token, caminho, corpo = {}) => api().post(`/api/v1${caminho}`).set(bearer(token)).send(corpo);

/** Pré-reserva 17h–19h (R$ 210, sinal de R$ 105) paga pelo simulador. */
async function reservaPaga(dias) {
  const r = (await reservar(cliente.token, espaco.id, { data: daqui(dias) })).body.data;
  const cobranca = (await post(cliente.token, `/eu/reservas/${r.codigo}/pagamento`, { metodo: 'pix' })).body.data;
  const pago = await post(cliente.token, `/pagamentos/${cobranca.id}/simular`, { resultado: 'aprovado' });
  expect(pago.body.data.aprovado).toBe(true);
  return r;
}

beforeAll(async () => {
  E = await empresa();
  [espaco, cliente] = await Promise.all([espacoReservavel(E.id), usuario('cliente', { email_verificado_em: new Date() })]);
});

describe('reembolso (RN06)', () => {
  it('usa a faixa de maior antecedência alcançada; sinal não reembolsável fica com a empresa', () => {
    const dia = 864e5;
    expect(percentualReembolso(null, 8 * dia, 0)).toBe(100);
    expect(percentualReembolso(null, 3 * dia, 0)).toBe(50);
    expect(percentualReembolso(null, 1 * dia, 0)).toBe(0);
    const politica = { faixas: [{ dias_antecedencia: 1, percentual_reembolso: 100 }], sinal_reembolsavel: false };
    const p = planoReembolso({ politica, inicio: 2 * dia, agora: 0, sinal: 3000, pagamentos: [{ id: 'a', valor_centavos: 10000 }] });
    expect(p.reembolso_centavos).toBe(7000);
    expect(planoReembolso({ politica, inicio: 0, agora: 0, sinal: 3000, porEmpresa: true, pagamentos: [{ id: 'a', valor_centavos: 10000 }] }).reembolso_centavos).toBe(10000);
  });
});

describe('pagamento simulado (RN04)', () => {
  it('Pix aprovado confirma a reserva e lança receita e comissão do plano', async () => {
    const r = await reservaPaga(7);
    const detalhe = (await api().get(`/api/v1/eu/reservas/${r.codigo}`).set(bearer(cliente.token))).body.data;
    expect(detalhe.status).toBe('confirmada');
    expect(detalhe.pagamentos).toMatchObject([{ tipo: 'sinal', metodo: 'pix', status: 'aprovado', valor_centavos: 10500 }]);
    const lancs = await prisma.lancamento.findMany({ where: { reserva_id: r.id }, select: { tipo: true, valor_centavos: true } });
    expect(lancs).toEqual(expect.arrayContaining([{ tipo: 'receita', valor_centavos: 10500 }, { tipo: 'comissao', valor_centavos: -840 }]));
  });

  it('recusado mantém a pré-reserva; cobrança fechada não paga de novo; outro cliente não simula', async () => {
    const r = (await reservar(cliente.token, espaco.id, { data: daqui(8) })).body.data;
    const c = (await post(cliente.token, `/eu/reservas/${r.codigo}/pagamento`, { metodo: 'cartao' })).body.data;
    const intruso = await usuario('cliente');
    expect((await post(intruso.token, `/pagamentos/${c.id}/simular`, { resultado: 'aprovado' })).status).toBe(404);
    expect((await post(cliente.token, `/pagamentos/${c.id}/simular`, { resultado: 'recusado' })).body.data.aprovado).toBe(false);
    expect((await post(cliente.token, `/pagamentos/${c.id}/simular`, { resultado: 'aprovado' })).body.erro.codigo).toBe('cobranca_fechada');
    expect((await prisma.reserva.findUnique({ where: { id: r.id } })).status).toBe('pre_reserva');
  });
});

describe('cancelamento e reagendamento (RF12)', () => {
  it('cliente cancela a 3 dias: simula, depois devolve 50% do sinal e estorna a comissão na proporção', async () => {
    const r = await reservaPaga(3);
    const previa = await post(cliente.token, `/eu/reservas/${r.codigo}/cancelar`, { simular: true });
    expect(previa.body.data).toMatchObject({ percentual_reembolso: 50, reembolso_centavos: 5250 });
    expect((await prisma.reserva.findUnique({ where: { id: r.id } })).status).toBe('confirmada');

    expect((await post(cliente.token, `/eu/reservas/${r.codigo}/cancelar`)).body.data.status).toBe('cancelada');
    expect((await post(cliente.token, `/eu/reservas/${r.codigo}/cancelar`)).body.erro.codigo).toBe('transicao_invalida');
    const soma = await prisma.lancamento.aggregate({ where: { reserva_id: r.id }, _sum: { valor_centavos: true } });
    expect(soma._sum.valor_centavos).toBe(10500 - 840 - 5250 + 420);
  });

  it('empresa cancela e devolve tudo; o extrato da empresa fecha no líquido', async () => {
    const r = await reservaPaga(9);
    expect((await post(E.gestor.token, `/reservas/${r.id}/cancelar`)).body.data.reembolso_centavos).toBe(10500);
    const extrato = (await api().get('/api/v1/financeiro').query({ de: daqui(-1), ate: daqui(1) }).set(bearer(E.gestor.token))).body.data;
    expect(extrato.totais.liquido).toBe(extrato.totais.receita + extrato.totais.comissao + extrato.totais.reembolso);
  });

  it('reagenda para outro horário livre com valor recalculado', async () => {
    const r = await reservaPaga(10);
    const novo = await post(cliente.token, `/eu/reservas/${r.codigo}/reagendar`, { data: daqui(11), inicio: '09:00', fim: '12:00' });
    expect(novo.status).toBe(200);
    expect(novo.body.data).toMatchObject({ valor_total_centavos: 3 * 8000 + 1000, saldo_centavos: 25000 - 10500 });
    const barato = await post(cliente.token, `/eu/reservas/${r.codigo}/reagendar`, { data: daqui(11), inicio: '09:00', fim: '10:00' });
    expect(barato.body.erro.codigo).toBe('valor_menor');
  });
});

describe('avaliações (RF16)', () => {
  it('só depois de concluída, uma vez; a empresa responde', async () => {
    const r = await reservaPaga(12);
    expect((await post(cliente.token, `/eu/reservas/${r.codigo}/avaliacao`, { nota: 5 })).body.erro.codigo).toBe('nao_concluida');
    await prisma.reserva.update({ where: { id: r.id }, data: { status: 'concluida' } });
    const a = await post(cliente.token, `/eu/reservas/${r.codigo}/avaliacao`, { nota: 4, comentario: 'Ótima quadra' });
    expect(a.status).toBe(201);
    expect((await post(cliente.token, `/eu/reservas/${r.codigo}/avaliacao`, { nota: 1 })).body.erro.codigo).toBe('ja_avaliada');
    const resp = await api().patch(`/api/v1/avaliacoes/${a.body.data.id}`).set(bearer(E.gestor.token)).send({ resposta: 'Obrigado!' });
    expect(resp.body.data.resposta).toBe('Obrigado!');
    const outra = await empresa();
    expect((await api().patch(`/api/v1/avaliacoes/${a.body.data.id}`).set(bearer(outra.gestor.token)).send({ resposta: 'x y' })).status).toBe(404);
    const publicas = (await api().get(`/api/v1/publico/espacos/${espaco.id}/avaliacoes`)).body.data;
    expect(publicas[0]).toMatchObject({ nota: 4, cliente: 'Pessoa', resposta: 'Obrigado!' });
  });
});

describe('relatórios de reservas e extrato do cliente', () => {
  it('somam pago e reembolsado; cada um vê só o que é seu', async () => {
    const r = await reservaPaga(13);
    await post(E.gestor.token, `/reservas/${r.id}/cancelar`);
    const periodo = { de: daqui(0), ate: daqui(20) };
    const daEmpresa = (await api().get('/api/v1/relatorios/reservas').query(periodo).set(bearer(E.gestor.token))).body.data;
    const linha = daEmpresa.itens.find((l) => l.codigo === r.codigo);
    expect(linha).toMatchObject({ status: 'cancelada', pago: 10500, reembolsado: 10500, espaco: expect.any(String), cliente: 'Pessoa Teste' });

    const doCliente = (await api().get('/api/v1/eu/extrato').query(periodo).set(bearer(cliente.token))).body.data;
    expect(doCliente.itens.map((l) => l.codigo)).toContain(r.codigo);
    const outro = await usuario('cliente');
    expect((await api().get('/api/v1/eu/extrato').query(periodo).set(bearer(outro.token))).body.data.itens).toEqual([]);
    const outra = await empresa();
    expect((await api().get('/api/v1/relatorios/reservas').query(periodo).set(bearer(outra.gestor.token))).body.data.itens).toEqual([]);
    expect((await api().get('/api/v1/relatorios/reservas').query({ de: daqui(0), ate: daqui(400) }).set(bearer(E.gestor.token))).body.erro.codigo).toBe('periodo_invalido');
  });
});
