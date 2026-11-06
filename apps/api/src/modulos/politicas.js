import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { naoEncontrado } from '../lib/erros.js';
import { criarRotas } from '../lib/rota.js';
import { params } from '../lib/campos.js';

const faixas = z
  .array(
    z.strictObject({
      dias_antecedencia: z.number().int().min(0).max(365),
      percentual_reembolso: z.number().int().min(0).max(100),
    }),
  )
  .min(1)
  .max(10)
  .refine((f) => new Set(f.map((x) => x.dias_antecedencia)).size === f.length, 'Dias de antecedência repetidos')
  .transform((f) => f.toSorted((a, b) => b.dias_antecedencia - a.dias_antecedencia));

const entrada = { nome: z.string().trim().min(2).max(80), faixas, sinal_reembolsavel: z.boolean() };

const s = {
  criar: z.strictObject({ ...entrada, sinal_reembolsavel: entrada.sinal_reembolsavel.default(true) }),
  atualizar: z
    .strictObject({ nome: entrada.nome.optional(), faixas: faixas.optional(), sinal_reembolsavel: entrada.sinal_reembolsavel.optional() })
    .refine((o) => Object.keys(o).length > 0, 'Informe ao menos um campo'),
};

const campos = { id: true, nome: true, faixas: true, sinal_reembolsavel: true };

export const listar = (empresaId) => prisma.politica_cancelamento.findMany({ where: { empresa_id: empresaId }, select: campos, orderBy: { nome: 'asc' } });

export const criar = (empresaId, dados) => prisma.politica_cancelamento.create({ data: { ...dados, empresa_id: empresaId }, select: campos });

export async function atualizar(empresaId, id, dados) {
  const { count } = await prisma.politica_cancelamento.updateMany({ where: { id, empresa_id: empresaId }, data: dados });
  if (count === 0) throw naoEncontrado('Política');
  return prisma.politica_cancelamento.findUnique({ where: { id }, select: campos });
}

/** Espaços que usavam a política ficam sem política (onDelete: SetNull). */
export async function remover(empresaId, id) {
  const { count } = await prisma.politica_cancelamento.deleteMany({ where: { id, empresa_id: empresaId } });
  if (count === 0) throw naoEncontrado('Política');
}

const r = criarRotas('/politicas-cancelamento', 'Políticas de cancelamento');
const gestor = ['gestor'];

r.get('/', { resumo: 'Lista as políticas da empresa', perfis: gestor }, async (req) => ({ data: await listar(req.usuario.empresaId) }));

r.post('/', { resumo: 'Cria política (faixas de reembolso por dias de antecedência)', perfis: gestor, corpo: s.criar }, async (req) => ({
  data: await criar(req.usuario.empresaId, req.corpo),
}));

r.patch('/:id', { resumo: 'Altera política', perfis: gestor, params, corpo: s.atualizar }, async (req) => ({
  data: await atualizar(req.usuario.empresaId, req.parametros.id, req.corpo),
}));

r.delete('/:id', { resumo: 'Remove política', perfis: gestor, params, status: 204 }, (req) => remover(req.usuario.empresaId, req.parametros.id));

export default r;
