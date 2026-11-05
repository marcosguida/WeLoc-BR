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

// Swagger UI por CDN: a Vercel ignora o express.static, então o swagger-ui-express não serviria os arquivos.
const SWAGGER = 'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.33.3';
export const paginaDocs = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>WeLoc BR API</title>
<link rel="stylesheet" href="${SWAGGER}/swagger-ui.css"></head>
<body><div id="swagger-ui"></div>
<script src="${SWAGGER}/swagger-ui-bundle.js"></script>
<script>
const ui = SwaggerUIBundle({
  url: '/api/v1/docs/openapi.json', dom_id: '#swagger-ui', tryItOutEnabled: true, persistAuthorization: true,
  // login, cadastro e aceite de convite devolvem token: ele já vai para o botão Authorize
  responseInterceptor: (r) => { const t = r.body?.data?.token; if (t) ui.preauthorizeApiKey('bearer', t); return r; },
});
</script>
</body></html>`;
