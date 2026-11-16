import { Prisma, prisma } from '../../lib/prisma.js';
import { FUSO } from '../../lib/datas.js';
import { criarRotas } from '../../lib/rota.js';
import { params } from '../../lib/campos.js';
import { espacosDoPainel } from '../espacos/acesso.js';
import { COLUNAS, detalhe } from './consulta.js';

const HOJE = Prisma.sql`(lower(r.periodo) AT TIME ZONE ${FUSO})::date = (now() AT TIME ZONE ${FUSO})::date`;

// Etapa da contratação = a próxima ação que a equipe deve tomar (as mesmas de PATCH /reservas/:id).
const ETAPA = Prisma.sql`CASE
  WHEN r.status = 'aguardando_aprovacao' AND r.expira_em > now() THEN 'aprovar'
  WHEN r.status = 'pre_reserva' AND r.expira_em > now() THEN 'receber'
  WHEN r.status = 'confirmada' AND ${HOJE} THEN 'checkin'
  WHEN r.status = 'confirmada' AND lower(r.periodo) < now() THEN 'falta'
  WHEN r.status = 'em_uso' THEN 'concluir'
  WHEN r.status = 'confirmada' AND lower(r.periodo) < now() + interval '7 days' THEN 'preparar'
END`;

export const ETAPAS = ['aprovar', 'receber', 'checkin', 'falta', 'concluir', 'preparar'];

/** RF13: fila de trabalho da equipe, agrupada pela próxima ação de cada reserva. */
export async function operacao(usuario) {
  // ponytail: limite fixo de 200 linhas; paginar por etapa se uma empresa passar disso
  const linhas = await prisma.$queryRaw`
    SELECT ${COLUNAS}, r.espaco_id, ${ETAPA} AS etapa, u.nome AS cliente_nome, u.telefone AS cliente_telefone
      FROM reserva r JOIN espaco e ON e.id = r.espaco_id JOIN usuario u ON u.id = r.cliente_id
     WHERE ${espacosDoPainel(usuario)} AND ${ETAPA} IS NOT NULL
     ORDER BY lower(r.periodo) LIMIT 200`;
  const espacos = await prisma.espaco.findMany({ where: { id: { in: [...new Set(linhas.map((l) => l.espaco_id))] } }, select: { id: true, nome: true } });
  return { espacos, etapas: Object.fromEntries(ETAPAS.map((e) => [e, linhas.filter((l) => l.etapa === e)])) };
}

const r = criarRotas('/reservas', 'Reservas');

r.get('/operacao', { resumo: 'Fila operacional: reservas agrupadas pela próxima ação da equipe', perfis: ['gestor', 'atendente'] }, async (req) => ({
  data: await operacao(req.usuario),
}));

r.get('/:id', { resumo: 'Detalhe e recibo da reserva (espaços do painel)', params, perfis: ['gestor', 'atendente'] }, async (req) => ({
  data: await detalhe(Prisma.sql`r.id = ${req.parametros.id}::uuid AND ${espacosDoPainel(req.usuario)}`),
}));

export default r;
