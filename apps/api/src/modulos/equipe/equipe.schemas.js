import { z } from 'zod';
import { cpf, email, nome, senha, telefone, token } from '../auth/auth.schemas.js';

const perfil = z.enum(['gestor', 'atendente']);
const espacos = z.array(z.uuid()).max(100);

export const convite = z.strictObject({ nome, email, perfil, espacos_permitidos: espacos.default([]) });

export const aceitar = z.strictObject({
  token,
  cpf,
  telefone,
  senha,
  aceite_termos: z.literal(true, 'É preciso aceitar os termos de uso e a política de privacidade'),
});

export const params = z.strictObject({ id: z.uuid() });

export const atualizar = z
  .strictObject({ perfil: perfil.optional(), espacos_permitidos: espacos.optional() })
  .refine((o) => Object.keys(o).length > 0, 'Informe ao menos um campo');
