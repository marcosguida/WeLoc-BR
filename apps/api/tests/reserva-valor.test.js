import { beforeAll, describe, expect, it } from 'vitest';
import { localParaUtc } from '../src/lib/datas.js';
import { dataReserva as data, empresa, espacoReservavel, faixa, reservar, usuario } from './ajuda.js';

let empresaId, cliente;

beforeAll(async () => {
  ({ id: empresaId } = await empresa());
  cliente = await usuario('cliente', { email_verificado_em: new Date() });
});

describe('valor da reserva (RN03)', () => {
  it('cobra cada faixa pelo seu preço quando a reserva cruza as 18h', async () => {
    const { id } = await espacoReservavel(empresaId);
    const res = await reservar(cliente.token, id);
    expect(res.status).toBe(201);
    // 1 h a R$ 80 + 1 h a R$ 120 + R$ 10 de limpeza; sinal de 50%
    expect(res.body.data).toMatchObject({ status: 'pre_reserva', valor_total_centavos: 21000, valor_sinal_centavos: 10500, saldo_centavos: 10500 });
    expect(res.body.data.codigo).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    expect(new Date(res.body.data.inicio).getTime()).toBe(localParaUtc(data, '17:00').getTime());
    expect(new Date(res.body.data.expira_em) - Date.now()).toBeGreaterThan(29 * 60e3);
  });

  it('recusa valor enviado pelo navegador', async () => {
    const { id } = await espacoReservavel(empresaId);
    expect((await reservar(cliente.token, id, { valor_total_centavos: 1 })).status).toBe(422);
  });

  it('cobra período e diária pela tarifa fixa', async () => {
    const tarifas = { create: [...faixa('periodo', '08:00', '12:00', 30000), ...faixa('diaria', null, null, 50000)] };
    const periodo = await espacoReservavel(empresaId, { tarifas });
    const diaria = await espacoReservavel(empresaId, { tarifas });
    const p = await reservar(cliente.token, periodo.id, { modalidade: 'periodo', inicio: '08:00', fim: '12:00' });
    expect(p.body.data.valor_total_centavos).toBe(31000);
    expect((await reservar(cliente.token, periodo.id, { modalidade: 'periodo', inicio: '13:00', fim: '17:00' })).body.erro.codigo).toBe('sem_tarifa');
    const d = await reservar(cliente.token, diaria.id, { modalidade: 'diaria', inicio: undefined, fim: undefined });
    expect(d.body.data.valor_total_centavos).toBe(51000);
    expect(new Date(d.body.data.fim).getTime()).toBe(localParaUtc(data, '22:00').getTime());
  });
});
