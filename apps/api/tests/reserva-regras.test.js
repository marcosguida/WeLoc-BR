import { beforeAll, describe, expect, it } from 'vitest';
import { agoraLocal } from '../src/lib/datas.js';
import { empresa, espacoReservavel, reservar, usuario } from './ajuda.js';

let empresaId, cliente;

beforeAll(async () => {
  ({ id: empresaId } = await empresa());
  cliente = await usuario('cliente', { email_verificado_em: new Date() });
});

const codigo = async (espaco, corpo, token = cliente.token) => (await reservar(token, espaco.id, corpo)).body.erro?.codigo;

describe('regras da reserva (RN05, RF09)', () => {
  it('espaço com aprovação manual fica aguardando a empresa por 24 h', async () => {
    const res = await reservar(cliente.token, (await espacoReservavel(empresaId, { exige_aprovacao: true })).id);
    expect(res.body.data.status).toBe('aguardando_aprovacao');
    expect(new Date(res.body.data.expira_em) - Date.now()).toBeGreaterThan(23 * 36e5);
  });

  it('antecedência mínima e máxima', async () => {
    expect(await codigo(await espacoReservavel(empresaId, { antecedencia_max: 3 }))).toBe('antecedencia_maxima');
    expect(await codigo(await espacoReservavel(empresaId, { antecedencia_min: 10 * 24 }))).toBe('antecedencia_minima');
    const ontem = agoraLocal().subtract(1, 'day').format('YYYY-MM-DD');
    expect(await codigo(await espacoReservavel(empresaId), { data: ontem })).toBe('antecedencia_minima');
  });

  it('funcionamento, duração mínima, capacidade e e-mail confirmado', async () => {
    const espaco = await espacoReservavel(empresaId);
    expect(await codigo(espaco, { inicio: '21:00', fim: '23:00' })).toBe('fora_do_funcionamento');
    expect(await codigo(espaco, { inicio: '17:00', fim: '17:30' })).toBe('duracao_minima');
    expect(await codigo(espaco, { convidados: 21 })).toBe('acima_da_capacidade');
    expect(await codigo(espaco, {}, (await usuario('cliente')).token)).toBe('email_nao_verificado');
    const { gestor } = await empresa();
    expect((await reservar(gestor.token, espaco.id)).status).toBe(403);
  });

  it('espaço fora da vitrine responde 404', async () => {
    const { id } = await espacoReservavel(empresaId, { ativo: false });
    expect((await reservar(cliente.token, id)).status).toBe(404);
  });
});
