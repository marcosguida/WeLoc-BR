import { timingSafeEqual } from 'node:crypto';
import { prisma } from '../lib/prisma.js';
import { env } from '../lib/env.js';
import { ErroApi } from '../lib/erros.js';
import { FUSO, dateParaDia, dateParaHora, quandoLocal } from '../lib/datas.js';
import { criarRotas } from '../lib/rota.js';
import { notificar } from './notificacoes.js';
import { espacoParaReserva } from './publico/publicavel.js';
import { gerarFaturas, incluir } from './assinatura/resumo.js';
import { gravar } from './reservas/gravar.js';
import { datasDaSerie, pedidoDe } from './reservas/serie.js';

const TOLERANCIA_DIAS = 5; // fatura vencida há mais que isso deixa a empresa inadimplente (sai da vitrine, RN09)

/** RN02: pré-reserva e aprovação vencidas viram expiradas; a cobrança pendente é cancelada e o cliente é avisado. */
async function expirar() {
  const linhas = await prisma.$queryRaw`
    UPDATE reserva r SET status = 'expirada', atualizado_em = now() FROM espaco e
     WHERE e.id = r.espaco_id AND r.status IN ('pre_reserva', 'aguardando_aprovacao') AND r.expira_em <= now()
    RETURNING r.id, r.codigo, r.cliente_id, lower(r.periodo) AS inicio, e.nome`;
  if (!linhas.length) return 0;
  await prisma.pagamento.updateMany({ where: { reserva_id: { in: linhas.map((l) => l.id) }, status: 'pendente' }, data: { status: 'cancelado' } });
  for (const l of linhas) {
    await notificar({ id: l.cliente_id }, {
      tipo: 'reserva_cancelada', titulo: 'Reserva expirada', mensagem: `${l.nome}, ${quandoLocal(l.inicio)}: o prazo acabou e o horário foi liberado.`, link: `/minhas-reservas/${l.codigo}`, email: true,
    });
  }
  return linhas.length;
}

/** Lembrete 24 h antes. O registro em mensagem_log impede o segundo envio da mesma reserva. */
async function lembrar() {
  const linhas = await prisma.$queryRaw`
    SELECT r.codigo, r.cliente_id, lower(r.periodo) AS inicio, e.nome, e.endereco FROM reserva r JOIN espaco e ON e.id = r.espaco_id
     WHERE r.status = 'confirmada' AND lower(r.periodo) BETWEEN now() AND now() + interval '24 hours'
       AND NOT EXISTS (SELECT 1 FROM mensagem_log m WHERE m.modelo = 'lembrete:' || r.codigo)`;
  for (const l of linhas) {
    await prisma.mensagem_log.create({ data: { usuario_id: l.cliente_id, canal: 'email', modelo: `lembrete:${l.codigo}`, status: 'enviada', enviada_em: new Date() } });
    await notificar({ id: l.cliente_id }, {
      tipo: 'lembrete', titulo: 'Sua reserva é amanhã', mensagem: `${l.nome}, ${quandoLocal(l.inicio)}. Endereço: ${l.endereco}.`, link: `/minhas-reservas/${l.codigo}`, email: true,
    });
  }
  return linhas.length;
}

/** Em uso há mais de 1 h do fim: conclui sozinha (a empresa esqueceu de concluir). */
const concluir = () => prisma.$executeRaw`UPDATE reserva SET status = 'concluida', atualizado_em = now() WHERE status = 'em_uso' AND upper(periodo) < now() - interval '1 hour'`;

/** RN13: mantém as séries sem término (ou com término distante) com ocorrências até 3 meses à frente. */
async function renovarSeries() {
  const series = await prisma.recorrencia.findMany({ where: { ativa: true }, select: { id: true, espaco_id: true, cliente_id: true, frequencia: true, dia_semana: true, inicio: true, fim: true, data_inicio: true, data_fim: true } });
  let criadas = 0;
  for (const s of series) {
    const r = { ...s, inicio: dateParaHora(s.inicio), fim: dateParaHora(s.fim), data_inicio: dateParaDia(s.data_inicio), data_fim: dateParaDia(s.data_fim) };
    const existentes = new Set((await prisma.$queryRaw`
      SELECT to_char(lower(periodo) AT TIME ZONE ${FUSO}, 'YYYY-MM-DD') AS dia FROM reserva WHERE recorrencia_id = ${s.id}::uuid`).map((x) => x.dia));
    const faltam = datasDaSerie(r).filter((d) => !existentes.has(d));
    if (!faltam.length) continue;
    const espaco = await espacoParaReserva(s.espaco_id).catch(() => null); // fora da vitrine: tenta de novo na próxima rodada
    if (!espaco) continue;
    const { convidados = 1 } = (await prisma.reserva.findFirst({ where: { recorrencia_id: s.id }, select: { convidados: true } })) ?? {};
    for (const data of faltam) {
      // ponytail: data em conflito é tentada a cada rodada; com muitas séries, gravar as recusadas para pular
      try {
        await gravar({ ...espaco, antecedencia_min: 0, antecedencia_max: 730 }, s.cliente_id, pedidoDe({ ...r, convidados }, data), { status: 'confirmada', origem: 'recorrencia', recorrenciaId: s.id });
        criadas++;
      } catch (e) {
        if (!(e instanceof ErroApi)) throw e;
      }
    }
  }
  return criadas;
}

/** Faturas devidas, cancelamentos que venceram e inadimplência (a baixa da fatura volta a assinatura para ativa). */
async function assinaturas() {
  const agora = new Date();
  const lista = await prisma.assinatura_empresa.findMany({ where: { status: { not: 'cancelada' } }, include: incluir });
  for (const a of lista) {
    if (a.cancela_em && a.cancela_em <= agora) await prisma.assinatura_empresa.update({ where: { id: a.id }, data: { status: 'cancelada' } });
    else await gerarFaturas(a);
  }
  const devedoras = await prisma.assinatura_empresa.findMany({
    where: { status: { in: ['ativa', 'em_teste'] }, faturas: { some: { status: 'aberta', vencimento: { lt: new Date(agora - TOLERANCIA_DIAS * 864e5) } } } },
    select: { id: true, empresa_id: true },
  });
  for (const a of devedoras) {
    await prisma.assinatura_empresa.update({ where: { id: a.id }, data: { status: 'inadimplente' } });
    await notificar({ membro: { empresa_id: a.empresa_id, perfil: 'gestor' } }, {
      tipo: 'assinatura', titulo: 'Assinatura em atraso', mensagem: 'Há fatura vencida. Seus espaços saíram da vitrine até o pagamento.', link: '/painel/faturas', email: true,
    });
  }
  return devedoras.length;
}

export async function executar() {
  return { expiradas: await expirar(), lembretes: await lembrar(), concluidas: await concluir(), ocorrencias: await renovarSeries(), inadimplentes: await assinaturas() };
}

const tokenOk = (cabecalho) => {
  const esperado = Buffer.from(`Bearer ${env.CRON_SECRET}`);
  const recebido = Buffer.from(cabecalho ?? '');
  return esperado.length === recebido.length && timingSafeEqual(esperado, recebido);
};

const r = criarRotas('/rotinas', 'Rotinas');

// Vercel Cron e cron-job.org chamam com Authorization: Bearer CRON_SECRET. Sem o segredo configurado, a rota não existe.
r.get('/', { resumo: 'Expira pré-reservas, manda lembretes, conclui reservas, renova séries e cobra assinaturas' }, async (req) => {
  if (!env.CRON_SECRET || !tokenOk(req.headers.authorization)) throw new ErroApi(404, 'rota_nao_encontrada', 'Rota não encontrada');
  return { data: await executar() };
});

export default r;
