import { prisma } from '../../lib/prisma.js';
import { invalido, naoEncontrado } from '../../lib/erros.js';
import { meta, pular } from '../../lib/paginacao.js';
import { enviarEmail } from '../../lib/email.js';

const DIAS_TESTE = 14;

const campos = {
  id: true, cnpj: true, razao_social: true, nome_fantasia: true, status: true, aprovada_em: true,
  status_alterado_em: true, criado_em: true,
  assinatura: { select: { status: true, teste_ate: true, plano: { select: { nome: true } } } },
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
    select: { id: true, email: true, nome_fantasia: true, aprovada_em: true, assinatura: { select: { id: true } } },
  });
  if (!empresa) throw naoEncontrado('Empresa');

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

  const atualizada = await prisma.empresa.update({
    where: { id },
    data: {
      ...registro,
      aprovada_em: empresa.aprovada_em ?? agora,
      ...(!empresa.assinatura && {
        assinatura: { create: { plano_id, status: 'em_teste', teste_ate: new Date(agora.getTime() + DIAS_TESTE * 864e5) } },
      }),
    },
    select: campos,
  });
  if (!empresa.aprovada_em) await enviarEmail('empresa_aprovada', empresa.email, { empresa: empresa.nome_fantasia });
  return atualizada;
}
