import { criarRotas } from '../../lib/rota.js';
import * as s from './admin.schemas.js';
import * as servico from './admin.servico.js';

const r = criarRotas('/admin', 'Administração');

r.get('/empresas', { resumo: 'Lista empresas (filtro por status)', perfis: ['admin'], query: s.listar }, (req) => servico.listar(req.consulta));

r.patch('/empresas/:id', { resumo: 'Aprova (cria teste de 14 dias) ou suspende uma empresa', perfis: ['admin'], params: s.params, corpo: s.alterarStatus }, async (req) => ({
  data: await servico.alterarStatus(req.usuario.id, req.parametros.id, req.corpo),
}));

export default r;
