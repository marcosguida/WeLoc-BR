import { z } from 'zod';
import { idade } from '../../lib/datas.js';
import { prisma } from '../../lib/prisma.js';
import { assinar } from '../../lib/autenticar.js';
import { consumirToken } from '../../lib/tokens.js';
import { criarRotas } from '../../lib/rota.js';
import { aceiteTermos, cpf, email, nome, senha, telefone, token } from '../../lib/campos.js';
import { TERMOS_VERSAO, enviarConfirmacao, gerarHash, verificarDisponibilidade } from './conta.js';

export async function cadastrar({ aceite_termos: _aceite, senha, whatsapp_optin, data_nascimento, ...dados }) {
  await verificarDisponibilidade(prisma, dados);
  const agora = new Date();
  const senha_hash = await gerarHash(senha);
  const usuario = await prisma.usuario.create({
    data: {
      ...dados,
      data_nascimento: new Date(data_nascimento),
      senha_hash,
      tipo: 'cliente',
      whatsapp_optin,
      whatsapp_optin_em: whatsapp_optin ? agora : null,
      termos_versao: TERMOS_VERSAO,
      termos_aceitos_em: agora,
    },
    select: { id: true, nome: true, email: true },
  });
  await enviarConfirmacao(prisma, usuario);
  return { token: assinar(usuario.id, senha_hash), usuario: { id: usuario.id, nome: usuario.nome, tipo: 'cliente' } };
}

export const verificarEmail = ({ token }) =>
  prisma.$transaction(async (tx) => {
    const { usuario_id } = await consumirToken(tx, 'verificacao_email', token);
    await tx.usuario.update({ where: { id: usuario_id }, data: { email_verificado_em: new Date() } });
  });

const s = {
  cadastro: z.strictObject({
    nome,
    cpf,
    data_nascimento: z.iso.date().refine((d) => idade(d) >= 18, 'É preciso ter 18 anos ou mais'),
    email,
    telefone,
    senha,
    whatsapp_optin: z.boolean().default(false),
    aceite_termos: aceiteTermos,
  }),
  verificarEmail: z.strictObject({ token }),
};

const r = criarRotas('/auth', 'Autenticação');

r.post('/cadastro', { resumo: 'Cadastro de cliente pessoa física', corpo: s.cadastro }, async (req) => ({ data: await cadastrar(req.corpo) }));

r.post('/verificar-email', { resumo: 'Confirma o e-mail pelo token do link', corpo: s.verificarEmail, status: 204 }, (req) => verificarEmail(req.corpo));

export default r;
