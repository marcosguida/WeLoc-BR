import { z } from 'zod';
import { paginacao } from '../../lib/paginacao.js';
import { hora } from '../espacos/espacos.schemas.js';

export const listar = z
  .strictObject({
    categoria_id: z.uuid().optional(),
    regiao: z.string().trim().min(2).max(60).optional(),
    capacidade: z.coerce.number().int().min(1).optional().meta({ description: 'número de pessoas' }),
    preco_max: z.coerce.number().int().min(1).optional().meta({ description: 'centavos' }),
    comodidades: z
      .string()
      .max(500)
      .transform((s) => s.split(',').map((c) => c.trim()).filter(Boolean))
      .optional()
      .meta({ description: 'separadas por vírgula; o espaço precisa ter todas' }),
    data: z.iso.date().optional().meta({ description: 'YYYY-MM-DD no fuso de Palmas' }),
    inicio: hora.optional(),
    fim: hora.optional(),
    ...paginacao,
  })
  .refine((q) => [q.data, q.inicio, q.fim].every((v) => v === undefined) || [q.data, q.inicio, q.fim].every((v) => v !== undefined), {
    message: 'Informe data, inicio e fim juntos',
  })
  .refine((q) => !q.inicio || q.inicio < q.fim, { message: 'inicio deve ser antes de fim' });

export const params = z.strictObject({ id: z.uuid() });
