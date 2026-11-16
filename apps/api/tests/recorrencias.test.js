import { beforeAll, describe, expect, it } from 'vitest';
import dayjs from 'dayjs';
import { prisma } from '../src/lib/prisma.js';
import { hoje } from '../src/lib/datas.js';
import { datasDaSerie } from '../src/modulos/reservas/serie.js';
import { api, bearer, dataReserva, empresa, espacoReservavel, novoEmail, reservar, usuario } from './ajuda.js';

let E, espaco, outra;
const diaSemana = dayjs(dataReserva).day();
const semana = (n) => dayjs(dataReserva).add(7 * n, 'day').format('YYYY-MM-DD');

beforeAll(async () => {
  E = await empresa();
  [espaco, outra] = await Promise.all([espacoReservavel(E.id), empresa()]);
  // a 2ª data da série já está ocupada na vitrine
  const cliente = await usuario('cliente', { email_verificado_em: new Date() });
  expect((await reservar(cliente.token, espaco.id, { data: semana(1), inicio: '19:00', fim: '21:00' })).status).toBe(201);
});

const serie = (token, corpo) =>
  api().post('/api/v1/recorrencias').set(bearer(token)).send({
    espaco_id: espaco.id, cliente: { nome: 'Time de Terça', email: novoEmail() }, frequencia: 'semanal', dia_semana: diaSemana,
    inicio: '20:00', fim: '21:00', data_inicio: dataReserva, data_fim: semana(4), convidados: 10, ...corpo,
  });

describe('datas da série (RN13)', () => {
  it('semanal sem término vai até 3 meses à frente', () => {
    const datas = datasDaSerie({ frequencia: 'semanal', dia_semana: dayjs(hoje()).day(), data_inicio: hoje() });
    expect(datas[0]).toBe(hoje());
    expect(datas.length).toBeGreaterThanOrEqual(13);
    expect(datas.length).toBeLessThanOrEqual(14);
  });

  it('quinzenal começada no passado continua no mesmo compasso', () => {
    const datas = datasDaSerie({ frequencia: 'quinzenal', dia_semana: 1, data_inicio: '2026-01-05' });
    expect(datas.length).toBeGreaterThan(5);
    for (const d of datas) expect(dayjs(d).diff('2026-01-05', 'day') % 14).toBe(0);
  });
});

describe('recorrências (RF14)', () => {
  it('simular lista o conflito sem gravar', async () => {
    const res = await serie(E.gestor.token, { simular: true });
    expect(res.body.data.datas).toEqual([0, 1, 2, 3, 4].map(semana));
    expect(res.body.data.conflitos).toEqual([{ data: semana(1), codigo: 'horario_ocupado' }]);
    expect(await prisma.recorrencia.count({ where: { espaco_id: espaco.id } })).toBe(0);
  });

  it('cria as ocorrências livres e informa a data em conflito', async () => {
    const res = await serie(E.gestor.token);
    expect(res.status).toBe(201);
    expect(res.body.data.criadas.map((o) => o.data)).toEqual([0, 2, 3, 4].map(semana));
    expect(res.body.data.conflitos).toMatchObject([{ data: semana(1), codigo: 'horario_ocupado' }]);
    const ocorrencias = await prisma.reserva.findMany({ where: { recorrencia_id: res.body.data.id }, select: { status: true, origem: true } });
    expect(ocorrencias).toHaveLength(4);
    expect(ocorrencias.every((o) => o.status === 'confirmada' && o.origem === 'recorrencia')).toBe(true);

    const cal = await api().get(`/api/v1/reservas?de=${dataReserva}&ate=${dataReserva}`).set(bearer(E.gestor.token));
    expect(cal.body.data.recorrencias.map((x) => x.id)).toContain(res.body.data.id);
  });

  it('encerrar cancela só as futuras; outra empresa recebe 404', async () => {
    const { id } = (await serie(E.gestor.token, { inicio: '09:00', fim: '10:00' })).body.data;
    expect((await api().post(`/api/v1/recorrencias/${id}/encerrar`).set(bearer(outra.gestor.token))).status).toBe(404);
    const res = await api().post(`/api/v1/recorrencias/${id}/encerrar`).set(bearer(E.gestor.token));
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ ativa: false, canceladas: 5, data_fim: hoje() });
    expect(await prisma.reserva.count({ where: { recorrencia_id: id, status: 'cancelada' } })).toBe(5);
  });

  it('outra empresa não cria série no espaço', async () => {
    expect((await serie(outra.gestor.token, { inicio: '11:00', fim: '12:00' })).status).toBe(404);
  });
});
