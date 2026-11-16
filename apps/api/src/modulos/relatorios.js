import { z } from 'zod';
import dayjs from 'dayjs';
import { Prisma, prisma } from '../lib/prisma.js';
import { FUSO, agoraLocal, dateParaHora } from '../lib/datas.js';
import { calor, dias, porcento } from '../lib/estatistica.js';
import { criarRotas } from '../lib/rota.js';
import { STATUS } from './reservas/consulta.js';

const MAX_DIAS = 366;

const s = {
  periodo: z
    .strictObject({ de: z.iso.date().optional(), ate: z.iso.date().optional() })
    .refine((q) => !q.de || !q.ate || (q.de <= q.ate && dayjs(q.ate).diff(q.de, 'day') < MAX_DIAS), `Período de 1 a ${MAX_DIAS} dias, com de <= ate`),
};

const PAGAS = ['confirmada', 'em_uso', 'concluida', 'nao_compareceu'];
const PERDIDAS = ['cancelada', 'expirada'];
const ORIGENS = ['vitrine', 'painel', 'recorrencia'];
const MIN_EMPRESAS_REGIAO = 3; // abaixo disso o ticket médio da região identificaria o concorrente

const minutos = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
const soma = (lista, campo = 'valor_total_centavos') => lista.reduce((t, r) => t + r[campo], 0);
const horas = (lista) => lista.reduce((t, r) => t + (r.fim - r.inicio) / 36e5, 0);

/** Horas de funcionamento do espaço no período (horarios com abre/fecha em 'HH:mm'). */
const horasAbertas = (espaco, periodo) =>
  periodo.reduce((t, d) => t + espaco.horarios
    .filter((h) => h.dia_semana === new Date(`${d}T12:00:00Z`).getUTCDay())
    .reduce((s, h) => s + (minutos(h.fecha) - minutos(h.abre)) / 60, 0), 0);

/**
 * Indicadores do período a partir das reservas (início no período). Função pura: as consultas só buscam as linhas.
 * Receita = reservas pagas (confirmadas em diante). Comissão da plataforma só sobre as da vitrine.
 */
export function resumir({ reservas, espacos, comissaoPercentual, de, ate, visitas = {}, clientesAntigos = new Set() }) {
  const periodo = dias(de, ate);
  const pagas = reservas.filter((r) => PAGAS.includes(r.status));
  const receita = soma(pagas);
  const comissao = Math.round((soma(pagas.filter((r) => r.origem === 'vitrine')) * comissaoPercentual) / 100);
  const conta = (...st) => reservas.filter((r) => st.includes(r.status)).length;

  const porEspaco = espacos.map((e) => {
    const doEspaco = pagas.filter((r) => r.espaco_id === e.id);
    return { id: e.id, nome: e.nome, regiao: e.regiao, reservas: doEspaco.length, receita: soma(doEspaco), ocupacao: porcento(horas(doEspaco), horasAbertas(e, periodo)), visitas: visitas[e.id] ?? 0 };
  }).sort((a, b) => b.receita - a.receita);

  const porCliente = Object.values(Object.groupBy(pagas, (r) => r.cliente_id))
    .map((l) => ({ nome: l[0].cliente_nome, reservas: l.length, receita: soma(l) }))
    .sort((a, b) => b.receita - a.receita);
  const novos = new Set(pagas.filter((r) => !clientesAntigos.has(r.cliente_id)).map((r) => r.cliente_id)).size;
  const totalVisitas = Object.values(visitas).reduce((t, n) => t + n, 0);

  return {
    de, ate,
    indicadores: {
      reservas: pagas.length, receita, comissao, liquido: receita - comissao,
      ticket_medio: pagas.length ? Math.round(receita / pagas.length) : 0,
      ocupacao: porcento(horas(pagas), espacos.reduce((t, e) => t + horasAbertas(e, periodo), 0)),
      cancelamento: porcento(conta(...PERDIDAS), reservas.length),
      nao_comparecimento: porcento(conta('nao_compareceu'), pagas.length),
      descontos_fidelidade: soma(pagas, 'desconto_centavos'),
    },
    funil: { visitas: totalVisitas, pedidos: reservas.length, confirmadas: pagas.length, concluidas: conta('concluida'), perdidas: conta(...PERDIDAS), conversao: porcento(pagas.length, reservas.length) },
    meses: [...new Set(periodo.map((d) => d.slice(0, 7)))].map((mes) => {
      const doMes = pagas.filter((r) => r.mes === mes);
      return { mes, reservas: doMes.length, receita: soma(doMes) };
    }),
    espacos: porEspaco,
    origem: Object.fromEntries(ORIGENS.map((o) => [o, pagas.filter((r) => r.origem === o).length])),
    clientes: { unicos: porCliente.length, novos, recorrentes: porCliente.length - novos, principais: porCliente.slice(0, 5) },
    calor: calor(pagas.map((r) => ({ dia_semana: r.dia_semana, hora: r.hora, n: 1 }))),
  };
}

/** Relatório da empresa no período (padrão: últimos 30 dias), com o mercado por região para comparação. */
export async function relatorio(empresaId, { de = agoraLocal().subtract(29, 'day').format('YYYY-MM-DD'), ate = agoraLocal().format('YYYY-MM-DD') }) {
  const dia = Prisma.sql`(lower(r.periodo) AT TIME ZONE ${FUSO})::date`;
  const noPeriodo = Prisma.sql`${dia} BETWEEN ${de}::date AND ${ate}::date`;
  const [desde, fim] = [dayjs.tz(de, FUSO).toDate(), dayjs.tz(ate, FUSO).add(1, 'day').toDate()];
  const [reservas, espacos, assinatura, antigos, visitas, regioes] = await Promise.all([
    prisma.$queryRaw`
      SELECT ${STATUS} AS status, lower(r.periodo) AS inicio, upper(r.periodo) AS fim, r.valor_total_centavos, r.desconto_centavos,
             r.origem::text, r.espaco_id, r.cliente_id, u.nome AS cliente_nome, to_char(${dia}, 'YYYY-MM') AS mes,
             extract(dow FROM ${dia})::int AS dia_semana, extract(hour FROM lower(r.periodo) AT TIME ZONE ${FUSO})::int AS hora
        FROM reserva r JOIN espaco e ON e.id = r.espaco_id JOIN usuario u ON u.id = r.cliente_id
       WHERE e.empresa_id = ${empresaId}::uuid AND ${noPeriodo}`,
    prisma.espaco.findMany({ where: { empresa_id: empresaId }, select: { id: true, nome: true, regiao: true, horarios: { select: { dia_semana: true, abre: true, fecha: true } } } }),
    prisma.assinatura_empresa.findUnique({ where: { empresa_id: empresaId }, select: { plano: { select: { comissao_percentual: true } } } }),
    prisma.$queryRaw`SELECT DISTINCT r.cliente_id FROM reserva r JOIN espaco e ON e.id = r.espaco_id WHERE e.empresa_id = ${empresaId}::uuid AND ${dia} < ${de}::date`,
    prisma.$queryRaw`
      SELECT v.espaco_id, count(*)::int AS n FROM evento_uso v JOIN espaco e ON e.id = v.espaco_id
       WHERE e.empresa_id = ${empresaId}::uuid AND v.tipo = 'visita_espaco' AND v.criado_em >= ${desde} AND v.criado_em < ${fim} GROUP BY 1`,
    prisma.$queryRaw`
      SELECT e.regiao, count(DISTINCT e.id)::int AS espacos, count(DISTINCT e.empresa_id)::int AS empresas, count(r.id)::int AS reservas,
             (count(r.id) FILTER (WHERE e.empresa_id = ${empresaId}::uuid))::int AS suas, coalesce(avg(r.valor_total_centavos), 0)::int AS ticket_medio,
             (SELECT count(*)::int FROM evento_uso b WHERE b.tipo = 'busca' AND lower(b.regiao) = lower(e.regiao) AND b.criado_em >= ${desde} AND b.criado_em < ${fim}) AS buscas
        FROM espaco e LEFT JOIN reserva r ON r.espaco_id = e.id AND ${STATUS} IN (${Prisma.join(PAGAS)}) AND ${noPeriodo}
       WHERE e.ativo GROUP BY e.regiao ORDER BY reservas DESC`,
  ]);
  return {
    ...resumir({
      reservas, de, ate,
      espacos: espacos.map((e) => ({ ...e, horarios: e.horarios.map((h) => ({ ...h, abre: dateParaHora(h.abre), fecha: dateParaHora(h.fecha) })) })),
      comissaoPercentual: Number(assinatura?.plano.comissao_percentual ?? 0),
      clientesAntigos: new Set(antigos.map((a) => a.cliente_id)),
      visitas: Object.fromEntries(visitas.map((v) => [v.espaco_id, v.n])),
    }),
    regioes: regioes.map(({ empresas, ...g }) => ({
      ...g, sua_participacao: porcento(g.suas, g.reservas), ticket_medio: empresas >= MIN_EMPRESAS_REGIAO ? g.ticket_medio : null,
    })),
  };
}

const r = criarRotas('/relatorios', 'Relatórios da empresa');

r.get('/', { resumo: 'Relatório do período: indicadores, financeiro, ocupação, clientes, origem e mercado por região', perfis: ['gestor'], query: s.periodo }, async (req) => ({
  data: await relatorio(req.usuario.empresaId, req.consulta),
}));

export default r;
