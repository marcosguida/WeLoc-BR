import { z } from 'zod';
import { hora } from '../espacos/espacos.schemas.js';

// Valores não entram aqui: o servidor calcula (RN03) e o strictObject recusa o que vier a mais.
export const criar = z
  .strictObject({
    espaco_id: z.uuid(),
    data: z.iso.date().meta({ description: 'YYYY-MM-DD no fuso de Palmas' }),
    modalidade: z.enum(['hora', 'periodo', 'diaria']).default('hora'),
    inicio: hora.optional(),
    fim: hora.optional(),
    convidados: z.number().int().min(1).max(10000),
    observacoes: z.string().trim().max(500).optional(),
    aceite_regras: z.literal(true).meta({ description: 'aceite das regras do espaço' }),
  })
  .refine((r) => (r.modalidade === 'diaria' ? !r.inicio && !r.fim : r.inicio && r.fim && r.inicio < r.fim), {
    message: 'Hora e período exigem inicio < fim; diária não tem horário (ocupa o dia de funcionamento)',
  });
