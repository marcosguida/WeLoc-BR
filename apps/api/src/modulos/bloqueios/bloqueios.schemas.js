import { z } from 'zod';
import { paginacao } from '../../lib/paginacao.js';

const instante = z.iso.datetime({ offset: true }).transform((s) => new Date(s));

export const listar = z.strictObject({ espaco_id: z.uuid().optional(), de: instante.optional(), ate: instante.optional(), ...paginacao });

export const params = z.strictObject({ id: z.uuid() });

const campos = { espaco_id: z.uuid(), inicio: instante, fim: instante, motivo: z.string().trim().max(200).nullable().default(null) };

export const criar = z.strictObject(campos).refine((b) => b.inicio < b.fim, 'inicio deve ser antes de fim');

export const atualizar = z
  .strictObject({ inicio: campos.inicio.optional(), fim: campos.fim.optional(), motivo: campos.motivo.optional() })
  .refine((o) => Object.keys(o).length > 0, 'Informe ao menos um campo');
