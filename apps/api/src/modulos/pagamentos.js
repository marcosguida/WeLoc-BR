import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { prisma } from '../lib/prisma.js';
import { conflito, naoEncontrado } from '../lib/erros.js';
import { hoje } from '../lib/datas.js';
import { criarRotas } from '../lib/rota.js';
import { params } from '../lib/campos.js';
import { equipeDoEspaco, notificar } from './notificacoes.js';
import { darBaixa } from './admin/financeiro.js';

/*
 * Gateway simulado, para demonstração: nenhum dinheiro circula e nenhum dado de cartão chega ao servidor.
 * A cobrança ganha um id "sim_..." e o "pagamento" é a chamada de /simular, que faz o papel do webhook do gateway.
 * Para ligar a Asaas, criarCobranca passa a chamar a API dela e o webhook real chama processar() com o id do evento.
 */

const s = {
  codigo: z.strictObject({ codigo: z.string().trim().toUpperCase().min(4).max(10) }),
  pagar: z.strictObject({ metodo: z.enum(['pix', 'cartao']) }),
  simular: z.strictObject({ resultado: z.enum(['aprovado', 'recusado']) }),
};

/** RN04: cobra o sinal (ou o total, se o sinal é 100%) de uma pré-reserva no prazo. Cobrança pendente anterior é cancelada. */
export async function criarCobranca(clienteId, codigo, metodo) {
  const r = await prisma.reserva.findFirst({
    where: { codigo, cliente_id: clienteId, status: 'pre_reserva', expira_em: { gt: new Date() } },
    select: { id: true, valor_total_centavos: true, valor_sinal_centavos: true, expira_em: true },
  });
  if (!r) throw conflito('sem_cobranca', 'Só pré-reserva dentro do prazo pode ser paga');
  const valor = r.valor_sinal_centavos || r.valor_total_centavos;
  const gateway = `sim_${randomUUID()}`;
  const [, p] = await prisma.$transaction([
    prisma.pagamento.updateMany({ where: { reserva_id: r.id, status: 'pendente' }, data: { status: 'cancelado' } }),
    prisma.pagamento.create({
      data: { reserva_id: r.id, tipo: valor < r.valor_total_centavos ? 'sinal' : 'integral', metodo, valor_centavos: valor, gateway_cobranca_id: gateway, vencimento: r.expira_em },
      select: { id: true, tipo: true, metodo: true, valor_centavos: true, vencimento: true },
    }),
  ]);
  return { ...p, simulado: true, ...(metodo === 'pix' && { pix_copia_e_cola: `00020126WELOC-SIMULADO-${codigo}-${gateway.slice(4, 12).toUpperCase()}` }) };
}

/**
 * Resultado do gateway para a cobrança. O evento_id é único em webhook_evento: a segunda entrega do mesmo evento não faz nada.
 * Aprovado: confirma a reserva e lança a receita e a comissão do plano da empresa.
 */
export async function processar(cobrancaId, resultado, eventoId = randomUUID()) {
  const feito = await prisma.$transaction(async (tx) => {
    const novo = await tx.webhook_evento.createMany({ data: [{ provedor: 'simulador', evento_id: eventoId, tipo: resultado, payload: { cobrancaId } }], skipDuplicates: true });
    if (!novo.count) return null;
    const [p] = await tx.$queryRaw`
      UPDATE pagamento SET status = ${resultado}::status_pagamento, pago_em = CASE WHEN ${resultado} = 'aprovado' THEN now() END, atualizado_em = now()
       WHERE gateway_cobranca_id = ${cobrancaId} AND status = 'pendente' RETURNING id, reserva_id, valor_centavos`;
    if (!p) throw conflito('cobranca_fechada', 'Esta cobrança já foi paga, recusada ou cancelada');
    const reserva = await tx.reserva.findUnique({
      where: { id: p.reserva_id },
      select: { codigo: true, cliente_id: true, espaco: { select: { id: true, nome: true, empresa_id: true, empresa: { select: { assinatura: { select: { plano: { select: { comissao_percentual: true } } } } } } } } },
    });
    if (resultado === 'recusado') return { reserva, aprovado: false };
    // ponytail: no simulador, pagar depois do prazo é recusado; com gateway real, vira reembolso automático
    const confirmada = await tx.$executeRaw`
      UPDATE reserva SET status = 'confirmada', expira_em = NULL, atualizado_em = now()
       WHERE id = ${p.reserva_id}::uuid AND status = 'pre_reserva' AND expira_em > now()`;
    if (!confirmada) throw conflito('reserva_expirada', 'O prazo da pré-reserva acabou antes do pagamento');
    const pct = Number(reserva.espaco.empresa.assinatura?.plano.comissao_percentual ?? 0);
    const base = { empresa_id: reserva.espaco.empresa_id, reserva_id: p.reserva_id, pagamento_id: p.id, competencia: new Date(hoje()) };
    await tx.lancamento.createMany({
      data: [
        { ...base, tipo: 'receita', valor_centavos: p.valor_centavos, descricao: `Reserva ${reserva.codigo}` },
        { ...base, tipo: 'comissao', valor_centavos: -Math.round((p.valor_centavos * pct) / 100), descricao: `Comissão de ${pct}% da reserva ${reserva.codigo}` },
      ],
    });
    return { reserva, aprovado: true };
  });
  if (!feito) return { repetido: true };
  const { reserva, aprovado } = feito;
  const link = `/minhas-reservas/${reserva.codigo}`;
  if (aprovado) {
    await notificar({ id: reserva.cliente_id }, { tipo: 'pagamento', titulo: 'Pagamento aprovado', mensagem: `${reserva.espaco.nome}: sua reserva ${reserva.codigo} está confirmada.`, link, email: true });
    await notificar(equipeDoEspaco(reserva.espaco.id), { tipo: 'pagamento', titulo: 'Reserva paga', mensagem: `${reserva.espaco.nome}: a reserva ${reserva.codigo} foi paga e está confirmada.`, link: '/painel/reservas' });
  } else {
    await notificar({ id: reserva.cliente_id }, { tipo: 'pagamento', titulo: 'Pagamento recusado', mensagem: `${reserva.espaco.nome}: o pagamento da reserva ${reserva.codigo} foi recusado. Tente outro meio.`, link, email: true });
  }
  return { aprovado };
}

/** O simulador só aceita a cobrança do próprio cliente. */
async function simular(clienteId, pagamentoId, resultado) {
  const p = await prisma.pagamento.findFirst({ where: { id: pagamentoId, reserva: { cliente_id: clienteId } }, select: { gateway_cobranca_id: true } });
  if (!p?.gateway_cobranca_id?.startsWith('sim_')) throw naoEncontrado('Pagamento');
  return processar(p.gateway_cobranca_id, resultado);
}

/** Mensalidade paga pelo simulador: mesma baixa do admin, só para fatura da própria empresa. */
async function pagarFatura(empresaId, id) {
  const f = await prisma.fatura_assinatura.findFirst({ where: { id, assinatura: { empresa_id: empresaId } }, select: { id: true } });
  if (!f) throw naoEncontrado('Fatura');
  return darBaixa(id);
}

const r = criarRotas('', 'Pagamentos (simulador)');

r.post('/eu/reservas/:codigo/pagamento', { resumo: 'Gera a cobrança simulada (Pix ou cartão) do sinal da pré-reserva', params: s.codigo, corpo: s.pagar, perfis: ['cliente'] }, async (req) => ({
  data: await criarCobranca(req.usuario.id, req.parametros.codigo, req.corpo.metodo),
}));

r.post('/pagamentos/:id/simular', { resumo: 'Simula a resposta do gateway (aprovado ou recusado)', params, corpo: s.simular, perfis: ['cliente'], status: 200 }, async (req) => ({
  data: await simular(req.usuario.id, req.parametros.id, req.corpo.resultado),
}));

r.post('/assinatura/faturas/:id/pagar', { resumo: 'Paga a fatura da assinatura pelo simulador', params, perfis: ['gestor'], status: 200 }, async (req) => ({
  data: await pagarFatura(req.usuario.empresaId, req.parametros.id),
}));

export default r;
