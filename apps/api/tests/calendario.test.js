import { beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { localParaUtc } from '../src/lib/datas.js';
import { api, bearer, dataReserva, empresa, espacoReservavel, membro, novoEmail, reservar, usuario } from './ajuda.js';

let E, A, B, atendente, outra;

beforeAll(async () => {
  E = await empresa();
  // antecedência mínima de 10 dias: a vitrine recusa a data de teste, o balcão aceita
  [A, B, outra] = await Promise.all([espacoReservavel(E.id, { antecedencia_min: 240 }), espacoReservavel(E.id), empresa()]);
  atendente = await membro(E.id, 'atendente', [B.id]);
});

const balcao = (token, corpo) =>
  api().post('/api/v1/reservas/balcao').set(bearer(token))
    .send({ espaco_id: A.id, data: dataReserva, inicio: '10:00', fim: '12:00', convidados: 8, cliente: { nome: 'Carlos Balcão', email: novoEmail() }, ...corpo });

const cal = (token, query) => api().get(`/api/v1/reservas?${new URLSearchParams(query)}`).set(bearer(token));

describe('reserva de balcão (RF12)', () => {
  it('pago no local já sai confirmada, com pagamento aprovado e cliente novo sem senha', async () => {
    const cliente = await usuario('cliente', { email_verificado_em: new Date() });
    expect((await reservar(cliente.token, A.id)).body.erro.codigo).toBe('antecedencia_minima');

    const email = novoEmail();
    const res = await balcao(E.gestor.token, { pago_no_local: true, cliente: { nome: 'Carlos Balcão', email, telefone: '(63) 99999-0000' } });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ status: 'confirmada', origem: 'painel', expira_em: null });
    const pagamentos = await prisma.pagamento.findMany({ where: { reserva_id: res.body.data.id } });
    expect(pagamentos).toMatchObject([{ metodo: 'local', status: 'aprovado', valor_centavos: res.body.data.valor_total_centavos }]);
    expect(await prisma.usuario.findUnique({ where: { email }, select: { tipo: true, telefone: true } })).toEqual({ tipo: 'cliente', telefone: '63999990000' });

    // mesmo horário: conflito; mesmo e-mail: reaproveita o cliente
    expect((await balcao(E.gestor.token, { cliente: { nome: 'Outro', email } })).body.erro.codigo).toBe('horario_ocupado');
    const segunda = await balcao(atendente.token, { espaco_id: B.id, cliente: { nome: 'Carlos', email } });
    expect(segunda.body.data.status).toBe('pre_reserva');
    expect(await prisma.usuario.count({ where: { email } })).toBe(1);
  });

  it('e-mail de membro, espaço de outra empresa e espaço não permitido ao atendente', async () => {
    expect((await balcao(E.gestor.token, { inicio: '14:00', fim: '15:00', cliente: { nome: 'Gestor', email: E.gestor.email } })).body.erro.codigo).toBe('email_nao_cliente');
    expect((await balcao(outra.gestor.token, { inicio: '14:00', fim: '15:00' })).status).toBe(404);
    expect((await balcao(atendente.token, { inicio: '14:00', fim: '15:00' })).status).toBe(404);
  });
});

describe('calendário da empresa (RF12)', () => {
  it('reservas, bloqueios e recorrências do período; outra empresa não vê', async () => {
    await prisma.bloqueio.create({ data: { espaco_id: A.id, inicio: localParaUtc(dataReserva, '18:00'), fim: localParaUtc(dataReserva, '20:00'), motivo: 'Manutenção' } });
    const res = await cal(E.gestor.token, { de: dataReserva, ate: dataReserva });
    expect(res.status).toBe(200);
    expect(res.body.data.espacos).toHaveLength(2);
    expect(res.body.data.reservas.some((r) => r.cliente_nome === 'Carlos Balcão' && r.espaco_id === A.id)).toBe(true);
    expect(res.body.data.bloqueios).toMatchObject([{ motivo: 'Manutenção' }]);
    expect(res.body.data.recorrencias).toEqual([]);

    expect((await cal(outra.gestor.token, { de: dataReserva, ate: dataReserva })).body.data.reservas).toEqual([]);
    expect((await cal(outra.gestor.token, { de: dataReserva, ate: dataReserva, espaco_id: A.id })).status).toBe(404);
    // atendente só vê os espaços permitidos
    const doAtendente = await cal(atendente.token, { de: dataReserva, ate: dataReserva });
    expect(doAtendente.body.data.espacos.map((e) => e.id)).toEqual([B.id]);
    expect(doAtendente.body.data.bloqueios).toEqual([]);
  });

  it('período inválido ou maior que 62 dias', async () => {
    expect((await cal(E.gestor.token, { de: '2026-12-10', ate: '2026-12-01' })).status).toBe(422);
    expect((await cal(E.gestor.token, { de: '2026-12-01', ate: '2027-02-15' })).status).toBe(422);
  });
});

describe('feed iCal do espaço (RF12)', () => {
  it('link secreto com as reservas e bloqueios, sem dados do cliente', async () => {
    const { url } = (await api().get(`/api/v1/agenda/${A.id}`).set(bearer(E.gestor.token))).body.data;
    const caminho = new URL(url).pathname;
    const res = await api().get(caminho);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/calendar/);
    expect(res.text).toMatch(/SUMMARY:Reserva [A-Z0-9]{8} \(8 convidados\)/);
    expect(res.text).toMatch(/SUMMARY:Bloqueado: Manutenção/);
    expect(res.text).not.toMatch(/Carlos/);

    expect((await api().get(caminho.replace(/[^/]{4}\.ics$/, 'xxxx.ics'))).status).toBe(404);
    expect((await api().get(`/api/v1/agenda/${A.id}`).set(bearer(outra.gestor.token))).status).toBe(404);
  });
});
