import { z } from 'zod';

const opcional = z.string().trim().min(1).optional().catch(undefined);

const esquema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(3000),
  DATABASE_URL: z.url(),
  JWT_SEGREDO: z.string().refine((s) => Buffer.byteLength(s) >= 32, 'JWT_SEGREDO precisa de ao menos 32 bytes'),
  CORS_ORIGENS: z.string().default('').transform((s) => s.split(',').map((o) => o.trim()).filter(Boolean)),
  APP_URL: z.url().default('http://localhost:5173'),
  RESEND_API_KEY: opcional,
  EMAIL_REMETENTE: z.email().default('nao-responda@weloc.com.br'),
  SUPABASE_URL: z.url().optional().catch(undefined),
  SUPABASE_SERVICE_ROLE_KEY: opcional,
  // rotinas automáticas (GET /rotinas); sem ele a rota responde 404
  CRON_SECRET: opcional,
});

const resultado = esquema.safeParse(process.env);
if (!resultado.success) {
  console.error('Variáveis de ambiente inválidas:', z.flattenError(resultado.error).fieldErrors);
  throw new Error('Configuração inválida');
}

export const env = resultado.data;
export const producao = env.NODE_ENV === 'production';
