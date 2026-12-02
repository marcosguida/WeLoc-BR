import { z } from 'zod';
import { Prisma, prisma } from '../../lib/prisma.js';
import { FUSO } from '../../lib/datas.js';
import { naoEncontrado } from '../../lib/erros.js';
import { meta, paginacao } from '../../lib/paginacao.js';
import { status_reserva } from '../../generated/prisma/enums.ts';

/** Situação vista por quem consulta: pré-reserva ou aprovação vencida já é expirada, mesmo antes da rotina gravar. */
export const STATUS = Prisma.sql`(CASE WHEN r.status IN ('pre_reserva', 'aguardando_aprovacao') AND r.expira_em <= now()
  THEN 'expirada' ELSE r.status::text END)`;

export const COLUNAS = Prisma.sql`r.id, r.codigo, ${STATUS} AS status, lower(r.periodo) AS inicio, upper(r.periodo) AS fim,
  r.convidados, r.valor_total_centavos, r.valor_sinal_centavos, r.desconto_centavos,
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

/**
 * RF11: detalhe e dados do recibo da reserva que atende à `condicao` (alias r, espaço e).
 * Quem chama decide o recorte (cliente dono ou espaços do painel); fora dele responde 404.
 */
export async function detalhe(condicao) {
  const [reserva] = await prisma.$queryRaw`
    SELECT ${COLUNAS}, r.observacoes, r.politica_cancelamento, r.espaco_id,
           json_build_object('nome', u.nome, 'email', u.email, 'telefone', u.telefone) AS cliente
      FROM reserva r JOIN espaco e ON e.id = r.espaco_id JOIN usuario u ON u.id = r.cliente_id
     WHERE ${condicao}`;
  if (!reserva) throw naoEncontrado('Reserva');
  const { espaco_id, ...dados } = reserva;
  const [espaco, pagamentos, avaliacao] = await Promise.all([
    prisma.espaco.findUnique({
      where: { id: espaco_id },
      select: {
        id: true, nome: true, endereco: true, regiao: true, latitude: true, longitude: true, regras: true,
        empresa: { select: { nome_fantasia: true, razao_social: true, cnpj: true, whatsapp: true } },
      },
    }),
    prisma.pagamento.findMany({
      where: { reserva_id: reserva.id },
      select: { tipo: true, metodo: true, status: true, valor_centavos: true, vencimento: true, pago_em: true, reembolsos: { select: { valor_centavos: true, percentual: true, status: true, processado_em: true } } },
      orderBy: { criado_em: 'asc' },
    }),
    prisma.avaliacao.findUnique({ where: { reserva_id: reserva.id }, select: { nota: true, comentario: true, resposta: true } }),
  ]);
  // politica_cancelamento é a cópia gravada na criação: vale a da data da reserva (RN06)
  return { ...dados, espaco, pagamentos, avaliacao };
}
