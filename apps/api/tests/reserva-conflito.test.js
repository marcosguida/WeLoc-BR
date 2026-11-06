import { beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { localParaUtc } from '../src/lib/datas.js';
import { dataReserva as data, empresa, espacoReservavel, reservar, usuario } from './ajuda.js';

let empresaId, cliente;

beforeAll(async () => {
  ({ id: empresaId } = await empresa());
  cliente = await usuario('cliente', { email_verificado_em: new Date() });
});

describe('conflitos de horário (RN01, RN02)', () => {
  it('duas reservas simultâneas no mesmo horário: uma grava e a outra recebe 409 com sugestões', async () => {
    const { id } = await espacoReservavel(empresaId);
    const outro = await usuario('cliente', { email_verificado_em: new Date() });
    const respostas = await Promise.all([reservar(cliente.token, id), reservar(outro.token, id)]);
    expect(respostas.map((r) => r.status).sort()).toEqual([201, 409]);
    const recusada = respostas.find((r) => r.status === 409);
    expect(recusada.body.erro.codigo).toBe('horario_ocupado');
    expect(recusada.body.erro.detalhes.livres).toContainEqual({ inicio: '08:00', fim: '16:30' });
  });

  it('respeita o intervalo de preparo antes e depois de outra reserva', async () => {
    const { id } = await espacoReservavel(empresaId);
    const status = async (inicio, fim) => (await reservar(cliente.token, id, { inicio, fim })).status;
    expect(await status('17:00', '19:00')).toBe(201); // bloqueia até 19h30
    expect(await status('19:00', '20:00')).toBe(409);
    expect(await status('19:30', '20:30')).toBe(201);
    expect(await status('15:00', '16:45')).toBe(409); // o preparo dela invadiria as 17h
    expect(await status('15:00', '16:30')).toBe(201);
  });

  it('bloqueio impede a reserva no período', async () => {
    const { id } = await espacoReservavel(empresaId);
    await prisma.bloqueio.create({ data: { espaco_id: id, inicio: localParaUtc(data, '18:00'), fim: localParaUtc(data, '20:00') } });
    expect((await reservar(cliente.token, id)).body.erro.codigo).toBe('horario_ocupado');
  });

  it('pré-reserva vencida não segura o horário', async () => {
    const { id } = await espacoReservavel(empresaId);
    expect((await reservar(cliente.token, id)).status).toBe(201);
    await prisma.$executeRaw`UPDATE reserva SET expira_em = now() - interval '1 minute' WHERE espaco_id = ${id}::uuid`;
    expect((await reservar(cliente.token, id)).status).toBe(201);
    expect(await prisma.reserva.count({ where: { espaco_id: id, status: 'expirada' } })).toBe(1);
  });
});
