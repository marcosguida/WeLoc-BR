import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { invalido } from '../../lib/erros.js';
import { dateParaHora, horaParaDate } from '../../lib/datas.js';
import { criarRotas } from '../../lib/rota.js';
import { diaSemana, hora, params } from '../../lib/campos.js';
import { exigirEspaco } from './acesso.js';

export const formatarHorario = (h) => ({ ...h, abre: dateParaHora(h.abre), fecha: dateParaHora(h.fecha) });

export const sobrepoe = (a, b) => a.inicio < b.fim && b.inicio < a.fim;

export async function definirHorarios(usuario, id, { horarios }) {
  for (const [i, a] of horarios.entries()) {
    for (const b of horarios.slice(i + 1)) {
      if (a.dia_semana === b.dia_semana && sobrepoe({ inicio: a.abre, fim: a.fecha }, { inicio: b.abre, fim: b.fecha })) {
        throw invalido('horarios_sobrepostos', 'Há horários sobrepostos no mesmo dia');
      }
    }
  }
  return prisma.$transaction(async (tx) => {
    await exigirEspaco(tx, usuario, id);
    await tx.horario_funcionamento.deleteMany({ where: { espaco_id: id } });
    await tx.horario_funcionamento.createMany({
      data: horarios.map((h) => ({ espaco_id: id, dia_semana: h.dia_semana, abre: horaParaDate(h.abre), fecha: horaParaDate(h.fecha) })),
    });
    const salvos = await tx.horario_funcionamento.findMany({
      where: { espaco_id: id },
      select: { id: true, dia_semana: true, abre: true, fecha: true },
      orderBy: [{ dia_semana: 'asc' }, { abre: 'asc' }],
    });
    return salvos.map(formatarHorario);
  });
}

const s = {
  horarios: z.strictObject({
    horarios: z
      .array(z.strictObject({ dia_semana: diaSemana, abre: hora, fecha: hora }).refine((h) => h.abre < h.fecha, 'abre deve ser antes de fecha'))
      .max(50),
  }),
};

const r = criarRotas('/espacos', 'Espaços');
const gestor = ['gestor'];

r.put('/:id/horarios', { resumo: 'Substitui o horário de funcionamento semanal', perfis: gestor, params, corpo: s.horarios, status: 200 }, async (req) => ({
  data: await definirHorarios(req.usuario, req.parametros.id, req.corpo),
}));

export default r;
