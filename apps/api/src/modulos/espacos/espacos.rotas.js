import { criarRotas } from '../../lib/rota.js';
import * as s from './espacos.schemas.js';
import * as servico from './espacos.servico.js';

const r = criarRotas('/espacos', 'Espaços');
const gestor = ['gestor'];
const painel = ['gestor', 'atendente'];

r.get('/', { resumo: 'Lista os espaços da empresa', perfis: painel, query: s.listar }, (req) => servico.listar(req.usuario, req.consulta));

r.post('/', { resumo: 'Cadastra espaço (respeita o limite de espaços ativos do plano)', perfis: gestor, corpo: s.criar }, async (req) => ({
  data: await servico.criar(req.usuario.empresaId, req.corpo),
}));

r.get('/:id', { resumo: 'Detalhe do espaço com fotos, horários e tarifas', perfis: painel, params: s.params }, async (req) => ({
  data: await servico.obter(req.usuario, req.parametros.id),
}));

r.patch('/:id', { resumo: 'Atualiza, ativa ou desativa o espaço', perfis: gestor, params: s.params, corpo: s.atualizar }, async (req) => ({
  data: await servico.atualizar(req.usuario, req.parametros.id, req.corpo),
}));

r.delete('/:id', { resumo: 'Exclui o espaço (só se não tiver reservas)', perfis: gestor, params: s.params, status: 204 }, (req) =>
  servico.remover(req.usuario, req.parametros.id),
);

r.put('/:id/horarios', { resumo: 'Substitui o horário de funcionamento semanal', perfis: gestor, params: s.params, corpo: s.horarios, status: 200 }, async (req) => ({
  data: await servico.definirHorarios(req.usuario, req.parametros.id, req.corpo),
}));

r.get('/:id/tarifas', { resumo: 'Lista as tarifas do espaço', perfis: gestor, params: s.params }, async (req) => ({
  data: await servico.listarTarifas(req.usuario, req.parametros.id),
}));

r.post('/:id/tarifas', { resumo: 'Cria tarifa (faixas do mesmo dia não se sobrepõem)', perfis: gestor, params: s.params, corpo: s.tarifa }, async (req) => ({
  data: await servico.criarTarifa(req.usuario, req.parametros.id, req.corpo),
}));

r.put('/:id/tarifas/:tarifaId', { resumo: 'Substitui uma tarifa', perfis: gestor, params: s.paramsTarifa, corpo: s.tarifa }, async (req) => ({
  data: await servico.atualizarTarifa(req.usuario, req.parametros.id, req.parametros.tarifaId, req.corpo),
}));

r.delete('/:id/tarifas/:tarifaId', { resumo: 'Remove uma tarifa', perfis: gestor, params: s.paramsTarifa, status: 204 }, (req) =>
  servico.removerTarifa(req.usuario, req.parametros.id, req.parametros.tarifaId),
);

r.post('/:id/fotos/url-upload', { resumo: 'Gera URL assinada para enviar a foto direto ao Storage (PUT)', perfis: gestor, params: s.params, corpo: s.urlUpload, status: 200 }, async (req) => ({
  data: await servico.gerarUrlUpload(req.usuario, req.parametros.id, req.corpo),
}));

r.post('/:id/fotos', { resumo: 'Registra a foto já enviada (até 10 por espaço)', perfis: gestor, params: s.params, corpo: s.foto }, async (req) => ({
  data: await servico.registrarFoto(req.usuario, req.parametros.id, req.corpo),
}));

r.delete('/:id/fotos/:fotoId', { resumo: 'Remove uma foto', perfis: gestor, params: s.paramsFoto, status: 204 }, (req) =>
  servico.removerFoto(req.usuario, req.parametros.id, req.parametros.fotoId),
);

export default r;
