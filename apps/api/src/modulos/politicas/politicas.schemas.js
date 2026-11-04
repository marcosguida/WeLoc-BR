import { z } from 'zod';

const faixas = z
  .array(
    z.strictObject({
      dias_antecedencia: z.number().int().min(0).max(365),
      percentual_reembolso: z.number().int().min(0).max(100),
    }),
  )
  .min(1)
  .max(10)
  .refine((f) => new Set(f.map((x) => x.dias_antecedencia)).size === f.length, 'Dias de antecedência repetidos')
  .transform((f) => f.toSorted((a, b) => b.dias_antecedencia - a.dias_antecedencia));

const campos = { nome: z.string().trim().min(2).max(80), faixas, sinal_reembolsavel: z.boolean() };

export const criar = z.strictObject({ ...campos, sinal_reembolsavel: campos.sinal_reembolsavel.default(true) });

export const atualizar = z
  .strictObject({ nome: campos.nome.optional(), faixas: faixas.optional(), sinal_reembolsavel: campos.sinal_reembolsavel.optional() })
  .refine((o) => Object.keys(o).length > 0, 'Informe ao menos um campo');

export const params = z.strictObject({ id: z.uuid() });
