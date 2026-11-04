import { z } from 'zod';
import { nome, telefone } from '../auth/auth.schemas.js';

export const atualizar = z
  .strictObject({
    nome: nome.optional(),
    telefone: telefone.optional(),
    whatsapp_optin: z.boolean().optional(),
    preferencias: z
      .strictObject({
        lembretes_email: z.boolean().optional(),
        novidades_email: z.boolean().optional(),
      })
      .optional(),
  })
  .refine((o) => Object.keys(o).length > 0, 'Informe ao menos um campo');

export const excluir = z.strictObject({ senha: z.string().min(1).max(200) });
