import { beforeAll, describe, expect, it } from 'vitest';
import { api, bearer, empresa, espacoReservavel, membro, reservar, usuario } from './ajuda.js';

let A, B, espaco, cliente;
const sino = (token) => api().get('/api/v1/notificacoes').set(bearer(token));

beforeAll(async () => {
  [A, B] = await Promise.all([empresa(), empresa()]);
  espaco = await espacoReservavel(A.id, { exige_aprovacao: true });
  cliente = await usuario('cliente', { email_verificado_em: new Date() });
});

describe('central de notificações (RF17)', () => {
  it('gestor e atendente do espaço veem o pedido; outra empresa e atendente de outro espaço, não', async () => {
    const [deOutro, doEspaco] = await Promise.all([membro(A.id, 'atendente', [B.id]), membro(A.id, 'atendente', [espaco.id])]);
    const pedido = await reservar(cliente.token, espaco.id);
    expect(pedido.status).toBe(201);

    const res = await sino(A.gestor.token);
    expect(res.body.meta.nao_lidas).toBe(1);
    expect(res.body.data[0]).toMatchObject({ tipo: 'aprovacao_pendente', link: `/painel/reservas/${pedido.body.data.id}`, lida_em: null });
    expect((await sino(doEspaco.token)).body.meta.total).toBe(1);
    expect((await sino(deOutro.token)).body.meta.total).toBe(0);
    expect((await sino(B.gestor.token)).body.meta.total).toBe(0);

    const { id } = res.body.data[0];
    expect((await api().patch(`/api/v1/notificacoes/${id}/lida`).set(bearer(B.gestor.token))).status).toBe(404);
    expect((await api().patch(`/api/v1/notificacoes/${id}/lida`).set(bearer(A.gestor.token))).body.data.lida_em).not.toBeNull();
    expect((await sino(A.gestor.token)).body.meta.nao_lidas).toBe(0);

    // aprovar avisa o cliente
    await api().patch(`/api/v1/reservas/${pedido.body.data.id}`).set(bearer(A.gestor.token)).send({ acao: 'aprovar' });
    expect((await sino(cliente.token)).body.data[0]).toMatchObject({ tipo: 'reserva_aprovada', link: `/minhas-reservas/${pedido.body.data.codigo}` });
  });

  it('quem desliga o tipo no sistema não recebe', async () => {
    const e = await empresa();
    const outro = await espacoReservavel(e.id);
    const prefs = { preferencias: { avisos: { nova_reserva: { sistema: false } } } };
    expect((await api().patch('/api/v1/eu').set(bearer(e.gestor.token)).send(prefs)).status).toBe(200);
    // mudar outro tipo depois não apaga a escolha anterior
    await api().patch('/api/v1/eu').set(bearer(e.gestor.token)).send({ preferencias: { avisos: { reserva_cancelada: { sistema: true } } } });
    expect((await reservar(cliente.token, outro.id, { inicio: '09:00', fim: '10:00' })).status).toBe(201);
    expect((await sino(e.gestor.token)).body.meta.total).toBe(0);
  });
});
