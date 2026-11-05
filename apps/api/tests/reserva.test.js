import { beforeAll, describe, expect, it } from 'vitest';
import { randomBytes } from 'node:crypto';
import { prisma } from '../src/lib/prisma.js';
import { agoraLocal, horaParaDate, localParaUtc } from '../src/lib/datas.js';
import { api, bearer, empresa, espacoPublicavel, usuario } from './ajuda.js';

let espaco, cliente;

beforeAll(async () => {
  const e = await empresa();
  espaco = await espacoPublicavel(e.id);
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
    const gravadas = resultados.filter((r) => r.status === 'fulfilled');
    const recusadas = resultados.filter((r) => r.status === 'rejected');
    expect(gravadas).toHaveLength(1);
    expect(recusadas).toHaveLength(9);
    for (const r of recusadas) expect(String(r.reason?.message) + JSON.stringify(r.reason?.meta ?? {})).toMatch(/reserva_sem_sobreposicao|23P01|exclusion/i);
    const total = await prisma.reserva.count({ where: { espaco_id: espaco.id } });
    expect(total).toBe(1);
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

// Motor de reservas pela API (RF09, RN01–RN05)
const data = agoraLocal().add(7, 'day').format('YYYY-MM-DD');
const faixa = (modalidade, inicio, fim, valor_centavos) => [0, 1, 2, 3, 4, 5, 6].map((dia_semana) => ({
  modalidade, dia_semana, inicio: inicio && horaParaDate(inicio), fim: fim && horaParaDate(fim), valor_centavos,
}));
const porHora = [...faixa('hora', '08:00', '18:00', 8000), ...faixa('hora', '18:00', '22:00', 12000)];

let empresaId, clienteOk;
const novoEspaco = (extra = {}) =>
  espacoPublicavel(empresaId, { taxa_limpeza_centavos: 1000, sinal_percentual: 50, intervalo_preparo: 30, tarifas: { create: porHora }, ...extra });
const reservar = (espaco_id, corpo = {}, token = clienteOk.token) =>
  api().post('/api/v1/reservas').set(bearer(token))
    .send({ espaco_id, data, inicio: '17:00', fim: '19:00', convidados: 10, aceite_regras: true, ...corpo });

describe('POST /reservas', () => {
  beforeAll(async () => {
    ({ id: empresaId } = await empresa());
    clienteOk = await usuario('cliente', { email_verificado_em: new Date() });
  });

  it('cobra cada faixa pelo seu preço quando a reserva cruza as 18h', async () => {
    const { id } = await novoEspaco();
    const res = await reservar(id);
    expect(res.status).toBe(201);
    // 1 h a R$ 80 + 1 h a R$ 120 + R$ 10 de limpeza; sinal de 50%
    expect(res.body.data).toMatchObject({ status: 'pre_reserva', valor_total_centavos: 21000, valor_sinal_centavos: 10500, saldo_centavos: 10500 });
    expect(res.body.data.codigo).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    expect(new Date(res.body.data.inicio).getTime()).toBe(localParaUtc(data, '17:00').getTime());
    expect(new Date(res.body.data.expira_em) - Date.now()).toBeGreaterThan(29 * 60e3);
  });

  it('recusa valor enviado pelo navegador', async () => {
    const { id } = await novoEspaco();
    expect((await reservar(id, { valor_total_centavos: 1 })).status).toBe(422);
  });

  it('cobra período e diária pela tarifa fixa', async () => {
    const tarifas = { create: [...faixa('periodo', '08:00', '12:00', 30000), ...faixa('diaria', null, null, 50000)] };
    const periodo = await novoEspaco({ tarifas });
    const diaria = await novoEspaco({ tarifas });
    const p = await reservar(periodo.id, { modalidade: 'periodo', inicio: '08:00', fim: '12:00' });
    expect(p.body.data.valor_total_centavos).toBe(31000);
    expect((await reservar(periodo.id, { modalidade: 'periodo', inicio: '13:00', fim: '17:00' })).body.erro.codigo).toBe('sem_tarifa');
    const d = await reservar(diaria.id, { modalidade: 'diaria', inicio: undefined, fim: undefined });
    expect(d.body.data.valor_total_centavos).toBe(51000);
    expect(new Date(d.body.data.fim).getTime()).toBe(localParaUtc(data, '22:00').getTime());
  });

  it('duas reservas simultâneas no mesmo horário: uma grava e a outra recebe 409 com sugestões', async () => {
    const { id } = await novoEspaco();
    const outro = await usuario('cliente', { email_verificado_em: new Date() });
    const respostas = await Promise.all([reservar(id), reservar(id, {}, outro.token)]);
    expect(respostas.map((r) => r.status).sort()).toEqual([201, 409]);
    const recusada = respostas.find((r) => r.status === 409);
    expect(recusada.body.erro.codigo).toBe('horario_ocupado');
    expect(recusada.body.erro.detalhes.livres).toContainEqual({ inicio: '08:00', fim: '16:30' });
  });

  it('respeita o intervalo de preparo antes e depois de outra reserva', async () => {
    const { id } = await novoEspaco();
    expect((await reservar(id)).status).toBe(201); // 17h–19h, bloqueia até 19h30
    expect((await reservar(id, { inicio: '19:00', fim: '20:00' })).status).toBe(409);
    expect((await reservar(id, { inicio: '19:30', fim: '20:30' })).status).toBe(201);
    expect((await reservar(id, { inicio: '15:00', fim: '16:45' })).status).toBe(409); // o preparo dela invadiria as 17h
    expect((await reservar(id, { inicio: '15:00', fim: '16:30' })).status).toBe(201);
  });

  it('bloqueio impede a reserva no período', async () => {
    const { id } = await novoEspaco();
    await prisma.bloqueio.create({ data: { espaco_id: id, inicio: localParaUtc(data, '18:00'), fim: localParaUtc(data, '20:00') } });
    expect((await reservar(id)).body.erro.codigo).toBe('horario_ocupado');
  });

  it('pré-reserva vencida não segura o horário', async () => {
    const { id } = await novoEspaco();
    expect((await reservar(id)).status).toBe(201);
    await prisma.$executeRaw`UPDATE reserva SET expira_em = now() - interval '1 minute' WHERE espaco_id = ${id}::uuid`;
    expect((await reservar(id)).status).toBe(201);
    expect(await prisma.reserva.count({ where: { espaco_id: id, status: 'expirada' } })).toBe(1);
  });

  it('espaço com aprovação manual fica aguardando a empresa por 24 h', async () => {
    const { id } = await novoEspaco({ exige_aprovacao: true });
    const res = await reservar(id);
    expect(res.body.data.status).toBe('aguardando_aprovacao');
    expect(new Date(res.body.data.expira_em) - Date.now()).toBeGreaterThan(23 * 36e5);
  });

  it('antecedência mínima e máxima', async () => {
    const curto = await novoEspaco({ antecedencia_max: 3 });
    expect((await reservar(curto.id)).body.erro.codigo).toBe('antecedencia_maxima');
    const longo = await novoEspaco({ antecedencia_min: 10 * 24 });
    expect((await reservar(longo.id)).body.erro.codigo).toBe('antecedencia_minima');
    const passado = await novoEspaco();
    expect((await reservar(passado.id, { data: agoraLocal().subtract(1, 'day').format('YYYY-MM-DD') })).body.erro.codigo).toBe('antecedencia_minima');
  });

  it('funcionamento, duração mínima, capacidade e e-mail confirmado', async () => {
    const { id } = await novoEspaco();
    expect((await reservar(id, { inicio: '21:00', fim: '23:00' })).body.erro.codigo).toBe('fora_do_funcionamento');
    expect((await reservar(id, { inicio: '17:00', fim: '17:30' })).body.erro.codigo).toBe('duracao_minima');
    expect((await reservar(id, { convidados: 21 })).body.erro.codigo).toBe('acima_da_capacidade');
    const semEmail = await usuario('cliente');
    expect((await reservar(id, {}, semEmail.token)).body.erro.codigo).toBe('email_nao_verificado');
    const { gestor } = await empresa();
    expect((await reservar(id, {}, gestor.token)).status).toBe(403);
  });

  it('espaço fora da vitrine responde 404', async () => {
    const { id } = await novoEspaco({ ativo: false });
    expect((await reservar(id)).status).toBe(404);
  });
});

describe('GET /publico/espacos/:id/horarios', () => {
  it('desconta reservas (com preparo) e bloqueios', async () => {
    const { id } = await novoEspaco();
    expect((await reservar(id, { inicio: '10:00', fim: '12:00' })).status).toBe(201);
    await prisma.bloqueio.create({ data: { espaco_id: id, inicio: localParaUtc(data, '15:00'), fim: localParaUtc(data, '16:00') } });
    const res = await api().get(`/api/v1/publico/espacos/${id}/horarios?de=${data}&ate=${data}`);
    expect(res.body.data).toEqual([
      { data, livres: [{ inicio: '08:00', fim: '09:30' }, { inicio: '12:30', fim: '15:00' }, { inicio: '16:00', fim: '22:00' }] },
    ]);
  });

  it('mostra 7 dias por padrão e aceita até 31', async () => {
    const { id } = await novoEspaco();
    expect((await api().get(`/api/v1/publico/espacos/${id}/horarios`)).body.data).toHaveLength(7);
    const de = agoraLocal().format('YYYY-MM-DD');
    const ate = agoraLocal().add(40, 'day').format('YYYY-MM-DD');
    expect((await api().get(`/api/v1/publico/espacos/${id}/horarios?de=${de}&ate=${ate}`)).status).toBe(422);
  });
});
