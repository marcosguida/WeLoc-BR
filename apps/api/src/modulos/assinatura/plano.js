import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { conflito, naoEncontrado } from '../../lib/erros.js';
import { criarRotas } from '../../lib/rota.js';
import { notificar } from '../notificacoes.js';
import { obter } from './resumo.js';

const s = {
  contratar: z.strictObject({ plano_id: z.uuid() }),
  cancelar: z.strictObject({ motivo: z.string().trim().max(500).optional() }),
};

/**
 * Contrata ou troca o plano na hora. O uso atual precisa caber no plano novo; faturas futuras passam ao preço novo.
 * Assinatura cancelada volta ativa e a cobrança recomeça hoje. Um cancelamento agendado é desfeito.
 */
export async function contratar(empresaId, { plano_id }) {
  const resultado = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM empresa WHERE id = ${empresaId}::uuid FOR UPDATE`;
    const [a, plano, espacos, membros] = await Promise.all([
      tx.assinatura_empresa.findUnique({ where: { empresa_id: empresaId }, select: { id: true, status: true, plano_id: true, cancela_em: true, empresa: { select: { nome_fantasia: true } } } }),
      tx.plano.findFirst({ where: { id: plano_id, ativo: true }, select: { id: true, nome: true, preco_mensal_centavos: true, limite_espacos: true, limite_membros: true } }),
      tx.espaco.count({ where: { empresa_id: empresaId, ativo: true } }),
      tx.membro_empresa.count({ where: { empresa_id: empresaId } }),
    ]);
    if (!a) throw naoEncontrado('Assinatura');
    if (!plano) throw naoEncontrado('Plano');
    const reativar = a.status === 'cancelada';
    if (a.plano_id === plano.id && !reativar && !a.cancela_em) throw conflito('mesmo_plano', 'Sua empresa já está neste plano');
    if (plano.limite_espacos !== null && espacos > plano.limite_espacos) {
      throw conflito('limite_excedido', `O plano ${plano.nome} permite ${plano.limite_espacos} espaços ativos; você tem ${espacos}. Desative alguns antes.`);
    }
    if (plano.limite_membros !== null && membros > plano.limite_membros) {
      throw conflito('limite_excedido', `O plano ${plano.nome} permite ${plano.limite_membros} pessoas na equipe; você tem ${membros}. Remova algumas antes.`);
    }
    await tx.assinatura_empresa.update({
      where: { id: a.id },
      data: { plano_id: plano.id, cancela_em: null, cancelamento_motivo: null, ...(reativar && { status: 'ativa', cobranca_desde: new Date() }) },
    });
    const futuras = { assinatura_id: a.id, vencimento: { gte: new Date() } };
    await tx.fatura_assinatura.updateMany({ where: { ...futuras, status: { in: ['aberta', 'cancelada'] } }, data: { status: 'aberta', plano_nome: plano.nome, valor_centavos: plano.preco_mensal_centavos } });
    return { empresa: a.empresa.nome_fantasia, plano: plano.nome };
  });
  await notificar({ tipo: 'admin' }, {
    tipo: 'plano_contratado', titulo: 'Plano contratado', mensagem: `${resultado.empresa} contratou o plano ${resultado.plano}.`, link: `/admin/empresas/${empresaId}`,
  });
  return obter(empresaId);
}

/** Cancela no fim do período já coberto (teste ou última fatura paga); faturas posteriores são canceladas. */
export async function cancelar(empresaId, { motivo }) {
  const a = await prisma.assinatura_empresa.findUnique({
    where: { empresa_id: empresaId },
    select: { id: true, status: true, teste_ate: true, cancela_em: true, faturas: { where: { status: 'paga' }, select: { periodo_fim: true } } },
  });
  if (!a) throw naoEncontrado('Assinatura');
  if (a.status === 'cancelada' || a.cancela_em) throw conflito('ja_cancelada', 'A assinatura já está cancelada ou com cancelamento agendado');
  const fim = new Date(Math.max(Date.now(), a.teste_ate?.getTime() ?? 0, ...a.faturas.map((f) => f.periodo_fim.getTime())));
  await prisma.$transaction([
    prisma.assinatura_empresa.update({ where: { id: a.id }, data: { cancela_em: fim, cancelamento_motivo: motivo ?? null } }),
    prisma.fatura_assinatura.updateMany({ where: { assinatura_id: a.id, status: 'aberta', vencimento: { gte: fim } }, data: { status: 'cancelada' } }),
  ]);
  return obter(empresaId);
}

/** Desfaz o cancelamento agendado, enquanto o período ainda não acabou. */
export async function manter(empresaId) {
  const a = await prisma.assinatura_empresa.findUnique({ where: { empresa_id: empresaId }, select: { id: true, cancela_em: true } });
  if (!a?.cancela_em || a.cancela_em <= new Date()) throw conflito('sem_cancelamento', 'Não há cancelamento agendado para desfazer');
  await prisma.$transaction([
    prisma.assinatura_empresa.update({ where: { id: a.id }, data: { cancela_em: null, cancelamento_motivo: null } }),
    prisma.fatura_assinatura.updateMany({ where: { assinatura_id: a.id, status: 'cancelada', vencimento: { gte: a.cancela_em } }, data: { status: 'aberta' } }),
  ]);
  return obter(empresaId);
}

const r = criarRotas('/assinatura', 'Assinatura');
const gestor = ['gestor'];

r.post('/contratar', { resumo: 'Contrata ou troca o plano na hora (respeita os limites de uso)', perfis: gestor, corpo: s.contratar, status: 200 }, async (req) => ({
  data: await contratar(req.usuario.empresaId, req.corpo),
}));

r.post('/cancelar', { resumo: 'Agenda o cancelamento para o fim do período já coberto', perfis: gestor, corpo: s.cancelar, status: 200 }, async (req) => ({
  data: await cancelar(req.usuario.empresaId, req.corpo),
}));

r.post('/manter', { resumo: 'Desfaz o cancelamento agendado', perfis: gestor, status: 200 }, async (req) => ({ data: await manter(req.usuario.empresaId) }));

export default r;
