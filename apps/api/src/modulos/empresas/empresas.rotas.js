import { criarRotas } from '../../lib/rota.js';
import * as s from './empresas.schemas.js';
import * as servico from './empresas.servico.js';

const r = criarRotas('', 'Empresa');

r.post('/empresas', { resumo: 'Cadastro de empresa locadora (fica pendente) e do gestor principal', corpo: s.cadastro }, async (req) => ({
  data: await servico.cadastrar(req.corpo),
}));

r.get('/empresa', { resumo: 'Dados da minha empresa', perfis: ['gestor', 'atendente'] }, async (req) => ({ data: await servico.obter(req.usuario.empresaId) }));

r.patch('/empresa', { resumo: 'Atualiza os dados da minha empresa', perfis: ['gestor'], corpo: s.atualizar }, async (req) => ({
  data: await servico.atualizar(req.usuario.empresaId, req.corpo),
}));

export default r;
