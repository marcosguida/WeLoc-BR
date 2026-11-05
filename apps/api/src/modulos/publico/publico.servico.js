import dayjs from 'dayjs';
import { Prisma, prisma } from '../../lib/prisma.js';
import { naoEncontrado } from '../../lib/erros.js';
import { meta, pular } from '../../lib/paginacao.js';
import { FUSO, dateParaHora, horaLocal, horaParaDate, localParaUtc } from '../../lib/datas.js';
import { urlPublica } from '../../lib/storage.js';

/** RN09: ativo, com foto, horário e tarifa, de empresa aprovada com assinatura em dia. */
export const publicavel = () => ({
  ativo: true,
  categoria: { ativo: true },
  fotos: { some: {} },
  horarios: { some: {} },
  tarifas: { some: {} },
  empresa: {
    status: 'aprovada',
    assinatura: { OR: [{ status: 'ativa' }, { status: 'em_teste', teste_ate: { gt: new Date() } }] },
  },
});

/** RN01/RN02: reserva (alias r) que ocupa o horário; pré-reserva e aprovação pendente só até expirar. */
const RESERVA_ATIVA = Prisma.sql`r.status IN ('pre_reserva', 'aguardando_aprovacao', 'confirmada', 'em_uso')
  AND (r.status IN ('confirmada', 'em_uso') OR r.expira_em > now())`;

// Uma reserva nova [s, e) bloqueia [s, e + preparo); para não invadir a reserva r, e + preparo <= início de r.
// Por isso r ocupa, para quem vai reservar, de (início - preparo) até o fim do bloqueio dela.
const OCUPACAO_RESERVA = (preparo) =>
  Prisma.sql`tstzrange(lower(r.periodo_bloqueio) - make_interval(mins => ${preparo}::int), upper(r.periodo_bloqueio))`;

/** Intervalos que cruzam [de, ate) e onde nenhuma reserva nova do espaço pode estar: reservas ativas e bloqueios. */
export const ocupacao = (db, espacoId, preparo, de, ate) => db.$queryRaw`
  SELECT lower(${OCUPACAO_RESERVA(preparo)}) AS inicio, upper(r.periodo_bloqueio) AS fim FROM reserva r
   WHERE r.espaco_id = ${espacoId}::uuid AND ${RESERVA_ATIVA}
     AND ${OCUPACAO_RESERVA(preparo)} && tstzrange(${de}::timestamptz, ${ate}::timestamptz)
  UNION ALL
  SELECT inicio, fim FROM bloqueio
   WHERE espaco_id = ${espacoId}::uuid AND tstzrange(inicio, fim) && tstzrange(${de}::timestamptz, ${ate}::timestamptz)`;

/** Espaços com reserva ativa ou bloqueio que cruzam o período pedido (busca da vitrine). */
async function ocupados(inicio, fim) {
  const linhas = await prisma.$queryRaw`
    SELECT r.espaco_id FROM reserva r JOIN espaco e ON e.id = r.espaco_id
     WHERE ${RESERVA_ATIVA} AND ${OCUPACAO_RESERVA(Prisma.raw('e.intervalo_preparo'))} && tstzrange(${inicio}::timestamptz, ${fim}::timestamptz)
    UNION
    SELECT espaco_id FROM bloqueio
     WHERE tstzrange(inicio, fim) && tstzrange(${inicio}::timestamptz, ${fim}::timestamptz)`;
  return linhas.map((l) => l.espaco_id);
}

const MEIA_HORA = 30 * 60e3;

/** Janelas livres por dia, em horário de Palmas: funcionamento menos antecedência, reservas (com preparo) e bloqueios. */
export async function livres(espaco, de, ate) {
  const agora = Date.now();
  const primeiro = Math.ceil((agora + espaco.antecedencia_min * 36e5) / MEIA_HORA) * MEIA_HORA;
  const ultimo = agora + espaco.antecedencia_max * 864e5;

  const dias = [];
  for (let d = dayjs.tz(de, FUSO); d.format('YYYY-MM-DD') <= ate; d = d.add(1, 'day')) dias.push(d);
  const ocupado = (await ocupacao(prisma, espaco.id, espaco.intervalo_preparo, dias[0].toDate(), dias.at(-1).add(1, 'day').toDate()))
    .map((o) => [o.inicio.getTime(), o.fim.getTime()]);

  return dias.map((d) => {
    const data = d.format('YYYY-MM-DD');
    let janelas = espaco.horarios
      .filter((h) => h.dia_semana === d.day())
      .map((h) => [Math.max(localParaUtc(data, dateParaHora(h.abre)).getTime(), primeiro), localParaUtc(data, dateParaHora(h.fecha)).getTime()]);
    for (const [oi, of] of ocupado) {
      janelas = janelas.flatMap(([a, b]) => (of <= a || oi >= b ? [[a, b]] : [[a, oi], [of, b]].filter(([x, y]) => x < y)));
    }
    return {
      data,
      livres: janelas
        .filter(([a, b]) => b - a >= espaco.duracao_minima * 60e3 && a <= ultimo)
        .map(([a, b]) => ({ inicio: horaLocal(a), fim: horaLocal(b) })),
    };
  });
}

/** Espaço da vitrine com o que o motor de reservas precisa; 404 se não estiver publicável. */
export async function espacoParaReserva(id) {
  const espaco = await prisma.espaco.findFirst({
    where: { ...publicavel(), id },
    select: {
      id: true, nome: true, capacidade: true, exige_aprovacao: true, duracao_minima: true, intervalo_preparo: true,
      antecedencia_min: true, antecedencia_max: true, sinal_percentual: true, taxa_limpeza_centavos: true,
      horarios: { select: { dia_semana: true, abre: true, fecha: true } },
      tarifas: { select: { modalidade: true, dia_semana: true, inicio: true, fim: true, valor_centavos: true } },
      politica: { select: { nome: true, faixas: true, sinal_reembolsavel: true } },
    },
  });
  if (!espaco) throw naoEncontrado('Espaço');
  return espaco;
}

export const horarios = async (id, { de, ate }) => livres(await espacoParaReserva(id), de, ate);

export const categorias = () =>
  prisma.categoria.findMany({ where: { ativo: true }, select: { id: true, nome: true, icone: true }, orderBy: { nome: 'asc' } });

export async function listar({ categoria_id, regiao, capacidade, preco_max, comodidades, data, inicio, fim, ...pag }) {
  const where = {
    ...publicavel(),
    ...(categoria_id && { categoria_id }),
    ...(regiao && { regiao: { equals: regiao, mode: 'insensitive' } }),
    ...(capacidade && { capacidade: { gte: capacidade } }),
    ...(comodidades?.length && { comodidades: { hasEvery: comodidades } }),
  };
  if (preco_max) where.tarifas = { some: { valor_centavos: { lte: preco_max } } };
  if (data) {
    // aberto no período pedido e sem reserva ativa nem bloqueio
    where.horarios = { some: { dia_semana: dayjs(data).day(), abre: { lte: horaParaDate(inicio) }, fecha: { gte: horaParaDate(fim) } } };
    where.id = { notIn: await ocupados(localParaUtc(data, inicio), localParaUtc(data, fim)) };
  }

  const [espacos, total] = await Promise.all([
    prisma.espaco.findMany({
      where,
      select: {
        id: true, nome: true, regiao: true, capacidade: true, latitude: true, longitude: true,
        categoria: { select: { nome: true } },
        fotos: { select: { caminho: true }, orderBy: { ordem: 'asc' }, take: 1 },
        tarifas: { select: { valor_centavos: true, modalidade: true }, orderBy: { valor_centavos: 'asc' }, take: 1 },
      },
      orderBy: { nome: 'asc' },
      ...pular(pag),
    }),
    prisma.espaco.count({ where }),
  ]);

  const data_ = espacos.map(({ fotos, tarifas, categoria, ...e }) => ({
    ...e,
    categoria: categoria.nome,
    foto: urlPublica(fotos[0].caminho),
    preco_a_partir_centavos: tarifas[0].valor_centavos,
    modalidade_preco: tarifas[0].modalidade,
  }));
  return { data: data_, meta: meta(pag, total) };
}

export async function obter(id) {
  const e = await prisma.espaco.findFirst({
    where: { ...publicavel(), id },
    select: {
      id: true, nome: true, descricao: true, capacidade: true, endereco: true, regiao: true, latitude: true, longitude: true,
      comodidades: true, regras: true, exige_aprovacao: true, duracao_minima: true, antecedencia_min: true, antecedencia_max: true,
      sinal_percentual: true, taxa_limpeza_centavos: true,
      categoria: { select: { nome: true } },
      empresa: { select: { nome_fantasia: true, whatsapp: true } },
      politica: { select: { nome: true, faixas: true, sinal_reembolsavel: true } },
      fotos: { select: { caminho: true }, orderBy: { ordem: 'asc' } },
      horarios: { select: { dia_semana: true, abre: true, fecha: true }, orderBy: [{ dia_semana: 'asc' }, { abre: 'asc' }] },
      tarifas: { select: { modalidade: true, dia_semana: true, inicio: true, fim: true, valor_centavos: true }, orderBy: [{ dia_semana: 'asc' }, { inicio: 'asc' }] },
    },
  });
  if (!e) throw naoEncontrado('Espaço');
  const notas = await prisma.avaliacao.aggregate({ where: { espaco_id: id, oculta: false }, _avg: { nota: true }, _count: true });

  return {
    ...e,
    categoria: e.categoria.nome,
    fotos: e.fotos.map((f) => urlPublica(f.caminho)),
    horarios: e.horarios.map((h) => ({ ...h, abre: dateParaHora(h.abre), fecha: dateParaHora(h.fecha) })),
    tarifas: e.tarifas.map((t) => ({ ...t, inicio: dateParaHora(t.inicio), fim: dateParaHora(t.fim) })),
    avaliacoes: { media: notas._avg.nota, total: notas._count },
  };
}
