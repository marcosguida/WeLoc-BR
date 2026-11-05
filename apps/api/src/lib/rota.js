import { Router } from 'express';
import { z } from 'zod';
import { createDocument } from 'zod-openapi';
import { autenticar, exigirPerfil } from './autenticar.js';

z.config(z.locales.ptBR());

const caminhos = {};

const erro = z.object({ erro: z.object({ codigo: z.string(), mensagem: z.string(), detalhes: z.unknown().optional() }) });
const respostaErro = (description) => ({ description, content: { 'application/json': { schema: erro } } });

/**
 * Cria um Router cujas rotas são validadas por Zod e registradas no OpenAPI na mesma declaração.
 * opcoes: { resumo, corpo?, params?, query?, perfis?, status? }
 *   perfis ausente = rota pública; [] = qualquer usuário logado; ['gestor', ...] = só esses perfis.
 * O handler recebe req e devolve o envelope { data, meta? }; 204 não tem corpo.
 * Para responder outro formato (ex.: .ics), o handler usa req.res e não devolve nada.
 */
export function criarRotas(prefixo, tag) {
  const router = Router();

  const definir = (metodo) => (caminho, opcoes, handler) => {
    const { resumo, corpo, params, query, perfis, status = metodo === 'post' ? 201 : 200 } = opcoes;
    const caminhoDoc = `/api/v1${prefixo}${caminho}`.replace(/\/$/, '').replace(/:(\w+)/g, '{$1}');

    (caminhos[caminhoDoc] ??= {})[metodo] = {
      tags: [tag],
      summary: resumo,
      ...(perfis && { security: [{ bearer: [] }], description: perfis.length ? `Perfis: ${perfis.join(', ')}` : 'Usuário logado' }),
      requestParams: { ...(params && { path: params }), ...(query && { query }) },
      ...(corpo && { requestBody: { required: true, content: { 'application/json': { schema: corpo } } } }),
      responses: {
        [status]: { description: status === 204 ? 'Sem conteúdo' : 'Sucesso' },
        422: respostaErro('Dados inválidos'),
        ...(perfis && { 401: respostaErro('Não autenticado'), 403: respostaErro('Perfil sem acesso') }),
      },
    };

    const validar = (req, _res, next) => {
      req.corpo = corpo ? corpo.parse(req.body ?? {}) : undefined;
      req.parametros = params ? params.parse(req.params) : req.params;
      req.consulta = query ? query.parse(req.query) : {};
      next();
    };

    const guardas = perfis ? [autenticar, ...(perfis.length ? [exigirPerfil(...perfis)] : [])] : [];
    router[metodo](caminho, ...guardas, validar, async (req, res) => {
      const resultado = await handler(req);
      if (res.headersSent) return;
      if (status === 204) res.status(204).end();
      else res.status(status).json(resultado);
    });
  };

  return { prefixo, router, get: definir('get'), post: definir('post'), put: definir('put'), patch: definir('patch'), delete: definir('delete') };
}

export const documentoOpenApi = () =>
  createDocument({
    openapi: '3.1.0',
    info: { title: 'WeLoc BR API', version: '1.0.0', description: 'Reserva e gestão de espaços em Palmas-TO' },
    components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
    paths: caminhos,
  });

export const paginaDocs = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>WeLoc BR API</title></head>
<body><div id="app"></div>
<script src="https://cdn.jsdelivr.net/npm/@scalar/api-reference@1.76.4"></script>
<script>Scalar.createApiReference('#app', { url: '/api/v1/docs/openapi.json' })</script>
</body></html>`;
