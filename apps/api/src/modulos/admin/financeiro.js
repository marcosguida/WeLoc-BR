import { z } from 'zod';
import { paginacao, meta, pular } from '../../lib/paginacao.js';
import { prisma } from '../../lib/prisma.js';
import { invalido, naoEncontrado } from '../../lib/erros.js';
import { criarRotas } from '../../lib/rota.js';
import { params } from '../../lib/campos.js';
import { gerarFaturas, incluir } from '../assinatura/resumo.js';

const s = {
  faturas: z.strictObject({ situacao: z.enum(['aberta', 'vencida', 'paga', 'cancelada']).optional(), ...paginacao }),
  baixa: z.strictObject({ status: z.literal('paga') }),
};

const inicioDoMes = (d, n = 0) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1));

/** Filtro de situação: "vencida" é aberta com vencimento passado (não é status gravado). */
const ondeSituacao = (situacao) => {
  const agora = new Date();
  if (situacao === 'vencida') return { status: 'aberta', vencimento: { lt: agora } };
  if (situacao === 'aberta') return { status: 'aberta', vencimento: { gte: agora } };
  return situacao ? { status: situacao } : {};
};

/** Indicadores da receita de assinaturas. Antes, gera as faturas devidas de todas as assinaturas em andamento. */
export async function resumo() {
  // ponytail: gera para todas a cada consulta; com milhares de empresas, mover para um job diário
  const assinaturas = await prisma.assinatura_empresa.findMany({ where: { status: { not: 'cancelada' } }, include: incluir });
  for (const a of assinaturas) await gerarFaturas(a);

  const agora = new Date();
  const soma = (where) => prisma.fatura_assinatura.aggregate({ where, _sum: { valor_centavos: true }, _count: true });
  const [recebidoMes, emAberto, vencido, porStatus, pagas] = await Promise.all([
    soma({ status: 'paga', pago_em: { gte: inicioDoMes(agora) } }),
    soma(ondeSituacao('aberta')),
    soma(ondeSituacao('vencida')),
    prisma.assinatura_empresa.groupBy({ by: ['status'], _count: true }),
    prisma.fatura_assinatura.findMany({ where: { status: 'paga', pago_em: { gte: inicioDoMes(agora, -5) } }, select: { pago_em: true, valor_centavos: true } }),
  ]);
  const ativas = assinaturas.filter((a) => a.status === 'ativa' && (!a.cancela_em || a.cancela_em > agora));
  const meses = Array.from({ length: 6 }, (_, i) => {
    const de = inicioDoMes(agora, i - 5);
    const ate = inicioDoMes(agora, i - 4);
    return { mes: de.toISOString().slice(0, 7), recebido: pagas.filter((f) => f.pago_em >= de && f.pago_em < ate).reduce((t, f) => t + f.valor_centavos, 0) };
  });
  const v = (r) => ({ total: r._sum.valor_centavos ?? 0, quantidade: r._count });
  return {
    receita_mensal_recorrente: ativas.reduce((t, a) => t + a.plano.preco_mensal_centavos, 0),
    recebido_mes: v(recebidoMes), em_aberto: v(emAberto), vencido: v(vencido),
    assinaturas: Object.fromEntries(porStatus.map((x) => [x.status, x._count])),
    meses,
  };
}

export async function faturas({ situacao, ...pag }) {
  const where = ondeSituacao(situacao);
  const [itens, total] = await Promise.all([
    prisma.fatura_assinatura.findMany({
      where, orderBy: { vencimento: 'desc' }, ...pular(pag),
      select: {
        id: true, plano_nome: true, valor_centavos: true, vencimento: true, periodo_fim: true, status: true, pago_em: true,
        assinatura: { select: { empresa: { select: { id: true, nome_fantasia: true, cnpj: true } } } },
      },
    }),
    prisma.fatura_assinatura.count({ where }),
  ]);
  const agora = new Date();
  return {
    data: itens.map(({ assinatura, ...f }) => ({ ...f, empresa: assinatura.empresa, situacao: f.status === 'aberta' && f.vencimento < agora ? 'vencida' : f.status })),
    meta: meta(pag, total),
  };
}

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
const admin = ['admin'];

r.get('/financeiro', { resumo: 'Indicadores de receita das assinaturas', perfis: admin }, async () => ({ data: await resumo() }));

r.get('/faturas', { resumo: 'Faturas de todas as empresas (filtro por situação)', perfis: admin, query: s.faturas }, (req) => faturas(req.consulta));

r.patch('/faturas/:id', { resumo: 'Registra o pagamento de uma fatura de assinatura (baixa manual)', perfis: admin, params, corpo: s.baixa }, async (req) => ({
  data: await darBaixa(req.parametros.id),
}));

export default r;
