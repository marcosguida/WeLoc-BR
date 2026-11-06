import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { ErroApi } from '../../lib/erros.js';
import { criarRotas } from '../../lib/rota.js';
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
  return gravar(espaco, clienteId, d, {
    status: espaco.exige_aprovacao ? 'aguardando_aprovacao' : 'pre_reserva',
    expiraEm: new Date(Date.now() + (espaco.exige_aprovacao ? APROVACAO_MIN : PRE_RESERVA_MIN) * 60e3),
  });
}

const r = criarRotas('/reservas', 'Reservas');

r.post('/', { resumo: 'Cria a pré-reserva (ou pedido de aprovação) com valor calculado no servidor', corpo: s.criar, perfis: ['cliente'] }, async (req) => ({
  data: await criar(req.usuario.id, req.corpo),
}));

export default r;
