import { criarRotas } from '../../lib/rota.js';
import * as s from './politicas.schemas.js';
import * as servico from './politicas.servico.js';

const r = criarRotas('/politicas-cancelamento', 'Políticas de cancelamento');
const gestor = ['gestor'];

r.get('/', { resumo: 'Lista as políticas da empresa', perfis: gestor }, async (req) => ({ data: await servico.listar(req.usuario.empresaId) }));

r.post('/', { resumo: 'Cria política (faixas de reembolso por dias de antecedência)', perfis: gestor, corpo: s.criar }, async (req) => ({
  data: await servico.criar(req.usuario.empresaId, req.corpo),
}));

r.patch('/:id', { resumo: 'Altera política', perfis: gestor, params: s.params, corpo: s.atualizar }, async (req) => ({
  data: await servico.atualizar(req.usuario.empresaId, req.parametros.id, req.corpo),
}));

r.delete('/:id', { resumo: 'Remove política', perfis: gestor, params: s.params, status: 204 }, (req) => servico.remover(req.usuario.empresaId, req.parametros.id));

export default r;
