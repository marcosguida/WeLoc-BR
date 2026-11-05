import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { consumirToken, emitirToken } from '../../lib/tokens.js';
import { enviarEmail } from '../../lib/email.js';
import { criarRotas } from '../../lib/rota.js';
import { email, senha, token } from '../../lib/campos.js';
import { gerarHash } from './conta.js';

export async function esqueciSenha({ email }) {
  const usuario = await prisma.usuario.findFirst({ where: { email, excluido_em: null }, select: { id: true, nome: true, email: true } });
  if (!usuario) return;
  const token = await emitirToken(prisma, 'redefinicao_senha', { usuario_id: usuario.id });
  await enviarEmail('redefinicao_senha', usuario.email, { nome: usuario.nome, token });
}

export const redefinirSenha = async ({ token, nova_senha }) => {
  const senha_hash = await gerarHash(nova_senha);
  await prisma.$transaction(async (tx) => {
    const { usuario_id } = await consumirToken(tx, 'redefinicao_senha', token);
    await tx.usuario.update({ where: { id: usuario_id }, data: { senha_hash, tentativas_login: 0, bloqueado_ate: null } });
  });
};

const s = {
  esqueciSenha: z.strictObject({ email }),
  redefinirSenha: z.strictObject({ token, nova_senha: senha }),
};

const r = criarRotas('/auth', 'Autenticação');

r.post('/esqueci-senha', { resumo: 'Envia link de redefinição (sempre responde sucesso)', corpo: s.esqueciSenha, status: 204 }, (req) => esqueciSenha(req.corpo));

r.post('/redefinir-senha', { resumo: 'Define nova senha pelo token do link', corpo: s.redefinirSenha, status: 204 }, (req) => redefinirSenha(req.corpo));

export default r;
