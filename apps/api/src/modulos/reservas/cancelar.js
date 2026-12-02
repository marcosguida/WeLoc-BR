import { z } from 'zod';
import { Prisma, prisma } from '../../lib/prisma.js';
import { conflito, naoEncontrado } from '../../lib/erros.js';
import { hoje, quandoLocal } from '../../lib/datas.js';
import { criarRotas } from '../../lib/rota.js';
import { params } from '../../lib/campos.js';
import { filtroEspacos } from '../espacos/acesso.js';
import { equipeDoEspaco, notificar } from '../notificacoes.js';

// Sem política no espaço: 100% até 7 dias antes, 50% até 2 dias, nada depois.
export const POLITICA_PADRAO = { faixas: [{ dias_antecedencia: 7, percentual_reembolso: 100 }, { dias_antecedencia: 2, percentual_reembolso: 50 }], sinal_reembolsavel: true };

/** RN06: percentual da faixa de maior antecedência que o cancelamento ainda alcança. */
export function percentualReembolso(politica, inicio, agora = Date.now()) {
  const dias = (inicio - agora) / 864e5;
  return [...(politica ?? POLITICA_PADRAO).faixas]
    .sort((a, b) => b.dias_antecedencia - a.dias_antecedencia)
    .find((f) => dias >= f.dias_antecedencia)?.percentual_reembolso ?? 0;
}

/**
 * Quanto volta de cada pagamento aprovado. Sinal não reembolsável fica com a empresa antes de aplicar o percentual.
 * A empresa que cancela devolve tudo.
 */
export function planoReembolso({ politica, inicio, sinal, pagamentos, porEmpresa, agora }) {
  const percentual = porEmpresa ? 100 : percentualReembolso(politica, inicio, agora);
  let retido = porEmpresa || (politica ?? POLITICA_PADRAO).sinal_reembolsavel ? 0 : sinal;
  const itens = pagamentos.map((p) => {
    const reter = Math.min(p.valor_centavos, retido);
    retido -= reter;
    return { ...p, devolver: Math.round(((p.valor_centavos - reter) * percentual) / 100) };
  }).filter((p) => p.devolver > 0);
  return { percentual, reembolso_centavos: itens.reduce((t, p) => t + p.devolver, 0), itens };
}

const s = {
  codigo: z.strictObject({ codigo: z.string().trim().toUpperCase().min(4).max(10) }),
  cancelar: z.strictObject({
    motivo: z.string().trim().max(500).optional(),
    simular: z.boolean().default(false).meta({ description: 'true: só mostra quanto volta, sem cancelar' }),
  }),
};

const ATIVA = Prisma.sql`lower(periodo) > now() AND (status = 'confirmada' OR (status IN ('pre_reserva', 'aguardando_aprovacao') AND expira_em > now()))`;

/** RF12: cancela a reserva que atende ao `where` (recorte do cliente ou do painel) e lança os reembolsos. */
export async function cancelar(where, { motivo, simular = false, porEmpresa = false }) {
  const r = await prisma.reserva.findFirst({
    where,
    select: {
      id: true, codigo: true, cliente_id: true, valor_sinal_centavos: true, politica_cancelamento: true,
      espaco: { select: { id: true, nome: true, empresa_id: true } },
      pagamentos: { where: { status: 'aprovado' }, select: { id: true, valor_centavos: true, metodo: true }, orderBy: { criado_em: 'asc' } },
    },
  });
  if (!r) throw naoEncontrado('Reserva');
  const [{ inicio }] = await prisma.$queryRaw`SELECT lower(periodo) AS inicio FROM reserva WHERE id = ${r.id}::uuid`;
  const plano = planoReembolso({ politica: r.politica_cancelamento, inicio: inicio.getTime(), sinal: r.valor_sinal_centavos, pagamentos: r.pagamentos, porEmpresa });
  const resumo = { codigo: r.codigo, percentual_reembolso: plano.percentual, reembolso_centavos: plano.reembolso_centavos };
  if (simular) return resumo;

  await prisma.$transaction(async (tx) => {
    // a condição fica no UPDATE: duas chamadas simultâneas não cancelam (nem reembolsam) duas vezes
    const ok = await tx.$executeRaw`UPDATE reserva SET status = 'cancelada', expira_em = NULL, atualizado_em = now() WHERE id = ${r.id}::uuid AND ${ATIVA}`;
    if (!ok) throw conflito('transicao_invalida', 'Só reserva ativa que ainda não começou pode ser cancelada');
    await tx.pagamento.updateMany({ where: { reserva_id: r.id, status: 'pendente' }, data: { status: 'cancelado' } });
    const competencia = new Date(hoje());
    for (const p of plano.itens) {
      // simulador: o estorno on-line sai na hora; o pagamento no local a empresa devolve e o reembolso fica pendente
      const online = p.metodo !== 'local';
      await tx.reembolso.create({ data: { pagamento_id: p.id, valor_centavos: p.devolver, percentual: plano.percentual, motivo, status: online ? 'processado' : 'pendente', processado_em: online ? new Date() : null } });
      if (p.devolver === p.valor_centavos) await tx.pagamento.update({ where: { id: p.id }, data: { status: 'estornado' } });
      const base = { empresa_id: r.espaco.empresa_id, reserva_id: r.id, pagamento_id: p.id, competencia };
      const comissao = await tx.lancamento.findFirst({ where: { pagamento_id: p.id, tipo: 'comissao' }, select: { valor_centavos: true } });
      await tx.lancamento.createMany({
        data: [
          { ...base, tipo: 'reembolso', valor_centavos: -p.devolver, descricao: `Reembolso de ${plano.percentual}% da reserva ${r.codigo}` },
          // a comissão volta na mesma proporção do valor devolvido
          ...(comissao ? [{ ...base, tipo: 'comissao', valor_centavos: -Math.round((comissao.valor_centavos * p.devolver) / p.valor_centavos), descricao: `Estorno da comissão da reserva ${r.codigo}` }] : []),
        ],
      });
    }
  });

  const quem = porEmpresa ? 'pela empresa' : 'por você';
  const devolve = plano.reembolso_centavos ? ` Reembolso de R$ ${(plano.reembolso_centavos / 100).toFixed(2).replace('.', ',')}.` : '';
  await notificar({ id: r.cliente_id }, {
    tipo: 'reserva_cancelada', titulo: 'Reserva cancelada', mensagem: `${r.espaco.nome}, ${quandoLocal(inicio)}: cancelada ${quem}.${devolve}`, link: `/minhas-reservas/${r.codigo}`, email: true,
  });
  if (!porEmpresa) {
    await notificar(equipeDoEspaco(r.espaco.id), { tipo: 'reserva_cancelada', titulo: 'Reserva cancelada pelo cliente', mensagem: `${r.espaco.nome}, ${quandoLocal(inicio)} (código ${r.codigo}).${devolve}`, link: '/painel/reservas' });
  }
  return { ...resumo, status: 'cancelada' };
}

const r = criarRotas('', 'Cancelamento');

r.post('/eu/reservas/:codigo/cancelar', { resumo: 'Cancela a própria reserva; o reembolso segue a política da data da reserva', params: s.codigo, corpo: s.cancelar, perfis: ['cliente'], status: 200 }, async (req) => ({
  data: await cancelar({ codigo: req.parametros.codigo, cliente_id: req.usuario.id }, req.corpo),
}));

r.post('/reservas/:id/cancelar', { resumo: 'Cancela pela empresa, com reembolso integral', params, corpo: s.cancelar, perfis: ['gestor', 'atendente'], status: 200 }, async (req) => ({
  data: await cancelar({ id: req.parametros.id, espaco: filtroEspacos(req.usuario) }, { ...req.corpo, porEmpresa: true }),
}));

export default r;
