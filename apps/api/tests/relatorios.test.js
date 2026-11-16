import { beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { resumir } from '../src/modulos/relatorios.js';
import { hoje } from '../src/lib/datas.js';
import { SENHA, api, bearer, dataReserva, empresa, espacoReservavel, membro, reservar, usuario } from './ajuda.js';

const como = (t) => (rota) => api().get(`/api/v1${rota}`).set(bearer(t));
const agir = (t, id, acao) => api().patch(`/api/v1/reservas/${id}`).set(bearer(t)).send({ acao });

describe('cálculo do relatório (função pura)', () => {
  const h = (d, hh) => new Date(`${d}T${hh}:00-03:00`);
  const linha = (extra) => ({ status: 'concluida', origem: 'vitrine', espaco_id: 'e1', cliente_id: 'c1', cliente_nome: 'Ana', valor_total_centavos: 10000, desconto_centavos: 0, mes: '2026-11', dia_semana: 1, hora: 9, inicio: h('2026-11-02', '09'), fim: h('2026-11-02', '11'), ...extra });
  // um dia (segunda), espaço aberto 08–18 = 10 h
  const espacos = [{ id: 'e1', nome: 'Quadra', regiao: 'Sul', horarios: [{ dia_semana: 1, abre: '08:00', fecha: '18:00' }] }];

  it('receita, comissão só da vitrine, ocupação, perdas, clientes novos e mapa de calor', () => {
    const r = resumir({
      de: '2026-11-02', ate: '2026-11-02', espacos, comissaoPercentual: 10, clientesAntigos: new Set(['c2']), visitas: { e1: 8 },
      reservas: [linha(), linha({ origem: 'painel', cliente_id: 'c2', cliente_nome: 'Bia', desconto_centavos: 500 }), linha({ status: 'expirada' }), linha({ status: 'pre_reserva' })],
    });
    expect(r.indicadores).toMatchObject({ reservas: 2, receita: 20000, comissao: 1000, liquido: 19000, ticket_medio: 10000, ocupacao: 40, cancelamento: 25, descontos_fidelidade: 500 });
    expect(r.funil).toMatchObject({ visitas: 8, pedidos: 4, confirmadas: 2, perdidas: 1, conversao: 50 });
    expect(r.origem).toEqual({ vitrine: 1, painel: 1, recorrencia: 0 });
    expect(r.clientes).toMatchObject({ unicos: 2, novos: 1, recorrentes: 1 });
    expect(r.calor[1][9]).toBe(2);
    expect(r.espacos[0]).toMatchObject({ reservas: 2, ocupacao: 40, visitas: 8 });
  });

  it('período sem reservas não divide por zero', () => {
    const r = resumir({ de: '2026-11-02', ate: '2026-11-03', espacos, comissaoPercentual: 8, reservas: [] });
    expect(r.indicadores).toMatchObject({ receita: 0, ticket_medio: 0, ocupacao: 0, cancelamento: null });
    expect(r.meses).toEqual([{ mes: '2026-11', reservas: 0, receita: 0 }]);
  });
});

describe('recibo, operação, Cliente Fiel, relatórios e comportamento', () => {
  let e, espaco, ana, admin;

  beforeAll(async () => {
    e = await empresa();
    espaco = await espacoReservavel(e.id, { latitude: -10.18, longitude: -48.33 });
    ana = await usuario('cliente', { email_verificado_em: new Date() });
    admin = await usuario('admin', { cpf: null });
  });

  it('confirmar pagamento leva a pré-reserva para confirmada, registra o pagamento e o recibo mostra tudo', async () => {
    const { id, codigo } = (await reservar(ana.token, espaco.id)).body.data;
    expect((await como(e.gestor.token)('/reservas/operacao')).body.data.etapas.receber.map((r) => r.id)).toContain(id);

    const res = await agir(e.gestor.token, id, 'confirmar_pagamento');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('confirmada');
    expect((await agir(e.gestor.token, id, 'confirmar_pagamento')).status).toBe(409);

    const painel = (await como(e.gestor.token)(`/reservas/${id}`)).body.data;
    expect(painel).toMatchObject({ codigo, status: 'confirmada', cliente: { nome: 'Pessoa Teste' }, pagamentos: [{ status: 'aprovado', metodo: 'local', valor_centavos: painel.valor_total_centavos }] });
    expect(painel.espaco.empresa.cnpj).toMatch(/^\w{14}$/);
    expect((await como(ana.token)(`/eu/reservas/${codigo}`)).body.data.pagamentos).toHaveLength(1);
    expect((await como(ana.token)('/notificacoes')).body.data[0].titulo).toBe('Reserva confirmada');

    // outra empresa não vê a reserva nem na fila
    const outra = await empresa();
    expect((await como(outra.gestor.token)(`/reservas/${id}`)).status).toBe(404);
    expect((await como(outra.gestor.token)('/reservas/operacao')).body.data.etapas.receber).toHaveLength(0);
  });

  it('Cliente Fiel: desconto só depois do mínimo de reservas concluídas, e o sinal sai do total com desconto', async () => {
    expect((await api().patch('/api/v1/empresa').set(bearer(e.gestor.token)).send({ fidelidade_percentual: 31 })).status).toBe(422);
    await api().patch('/api/v1/empresa').set(bearer(e.gestor.token)).send({ fidelidade_percentual: 10, fidelidade_minimo: 1 });
    expect((await como(ana.token)('/eu/fidelidade')).body.data[0]).toMatchObject({ percentual: 10, minimo: 1, concluidas: 0, ativo: false, faltam: 1 });

    const cheia = (await reservar(ana.token, espaco.id, { inicio: '09:00', fim: '10:00' })).body.data;
    expect(cheia).toMatchObject({ valor_total_centavos: 9000, desconto_centavos: 0 }); // R$ 80 + R$ 10 de limpeza
    await prisma.reserva.update({ where: { id: cheia.id }, data: { status: 'concluida' } });

    const fiel = (await reservar(ana.token, espaco.id, { inicio: '11:00', fim: '12:00' })).body.data;
    expect(fiel).toMatchObject({ valor_total_centavos: 8100, desconto_centavos: 900, valor_sinal_centavos: 4050 });
    expect((await como(ana.token)('/eu/fidelidade')).body.data[0]).toMatchObject({ ativo: true, faltam: 0 });
    expect((await api().get(`/api/v1/publico/espacos/${espaco.id}`)).body.data.empresa).toMatchObject({ fidelidade_percentual: 10 });
  });

  it('relatório da empresa: só gestor, com receita, descontos, visitas e mercado por região', async () => {
    const atendente = await membro(e.id, 'atendente');
    expect((await como(atendente.token)('/relatorios')).status).toBe(403);
    expect((await como(e.gestor.token)('/relatorios?de=2026-12-01&ate=2026-11-01')).status).toBe(422);

    const d = (await como(e.gestor.token)(`/relatorios?de=${hoje()}&ate=${dataReserva}`)).body.data;
    expect(d.indicadores.reservas).toBe(2); // a confirmada e a concluída
    expect(d.indicadores.receita).toBeGreaterThan(0);
    expect(d.funil.visitas).toBeGreaterThanOrEqual(1);
    expect(d.espacos.find((x) => x.id === espaco.id).ocupacao).toBeGreaterThan(0);
    expect(d.regioes.find((g) => g.regiao === 'Plano Diretor Sul')).toMatchObject({ suas: 2 });
    expect(d.calor).toHaveLength(7);
  });

  it('comportamento (admin): registra login, busca e visita, e soma no funil e no mapa', async () => {
    const antes = (await como(admin.token)('/admin/comportamento?dias=7')).body.data;
    await api().post('/api/v1/auth/login').send({ email: ana.email, senha: SENHA });
    await api().get('/api/v1/publico/espacos').query({ regiao: 'Plano Diretor Sul' });
    await api().get(`/api/v1/publico/espacos/${espaco.id}`);

    const d = (await como(admin.token)('/admin/comportamento?dias=7')).body.data;
    expect(d.totais.logins - antes.totais.logins).toBe(1);
    expect(d.totais.buscas - antes.totais.buscas).toBe(1);
    expect(d.totais.visitas - antes.totais.visitas).toBe(1);
    expect(d.serie).toHaveLength(7);
    expect(d.regioes.find((g) => g.regiao === 'plano diretor sul').buscas).toBeGreaterThanOrEqual(1);
    expect(d.espacos.find((x) => x.id === espaco.id)).toMatchObject({ latitude: -10.18, visitas: expect.any(Number) });
    expect((await como(e.gestor.token)('/admin/comportamento')).status).toBe(403);
  });
});
