import { prisma } from '../../lib/prisma.js';
import { naoEncontrado } from '../../lib/erros.js';
import { criarRotas } from '../../lib/rota.js';
import { planos } from '../admin/empresas.js';

const MAX_FATURAS = 120; // 10 anos: trava contra laço em data inválida
export const maisUmMes = (d) => { const x = new Date(d); x.setUTCMonth(x.getUTCMonth() + 1); return x; };

export const incluir = {
  plano: { select: { id: true, nome: true, preco_mensal_centavos: true, limite_espacos: true, limite_membros: true } },
};

/**
 * Gera as faturas que já venceram e a próxima a vencer. A cobrança começa na recontratação, no fim do teste
 * ou na criação da assinatura, repete todo mês e para no cancelamento. O unique (assinatura, vencimento) evita duplicar.
 */
export async function gerarFaturas(a) {
  if (a.status === 'cancelada') return;
  const agora = new Date();
  const novas = [];
  for (let v = a.cobranca_desde ?? a.teste_ate ?? a.criado_em, i = 0; i < MAX_FATURAS; v = maisUmMes(v), i++) {
    if (a.cancela_em && v >= a.cancela_em) break;
    novas.push({ assinatura_id: a.id, plano_nome: a.plano.nome, valor_centavos: a.plano.preco_mensal_centavos, vencimento: v, periodo_fim: maisUmMes(v) });
    if (v > agora) break; // a primeira futura é a próxima fatura
  }
  if (novas.length) await prisma.fatura_assinatura.createMany({ data: novas, skipDuplicates: true });
}

export async function obter(empresaId) {
  let a = await prisma.assinatura_empresa.findUnique({ where: { empresa_id: empresaId }, include: incluir });
  if (!a) throw naoEncontrado('Assinatura');
  // passado o fim do período, o cancelamento pedido vira definitivo
  if (a.cancela_em && a.cancela_em <= new Date() && a.status !== 'cancelada') {
    a = await prisma.assinatura_empresa.update({ where: { id: a.id }, data: { status: 'cancelada' }, include: incluir });
  }
  await gerarFaturas(a);
  const [faturas, espacos, membros] = await Promise.all([
    prisma.fatura_assinatura.findMany({
      where: { assinatura_id: a.id }, orderBy: { vencimento: 'desc' },
      select: { id: true, plano_nome: true, valor_centavos: true, vencimento: true, periodo_fim: true, status: true, pago_em: true },
    }),
    prisma.espaco.count({ where: { empresa_id: empresaId, ativo: true } }),
    prisma.membro_empresa.count({ where: { empresa_id: empresaId } }),
  ]);
  const agora = new Date();
  return {
    status: a.status, teste_ate: a.teste_ate, proximo_vencimento: a.proximo_vencimento, cancela_em: a.cancela_em, desde: a.criado_em,
    plano: a.plano,
    uso: { espacos, membros },
    faturas: faturas.map((f) => ({ ...f, situacao: f.status === 'aberta' && f.vencimento < agora ? 'vencida' : f.status })),
  };
}

const r = criarRotas('/assinatura', 'Assinatura');

r.get('/', { resumo: 'Plano, uso, situação e faturas da assinatura da empresa', perfis: ['gestor'] }, async (req) => ({ data: await obter(req.usuario.empresaId) }));

r.get('/planos', { resumo: 'Planos disponíveis para contratar', perfis: ['gestor'] }, async () => ({ data: await planos() }));

export default r;
