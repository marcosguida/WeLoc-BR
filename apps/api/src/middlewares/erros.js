import { ZodError, z } from 'zod';
import { ErroApi } from '../lib/erros.js';
import { log } from '../lib/log.js';
import { producao } from '../config/env.js';

const responder = (res, status, codigo, mensagem, detalhes) =>
  res.status(status).json({ erro: { codigo, mensagem, ...(detalhes && { detalhes }) } });

export const rotaNaoEncontrada = (_req, res) => responder(res, 404, 'rota_nao_encontrada', 'Rota não encontrada');

// o Express reconhece o tratador de erros pelos 4 parâmetros: _next precisa existir
export function tratarErros(erro, req, res, _next) {
  if (erro instanceof ErroApi) return responder(res, erro.status, erro.codigo, erro.message, erro.detalhes);
  if (erro instanceof ZodError) return responder(res, 422, 'dados_invalidos', 'Dados inválidos', z.flattenError(erro));
  if (erro.type === 'entity.parse.failed') return responder(res, 400, 'json_invalido', 'JSON inválido');
  if (erro.type === 'entity.too.large') return responder(res, 413, 'corpo_grande', 'Corpo da requisição grande demais');
  if (erro.code === 'P2002') return responder(res, 409, 'duplicado', 'Registro já existe');
  if (erro.code === 'P2025') return responder(res, 404, 'nao_encontrado', 'Recurso não encontrado');

  log.error({ err: erro, metodo: req.method, rota: req.route?.path }, 'erro inesperado');
  return responder(res, 500, 'erro_interno', 'Erro interno', producao ? undefined : { mensagem: erro.message, stack: erro.stack });
}
