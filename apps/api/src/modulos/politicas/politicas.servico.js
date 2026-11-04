import { prisma } from '../../lib/prisma.js';
import { naoEncontrado } from '../../lib/erros.js';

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
