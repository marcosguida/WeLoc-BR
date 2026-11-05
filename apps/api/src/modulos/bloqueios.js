import { z } from 'zod';
import { paginacao, meta, pular } from '../lib/paginacao.js';
import { prisma } from '../lib/prisma.js';
import { invalido, naoEncontrado } from '../lib/erros.js';
import { criarRotas } from '../lib/rota.js';
import { params } from '../lib/campos.js';
import { exigirEspaco, filtroEspacos } from './espacos/acesso.js';

const instante = z.iso.datetime({ offset: true }).transform((s) => new Date(s));

const entrada = { espaco_id: z.uuid(), inicio: instante, fim: instante, motivo: z.string().trim().max(200).nullable().default(null) };

const s = {
  listar: z.strictObject({ espaco_id: z.uuid().optional(), de: instante.optional(), ate: instante.optional(), ...paginacao }),
  criar: z.strictObject(entrada).refine((b) => b.inicio < b.fim, 'inicio deve ser antes de fim'),
  atualizar: z
    .strictObject({ inicio: entrada.inicio.optional(), fim: entrada.fim.optional(), motivo: entrada.motivo.optional() })
    .refine((o) => Object.keys(o).length > 0, 'Informe ao menos um campo'),
};

const campos = { id: true, espaco_id: true, inicio: true, fim: true, motivo: true, criado_em: true };

const doUsuario = (usuario, id) => ({ id, espaco: filtroEspacos(usuario) });

export async function listar(usuario, { espaco_id, de, ate, ...pag }) {
  const where = {
    espaco: filtroEspacos(usuario),
    ...(espaco_id && { espaco_id }),
    ...(ate && { inicio: { lt: ate } }),
    ...(de && { fim: { gt: de } }),
  };
  const [data, total] = await Promise.all([
    prisma.bloqueio.findMany({ where, select: campos, orderBy: { inicio: 'asc' }, ...pular(pag) }),
    prisma.bloqueio.count({ where }),
  ]);
  return { data, meta: meta(pag, total) };
}

export async function criar(usuario, dados) {
  await exigirEspaco(prisma, usuario, dados.espaco_id);
  return prisma.bloqueio.create({ data: { ...dados, criado_por: usuario.id }, select: campos });
}

export async function atualizar(usuario, id, dados) {
  const atual = await prisma.bloqueio.findFirst({ where: doUsuario(usuario, id), select: { inicio: true, fim: true } });
  if (!atual) throw naoEncontrado('Bloqueio');
  if ((dados.inicio ?? atual.inicio) >= (dados.fim ?? atual.fim)) throw invalido('periodo_invalido', 'inicio deve ser antes de fim');
  return prisma.bloqueio.update({ where: { id }, data: dados, select: campos });
}

export async function remover(usuario, id) {
  const { count } = await prisma.bloqueio.deleteMany({ where: doUsuario(usuario, id) });
  if (count === 0) throw naoEncontrado('Bloqueio');
}

const r = criarRotas('/bloqueios', 'Bloqueios');
const painel = ['gestor', 'atendente'];

r.get('/', { resumo: 'Lista bloqueios (filtros: espaço e período)', perfis: painel, query: s.listar }, (req) => listar(req.usuario, req.consulta));

r.post('/', { resumo: 'Bloqueia um período do espaço', perfis: painel, corpo: s.criar }, async (req) => ({ data: await criar(req.usuario, req.corpo) }));

r.patch('/:id', { resumo: 'Altera um bloqueio', perfis: painel, params, corpo: s.atualizar }, async (req) => ({
  data: await atualizar(req.usuario, req.parametros.id, req.corpo),
}));

r.delete('/:id', { resumo: 'Remove um bloqueio', perfis: painel, params, status: 204 }, (req) => remover(req.usuario, req.parametros.id));

export default r;
