import { z } from 'zod';
import dayjs from 'dayjs';
import { prisma } from '../../lib/prisma.js';
import { naoEncontrado } from '../../lib/erros.js';
import { dateParaDia, dateParaHora, localParaUtc } from '../../lib/datas.js';
import { criarRotas } from '../../lib/rota.js';
import { filtroEspacos } from '../espacos/acesso.js';
import { COLUNAS, STATUS } from './consulta.js';

const MAX_DIAS = 62; // visão de mês com folga para as semanas das pontas

const s = {
  calendario: z
    .strictObject({
      de: z.iso.date().meta({ description: 'YYYY-MM-DD (fuso de Palmas)' }),
      ate: z.iso.date().meta({ description: 'YYYY-MM-DD, inclusive' }),
      espaco_id: z.uuid().optional(),
    })
    .refine((q) => q.de <= q.ate && dayjs(q.ate).diff(q.de, 'day') < MAX_DIAS, `Período de 1 a ${MAX_DIAS} dias, com de <= ate`),
};

/** RF12: reservas (menos as expiradas), bloqueios e recorrências dos espaços que o usuário enxerga. */
export async function calendario(usuario, { de, ate, espaco_id }) {
  const espacos = await prisma.espaco.findMany({
    where: { AND: [filtroEspacos(usuario), espaco_id ? { id: espaco_id } : {}] },
    select: { id: true, nome: true },
    orderBy: { nome: 'asc' },
  });
  if (espaco_id && !espacos.length) throw naoEncontrado('Espaço');
  const ids = espacos.map((e) => e.id);
  const inicio = localParaUtc(de, '00:00');
  const fim = new Date(localParaUtc(ate, '00:00').getTime() + 864e5); // Palmas não tem horário de verão

  const [reservas, bloqueios, recorrencias] = await Promise.all([
    prisma.$queryRaw`
      SELECT ${COLUNAS}, r.espaco_id, u.nome AS cliente_nome FROM reserva r JOIN usuario u ON u.id = r.cliente_id
       WHERE r.espaco_id = ANY(${ids}::uuid[]) AND r.periodo && tstzrange(${inicio}::timestamptz, ${fim}::timestamptz)
         AND ${STATUS} <> 'expirada'
       ORDER BY lower(r.periodo)`,
    prisma.bloqueio.findMany({
      where: { espaco_id: { in: ids }, inicio: { lt: fim }, fim: { gt: inicio } },
      select: { id: true, espaco_id: true, inicio: true, fim: true, motivo: true },
      orderBy: { inicio: 'asc' },
    }),
    prisma.recorrencia.findMany({
      where: { espaco_id: { in: ids }, ativa: true, data_inicio: { lte: new Date(ate) }, OR: [{ data_fim: null }, { data_fim: { gte: new Date(de) } }] },
      select: { id: true, espaco_id: true, frequencia: true, dia_semana: true, inicio: true, fim: true, data_inicio: true, data_fim: true, cliente: { select: { nome: true } } },
    }),
  ]);

  return {
    espacos,
    reservas,
    bloqueios,
    recorrencias: recorrencias.map((x) => ({
      ...x, inicio: dateParaHora(x.inicio), fim: dateParaHora(x.fim), data_inicio: dateParaDia(x.data_inicio), data_fim: dateParaDia(x.data_fim),
    })),
  };
}

const r = criarRotas('/reservas', 'Reservas');

r.get('/', { resumo: 'Calendário da empresa: reservas, bloqueios e recorrências no período', query: s.calendario, perfis: ['gestor', 'atendente'] }, async (req) => ({
  data: await calendario(req.usuario, req.consulta),
}));

export default r;
