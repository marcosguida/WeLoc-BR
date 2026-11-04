import { criarRotas } from '../../lib/rota.js';
import * as s from './eu.schemas.js';
import * as servico from './eu.servico.js';

const r = criarRotas('/eu', 'Minha conta (LGPD)');

r.get('/dados', { resumo: 'Exporta meus dados pessoais em JSON', perfis: [] }, async (req) => ({ data: await servico.exportar(req.usuario.id) }));

r.patch('/', { resumo: 'Atualiza nome, telefone, preferências e consentimento de WhatsApp', perfis: [], corpo: s.atualizar }, async (req) => ({
  data: await servico.atualizar(req.usuario.id, req.corpo),
}));

r.delete('/', { resumo: 'Exclui a conta por anonimização (exige a senha)', perfis: [], corpo: s.excluir, status: 204 }, (req) => servico.excluir(req.usuario, req.corpo));

export default r;
