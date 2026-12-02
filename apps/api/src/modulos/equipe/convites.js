import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { assinar } from '../../lib/autenticar.js';
import { ErroApi, conflito, invalido } from '../../lib/erros.js';
import { consumirToken, emitirToken } from '../../lib/tokens.js';
import { enviarEmail } from '../../lib/email.js';
import { criarRotas } from '../../lib/rota.js';
import { aceiteTermos, cpf, email, nome, senha, telefone, token } from '../../lib/campos.js';
import { TERMOS_VERSAO, gerarHash, verificarDisponibilidade } from '../auth/conta.js';
import { travarEmpresaComPlano } from '../empresas/empresa.js';

export const perfil = z.enum(['gestor', 'atendente']);

export const espacos = z.array(z.uuid()).max(100);

export const convitesPendentes = (empresaId) => ({ empresa_id: empresaId, tipo: 'convite', usado_em: null, expira_em: { gt: new Date() } });

export async function validarEspacos(db, empresaId, ids) {
  if (!ids?.length) return;
  const total = await db.espaco.count({ where: { empresa_id: empresaId, id: { in: ids } } });
  if (total !== new Set(ids).size) throw invalido('espaco_invalido', 'Há espaços que não pertencem à empresa');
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
  return { token: assinar(usuario.id, senha_hash), usuario: { ...usuario, tipo: 'membro' } };
}

const s = {
  convite: z.strictObject({ nome, email, perfil, espacos_permitidos: espacos.default([]) }),
  aceitar: z.strictObject({
    token,
    cpf,
    telefone,
    senha,
    aceite_termos: aceiteTermos,
  }),
};

const r = criarRotas('/equipe', 'Equipe');
const gestor = ['gestor'];

r.post('/convites', { resumo: 'Convida um membro por e-mail (vale 48 h; respeita o limite do plano)', perfis: gestor, corpo: s.convite }, async (req) => ({
  data: await convidar(req.usuario.empresaId, req.corpo),
}));

r.post('/convites/aceitar', { resumo: 'Aceita o convite e cria a conta do membro', corpo: s.aceitar }, async (req) => ({ data: await aceitar(req.corpo) }));

export default r;
