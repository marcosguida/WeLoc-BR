import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { conflito, naoEncontrado } from '../../lib/erros.js';
import { criarRotas } from '../../lib/rota.js';
import { params } from '../../lib/campos.js';
import { convitesPendentes, espacos, perfil, validarEspacos } from './convites.js';

async function garantirOutroGestor(tx, empresaId, membroId) {
  const outros = await tx.membro_empresa.count({ where: { empresa_id: empresaId, perfil: 'gestor', id: { not: membroId } } });
  if (outros === 0) throw conflito('unico_gestor', 'A empresa precisa ter ao menos um gestor');
}

export async function listar(empresaId) {
  const [membros, convites] = await Promise.all([
    prisma.membro_empresa.findMany({
      where: { empresa_id: empresaId },
      select: { id: true, perfil: true, espacos_permitidos: true, usuario: { select: { nome: true, email: true } } },
      orderBy: { criado_em: 'asc' },
    }),
    prisma.token.findMany({ where: convitesPendentes(empresaId), select: { id: true, email: true, dados: true, expira_em: true } }),
  ]);
  return { membros, convites };
}

export async function atualizar(empresaId, id, dados) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM empresa WHERE id = ${empresaId}::uuid FOR UPDATE`;
    const membro = await tx.membro_empresa.findFirst({ where: { id, empresa_id: empresaId }, select: { perfil: true } });
    if (!membro) throw naoEncontrado('Membro');
    if (membro.perfil === 'gestor' && dados.perfil === 'atendente') await garantirOutroGestor(tx, empresaId, id);
    await validarEspacos(tx, empresaId, dados.espacos_permitidos);
    return tx.membro_empresa.update({ where: { id }, data: dados, select: { id: true, perfil: true, espacos_permitidos: true } });
  });
}

export async function remover(empresaId, id) {
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM empresa WHERE id = ${empresaId}::uuid FOR UPDATE`;
    const membro = await tx.membro_empresa.findFirst({ where: { id, empresa_id: empresaId }, select: { perfil: true } });
    if (!membro) throw naoEncontrado('Membro');
    if (membro.perfil === 'gestor') await garantirOutroGestor(tx, empresaId, id);
    await tx.membro_empresa.delete({ where: { id } });
  });
}

const s = {
  atualizar: z
    .strictObject({ perfil: perfil.optional(), espacos_permitidos: espacos.optional() })
    .refine((o) => Object.keys(o).length > 0, 'Informe ao menos um campo'),
};

const r = criarRotas('/equipe', 'Equipe');
const gestor = ['gestor'];

r.get('/', { resumo: 'Membros e convites pendentes', perfis: gestor }, async (req) => ({ data: await listar(req.usuario.empresaId) }));

r.patch('/:id', { resumo: 'Altera perfil ou espaços permitidos', perfis: gestor, params, corpo: s.atualizar }, async (req) => ({
  data: await atualizar(req.usuario.empresaId, req.parametros.id, req.corpo),
}));

r.delete('/:id', { resumo: 'Remove um membro (a empresa mantém ao menos um gestor)', perfis: gestor, params, status: 204 }, (req) =>
  remover(req.usuario.empresaId, req.parametros.id),
);

export default r;
