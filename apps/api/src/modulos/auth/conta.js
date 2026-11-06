import bcrypt from 'bcryptjs';
import { conflito } from '../../lib/erros.js';
import { emitirToken } from '../../lib/tokens.js';
import { enviarEmail } from '../../lib/email.js';

export const TERMOS_VERSAO = '2026-11';

export const gerarHash = (s) => bcrypt.hash(s, 10);

/** Garante e-mail e CPF livres antes de criar qualquer usuário. */
export async function verificarDisponibilidade(db, { email, cpf }) {
  const existente = await db.usuario.findFirst({ where: { OR: [{ email }, { cpf }] }, select: { email: true } });
  if (existente) throw existente.email === email ? conflito('email_em_uso', 'E-mail já cadastrado') : conflito('cpf_em_uso', 'CPF já cadastrado');
}

export async function enviarConfirmacao(db, usuario) {
  const token = await emitirToken(db, 'verificacao_email', { usuario_id: usuario.id });
  await enviarEmail('confirmacao_cadastro', usuario.email, { nome: usuario.nome, token });
}
