import { beforeAll, describe, expect, it } from 'vitest';
import { randomBytes } from 'node:crypto';
import { prisma } from '../src/lib/prisma.js';
import { empresa, espacoPublicavel, usuario } from './ajuda.js';

let espaco, cliente;

beforeAll(async () => {
  espaco = await espacoPublicavel((await empresa()).id);
  cliente = await usuario('cliente');
});

// RN01 / RNF03 direto no banco, sem passar pela API.
const inserir = (inicio, fim, status = 'pre_reserva') => prisma.$executeRaw`
  INSERT INTO reserva (codigo, espaco_id, cliente_id, periodo, periodo_bloqueio, convidados, status, valor_total_centavos, valor_sinal_centavos)
  VALUES (${randomBytes(4).toString('hex')}, ${espaco.id}::uuid, ${cliente.id}::uuid,
          tstzrange(${inicio}::timestamptz, ${fim}::timestamptz), tstzrange(${inicio}::timestamptz, ${fim}::timestamptz),
          10, ${status}::status_reserva, 16000, 8000)`;

describe('restrição de exclusão de reservas', () => {
  it('10 inserções simultâneas no mesmo horário: só 1 é gravada', async () => {
    const resultados = await Promise.allSettled(Array.from({ length: 10 }, () => inserir('2026-12-05T18:00:00-03:00', '2026-12-05T20:00:00-03:00')));
    const recusadas = resultados.filter((r) => r.status === 'rejected');
    expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(recusadas).toHaveLength(9);
    for (const r of recusadas) expect(String(r.reason?.message) + JSON.stringify(r.reason?.meta ?? {})).toMatch(/reserva_sem_sobreposicao|23P01|exclusion/i);
    expect(await prisma.reserva.count({ where: { espaco_id: espaco.id } })).toBe(1);
  });

  it('horário encostado (fim = início) é permitido', async () => {
    await expect(inserir('2026-12-05T20:00:00-03:00', '2026-12-05T21:00:00-03:00')).resolves.toBe(1);
  });

  it('reserva cancelada não ocupa o horário', async () => {
    await inserir('2026-12-06T10:00:00-03:00', '2026-12-06T12:00:00-03:00', 'cancelada');
    await expect(inserir('2026-12-06T10:00:00-03:00', '2026-12-06T12:00:00-03:00')).resolves.toBe(1);
  });

  it('reserva em uso continua ocupando o horário', async () => {
    await inserir('2026-12-07T10:00:00-03:00', '2026-12-07T12:00:00-03:00', 'em_uso');
    await expect(inserir('2026-12-07T11:00:00-03:00', '2026-12-07T13:00:00-03:00')).rejects.toThrow();
  });
});
