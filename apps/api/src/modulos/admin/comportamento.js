import { z } from 'zod';
import { Prisma, prisma } from '../../lib/prisma.js';
import { log } from '../../lib/log.js';
import { FUSO, agoraLocal } from '../../lib/datas.js';
import { calor, dias, porcento } from '../../lib/estatistica.js';
import { criarRotas } from '../../lib/rota.js';

const s = {
  periodo: z.strictObject({ dias: z.coerce.number().int().min(7).max(180).default(30) }),
};

const CONFIRMADAS = ['confirmada', 'em_uso', 'concluida', 'nao_compareceu'];

/** Grava um evento de uso. Falha aqui nunca derruba a requisição de quem navega: só vai para o log. */
export async function registrar(dados) {
  try {
    await prisma.evento_uso.create({ data: dados });
  } catch (e) {
    log.warn({ err: e, tipo: dados.tipo }, 'falha ao gravar evento de uso');
  }
}

/** Comportamento dos usuários nos últimos `n` dias: série diária, funil, horários, regiões e espaços (mapa). */
export async function comportamento(n) {
  const ate = agoraLocal().format('YYYY-MM-DD');
  const de = agoraLocal().subtract(n - 1, 'day').format('YYYY-MM-DD');
  const desde = agoraLocal().subtract(n - 1, 'day').startOf('day').toDate();
  const dia = Prisma.sql`to_char(criado_em AT TIME ZONE ${FUSO}, 'YYYY-MM-DD')`;

  const [eventos, reservas, cadastros, [{ ativos }], horarios, regioes, espacos] = await Promise.all([
    prisma.$queryRaw`SELECT ${dia} AS dia, tipo::text, count(*)::int AS n FROM evento_uso WHERE criado_em >= ${desde} GROUP BY 1, 2`,
    prisma.$queryRaw`SELECT ${dia} AS dia, status::text, count(*)::int AS n FROM reserva WHERE criado_em >= ${desde} GROUP BY 1, 2`,
    prisma.$queryRaw`SELECT ${dia} AS dia, count(*)::int AS n FROM usuario WHERE tipo = 'cliente' AND criado_em >= ${desde} GROUP BY 1`,
    prisma.$queryRaw`SELECT count(DISTINCT usuario_id)::int AS ativos FROM evento_uso WHERE tipo = 'login' AND criado_em >= ${desde}`,
    prisma.$queryRaw`
      SELECT extract(dow FROM criado_em AT TIME ZONE ${FUSO})::int AS dia_semana, extract(hour FROM criado_em AT TIME ZONE ${FUSO})::int AS hora, count(*)::int AS n
        FROM evento_uso WHERE criado_em >= ${desde} GROUP BY 1, 2`,
    prisma.$queryRaw`
      SELECT g.regiao, sum(g.buscas)::int AS buscas, sum(g.reservas)::int AS reservas FROM (
        SELECT lower(regiao) AS regiao, count(*) AS buscas, 0 AS reservas FROM evento_uso WHERE tipo = 'busca' AND regiao IS NOT NULL AND criado_em >= ${desde} GROUP BY 1
        UNION ALL
        SELECT lower(e.regiao), 0, count(*) FROM reserva r JOIN espaco e ON e.id = r.espaco_id WHERE r.criado_em >= ${desde} GROUP BY 1
      ) g GROUP BY 1 ORDER BY 2 DESC, 3 DESC LIMIT 10`,
    prisma.$queryRaw`
      SELECT e.id, e.nome, e.regiao, e.latitude, e.longitude, emp.nome_fantasia AS empresa,
             (SELECT count(*)::int FROM evento_uso v WHERE v.espaco_id = e.id AND v.tipo = 'visita_espaco' AND v.criado_em >= ${desde}) AS visitas,
             (SELECT count(*)::int FROM reserva r WHERE r.espaco_id = e.id AND r.criado_em >= ${desde}) AS reservas
        FROM espaco e JOIN empresa emp ON emp.id = e.empresa_id WHERE e.ativo ORDER BY visitas DESC, reservas DESC LIMIT 100`,
  ]);

  const conta = (linhas, filtro) => linhas.filter(filtro).reduce((t, l) => t + l.n, 0);
  const serie = dias(de, ate).map((d) => ({
    dia: d,
    logins: conta(eventos, (l) => l.dia === d && l.tipo === 'login'),
    buscas: conta(eventos, (l) => l.dia === d && l.tipo === 'busca'),
    visitas: conta(eventos, (l) => l.dia === d && l.tipo === 'visita_espaco'),
    reservas: conta(reservas, (l) => l.dia === d),
    cadastros: conta(cadastros, (l) => l.dia === d),
  }));
  const total = (campo) => serie.reduce((t, d) => t + d[campo], 0);
  const confirmadas = conta(reservas, (l) => CONFIRMADAS.includes(l.status));
  return {
    de, ate, ativos,
    totais: { logins: total('logins'), buscas: total('buscas'), visitas: total('visitas'), reservas: total('reservas'), cadastros: total('cadastros'), confirmadas },
    funil: { buscas: total('buscas'), visitas: total('visitas'), reservas: total('reservas'), confirmadas, conversao: porcento(confirmadas, total('visitas')) },
    serie,
    calor: calor(horarios),
    regioes,
    espacos: espacos.map((e) => ({ ...e, conversao: porcento(e.reservas, e.visitas) })),
  };
}

const r = criarRotas('/admin', 'Administração');

r.get('/comportamento', { resumo: 'Comportamento dos usuários: uso diário, funil, horários, regiões e mapa', perfis: ['admin'], query: s.periodo }, async (req) => ({
  data: await comportamento(req.consulta.dias),
}));

export default r;
