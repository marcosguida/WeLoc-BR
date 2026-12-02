import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { ErroApi } from '../../lib/erros.js';
import { quandoLocal } from '../../lib/datas.js';
import { criarRotas } from '../../lib/rota.js';
import { equipeDoEspaco, notificar } from '../notificacoes.js';
import { espacoParaReserva } from '../publico/publicavel.js';
import { PRE_RESERVA_MIN, gravar, pedido } from './gravar.js';

const APROVACAO_MIN = 24 * 60; // RF09: a empresa responde em até 24 h

const s = {
  criar: pedido({ aceite_regras: z.literal(true).meta({ description: 'aceite das regras do espaço' }) }),
};

export async function criar(clienteId, d) {
  const cliente = await prisma.usuario.findUnique({ where: { id: clienteId }, select: { email_verificado_em: true } });
  if (!cliente.email_verificado_em) throw new ErroApi(403, 'email_nao_verificado', 'Confirme seu e-mail antes de reservar');
  // RN10 (18+) já é garantida no cadastro do cliente

  const espaco = await espacoParaReserva(d.espaco_id);
  const reserva = await gravar(espaco, clienteId, d, {
    status: espaco.exige_aprovacao ? 'aguardando_aprovacao' : 'pre_reserva',
    expiraEm: new Date(Date.now() + (espaco.exige_aprovacao ? APROVACAO_MIN : PRE_RESERVA_MIN) * 60e3),
  });
  await notificar(equipeDoEspaco(espaco.id), {
    ...(espaco.exige_aprovacao
      ? { tipo: 'aprovacao_pendente', titulo: 'Reserva aguardando aprovação' }
      : { tipo: 'nova_reserva', titulo: 'Nova reserva' }),
    mensagem: `${espaco.nome}, ${quandoLocal(reserva.inicio)} (código ${reserva.codigo})`,
    link: `/painel/reservas/${reserva.id}`,
  });
  await notificar({ id: clienteId }, {
    tipo: 'nova_reserva',
    titulo: espaco.exige_aprovacao ? 'Pedido de reserva enviado' : 'Horário guardado',
    mensagem: `${espaco.nome}, ${quandoLocal(reserva.inicio)} (código ${reserva.codigo}). `
      + (espaco.exige_aprovacao ? 'A empresa responde em até 24 h.' : `Pague em até ${PRE_RESERVA_MIN} min para confirmar.`),
    link: `/minhas-reservas/${reserva.codigo}`, email: true,
  });
  return reserva;
}

const r = criarRotas('/reservas', 'Reservas');

r.post('/', { resumo: 'Cria a pré-reserva (ou pedido de aprovação) com valor calculado no servidor', corpo: s.criar, perfis: ['cliente'] }, async (req) => ({
  data: await criar(req.usuario.id, req.corpo),
}));

export default r;
