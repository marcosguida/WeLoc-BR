import jwt from 'jsonwebtoken';
import { createHash } from 'node:crypto';
import { env } from './env.js';
import { prisma } from './prisma.js';
import { ErroApi, proibido } from './erros.js';

// Versão da senha dentro do token: trocar a senha (ou anonimizar a conta) derruba as sessões antigas.
const versao = (senhaHash) => createHash('sha256').update(senhaHash).digest('base64url').slice(0, 12);

export const assinar = (usuarioId, senhaHash) =>
  jwt.sign({ sv: versao(senhaHash) }, env.JWT_SEGREDO, { subject: usuarioId, expiresIn: '8h', algorithm: 'HS256' });

const naoAutenticado = () => new ErroApi(401, 'nao_autenticado', 'Sessão inválida ou expirada');

/**
 * Valida o Bearer e carrega do banco o usuário e o vínculo com a empresa.
 * O empresaId do painel vem sempre daqui, nunca do corpo ou da URL.
 */
export async function autenticar(req, _res, next) {
  const [tipo, token] = (req.headers.authorization ?? '').split(' ');
  if (tipo !== 'Bearer' || !token) throw naoAutenticado();

  let sub, sv;
  try {
    ({ sub, sv } = jwt.verify(token, env.JWT_SEGREDO, { algorithms: ['HS256'] }));
  } catch {
    throw naoAutenticado();
  }

  const usuario = await prisma.usuario.findUnique({
    where: { id: sub },
    select: { id: true, tipo: true, excluido_em: true, senha_hash: true, membro: { select: { empresa_id: true, perfil: true, espacos_permitidos: true } } },
  });
  if (!usuario || usuario.excluido_em || sv !== versao(usuario.senha_hash)) throw naoAutenticado();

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
