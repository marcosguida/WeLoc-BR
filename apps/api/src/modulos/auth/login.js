import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { prisma } from '../../lib/prisma.js';
import { assinar } from '../../lib/autenticar.js';
import { ErroApi } from '../../lib/erros.js';
import { criarRotas } from '../../lib/rota.js';
import { email } from '../../lib/campos.js';
import { registrar } from '../admin/comportamento.js';

const MAX_TENTATIVAS = 5;

const BLOQUEIO_MS = 15 * 60e3;

// Hash fixo para comparar quando o e-mail não existe: o tempo de resposta fica igual.
const HASH_FALSO = bcrypt.hashSync('senha-que-ninguem-usa', 10);

const credenciaisInvalidas = () =>
  new ErroApi(401, 'credenciais_invalidas', 'E-mail ou senha inválidos. Após 5 tentativas, o acesso fica bloqueado por 15 minutos.');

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
  await registrar({ tipo: 'login', usuario_id: usuario.id });
  return { token: assinar(usuario.id, usuario.senha_hash), usuario: { id: usuario.id, nome: usuario.nome, tipo: usuario.tipo } };
}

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

const s = {
  login: z.strictObject({ email, senha: z.string().min(1).max(200) }),
};

const r = criarRotas('/auth', 'Autenticação');

r.post('/login', { resumo: 'Login (bloqueia após 5 tentativas)', corpo: s.login, status: 200 }, async (req) => ({ data: await entrar(req.corpo) }));

r.get('/eu', { resumo: 'Usuário logado', perfis: [] }, async (req) => ({ data: await perfil(req.usuario) }));

export default r;
