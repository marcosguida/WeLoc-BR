import { criarRotas } from '../../lib/rota.js';
import * as s from './reservas.schemas.js';
import * as servico from './reservas.servico.js';

const r = criarRotas('/reservas', 'Reservas');

r.post('/', { resumo: 'Cria a pré-reserva (ou pedido de aprovação) com valor calculado no servidor', corpo: s.criar, perfis: ['cliente'] }, async (req) => ({
  data: await servico.criar(req.usuario.id, req.corpo),
}));

export default r;
