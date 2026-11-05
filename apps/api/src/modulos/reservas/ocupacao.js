import { Prisma, prisma } from '../../lib/prisma.js';

/** RN01/RN02: reserva (alias r) que ocupa o horário; pré-reserva e aprovação pendente só até expirar. */
const RESERVA_ATIVA = Prisma.sql`r.status IN ('pre_reserva', 'aguardando_aprovacao', 'confirmada', 'em_uso')
  AND (r.status IN ('confirmada', 'em_uso') OR r.expira_em > now())`;

// Uma reserva nova [s, e) bloqueia [s, e + preparo); para não invadir a reserva r, e + preparo <= início de r.
// Por isso r ocupa, para quem vai reservar, de (início - preparo) até o fim do bloqueio dela.
const OCUPACAO_RESERVA = (preparo) =>
  Prisma.sql`tstzrange(lower(r.periodo_bloqueio) - make_interval(mins => ${preparo}::int), upper(r.periodo_bloqueio))`;

/** Intervalos que cruzam [de, ate) e onde nenhuma reserva nova do espaço pode estar: reservas ativas e bloqueios. */
export const ocupacao = (db, espacoId, preparo, de, ate) => db.$queryRaw`
  SELECT lower(${OCUPACAO_RESERVA(preparo)}) AS inicio, upper(r.periodo_bloqueio) AS fim FROM reserva r
   WHERE r.espaco_id = ${espacoId}::uuid AND ${RESERVA_ATIVA}
     AND ${OCUPACAO_RESERVA(preparo)} && tstzrange(${de}::timestamptz, ${ate}::timestamptz)
  UNION ALL
  SELECT inicio, fim FROM bloqueio
   WHERE espaco_id = ${espacoId}::uuid AND tstzrange(inicio, fim) && tstzrange(${de}::timestamptz, ${ate}::timestamptz)`;

/** Espaços com reserva ativa ou bloqueio que cruzam o período pedido (busca da vitrine). */
export async function ocupados(inicio, fim) {
  const linhas = await prisma.$queryRaw`
    SELECT r.espaco_id FROM reserva r JOIN espaco e ON e.id = r.espaco_id
     WHERE ${RESERVA_ATIVA} AND ${OCUPACAO_RESERVA(Prisma.raw('e.intervalo_preparo'))} && tstzrange(${inicio}::timestamptz, ${fim}::timestamptz)
    UNION
    SELECT espaco_id FROM bloqueio
     WHERE tstzrange(inicio, fim) && tstzrange(${inicio}::timestamptz, ${fim}::timestamptz)`;
  return linhas.map((l) => l.espaco_id);
}
