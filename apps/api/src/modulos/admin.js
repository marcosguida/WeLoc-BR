import { z } from 'zod';
import { paginacao, meta, pular } from '../lib/paginacao.js';
import { prisma } from '../lib/prisma.js';
import { invalido, naoEncontrado } from '../lib/erros.js';
import { enviarEmail } from '../lib/email.js';
import { criarRotas } from '../lib/rota.js';
import { params } from '../lib/campos.js';

const s = {
  listar: z.strictObject({
    status: z.enum(['pendente', 'aprovada', 'suspensa', 'encerrada']).optional(),
    ...paginacao,
  }),
  baixa: z.strictObject({ status: z.literal('paga') }),
  alterarStatus: z.discriminatedUnion('status', [
    // plano_id é obrigatório na primeira aprovação; numa reativação a assinatura existente é mantida
    // plano_id: obrigatório na primeira aprovação; depois, troca o plano da assinatura
    z.strictObject({ status: z.literal('aprovada'), plano_id: z.uuid().optional() }),
    z.strictObject({ status: z.literal('suspensa') }),
  ]),
};

const DIAS_TESTE = 14;

const campos = {
  id: true, cnpj: true, razao_social: true, nome_fantasia: true, status: true, aprovada_em: true,
  status_alterado_em: true, criado_em: true,
  assinatura: {
    select: {
      status: true, teste_ate: true, cancela_em: true, plano: { select: { nome: true } },
      faturas: { where: { status: 'aberta' }, orderBy: { vencimento: 'asc' }, take: 1, select: { id: true, valor_centavos: true, vencimento: true } },
    },
  },
};

export async function listar({ status, ...pag }) {
  const where = status ? { status } : {};
  const [data, total] = await Promise.all([
    prisma.empresa.findMany({ where, select: campos, orderBy: { criado_em: 'desc' }, ...pular(pag) }),
    prisma.empresa.count({ where }),
  ]);
  return { data, meta: meta(pag, total) };
}

export async function alterarStatus(adminId, id, { status, plano_id }) {
  const empresa = await prisma.empresa.findUnique({
    where: { id },
    select: { id: true, email: true, nome_fantasia: true, status: true, aprovada_em: true, assinatura: { select: { id: true } } },
  });
  if (!empresa) throw naoEncontrado('Empresa');
  if (empresa.status === 'encerrada') throw invalido('empresa_encerrada', 'A conta desta empresa foi encerrada pelo gestor');

  const agora = new Date();
  const registro = { status, status_alterado_por: adminId, status_alterado_em: agora };

  if (status === 'suspensa') {
    return prisma.empresa.update({ where: { id }, data: registro, select: campos });
  }

  if (!empresa.assinatura) {
    if (!plano_id) throw invalido('plano_obrigatorio', 'Informe o plano para a primeira aprovação');
    const plano = await prisma.plano.findFirst({ where: { id: plano_id, ativo: true }, select: { id: true } });
    if (!plano) throw invalido('plano_invalido', 'Plano inexistente ou inativo');
  }

  // com assinatura existente, plano_id troca o plano (pedido de upgrade); as próximas faturas saem com o preço novo
  if (empresa.assinatura && plano_id && !(await prisma.plano.findFirst({ where: { id: plano_id, ativo: true }, select: { id: true } }))) {
    throw invalido('plano_invalido', 'Plano inexistente ou inativo');
  }
  const atualizada = await prisma.empresa.update({
    where: { id },
    data: {
      ...registro,
      aprovada_em: empresa.aprovada_em ?? agora,
      assinatura: !empresa.assinatura
        ? { create: { plano_id, status: 'em_teste', teste_ate: new Date(agora.getTime() + DIAS_TESTE * 864e5) } }
        : plano_id ? { update: { plano_id } } : undefined,
    },
    select: campos,
  });
  if (!empresa.aprovada_em) await enviarEmail('empresa_aprovada', empresa.email, { empresa: empresa.nome_fantasia });
  return atualizada;
}

/** Planos ativos, para o admin escolher na primeira aprovação. */
export const planos = () =>
  prisma.plano.findMany({
    where: { ativo: true },
    select: { id: true, nome: true, preco_mensal_centavos: true, limite_espacos: true, limite_membros: true },
    orderBy: { preco_mensal_centavos: 'asc' },
  });

/** Baixa manual de fatura (até o gateway da #11 confirmar sozinho): ativa a assinatura até o fim do período pago. */
export async function darBaixa(id) {
  const f = await prisma.fatura_assinatura.findUnique({ where: { id }, select: { status: true, assinatura_id: true, periodo_fim: true } });
  if (!f) throw naoEncontrado('Fatura');
  if (f.status !== 'aberta') throw invalido('fatura_fechada', 'Só fatura em aberto recebe baixa');
  const [fatura] = await prisma.$transaction([
    prisma.fatura_assinatura.update({ where: { id }, data: { status: 'paga', pago_em: new Date() }, select: { id: true, status: true, pago_em: true } }),
    prisma.assinatura_empresa.update({ where: { id: f.assinatura_id }, data: { status: 'ativa', proximo_vencimento: f.periodo_fim } }),
  ]);
  return fatura;
}

const r = criarRotas('/admin', 'Administração');

r.patch('/faturas/:id', { resumo: 'Registra o pagamento de uma fatura de assinatura (baixa manual)', perfis: ['admin'], params, corpo: s.baixa }, async (req) => ({
  data: await darBaixa(req.parametros.id),
}));

r.get('/planos', { resumo: 'Planos ativos (para a aprovação de empresas)', perfis: ['admin'] }, async () => ({ data: await planos() }));

r.get('/empresas', { resumo: 'Lista empresas (filtro por status)', perfis: ['admin'], query: s.listar }, (req) => listar(req.consulta));

r.patch('/empresas/:id', { resumo: 'Aprova (cria teste de 14 dias) ou suspende uma empresa', perfis: ['admin'], params, corpo: s.alterarStatus }, async (req) => ({
  data: await alterarStatus(req.usuario.id, req.parametros.id, req.corpo),
}));

export default r;
