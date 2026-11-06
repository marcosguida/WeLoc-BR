import { z } from 'zod';
import { randomBytes } from 'node:crypto';
import { prisma } from '../../lib/prisma.js';
import { invalido } from '../../lib/erros.js';
import { criarRotas } from '../../lib/rota.js';
import { email, nome, telefone } from '../../lib/campos.js';
import { espacoParaReserva } from '../publico/publicavel.js';
import { exigirEspaco } from '../espacos/acesso.js';
import { PRE_RESERVA_MIN, gravar, pedido } from './gravar.js';

const s = {
  criar: pedido({
    cliente: z.strictObject({ nome, email, telefone: telefone.optional() }),
    pago_no_local: z.boolean().default(false).meta({ description: 'pagamento integral recebido no local: a reserva já sai confirmada (RN04)' }),
  }),
};

/** Cliente pelo e-mail; quem ainda não tem conta ganha uma sem senha, que ativa depois em "esqueci minha senha". */
export async function clienteDoBalcao({ nome, email, telefone }) {
  const existente = await prisma.usuario.findUnique({ where: { email }, select: { id: true, tipo: true } });
  if (existente?.tipo === 'cliente') return existente.id;
  if (existente) throw invalido('email_nao_cliente', 'Esse e-mail pertence a uma conta que não é de cliente');
  const novo = await prisma.usuario.create({
    data: { nome, email, telefone, tipo: 'cliente', senha_hash: randomBytes(32).toString('hex') },
    select: { id: true },
  });
  return novo.id;
}

/** RF12: reserva de balcão ou telefone, com as regras de conflito, funcionamento e preço da vitrine. */
export async function criarNoBalcao(usuario, { cliente, pago_no_local, ...d }) {
  await exigirEspaco(prisma, usuario, d.espaco_id);
  const espaco = await espacoParaReserva(d.espaco_id);
  const clienteId = await clienteDoBalcao(cliente);
  // a antecedência mínima é para quem reserva sozinho; no balcão só não pode ser horário passado
  return gravar({ ...espaco, antecedencia_min: 0 }, clienteId, d, {
    origem: 'painel',
    ...(pago_no_local
      ? { status: 'confirmada', pagoNoLocal: true }
      : { status: 'pre_reserva', expiraEm: new Date(Date.now() + PRE_RESERVA_MIN * 60e3) }),
  });
}

const r = criarRotas('/reservas', 'Reservas');

r.post('/balcao', { resumo: 'Reserva feita pela empresa (balcão ou telefone), com pagamento no local opcional', corpo: s.criar, perfis: ['gestor', 'atendente'] }, async (req) => ({
  data: await criarNoBalcao(req.usuario, req.corpo),
}));

export default r;
