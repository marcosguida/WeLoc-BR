import { prisma } from '../../lib/prisma.js';
import { assinar } from '../../lib/jwt.js';
import { ErroApi, conflito } from '../../lib/erros.js';
import { TERMOS_VERSAO, enviarConfirmacao, gerarHash, verificarDisponibilidade } from '../auth/auth.servico.js';

const campos = {
  id: true, cnpj: true, razao_social: true, nome_fantasia: true, email: true, whatsapp: true,
  endereco: true, cep: true, status: true, aprovada_em: true,
};

/** RF01: empresa nasce pendente e quem cadastra vira o gestor principal. */
export async function cadastrar({ responsavel, aceite_termos: _aceite, ...empresa }) {
  if (await prisma.empresa.findUnique({ where: { cnpj: empresa.cnpj }, select: { id: true } })) {
    throw conflito('cnpj_em_uso', 'CNPJ já cadastrado');
  }
  await verificarDisponibilidade(prisma, responsavel);
  const senha_hash = await gerarHash(responsavel.senha);
  const agora = new Date();

  const { usuario, criada } = await prisma.$transaction(async (tx) => {
    const criada = await tx.empresa.create({ data: empresa, select: { id: true, nome_fantasia: true, status: true } });
    const usuario = await tx.usuario.create({
      data: {
        nome: responsavel.nome,
        cpf: responsavel.cpf,
        email: responsavel.email,
        telefone: responsavel.telefone,
        senha_hash,
        tipo: 'membro',
        termos_versao: TERMOS_VERSAO,
        termos_aceitos_em: agora,
        membro: { create: { empresa_id: criada.id, perfil: 'gestor' } },
      },
      select: { id: true, nome: true, email: true },
    });
    return { usuario, criada };
  });

  await enviarConfirmacao(prisma, usuario);
  return { empresa: criada, token: assinar(usuario.id), usuario: { id: usuario.id, nome: usuario.nome, tipo: 'membro', perfil: 'gestor' } };
}

export const obter = (empresaId) =>
  prisma.empresa.findUnique({
    where: { id: empresaId },
    select: {
      ...campos,
      assinatura: { select: { status: true, teste_ate: true, plano: { select: { nome: true, limite_espacos: true, limite_membros: true } } } },
    },
  });

export const atualizar = (empresaId, dados) => prisma.empresa.update({ where: { id: empresaId }, data: dados, select: campos });

/**
 * Dentro de uma transação: trava a linha da empresa (requisições concorrentes esperam aqui, então a
 * contagem que vem depois não estoura limites) e devolve os limites do plano. Exige empresa aprovada em dia.
 */
export async function travarEmpresaComPlano(tx, empresaId) {
  await tx.$queryRaw`SELECT id FROM empresa WHERE id = ${empresaId}::uuid FOR UPDATE`;
  const empresa = await tx.empresa.findUnique({
    where: { id: empresaId },
    select: { status: true, assinatura: { select: { status: true, teste_ate: true, plano: { select: { limite_espacos: true, limite_membros: true } } } } },
  });
  const a = empresa.assinatura;
  const emDia = a?.status === 'ativa' || (a?.status === 'em_teste' && a.teste_ate > new Date());
  if (empresa.status !== 'aprovada' || !emDia) {
    throw new ErroApi(403, 'empresa_nao_aprovada', 'A empresa precisa estar aprovada e com a assinatura em dia');
  }
  return empresa.assinatura.plano;
}
