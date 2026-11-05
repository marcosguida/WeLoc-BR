import { criarRotas } from '../../lib/rota.js';
import * as s from './publico.schemas.js';
import * as servico from './publico.servico.js';

const r = criarRotas('/publico', 'Vitrine pública');

r.get('/categorias', { resumo: 'Categorias de espaço' }, async () => ({ data: await servico.categorias() }));

r.get('/espacos', { resumo: 'Busca na vitrine (com data e horário, só espaços livres)', query: s.listar }, (req) => servico.listar(req.consulta));

r.get('/espacos/:id', { resumo: 'Página pública do espaço', params: s.params }, async (req) => ({ data: await servico.obter(req.parametros.id) }));

r.get('/espacos/:id/horarios', { resumo: 'Horários livres do espaço, dia a dia', params: s.params, query: s.horarios }, async (req) => ({
  data: await servico.horarios(req.parametros.id, req.consulta),
}));

export default r;
