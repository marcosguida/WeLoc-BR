import { prisma } from '../lib/prisma.js';
import { verificar } from '../lib/jwt.js';
import { ErroApi, proibido } from '../lib/erros.js';

const naoAutenticado = () => new ErroApi(401, 'nao_autenticado', 'Sessão inválida ou expirada');

/**
 * Valida o Bearer e carrega do banco o usuário e o vínculo com a empresa.
 * O empresaId do painel vem sempre daqui, nunca do corpo ou da URL.
 */
export async function autenticar(req, _res, next) {
  const [tipo, token] = (req.headers.authorization ?? '').split(' ');
  if (tipo !== 'Bearer' || !token) throw naoAutenticado();

  let sub;
  try {
    ({ sub } = verificar(token));
  } catch {
    throw naoAutenticado();
  }

  const usuario = await prisma.usuario.findUnique({
    where: { id: sub },
    select: { id: true, tipo: true, excluido_em: true, membro: { select: { empresa_id: true, perfil: true, espacos_permitidos: true } } },
  });
  if (!usuario || usuario.excluido_em) throw naoAutenticado();

  req.usuario = {
    id: usuario.id,
    tipo: usuario.tipo,
    perfil: usuario.tipo === 'membro' ? usuario.membro?.perfil : usuario.tipo,
    empresaId: usuario.membro?.empresa_id,
    espacosPermitidos: usuario.membro?.espacos_permitidos ?? [],
  };
  next();
}

export const exigirPerfil = (...perfis) => (req, _res, next) => {
  if (!perfis.includes(req.usuario.perfil)) throw proibido('Seu perfil não tem acesso a este recurso');
  next();
};
