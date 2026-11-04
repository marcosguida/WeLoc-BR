import { z } from 'zod';
import { paginacao } from '../../lib/paginacao.js';

export const listar = z.strictObject({
  status: z.enum(['pendente', 'aprovada', 'suspensa']).optional(),
  ...paginacao,
});

export const params = z.strictObject({ id: z.uuid() });

export const alterarStatus = z.discriminatedUnion('status', [
  // plano_id é obrigatório na primeira aprovação; numa reativação a assinatura existente é mantida
  z.strictObject({ status: z.literal('aprovada'), plano_id: z.uuid().optional() }),
  z.strictObject({ status: z.literal('suspensa') }),
]);
