import { criarRotas } from '../../lib/rota.js';
import * as s from './equipe.schemas.js';
import * as servico from './equipe.servico.js';

const r = criarRotas('/equipe', 'Equipe');
const gestor = ['gestor'];

r.get('/', { resumo: 'Membros e convites pendentes', perfis: gestor }, async (req) => ({ data: await servico.listar(req.usuario.empresaId) }));

r.post('/convites', { resumo: 'Convida um membro por e-mail (vale 48 h; respeita o limite do plano)', perfis: gestor, corpo: s.convite }, async (req) => ({
  data: await servico.convidar(req.usuario.empresaId, req.corpo),
}));

r.post('/convites/aceitar', { resumo: 'Aceita o convite e cria a conta do membro', corpo: s.aceitar }, async (req) => ({ data: await servico.aceitar(req.corpo) }));

r.patch('/:id', { resumo: 'Altera perfil ou espaços permitidos', perfis: gestor, params: s.params, corpo: s.atualizar }, async (req) => ({
  data: await servico.atualizar(req.usuario.empresaId, req.parametros.id, req.corpo),
}));

r.delete('/:id', { resumo: 'Remove um membro (a empresa mantém ao menos um gestor)', perfis: gestor, params: s.params, status: 204 }, (req) =>
  servico.remover(req.usuario.empresaId, req.parametros.id),
);

export default r;
