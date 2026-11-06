import { z } from 'zod';
import { Prisma, prisma } from '../../lib/prisma.js';
import { FUSO } from '../../lib/datas.js';
import { meta, paginacao } from '../../lib/paginacao.js';
import { status_reserva } from '../../generated/prisma/enums.ts';

/** Situação vista por quem consulta: pré-reserva ou aprovação vencida já é expirada, mesmo antes da rotina gravar. */
export const STATUS = Prisma.sql`(CASE WHEN r.status IN ('pre_reserva', 'aguardando_aprovacao') AND r.expira_em <= now()
  THEN 'expirada' ELSE r.status::text END)`;

export const COLUNAS = Prisma.sql`r.id, r.codigo, ${STATUS} AS status, lower(r.periodo) AS inicio, upper(r.periodo) AS fim,
  r.convidados, r.valor_total_centavos, r.valor_sinal_centavos,
  r.valor_total_centavos - r.valor_sinal_centavos AS saldo_centavos, r.origem, r.expira_em, r.criado_em`;

const diaLocal = Prisma.sql`(lower(r.periodo) AT TIME ZONE ${FUSO})::date`;

export const filtros = {
  status: z.enum(status_reserva).optional(),
  de: z.iso.date().optional().meta({ description: 'YYYY-MM-DD (dia de início, fuso de Palmas)' }),
  ate: z.iso.date().optional().meta({ description: 'YYYY-MM-DD, inclusive' }),
  ...paginacao,
};

/** Lista paginada de reservas (alias r, espaço e) que atendem às `condicoes` e aos filtros. */
export async function listar(condicoes, { status, de, ate, pagina, limite }) {
  const onde = Prisma.join(
    [
      ...condicoes,
      ...(status ? [Prisma.sql`${STATUS} = ${status}`] : []),
      ...(de ? [Prisma.sql`${diaLocal} >= ${de}::date`] : []),
      ...(ate ? [Prisma.sql`${diaLocal} <= ${ate}::date`] : []),
    ],
    ' AND ',
  );
  const [reservas, [{ total }]] = await Promise.all([
    prisma.$queryRaw`
      SELECT ${COLUNAS}, json_build_object('id', e.id, 'nome', e.nome) AS espaco
        FROM reserva r JOIN espaco e ON e.id = r.espaco_id
       WHERE ${onde} ORDER BY lower(r.periodo) DESC LIMIT ${limite} OFFSET ${(pagina - 1) * limite}`,
    prisma.$queryRaw`SELECT count(*)::int AS total FROM reserva r JOIN espaco e ON e.id = r.espaco_id WHERE ${onde}`,
  ]);
  return { data: reservas, meta: meta({ pagina, limite }, total) };
}
