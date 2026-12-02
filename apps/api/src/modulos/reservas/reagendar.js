import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { ErroApi, conflito, invalido, naoEncontrado } from '../../lib/erros.js';
import { quandoLocal } from '../../lib/datas.js';
import { hora } from '../../lib/campos.js';
import { criarRotas } from '../../lib/rota.js';
import { espacoParaReserva } from '../publico/publicavel.js';
import { percentualFiel } from '../fidelidade.js';
import { equipeDoEspaco, notificar } from '../notificacoes.js';
import { aplicarRegras } from './regras.js';
import { violouExclusao } from './gravar.js';

const ATE_HORAS_ANTES = 24;

const s = {
  codigo: z.strictObject({ codigo: z.string().trim().toUpperCase().min(4).max(10) }),
  reagendar: z.strictObject({ data: z.iso.date(), inicio: hora, fim: hora }).refine((d) => d.inicio < d.fim, 'inicio deve ser antes de fim'),
};

/**
 * RF12: muda o horário de uma reserva por hora confirmada, até 24 h antes. O valor é recalculado (RN03);
 * o que já foi pago continua valendo, então o novo total não pode ficar abaixo dele.
 */
export async function reagendar(clienteId, codigo, d) {
  const [atual] = await prisma.$queryRaw`
    SELECT r.id, r.espaco_id, r.convidados, r.status, lower(r.periodo) AS inicio,
           (SELECT coalesce(sum(valor_centavos), 0)::int FROM pagamento p WHERE p.reserva_id = r.id AND p.status = 'aprovado') AS pago
      FROM reserva r WHERE r.codigo = ${codigo} AND r.cliente_id = ${clienteId}::uuid`;
  if (!atual) throw naoEncontrado('Reserva');
  if (atual.status !== 'confirmada' || atual.inicio.getTime() < Date.now() + ATE_HORAS_ANTES * 36e5) {
    throw conflito('transicao_invalida', `Só reserva confirmada pode ser reagendada, até ${ATE_HORAS_ANTES} h antes do início`);
  }
  const espaco = await espacoParaReserva(atual.espaco_id);
  const { inicio, termino, total, desconto } = aplicarRegras(espaco, { ...d, modalidade: 'hora', convidados: atual.convidados }, await percentualFiel(espaco.empresa, clienteId));
  if (total < atual.pago) throw invalido('valor_menor', 'O novo horário custa menos do que já foi pago. Cancele e faça uma nova reserva.');
  const fimBloqueio = new Date(termino.getTime() + espaco.intervalo_preparo * 60e3);

  try {
    await prisma.$transaction(async (tx) => {
      const [bloqueio] = await tx.$queryRaw`
        SELECT 1 FROM bloqueio WHERE espaco_id = ${espaco.id}::uuid AND tstzrange(inicio, fim) && tstzrange(${inicio}::timestamptz, ${termino}::timestamptz)`;
      if (bloqueio) throw conflito('horario_ocupado', 'Esse horário está bloqueado pela empresa');
      // outras reservas: a restrição reserva_sem_sobreposicao do banco recusa o UPDATE
      await tx.$executeRaw`
        UPDATE reserva SET periodo = tstzrange(${inicio}::timestamptz, ${termino}::timestamptz),
               periodo_bloqueio = tstzrange(${inicio}::timestamptz, ${fimBloqueio}::timestamptz),
               valor_total_centavos = ${total}, desconto_centavos = ${desconto}, atualizado_em = now()
         WHERE id = ${atual.id}::uuid AND status = 'confirmada'`;
    });
  } catch (e) {
    if (e instanceof ErroApi) throw e;
    if (violouExclusao(e)) throw conflito('horario_ocupado', 'Esse horário já está reservado. Escolha outro.');
    throw e;
  }

  const mensagem = `${espaco.nome}: reserva ${codigo} mudou de ${quandoLocal(atual.inicio)} para ${quandoLocal(inicio)}.`;
  await notificar({ id: clienteId }, { tipo: 'reserva_reagendada', titulo: 'Reserva reagendada', mensagem, link: `/minhas-reservas/${codigo}`, email: true });
  await notificar(equipeDoEspaco(espaco.id), { tipo: 'reserva_reagendada', titulo: 'Reserva reagendada pelo cliente', mensagem, link: '/painel/reservas' });
  return { codigo, inicio, fim: termino, valor_total_centavos: total, saldo_centavos: total - atual.pago };
}

const r = criarRotas('/eu/reservas', 'Minhas reservas');

r.post('/:codigo/reagendar', { resumo: 'Reagenda a reserva por hora (até 24 h antes), com valor recalculado', params: s.codigo, corpo: s.reagendar, perfis: ['cliente'], status: 200 }, async (req) => ({
  data: await reagendar(req.usuario.id, req.parametros.codigo, req.corpo),
}));

export default r;
