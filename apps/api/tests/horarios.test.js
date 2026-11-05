import { beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { agoraLocal, localParaUtc } from '../src/lib/datas.js';
import { api, dataReserva as data, empresa, espacoReservavel, reservar, usuario } from './ajuda.js';

let empresaId, cliente;

beforeAll(async () => {
  ({ id: empresaId } = await empresa());
  cliente = await usuario('cliente', { email_verificado_em: new Date() });
});

describe('GET /publico/espacos/:id/horarios', () => {
  it('desconta reservas (com preparo) e bloqueios', async () => {
    const { id } = await espacoReservavel(empresaId);
    expect((await reservar(cliente.token, id, { inicio: '10:00', fim: '12:00' })).status).toBe(201);
    await prisma.bloqueio.create({ data: { espaco_id: id, inicio: localParaUtc(data, '15:00'), fim: localParaUtc(data, '16:00') } });
    const res = await api().get(`/api/v1/publico/espacos/${id}/horarios?de=${data}&ate=${data}`);
    expect(res.body.data).toEqual([
      { data, livres: [{ inicio: '08:00', fim: '09:30' }, { inicio: '12:30', fim: '15:00' }, { inicio: '16:00', fim: '22:00' }] },
    ]);
  });

  it('mostra 7 dias por padrão e aceita até 31', async () => {
    const { id } = await espacoReservavel(empresaId);
    expect((await api().get(`/api/v1/publico/espacos/${id}/horarios`)).body.data).toHaveLength(7);
    const de = agoraLocal().format('YYYY-MM-DD');
    const ate = agoraLocal().add(40, 'day').format('YYYY-MM-DD');
    expect((await api().get(`/api/v1/publico/espacos/${id}/horarios?de=${de}&ate=${ate}`)).status).toBe(422);
  });
});
