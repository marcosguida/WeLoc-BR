import bcrypt from 'bcryptjs';
import { prisma } from '../../lib/prisma.js';
import { assinar } from '../../lib/jwt.js';
import { ErroApi, conflito } from '../../lib/erros.js';
import { emitirToken, consumirToken } from '../../lib/tokens.js';
import { enviarEmail } from '../../lib/email.js';

export const TERMOS_VERSAO = '2026-11';
const MAX_TENTATIVAS = 5;
const BLOQUEIO_MS = 15 * 60e3;
// Hash fixo para comparar quando o e-mail não existe: o tempo de resposta fica igual.
const HASH_FALSO = bcrypt.hashSync('senha-que-ninguem-usa', 10);

export const gerarHash = (s) => bcrypt.hash(s, 10);

const credenciaisInvalidas = () =>
  new ErroApi(401, 'credenciais_invalidas', 'E-mail ou senha inválidos. Após 5 tentativas, o acesso fica bloqueado por 15 minutos.');

/** Garante e-mail e CPF livres antes de criar qualquer usuário. */
export async function verificarDisponibilidade(db, { email, cpf }) {
  const existente = await db.usuario.findFirst({ where: { OR: [{ email }, { cpf }] }, select: { email: true } });
  if (existente) throw existente.email === email ? conflito('email_em_uso', 'E-mail já cadastrado') : conflito('cpf_em_uso', 'CPF já cadastrado');
}

export async function enviarConfirmacao(db, usuario) {
  const token = await emitirToken(db, 'verificacao_email', { usuario_id: usuario.id });
  await enviarEmail('confirmacao_cadastro', usuario.email, { nome: usuario.nome, token });
}

export async function cadastrar({ aceite_termos: _aceite, senha, whatsapp_optin, data_nascimento, ...dados }) {
  await verificarDisponibilidade(prisma, dados);
  const agora = new Date();
  const usuario = await prisma.usuario.create({
    data: {
      ...dados,
      data_nascimento: new Date(data_nascimento),
      senha_hash: await gerarHash(senha),
      tipo: 'cliente',
      whatsapp_optin,
      whatsapp_optin_em: whatsapp_optin ? agora : null,
      termos_versao: TERMOS_VERSAO,
      termos_aceitos_em: agora,
    },
    select: { id: true, nome: true, email: true },
  });
  await enviarConfirmacao(prisma, usuario);
  return { token: assinar(usuario.id), usuario: { id: usuario.id, nome: usuario.nome, tipo: 'cliente' } };
}

export async function entrar({ email, senha }) {
  const usuario = await prisma.usuario.findFirst({
    where: { email, excluido_em: null },
    select: { id: true, nome: true, tipo: true, senha_hash: true, bloqueado_ate: true },
  });
  const senhaOk = await bcrypt.compare(senha, usuario?.senha_hash ?? HASH_FALSO);
  if (!usuario) throw credenciaisInvalidas();
  if (usuario.bloqueado_ate > new Date()) throw credenciaisInvalidas();

  if (!senhaOk) {
    const { tentativas_login } = await prisma.usuario.update({
      where: { id: usuario.id },
      data: { tentativas_login: { increment: 1 } },
      select: { tentativas_login: true },
    });
    if (tentativas_login >= MAX_TENTATIVAS) {
      await prisma.usuario.update({
        where: { id: usuario.id },
        data: { tentativas_login: 0, bloqueado_ate: new Date(Date.now() + BLOQUEIO_MS) },
      });
    }
    throw credenciaisInvalidas();
  }

  await prisma.usuario.update({ where: { id: usuario.id }, data: { tentativas_login: 0, bloqueado_ate: null } });
  return { token: assinar(usuario.id), usuario: { id: usuario.id, nome: usuario.nome, tipo: usuario.tipo } };
}

export const verificarEmail = ({ token }) =>
  prisma.$transaction(async (tx) => {
    const { usuario_id } = await consumirToken(tx, 'verificacao_email', token);
    await tx.usuario.update({ where: { id: usuario_id }, data: { email_verificado_em: new Date() } });
  });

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

export async function perfil(usuarioLogado) {
  const u = await prisma.usuario.findUnique({
    where: { id: usuarioLogado.id },
    select: {
      id: true, nome: true, email: true, tipo: true, email_verificado_em: true, whatsapp_optin: true,
      membro: { select: { perfil: true, empresa: { select: { id: true, nome_fantasia: true, status: true } } } },
    },
  });
  return {
    id: u.id,
    nome: u.nome,
    email: u.email,
    tipo: u.tipo,
    perfil: usuarioLogado.perfil,
    email_verificado: Boolean(u.email_verificado_em),
    whatsapp_optin: u.whatsapp_optin,
    empresa: u.membro?.empresa ?? null,
  };
}
