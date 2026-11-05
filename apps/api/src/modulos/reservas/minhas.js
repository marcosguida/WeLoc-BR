import { z } from 'zod';
import { Prisma, prisma } from '../../lib/prisma.js';
import { naoEncontrado } from '../../lib/erros.js';
import { ics } from '../../lib/ics.js';
import { criarRotas } from '../../lib/rota.js';
import { COLUNAS, filtros, listar } from './consulta.js';

const s = {
  listar: z.strictObject(filtros),
  codigo: z.strictObject({ codigo: z.string().trim().toUpperCase().min(4).max(10) }),
};

/** RF11: detalhe e dados do comprovante. Reserva de outro cliente responde 404. */
export async function detalhe(clienteId, codigo) {
  const [reserva] = await prisma.$queryRaw`
    SELECT ${COLUNAS}, r.observacoes, r.politica_cancelamento, r.espaco_id FROM reserva r
     WHERE r.codigo = ${codigo} AND r.cliente_id = ${clienteId}::uuid`;
  if (!reserva) throw naoEncontrado('Reserva');
  const { espaco_id, ...dados } = reserva;
  const [espaco, pagamentos] = await Promise.all([
    prisma.espaco.findUnique({
      where: { id: espaco_id },
      select: {
        id: true, nome: true, endereco: true, regiao: true, latitude: true, longitude: true, regras: true,
        empresa: { select: { nome_fantasia: true, whatsapp: true } },
      },
    }),
    prisma.pagamento.findMany({
      where: { reserva_id: reserva.id },
      select: { tipo: true, metodo: true, status: true, valor_centavos: true, vencimento: true, pago_em: true },
      orderBy: { criado_em: 'asc' },
    }),
  ]);
  // politica_cancelamento é a cópia gravada na criação: vale a da data da reserva (RN06)
  return { ...dados, espaco, pagamentos };
}

const STATUS_ICS = { confirmada: 'CONFIRMED', em_uso: 'CONFIRMED', concluida: 'CONFIRMED', cancelada: 'CANCELLED', expirada: 'CANCELLED', nao_compareceu: 'CANCELLED' };

export async function agenda(clienteId, codigo) {
  const r = await detalhe(clienteId, codigo);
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

r.get('/:codigo', { resumo: 'Detalhe e comprovante: espaço, horário, valores, pagamentos e política de cancelamento', params: s.codigo, perfis: ['cliente'] }, async (req) => ({
  data: await detalhe(req.usuario.id, req.parametros.codigo),
}));

r.get('/:codigo/agenda.ics', { resumo: 'Arquivo .ics para adicionar a reserva à agenda', params: s.codigo, perfis: ['cliente'] }, async (req) => {
  const conteudo = await agenda(req.usuario.id, req.parametros.codigo);
  req.res.attachment(`reserva-${req.parametros.codigo}.ics`).type('text/calendar; charset=utf-8').send(conteudo);
});

export default r;
