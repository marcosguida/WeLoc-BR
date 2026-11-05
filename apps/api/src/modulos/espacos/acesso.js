import { naoEncontrado } from '../../lib/erros.js';

/** Espaços que o usuário do painel enxerga. Atendente com lista vazia opera todos. */
export const filtroEspacos = (usuario) => ({
  empresa_id: usuario.empresaId,
  ...(usuario.perfil === 'atendente' && usuario.espacosPermitidos.length && { id: { in: usuario.espacosPermitidos } }),
});

/** 404 também para espaço de outra empresa: não revelamos que ele existe. */
export async function exigirEspaco(db, usuario, id) {
  // AND: um `id` espalhado no filtro apagaria o `id: { in: espacosPermitidos }` do atendente
  const espaco = await db.espaco.findFirst({ where: { AND: [filtroEspacos(usuario), { id }] }, select: { id: true, ativo: true } });
  if (!espaco) throw naoEncontrado('Espaço');
  return espaco;
}

export const travarEspaco = (tx, id) => tx.$queryRaw`SELECT id FROM espaco WHERE id = ${id}::uuid FOR UPDATE`;
