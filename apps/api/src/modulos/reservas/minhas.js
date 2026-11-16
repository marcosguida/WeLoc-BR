import { z } from 'zod';
import { Prisma } from '../../lib/prisma.js';
import { ics } from '../../lib/ics.js';
import { criarRotas } from '../../lib/rota.js';
import { detalhe, filtros, listar } from './consulta.js';

const s = {
  listar: z.strictObject(filtros),
  codigo: z.strictObject({ codigo: z.string().trim().toUpperCase().min(4).max(10) }),
};

const doCliente = (clienteId, codigo) => detalhe(Prisma.sql`r.codigo = ${codigo} AND r.cliente_id = ${clienteId}::uuid`);

const STATUS_ICS = { confirmada: 'CONFIRMED', em_uso: 'CONFIRMED', concluida: 'CONFIRMED', cancelada: 'CANCELLED', expirada: 'CANCELLED', nao_compareceu: 'CANCELLED' };

export async function agenda(clienteId, codigo) {
  const r = await doCliente(clienteId, codigo);
  return ics([{
    uid: r.id,
    inicio: r.inicio,
    fim: r.fim,
    titulo: `${r.espaco.nome} (reserva ${r.codigo})`,
    local: r.espaco.endereco,
    descricao: `${r.espaco.empresa.nome_fantasia} · ${r.convidados} convidados`,
    status: STATUS_ICS[r.status] ?? 'TENTATIVE',
  }]);
}

const r = criarRotas('/eu/reservas', 'Minhas reservas');

r.get('/', { resumo: 'Minhas reservas, com filtros por situação e período', query: s.listar, perfis: ['cliente'] }, (req) =>
  listar([Prisma.sql`r.cliente_id = ${req.usuario.id}::uuid`], req.consulta),
);

r.get('/:codigo', { resumo: 'Detalhe e recibo: espaço, horário, valores, pagamentos e política de cancelamento', params: s.codigo, perfis: ['cliente'] }, async (req) => ({
  data: await doCliente(req.usuario.id, req.parametros.codigo),
}));

r.get('/:codigo/agenda.ics', { resumo: 'Arquivo .ics para adicionar a reserva à agenda', params: s.codigo, perfis: ['cliente'] }, async (req) => {
  const conteudo = await agenda(req.usuario.id, req.parametros.codigo);
  req.res.attachment(`reserva-${req.parametros.codigo}.ics`).type('text/calendar; charset=utf-8').send(conteudo);
});

export default r;
