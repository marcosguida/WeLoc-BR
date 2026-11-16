import { z } from 'zod';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { prisma } from '../../lib/prisma.js';
import { env } from '../../lib/env.js';
import { naoEncontrado } from '../../lib/erros.js';
import { ics } from '../../lib/ics.js';
import { criarRotas } from '../../lib/rota.js';
import { params } from '../../lib/campos.js';
import { exigirEspaco } from '../espacos/acesso.js';
import { STATUS } from './consulta.js';

// Token derivado do segredo do JWT: não precisa de coluna nova.
// ponytail: não dá para revogar o link de um espaço só; se precisar, gravar um token por espaço.
const tokenAgenda = (espacoId) => createHmac('sha256', env.JWT_SEGREDO).update(`agenda:${espacoId}`).digest('base64url').slice(0, 32);

const tokenConfere = (espacoId, token) => {
  const esperado = Buffer.from(tokenAgenda(espacoId));
  const recebido = Buffer.from(token);
  return esperado.length === recebido.length && timingSafeEqual(esperado, recebido);
};

const s = {
  feed: z.strictObject({ id: z.uuid(), token: z.string().max(64) }),
};

const STATUS_ICS = { pre_reserva: 'TENTATIVE', aguardando_aprovacao: 'TENTATIVE' };

/** Reservas ativas ou já realizadas de 30 dias atrás a 1 ano à frente, e os bloqueios. Sem dados do cliente: o link é compartilhável. */
export async function feed(espacoId) {
  const espaco = await prisma.espaco.findUnique({ where: { id: espacoId }, select: { nome: true, endereco: true } });
  if (!espaco) throw naoEncontrado('Agenda');
  const [reservas, bloqueios] = await Promise.all([
    prisma.$queryRaw`
      SELECT r.id, r.codigo, ${STATUS} AS status, lower(r.periodo) AS inicio, upper(r.periodo) AS fim, r.convidados FROM reserva r
       WHERE r.espaco_id = ${espacoId}::uuid AND ${STATUS} IN ('pre_reserva', 'aguardando_aprovacao', 'confirmada', 'em_uso', 'concluida')
         AND r.periodo && tstzrange(now() - interval '30 days', now() + interval '1 year')`,
    prisma.bloqueio.findMany({ where: { espaco_id: espacoId, fim: { gt: new Date(Date.now() - 30 * 864e5) } }, select: { id: true, inicio: true, fim: true, motivo: true } }),
  ]);
  return ics([
    ...reservas.map((x) => ({
      uid: x.id, inicio: x.inicio, fim: x.fim, titulo: `Reserva ${x.codigo} (${x.convidados} convidados)`, local: espaco.endereco,
      status: STATUS_ICS[x.status] ?? 'CONFIRMED',
    })),
    ...bloqueios.map((b) => ({ uid: b.id, inicio: b.inicio, fim: b.fim, titulo: `Bloqueado${b.motivo ? `: ${b.motivo}` : ''}`, local: espaco.endereco })),
  ]);
}

const r = criarRotas('/agenda', 'Agenda (iCal)');

r.get('/:id', { resumo: 'Link secreto da agenda do espaço, para assinar no Google Agenda ou no Outlook', params, perfis: ['gestor', 'atendente'] }, async (req) => {
  const { id } = req.parametros;
  await exigirEspaco(prisma, req.usuario, id);
  return { data: { url: `${req.protocol}://${req.get('host')}/api/v1/agenda/${id}/${tokenAgenda(id)}.ics` } };
});

r.get('/:id/:token.ics', { resumo: 'Feed iCal só de leitura do espaço (público, protegido pelo token do link)', params: s.feed }, async (req) => {
  const { id, token } = req.parametros;
  if (!tokenConfere(id, token)) throw naoEncontrado('Agenda');
  req.res.type('text/calendar; charset=utf-8').send(await feed(id));
});

export default r;
