import { beforeAll, describe, expect, it } from 'vitest';
import { randomBytes } from 'node:crypto';
import { prisma } from '../src/lib/prisma.js';
import { api, bearer, empresa, espacoReservavel, membro, reservar, usuario } from './ajuda.js';

let E, A, B, atendente, cliente, outraEmpresa;

beforeAll(async () => {
  E = await empresa();
  [A, B, cliente, outraEmpresa] = await Promise.all([
    espacoReservavel(E.id, { exige_aprovacao: true }),
    espacoReservavel(E.id),
    usuario('cliente', { email_verificado_em: new Date() }),
    empresa(),
  ]);
  atendente = await membro(E.id, 'atendente', [B.id]);
});

const acao = (token, id, nome) => api().patch(`/api/v1/reservas/${id}`).set(bearer(token)).send({ acao: nome });

/** Reserva que começa agora (dia de hoje em Palmas), gravada direto no banco. */
const agora = async (espacoId, status) => {
  const [{ id }] = await prisma.$queryRaw`
    INSERT INTO reserva (codigo, espaco_id, cliente_id, periodo, periodo_bloqueio, convidados, status, valor_total_centavos, valor_sinal_centavos)
    VALUES (${randomBytes(4).toString('hex').toUpperCase()}, ${espacoId}::uuid, ${cliente.id}::uuid,
            tstzrange(now(), now() + interval '1 hour'), tstzrange(now(), now() + interval '1 hour'), 5, ${status}::status_reserva, 10000, 5000)
    RETURNING id`;
  return id;
};

describe('andamento da reserva no painel (RF13)', () => {
  it('aprovar vira pré-reserva com 30 min para pagar; recusar cancela; não repete', async () => {
    const pedido = (await reservar(cliente.token, A.id)).body.data;
    expect(pedido.status).toBe('aguardando_aprovacao');
    const aprovada = await acao(E.gestor.token, pedido.id, 'aprovar');
    expect(aprovada.status).toBe(200);
    expect(aprovada.body.data.status).toBe('pre_reserva');
    expect((new Date(aprovada.body.data.expira_em) - Date.now()) / 60e3).toBeCloseTo(30, 0); // relógio do banco ≠ local
    expect((await acao(E.gestor.token, pedido.id, 'aprovar')).body.erro.codigo).toBe('transicao_invalida');

    const outro = (await reservar(cliente.token, A.id, { inicio: '09:00', fim: '11:00' })).body.data;
    expect((await acao(E.gestor.token, outro.id, 'recusar')).body.data.status).toBe('cancelada');
  });

  it('check-in só no dia de reserva confirmada; depois conclui', async () => {
    const futura = (await reservar(cliente.token, B.id)).body.data;
    expect((await acao(E.gestor.token, futura.id, 'checkin')).status).toBe(409); // pré-reserva
    await prisma.reserva.update({ where: { id: futura.id }, data: { status: 'confirmada' } });
    expect((await acao(E.gestor.token, futura.id, 'checkin')).status).toBe(409); // não é hoje
    expect((await acao(E.gestor.token, futura.id, 'nao_compareceu')).status).toBe(409); // ainda não começou

    const id = await agora(B.id, 'confirmada');
    const res = await acao(atendente.token, id, 'checkin');
    expect(res.body.data).toMatchObject({ status: 'em_uso', checkin_em: expect.any(String) });
    expect((await acao(atendente.token, id, 'concluir')).body.data.status).toBe('concluida');
    expect((await acao(atendente.token, id, 'concluir')).status).toBe(409);
  });

  it('não comparecimento depois do início', async () => {
    const id = await agora(A.id, 'confirmada');
    expect((await acao(E.gestor.token, id, 'nao_compareceu')).body.data.status).toBe('nao_compareceu');
  });

  it('outra empresa e espaço não permitido ao atendente respondem 404; cliente, 403', async () => {
    const id = await agora(A.id, 'cancelada');
    expect((await acao(outraEmpresa.gestor.token, id, 'concluir')).status).toBe(404);
    expect((await acao(atendente.token, id, 'concluir')).status).toBe(404);
    expect((await acao(cliente.token, id, 'concluir')).status).toBe(403);
  });
});

describe('clientes da empresa (RF13)', () => {
  it('lista com contagem de reservas, sem CPF; busca por e-mail', async () => {
    const res = await api().get(`/api/v1/clientes?busca=${cliente.email.slice(0, 20)}`).set(bearer(E.gestor.token));
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toMatchObject({ id: cliente.id, email: cliente.email, reservas: expect.any(Number) });
    expect(res.body.data[0]).not.toHaveProperty('cpf');
    expect((await api().get('/api/v1/clientes').set(bearer(outraEmpresa.gestor.token))).body.meta.total).toBe(0);
  });

  it('ficha com resumo por situação e histórico; de outra empresa responde 404', async () => {
    const res = await api().get(`/api/v1/clientes/${cliente.id}?status=cancelada`).set(bearer(E.gestor.token));
    expect(res.status).toBe(200);
    expect(res.body.data.resumo.map((r) => r.status)).toEqual(expect.arrayContaining(['cancelada', 'concluida', 'nao_compareceu']));
    expect(res.body.data.reservas.every((r) => r.status === 'cancelada')).toBe(true);
    expect((await api().get(`/api/v1/clientes/${cliente.id}`).set(bearer(outraEmpresa.gestor.token))).status).toBe(404);
  });
});
