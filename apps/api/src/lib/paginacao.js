import { z } from 'zod';

export const paginacao = {
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(50).default(20),
};

export const pular = ({ pagina, limite }) => ({ skip: (pagina - 1) * limite, take: limite });

export const meta = ({ pagina, limite }, total) => ({ pagina, limite, total });
