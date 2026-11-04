import { prisma } from '../../lib/prisma.js';
import { assinar } from '../../lib/jwt.js';
import { ErroApi, conflito, invalido, naoEncontrado } from '../../lib/erros.js';
import { consumirToken, emitirToken } from '../../lib/tokens.js';
import { enviarEmail } from '../../lib/email.js';
import { TERMOS_VERSAO, gerarHash, verificarDisponibilidade } from '../auth/auth.servico.js';
import { travarEmpresaComPlano } from '../empresas/empresas.servico.js';

const convitesPendentes = (empresaId) => ({ empresa_id: empresaId, tipo: 'convite', usado_em: null, expira_em: { gt: new Date() } });

async function validarEspacos(db, empresaId, ids) {
  if (!ids?.length) return;
  const total = await db.espaco.count({ where: { empresa_id: empresaId, id: { in: ids } } });
  if (total !== new Set(ids).size) throw invalido('espaco_invalido', 'Há espaços que não pertencem à empresa');
}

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

export async function convidar(empresaId, { nome, email, perfil, espacos_permitidos }) {
  const { token, empresa, expira_em } = await prisma.$transaction(async (tx) => {
    const plano = await travarEmpresaComPlano(tx, empresaId);
    if (await tx.usuario.findUnique({ where: { email }, select: { id: true } })) throw conflito('email_em_uso', 'E-mail já cadastrado na plataforma');
    await validarEspacos(tx, empresaId, espacos_permitidos);
    // um novo convite para o mesmo e-mail substitui o anterior
    await tx.token.deleteMany({ where: { ...convitesPendentes(empresaId), email } });

    if (plano.limite_membros !== null) {
      const [membros, convites] = await Promise.all([
        tx.membro_empresa.count({ where: { empresa_id: empresaId } }),
        tx.token.count({ where: convitesPendentes(empresaId) }),
      ]);
      if (membros + convites >= plano.limite_membros) throw new ErroApi(403, 'limite_plano', 'Limite de membros do plano atingido');
    }

    const token = await emitirToken(tx, 'convite', { empresa_id: empresaId, email, dados: { nome, perfil, espacos_permitidos } });
    const empresa = await tx.empresa.findUnique({ where: { id: empresaId }, select: { nome_fantasia: true } });
    return { token, empresa, expira_em: new Date(Date.now() + 48 * 3600e3) };
  });

  await enviarEmail('convite_equipe', email, { nome, empresa: empresa.nome_fantasia, perfil, token });
  return { email, perfil, expira_em };
}

export async function aceitar({ token, cpf, telefone, senha }) {
  const senha_hash = await gerarHash(senha);
  const usuario = await prisma.$transaction(async (tx) => {
    const convite = await consumirToken(tx, 'convite', token);
    const { nome, perfil, espacos_permitidos } = convite.dados;
    await verificarDisponibilidade(tx, { email: convite.email, cpf });
    const agora = new Date();
    return tx.usuario.create({
      data: {
        nome,
        cpf,
        email: convite.email,
        telefone,
        senha_hash,
        tipo: 'membro',
        termos_versao: TERMOS_VERSAO,
        termos_aceitos_em: agora,
        email_verificado_em: agora, // chegou pelo link enviado ao e-mail
        membro: { create: { empresa_id: convite.empresa_id, perfil, espacos_permitidos } },
      },
      select: { id: true, nome: true },
    });
  });
  return { token: assinar(usuario.id), usuario: { ...usuario, tipo: 'membro' } };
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
