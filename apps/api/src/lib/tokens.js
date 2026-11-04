import { createHash, randomBytes } from 'node:crypto';
import { invalido } from './erros.js';

const hash = (token) => createHash('sha256').update(token).digest('hex');

const VALIDADE_MS = {
  verificacao_email: 24 * 3600e3,
  redefinicao_senha: 3600e3,
  convite: 48 * 3600e3,
};

/** Cria o token, grava só o hash e devolve o valor em claro (vai apenas no e-mail). */
export async function emitirToken(db, tipo, campos) {
  const token = randomBytes(32).toString('base64url');
  await db.token.create({
    data: { tipo, token_hash: hash(token), expira_em: new Date(Date.now() + VALIDADE_MS[tipo]), ...campos },
  });
  return token;
}

/** Marca como usado de forma atômica: dois usos simultâneos não passam. */
export async function consumirToken(db, tipo, token) {
  const token_hash = hash(token);
  const { count } = await db.token.updateMany({
    where: { tipo, token_hash, usado_em: null, expira_em: { gt: new Date() } },
    data: { usado_em: new Date() },
  });
  if (count === 0) throw invalido('token_invalido', 'Link inválido ou expirado');
  return db.token.findUnique({ where: { token_hash } });
}
