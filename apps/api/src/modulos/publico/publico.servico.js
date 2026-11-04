import { prisma } from '../../lib/prisma.js';
import { naoEncontrado } from '../../lib/erros.js';
import { meta, pular } from '../../lib/paginacao.js';
import { dateParaHora, horaParaDate, localParaUtc } from '../../lib/datas.js';
import dayjs from 'dayjs';
import { urlPublica } from '../../lib/storage.js';

/** RN09: ativo, com foto, horário e tarifa, de empresa aprovada com assinatura em dia. */
const publicavel = () => ({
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

/** Espaços com reserva ativa ou bloqueio que cruzam o período pedido. */
async function ocupados(inicio, fim) {
  const linhas = await prisma.$queryRaw`
    SELECT espaco_id FROM reserva
     WHERE status IN ('pre_reserva', 'aguardando_aprovacao', 'confirmada')
       AND (status <> 'pre_reserva' OR expira_em IS NULL OR expira_em > now())
       AND periodo_bloqueio && tstzrange(${inicio}::timestamptz, ${fim}::timestamptz)
    UNION
    SELECT espaco_id FROM bloqueio
     WHERE tstzrange(inicio, fim) && tstzrange(${inicio}::timestamptz, ${fim}::timestamptz)`;
  return linhas.map((l) => l.espaco_id);
}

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
