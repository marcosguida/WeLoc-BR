import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import { env } from './config/env.js';
import { prisma } from './lib/prisma.js';
import { documentoOpenApi, paginaDocs } from './lib/rota.js';
import { rotaNaoEncontrada, tratarErros } from './middlewares/erros.js';
import auth from './modulos/auth/auth.rotas.js';
import eu from './modulos/eu/eu.rotas.js';
import empresas from './modulos/empresas/empresas.rotas.js';
import admin from './modulos/admin/admin.rotas.js';
import equipe from './modulos/equipe/equipe.rotas.js';
import espacos from './modulos/espacos/espacos.rotas.js';
import bloqueios from './modulos/bloqueios/bloqueios.rotas.js';
import politicas from './modulos/politicas/politicas.rotas.js';
import publico from './modulos/publico/publico.rotas.js';
import reservas from './modulos/reservas/reservas.rotas.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // atrás do proxy da Vercel: IP real vem do x-forwarded-for

app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGENS }));
app.use(express.json({ limit: '100kb' }));

// Camada extra nas rotas públicas sensíveis; o bloqueio de login de verdade fica no banco.
const limitador = rateLimit({ windowMs: 15 * 60e3, limit: env.NODE_ENV === 'test' ? 10_000 : 100, standardHeaders: 'draft-8', legacyHeaders: false,
  handler: (_req, res) => res.status(429).json({ erro: { codigo: 'muitas_requisicoes', mensagem: 'Muitas tentativas. Tente novamente mais tarde.' } }) });
app.use(['/api/v1/auth', '/api/v1/empresas', '/api/v1/equipe/convites/aceitar'], limitador);

app.get('/api/v1/saude', async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ data: { status: 'ok', banco: 'ok' } });
});

const documento = documentoOpenApi();
app.get('/api/v1/docs/openapi.json', (_req, res) => res.json(documento));
app.get('/api/v1/docs', (_req, res) => {
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://fonts.googleapis.com; font-src 'self' data: https://cdn.jsdelivr.net https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self'");
  res.type('html').send(paginaDocs);
});

for (const m of [auth, eu, empresas, admin, equipe, espacos, bloqueios, politicas, publico, reservas]) app.use(`/api/v1${m.prefixo}`, m.router);

app.use(rotaNaoEncontrada);
app.use(tratarErros);

export default app;
