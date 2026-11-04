import { criarRotas } from '../../lib/rota.js';
import * as s from './bloqueios.schemas.js';
import * as servico from './bloqueios.servico.js';

const r = criarRotas('/bloqueios', 'Bloqueios');
const painel = ['gestor', 'atendente'];

r.get('/', { resumo: 'Lista bloqueios (filtros: espaço e período)', perfis: painel, query: s.listar }, (req) => servico.listar(req.usuario, req.consulta));

r.post('/', { resumo: 'Bloqueia um período do espaço', perfis: painel, corpo: s.criar }, async (req) => ({ data: await servico.criar(req.usuario, req.corpo) }));

r.patch('/:id', { resumo: 'Altera um bloqueio', perfis: painel, params: s.params, corpo: s.atualizar }, async (req) => ({
  data: await servico.atualizar(req.usuario, req.parametros.id, req.corpo),
}));

r.delete('/:id', { resumo: 'Remove um bloqueio', perfis: painel, params: s.params, status: 204 }, (req) => servico.remover(req.usuario, req.parametros.id));

export default r;
