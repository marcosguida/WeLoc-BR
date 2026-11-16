import { z } from 'zod';
import dayjs from 'dayjs';
import { paginacao, meta, pular } from '../../lib/paginacao.js';
import { horaParaDate, localParaUtc } from '../../lib/datas.js';
import { prisma } from '../../lib/prisma.js';
import { urlPublica } from '../../lib/storage.js';
import { criarRotas } from '../../lib/rota.js';
import { hora } from '../../lib/campos.js';
import { ocupados } from '../reservas/ocupacao.js';
import { publicavel } from './publicavel.js';
import { registrar } from '../admin/comportamento.js';

export const categorias = () =>
  prisma.categoria.findMany({ where: { ativo: true }, select: { id: true, nome: true, icone: true }, orderBy: { nome: 'asc' } });

/** Empresas com ao menos um espaço na vitrine: a faixa "quem já usa" mostra só clientes reais. */
export const parceiros = () =>
  prisma.empresa.findMany({
    where: { espacos: { some: publicavel() } },
    select: { id: true, nome_fantasia: true, _count: { select: { espacos: { where: publicavel() } } } },
    orderBy: { nome_fantasia: 'asc' },
    take: 24,
  }).then((l) => l.map(({ _count, ...e }) => ({ ...e, espacos: _count.espacos })));

export async function listar({ q, categoria_id, regiao, capacidade, preco_max, comodidades, data, inicio, fim, ...pag }) {
  const where = {
    ...publicavel(),
    ...(q && { OR: [{ nome: { contains: q, mode: 'insensitive' } }, { regiao: { contains: q, mode: 'insensitive' } }] }),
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

const s = {
  listar: z
    .strictObject({
      q: z.string().trim().min(2).max(60).optional().meta({ description: 'trecho do nome ou da região' }),
      categoria_id: z.uuid().optional(),
      regiao: z.string().trim().min(2).max(60).optional(),
      capacidade: z.coerce.number().int().min(1).optional().meta({ description: 'número de pessoas' }),
      preco_max: z.coerce.number().int().min(1).optional().meta({ description: 'centavos' }),
      comodidades: z
        .string()
        .max(500)
        .transform((s) => s.split(',').map((c) => c.trim()).filter(Boolean))
        .optional()
        .meta({ description: 'separadas por vírgula; o espaço precisa ter todas' }),
      data: z.iso.date().optional().meta({ description: 'YYYY-MM-DD no fuso de Palmas' }),
      inicio: hora.optional(),
      fim: hora.optional(),
      ...paginacao,
    })
    .refine((q) => [q.data, q.inicio, q.fim].every((v) => v === undefined) || [q.data, q.inicio, q.fim].every((v) => v !== undefined), {
      message: 'Informe data, inicio e fim juntos',
    })
    .refine((q) => !q.inicio || q.inicio < q.fim, { message: 'inicio deve ser antes de fim' }),
};

const r = criarRotas('/publico', 'Vitrine pública');

r.get('/categorias', { resumo: 'Categorias de espaço' }, async () => ({ data: await categorias() }));

r.get('/parceiros', { resumo: 'Empresas com espaços publicados na vitrine' }, async () => ({ data: await parceiros() }));

r.get('/espacos', { resumo: 'Busca na vitrine (com data e horário, só espaços livres)', query: s.listar }, async (req) => {
  // só a página 1 conta como busca: paginar o mesmo resultado não é demanda nova
  if (req.consulta.pagina === 1) await registrar({ tipo: 'busca', regiao: req.consulta.regiao, categoria_id: req.consulta.categoria_id });
  return listar(req.consulta);
});

export default r;
