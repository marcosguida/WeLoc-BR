import dayjs from 'dayjs';
import { prisma } from '../../lib/prisma.js';
import { ErroApi } from '../../lib/erros.js';
import { agoraLocal, hoje } from '../../lib/datas.js';
import { ocupacao } from './ocupacao.js';
import { aplicarRegras } from './regras.js';

const MESES_A_FRENTE = 3; // RN13
const PASSO = { semanal: 7, quinzenal: 14 };

/** Datas da série de hoje em diante, até o término ou 3 meses à frente. */
export function datasDaSerie({ frequencia, dia_semana, data_inicio, data_fim }) {
  const limite = [data_fim, agoraLocal().add(MESES_A_FRENTE, 'month').format('YYYY-MM-DD')].filter(Boolean).sort()[0];
  let d = dayjs([data_inicio, hoje()].sort().at(-1));
  while (d.day() !== dia_semana) d = d.add(1, 'day');
  // a série quinzenal conta a partir da primeira data, não de hoje
  if (frequencia === 'quinzenal') {
    const primeira = dayjs(data_inicio).add((dia_semana - dayjs(data_inicio).day() + 7) % 7, 'day');
    if (d.diff(primeira, 'day') % 14) d = d.add(7, 'day');
  }
  const datas = [];
  for (; d.format('YYYY-MM-DD') <= limite; d = d.add(PASSO[frequencia], 'day')) datas.push(d.format('YYYY-MM-DD'));
  return datas;
}

export const pedidoDe = (r, data) => ({ espaco_id: r.espaco_id, data, modalidade: 'hora', inicio: r.inicio, fim: r.fim, convidados: r.convidados, observacoes: r.observacoes });

/** Regras e conflitos de cada data, sem gravar. */
export async function verificar(espaco, r, datas) {
  const conflitos = await Promise.all(datas.map(async (data) => {
    try {
      const { inicio, termino } = aplicarRegras(espaco, pedidoDe(r, data));
      if ((await ocupacao(prisma, espaco.id, espaco.intervalo_preparo, inicio, termino)).length) return { data, codigo: 'horario_ocupado' };
    } catch (e) {
      if (!(e instanceof ErroApi)) throw e;
      return { data, codigo: e.codigo, mensagem: e.message };
    }
  }));
  return conflitos.filter(Boolean);
}
