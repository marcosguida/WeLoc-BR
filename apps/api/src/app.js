import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import { env } from './lib/env.js';
import { log } from './lib/log.js';
import { prisma } from './lib/prisma.js';
import { documentoOpenApi, paginaDocs } from './lib/rota.js';
import { rotaNaoEncontrada, tratarErros } from './lib/erros.js';
import adminEmpresas from './modulos/admin/empresas.js';
import adminFinanceiro from './modulos/admin/financeiro.js';
import adminClientes from './modulos/admin/clientes.js';
import adminDocumentos from './modulos/admin/documentos.js';
import documentosEmpresa from './modulos/empresas/documentos.js';
import bloqueios from './modulos/bloqueios.js';
import eu from './modulos/eu.js';
import politicas from './modulos/politicas.js';
import cadastroCliente from './modulos/auth/cadastro.js';
import login from './modulos/auth/login.js';
import senha from './modulos/auth/senha.js';
import cadastroEmpresa from './modulos/empresas/cadastro.js';
import empresa from './modulos/empresas/empresa.js';
import convites from './modulos/equipe/convites.js';
import membros from './modulos/equipe/membros.js';
import cadastroEspaco from './modulos/espacos/cadastro.js';
import consultaEspacos from './modulos/espacos/consulta.js';
import horarios from './modulos/espacos/horarios.js';
import tarifas from './modulos/espacos/tarifas.js';
import fotos from './modulos/espacos/fotos.js';
import busca from './modulos/publico/busca.js';
import paginaEspaco from './modulos/publico/espaco.js';
import horariosLivres from './modulos/publico/horarios.js';
import reservas from './modulos/reservas/criar.js';
import minhasReservas from './modulos/reservas/minhas.js';
import andamento from './modulos/reservas/andamento.js';
import clientes from './modulos/reservas/clientes.js';
import balcao from './modulos/reservas/balcao.js';
import calendario from './modulos/reservas/calendario.js';
import agenda from './modulos/reservas/agenda.js';
import recorrencias from './modulos/reservas/recorrencias.js';
import notificacoes from './modulos/notificacoes.js';
import assinaturaResumo from './modulos/assinatura/resumo.js';
import assinaturaPlano from './modulos/assinatura/plano.js';
import comprovante from './modulos/assinatura/comprovante.js';
import encerrarEmpresa from './modulos/empresas/encerrar.js';
import operacao from './modulos/reservas/operacao.js';
import relatorios from './modulos/relatorios.js';
import fidelidade from './modulos/fidelidade.js';
import adminComportamento from './modulos/admin/comportamento.js';
import pagamentos from './modulos/pagamentos.js';
import cancelamento from './modulos/reservas/cancelar.js';
import reagendamento from './modulos/reservas/reagendar.js';
import avaliacoes from './modulos/avaliacoes.js';
import financeiro from './modulos/financeiro.js';
import rotinas from './modulos/rotinas.js';
import extrato from './modulos/reservas/extrato.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // atrás do proxy da Vercel: IP real vem do x-forwarded-for

app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGENS }));
app.use(express.json({ limit: '100kb' }));

// Camada extra nas rotas públicas sensíveis; o bloqueio de login de verdade fica no banco.
const muitas = (_req, res) => res.status(429).json({ erro: { codigo: 'muitas_requisicoes', mensagem: 'Muitas tentativas. Tente novamente mais tarde.' } });
const limitador = rateLimit({ windowMs: 15 * 60e3, limit: env.NODE_ENV === 'test' ? 10_000 : 100, standardHeaders: 'draft-8', legacyHeaders: false, handler: muitas });
app.use(['/api/v1/auth', '/api/v1/empresas', '/api/v1/equipe/convites/aceitar'], limitador);
// ponytail: contador em memória, um por instância serverless; para limite global, store no Postgres ou Redis
const limitadorEscrita = rateLimit({ windowMs: 60e3, limit: env.NODE_ENV === 'test' ? 10_000 : 30, standardHeaders: 'draft-8', legacyHeaders: false, handler: muitas });
app.post(['/api/v1/reservas', '/api/v1/eu/reservas/{*resto}', '/api/v1/pagamentos/{*resto}'], limitadorEscrita);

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

const rotas = [
  adminEmpresas, bloqueios, eu, politicas, cadastroCliente, login,
  senha, cadastroEmpresa, empresa, convites, membros, cadastroEspaco,
  consultaEspacos, horarios, tarifas, fotos, busca, paginaEspaco,
  horariosLivres, reservas, minhasReservas, andamento, clientes, balcao,
  calendario, agenda, recorrencias, notificacoes, assinaturaResumo, assinaturaPlano,
  comprovante, encerrarEmpresa, adminFinanceiro, adminClientes, adminDocumentos,
  documentosEmpresa, operacao, relatorios, fidelidade, adminComportamento,
  pagamentos, cancelamento, reagendamento, avaliacoes, financeiro, rotinas, extrato,
];
for (const m of rotas) app.use(`/api/v1${m.prefixo}`, m.router);

app.use(rotaNaoEncontrada);
app.use(tratarErros);

export default app;

// `npm run dev` roda este arquivo direto; a Vercel e os testes só o importam
if (import.meta.main) app.listen(env.PORT, () => log.info(`API em http://localhost:${env.PORT}/api/v1 (docs em /api/v1/docs)`));
