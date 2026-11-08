import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { conflito, naoEncontrado } from '../lib/erros.js';
import { criarRotas } from '../lib/rota.js';
import { notificar } from './notificacoes.js';
import { planos } from './admin.js';

const s = {
  cancelar: z.strictObject({ motivo: z.string().trim().max(500).optional() }),
  upgrade: z.strictObject({ plano_id: z.uuid() }),
};

const MAX_FATURAS = 120; // 10 anos: trava contra laço em data inválida
const maisUmMes = (d) => { const x = new Date(d); x.setUTCMonth(x.getUTCMonth() + 1); return x; };

const incluir = {
  plano: { select: { nome: true, preco_mensal_centavos: true, limite_espacos: true, limite_membros: true } },
};

/**
 * Gera as faturas que já venceram e a próxima a vencer. A cobrança começa no fim do teste (ou na aprovação, se não houve teste)
 * e repete todo mês; para no cancelamento. O unique (assinatura, vencimento) impede duplicar em chamadas simultâneas.
 */
async function gerarFaturas(a) {
  if (a.status === 'cancelada') return;
  const agora = new Date();
  const novas = [];
  for (let v = a.teste_ate ?? a.criado_em, i = 0; i < MAX_FATURAS; v = maisUmMes(v), i++) {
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

/** Pedido de troca de plano: a contratação é feita pela equipe, então o pedido vira aviso para os admins. */
export async function pedirUpgrade(empresaId, usuarioId, { plano_id }) {
  const [a, plano, quem] = await Promise.all([
    prisma.assinatura_empresa.findUnique({ where: { empresa_id: empresaId }, select: { plano_id: true, empresa: { select: { id: true, nome_fantasia: true } } } }),
    prisma.plano.findFirst({ where: { id: plano_id, ativo: true }, select: { nome: true } }),
    prisma.usuario.findUnique({ where: { id: usuarioId }, select: { nome: true } }),
  ]);
  if (!a) throw naoEncontrado('Assinatura');
  if (!plano) throw naoEncontrado('Plano');
  if (a.plano_id === plano_id) throw conflito('mesmo_plano', 'Sua empresa já está neste plano');
  await notificar({ tipo: 'admin' }, {
    tipo: 'upgrade_solicitado', titulo: 'Pedido de troca de plano',
    mensagem: `${a.empresa.nome_fantasia} pediu o plano ${plano.nome} (solicitado por ${quem.nome}).`, link: `/admin/empresas/${a.empresa.id}`,
  });
  return { solicitado: true, plano: plano.nome };
}

const r = criarRotas('/assinatura', 'Assinatura');

r.get('/planos', { resumo: 'Planos disponíveis para troca', perfis: ['gestor'] }, async () => ({ data: await planos() }));

r.post('/upgrade', { resumo: 'Pede a troca de plano à equipe (avisa os admins)', perfis: ['gestor'], corpo: s.upgrade, status: 200 }, async (req) => ({
  data: await pedirUpgrade(req.usuario.empresaId, req.usuario.id, req.corpo),
}));
const gestor = ['gestor'];

r.get('/', { resumo: 'Plano, uso, situação e faturas da assinatura da empresa', perfis: gestor }, async (req) => ({ data: await obter(req.usuario.empresaId) }));

r.post('/cancelar', { resumo: 'Agenda o cancelamento para o fim do período já coberto', perfis: gestor, corpo: s.cancelar, status: 200 }, async (req) => ({
  data: await cancelar(req.usuario.empresaId, req.corpo),
}));

r.post('/manter', { resumo: 'Desfaz o cancelamento agendado', perfis: gestor, status: 200 }, async (req) => ({ data: await manter(req.usuario.empresaId) }));

export default r;
