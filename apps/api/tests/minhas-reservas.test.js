import { beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { api, bearer, dataReserva, empresa, espacoReservavel, reservar, usuario } from './ajuda.js';

let ana, bia, codigo;

beforeAll(async () => {
  const { id } = await empresa();
  const espaco = await espacoReservavel(id);
  [ana, bia] = await Promise.all([usuario('cliente', { email_verificado_em: new Date() }), usuario('cliente', { email_verificado_em: new Date() })]);
  ({ codigo } = (await reservar(ana.token, espaco.id)).body.data);
  const vencida = (await reservar(ana.token, espaco.id, { inicio: '09:00', fim: '11:00' })).body.data;
  await prisma.reserva.update({ where: { codigo: vencida.codigo }, data: { expira_em: new Date(Date.now() - 1000) } });
});

const minhas = (token, query = '') => api().get(`/api/v1/eu/reservas${query}`).set(bearer(token));

describe('minhas reservas (RF11)', () => {
  it('lista só as reservas do cliente, com filtro por situação e período', async () => {
    const res = await minhas(ana.token);
    expect(res.status).toBe(200);
    expect(res.body.meta.total).toBe(2);
    expect(res.body.data[0].espaco.nome).toBeTruthy();

    // pré-reserva vencida aparece como expirada antes mesmo da rotina gravar
    const expiradas = await minhas(ana.token, '?status=expirada');
    expect(expiradas.body.data).toHaveLength(1);
    expect((await minhas(ana.token, `?status=pre_reserva&de=${dataReserva}&ate=${dataReserva}`)).body.data[0].codigo).toBe(codigo);
    expect((await minhas(ana.token, '?ate=2000-01-01')).body.meta.total).toBe(0);
    expect((await minhas(bia.token)).body.meta.total).toBe(0);
  });

  it('detalhe com espaço, valores, pagamentos e política; de outro cliente responde 404', async () => {
    const res = await minhas(ana.token, `/${codigo.toLowerCase()}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ codigo, status: 'pre_reserva', saldo_centavos: expect.any(Number), pagamentos: [] });
    expect(res.body.data.espaco.empresa.nome_fantasia).toBeTruthy();
    expect((await minhas(bia.token, `/${codigo}`)).status).toBe(404);
  });

  it('arquivo .ics para a agenda', async () => {
    const res = await minhas(ana.token, `/${codigo}/agenda.ics`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/calendar/);
    expect(res.text).toMatch(/BEGIN:VEVENT[\s\S]*DTSTART:\d{8}T\d{6}Z[\s\S]*STATUS:TENTATIVE/);
    expect((await minhas(bia.token, `/${codigo}/agenda.ics`)).status).toBe(404);
  });

  it('gestor não acessa a área do cliente', async () => {
    const { gestor } = await empresa();
    expect((await minhas(gestor.token)).status).toBe(403);
  });
});
