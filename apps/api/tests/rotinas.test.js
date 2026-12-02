import { beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { executar } from '../src/modulos/rotinas.js';
import { api, bearer, empresa, espacoReservavel, reservar, usuario } from './ajuda.js';

let E, espaco, cliente;

beforeAll(async () => {
  E = await empresa();
  [espaco, cliente] = await Promise.all([espacoReservavel(E.id), usuario('cliente', { email_verificado_em: new Date() })]);
});

describe('rotinas automáticas (#23)', () => {
  it('sem CRON_SECRET (ou com token errado) a rota não existe', async () => {
    expect((await api().get('/api/v1/rotinas')).status).toBe(404);
    expect((await api().get('/api/v1/rotinas').set(bearer('errado'))).status).toBe(404);
  });

  it('expira a pré-reserva vencida, avisa o cliente e cancela a cobrança pendente', async () => {
    const r = (await reservar(cliente.token, espaco.id)).body.data;
    await api().post(`/api/v1/eu/reservas/${r.codigo}/pagamento`).set(bearer(cliente.token)).send({ metodo: 'pix' });
    await prisma.reserva.update({ where: { id: r.id }, data: { expira_em: new Date(Date.now() - 1000) } });
    expect((await executar()).expiradas).toBeGreaterThanOrEqual(1);
    expect((await prisma.reserva.findUnique({ where: { id: r.id } })).status).toBe('expirada');
    expect(await prisma.pagamento.count({ where: { reserva_id: r.id, status: 'pendente' } })).toBe(0);
    expect(await prisma.notificacao.count({ where: { usuario_id: cliente.id, titulo: 'Reserva expirada' } })).toBe(1);
  });

  it('lembra uma vez a reserva confirmada das próximas 24 h', async () => {
    const [{ codigo }] = await prisma.$queryRaw`
      INSERT INTO reserva (codigo, espaco_id, cliente_id, periodo, periodo_bloqueio, convidados, status, valor_total_centavos, valor_sinal_centavos)
      VALUES ('LEMBR123', ${espaco.id}::uuid, ${cliente.id}::uuid, tstzrange(now() + interval '3 hours', now() + interval '4 hours'),
              tstzrange(now() + interval '3 hours', now() + interval '4 hours'), 5, 'confirmada', 10000, 5000) RETURNING codigo`;
    await executar();
    await executar();
    expect(await prisma.notificacao.count({ where: { usuario_id: cliente.id, tipo: 'lembrete', link: `/minhas-reservas/${codigo}` } })).toBe(1);
  });

  it('fatura vencida há mais de 5 dias deixa a assinatura inadimplente', async () => {
    const outra = await empresa();
    await prisma.assinatura_empresa.update({ where: { empresa_id: outra.id }, data: { teste_ate: new Date(Date.now() - 10 * 864e5) } });
    await executar();
    expect((await prisma.assinatura_empresa.findUnique({ where: { empresa_id: outra.id } })).status).toBe('inadimplente');
  });
});

describe('sessão', () => {
  it('trocar a senha derruba os tokens antigos', async () => {
    const u = await usuario('cliente');
    expect((await api().get('/api/v1/auth/eu').set(bearer(u.token))).status).toBe(200);
    await prisma.usuario.update({ where: { id: u.id }, data: { senha_hash: 'outro-hash' } });
    expect((await api().get('/api/v1/auth/eu').set(bearer(u.token))).status).toBe(401);
  });
});
