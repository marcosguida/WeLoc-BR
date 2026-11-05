import { z } from 'zod';
import dayjs from 'dayjs';
import { FUSO, dateParaHora, hoje, horaLocal, localParaUtc } from '../../lib/datas.js';
import { prisma } from '../../lib/prisma.js';
import { criarRotas } from '../../lib/rota.js';
import { params } from '../../lib/campos.js';
import { ocupacao } from '../reservas/ocupacao.js';
import { espacoParaReserva } from './publicavel.js';

const MAX_DIAS = 31;

const MEIA_HORA = 30 * 60e3;

/** Janelas livres por dia, em horário de Palmas: funcionamento menos antecedência, reservas (com preparo) e bloqueios. */
export async function livres(espaco, de, ate) {
  const agora = Date.now();
  const primeiro = Math.ceil((agora + espaco.antecedencia_min * 36e5) / MEIA_HORA) * MEIA_HORA;
  const ultimo = agora + espaco.antecedencia_max * 864e5;

  const dias = [];
  for (let d = dayjs.tz(de, FUSO); d.format('YYYY-MM-DD') <= ate; d = d.add(1, 'day')) dias.push(d);
  const ocupado = (await ocupacao(prisma, espaco.id, espaco.intervalo_preparo, dias[0].toDate(), dias.at(-1).add(1, 'day').toDate()))
    .map((o) => [o.inicio.getTime(), o.fim.getTime()]);

  return dias.map((d) => {
    const data = d.format('YYYY-MM-DD');
    let janelas = espaco.horarios
      .filter((h) => h.dia_semana === d.day())
      .map((h) => [Math.max(localParaUtc(data, dateParaHora(h.abre)).getTime(), primeiro), localParaUtc(data, dateParaHora(h.fecha)).getTime()]);
    for (const [oi, of] of ocupado) {
      janelas = janelas.flatMap(([a, b]) => (of <= a || oi >= b ? [[a, b]] : [[a, oi], [of, b]].filter(([x, y]) => x < y)));
    }
    return {
      data,
      livres: janelas
        .filter(([a, b]) => b - a >= espaco.duracao_minima * 60e3 && a <= ultimo)
        .map(([a, b]) => ({ inicio: horaLocal(a), fim: horaLocal(b) })),
    };
  });
}

export const horarios = async (id, { de, ate }) => livres(await espacoParaReserva(id), de, ate);

const s = {
  horarios: z
    .strictObject({
      de: z.iso.date().optional().meta({ description: 'YYYY-MM-DD; padrão: hoje' }),
      ate: z.iso.date().optional().meta({ description: `YYYY-MM-DD; padrão: de + 6 dias; até ${MAX_DIAS} dias` }),
    })
    .transform(({ de = hoje(), ate }) => ({ de, ate: ate ?? dayjs(de).add(6, 'day').format('YYYY-MM-DD') }))
    .refine(({ de, ate }) => de <= ate && dayjs(ate).diff(de, 'day') < MAX_DIAS, { message: `ate deve ser depois de de, em até ${MAX_DIAS} dias` }),
};

const r = criarRotas('/publico', 'Vitrine pública');

r.get('/espacos/:id/horarios', { resumo: 'Horários livres do espaço, dia a dia', params, query: s.horarios }, async (req) => ({
  data: await horarios(req.parametros.id, req.consulta),
}));

export default r;
