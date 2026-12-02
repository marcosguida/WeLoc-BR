import { z } from 'zod';
import { Prisma, prisma } from '../../lib/prisma.js';
import { FUSO, hoje } from '../../lib/datas.js';
import { invalido } from '../../lib/erros.js';
import { criarRotas } from '../../lib/rota.js';
import { filtroEspacos } from '../espacos/acesso.js';
import { STATUS } from './consulta.js';

const s = {
  periodo: z.strictObject({
    de: z.iso.date().optional().meta({ description: 'padrão: primeiro dia do mês' }),
    ate: z.iso.date().optional().meta({ description: 'padrão: hoje' }),
    espaco_id: z.uuid().optional(),
  }),
};

const MAX_DIAS = 366;

/**
 * Linhas do relatório de reservas (alias r, espaço e, empresa emp, cliente u) com o pago e o reembolsado de cada uma.
 * Sem paginação: é um documento para imprimir, limitado a um ano.
 */
async function linhas(condicao, { de = `${hoje().slice(0, 7)}-01`, ate = hoje() }) {
  if (de > ate || (Date.parse(ate) - Date.parse(de)) / 864e5 > MAX_DIAS) throw invalido('periodo_invalido', `Escolha um período de até ${MAX_DIAS} dias`);
  const itens = await prisma.$queryRaw`
    SELECT r.codigo, ${STATUS} AS status, r.origem, lower(r.periodo) AS inicio, upper(r.periodo) AS fim, r.convidados,
           r.valor_total_centavos AS total, r.desconto_centavos AS desconto,
           e.id AS espaco_id, e.nome AS espaco, emp.nome_fantasia AS empresa, u.nome AS cliente,
           coalesce((SELECT sum(p.valor_centavos) FROM pagamento p WHERE p.reserva_id = r.id AND p.status IN ('aprovado', 'estornado')), 0)::int AS pago,
           coalesce((SELECT sum(x.valor_centavos) FROM reembolso x JOIN pagamento p ON p.id = x.pagamento_id WHERE p.reserva_id = r.id), 0)::int AS reembolsado
      FROM reserva r JOIN espaco e ON e.id = r.espaco_id JOIN empresa emp ON emp.id = e.empresa_id JOIN usuario u ON u.id = r.cliente_id
     WHERE ${condicao} AND (lower(r.periodo) AT TIME ZONE ${FUSO})::date BETWEEN ${de}::date AND ${ate}::date
     ORDER BY e.nome, lower(r.periodo)`;
  return { de, ate, itens };
}

/** Relatório de reservas da empresa, por espaço (o atendente vê só os espaços permitidos). */
export async function daEmpresa(usuario, { espaco_id, ...periodo }) {
  // AND: o espaco_id pedido não pode apagar o recorte de espaços permitidos do atendente
  const espacos = await prisma.espaco.findMany({ where: { AND: [filtroEspacos(usuario), ...(espaco_id ? [{ id: espaco_id }] : [])] }, select: { id: true } });
  const ids = espacos.map((e) => e.id);
  if (!ids.length) return { ...periodo, itens: [] };
  return linhas(Prisma.sql`r.espaco_id IN (${Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`))})`, periodo);
}

const r = criarRotas('', 'Relatórios');

r.get('/relatorios/reservas', { resumo: 'Reservas do período com valores, pago e reembolsado (para imprimir)', query: s.periodo, perfis: ['gestor', 'atendente'] }, async (req) => ({
  data: await daEmpresa(req.usuario, req.consulta),
}));

r.get('/eu/extrato', { resumo: 'Extrato das minhas reservas e pagamentos no período', query: s.periodo.omit({ espaco_id: true }), perfis: ['cliente'] }, async (req) => ({
  data: await linhas(Prisma.sql`r.cliente_id = ${req.usuario.id}::uuid`, req.consulta),
}));

export default r;
