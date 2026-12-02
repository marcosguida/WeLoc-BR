import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { hoje } from '../lib/datas.js';
import { criarRotas } from '../lib/rota.js';
import { meta, paginacao, pular } from '../lib/paginacao.js';

const s = {
  extrato: z.strictObject({
    de: z.iso.date().optional().meta({ description: 'padrão: primeiro dia do mês' }),
    ate: z.iso.date().optional().meta({ description: 'padrão: hoje' }),
    ...paginacao,
  }),
};

/** RF15: extrato dos lançamentos (receita, comissão, reembolso) e o líquido do período. */
export async function extrato(empresaId, { de = `${hoje().slice(0, 7)}-01`, ate = hoje(), ...pag }) {
  const where = { empresa_id: empresaId, competencia: { gte: new Date(de), lte: new Date(ate) } };
  const [itens, total, porTipo, reembolsosPendentes] = await Promise.all([
    prisma.lancamento.findMany({ where, orderBy: [{ competencia: 'desc' }, { criado_em: 'desc' }], ...pular(pag), select: { id: true, tipo: true, valor_centavos: true, descricao: true, competencia: true, reserva: { select: { codigo: true } } } }),
    prisma.lancamento.count({ where }),
    prisma.lancamento.groupBy({ by: ['tipo'], where, _sum: { valor_centavos: true } }),
    prisma.reembolso.aggregate({ where: { status: 'pendente', pagamento: { reserva: { espaco: { empresa_id: empresaId } } } }, _sum: { valor_centavos: true }, _count: true }),
  ]);
  const soma = Object.fromEntries(porTipo.map((t) => [t.tipo, t._sum.valor_centavos ?? 0]));
  return {
    data: {
      de, ate,
      totais: { receita: soma.receita ?? 0, comissao: soma.comissao ?? 0, reembolso: soma.reembolso ?? 0, liquido: porTipo.reduce((t, x) => t + (x._sum.valor_centavos ?? 0), 0) },
      reembolsos_pendentes: { total: reembolsosPendentes._sum.valor_centavos ?? 0, quantidade: reembolsosPendentes._count },
      lancamentos: itens.map(({ reserva, ...l }) => ({ ...l, reserva: reserva?.codigo ?? null })),
    },
    meta: meta(pag, total),
  };
}

const r = criarRotas('/financeiro', 'Financeiro da empresa');

r.get('/', { resumo: 'Extrato e saldo líquido do período (pagamentos on-line)', query: s.extrato, perfis: ['gestor'] }, (req) => extrato(req.usuario.empresaId, req.consulta));

export default r;
