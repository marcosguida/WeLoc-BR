import { z } from 'zod';
import { Prisma, prisma } from '../../lib/prisma.js';
import { conflito, naoEncontrado } from '../../lib/erros.js';
import { FUSO, quandoLocal } from '../../lib/datas.js';
import { criarRotas } from '../../lib/rota.js';
import { params } from '../../lib/campos.js';
import { filtroEspacos } from '../espacos/acesso.js';
import { notificar } from '../notificacoes.js';
import { COLUNAS } from './consulta.js';
import { PRE_RESERVA_MIN } from './gravar.js';

const PENDENTE = Prisma.sql`status = 'aguardando_aprovacao' AND expira_em > now()`;

// RF13: de onde cada ação pode partir (onde) e o que ela grava (muda). A condição fica no UPDATE, então duas ações simultâneas não passam juntas.
const ACOES = {
  // aprovada, vira pré-reserva e o cliente tem o prazo normal para pagar (RN02, RN04)
  aprovar: {
    onde: PENDENTE,
    muda: Prisma.sql`status = 'pre_reserva', expira_em = now() + make_interval(mins => ${PRE_RESERVA_MIN}::int)`,
    erro: 'Só reserva aguardando aprovação, dentro do prazo, pode ser aprovada',
  },
  // pagamento recebido pela empresa (Pix ou no local) enquanto o gateway não chega: confirma a pré-reserva (RN04)
  confirmar_pagamento: {
    onde: Prisma.sql`status = 'pre_reserva' AND expira_em > now()`,
    muda: Prisma.sql`status = 'confirmada', expira_em = NULL`,
    erro: 'Só pré-reserva dentro do prazo pode ter o pagamento confirmado',
    pagamento: true,
  },
  recusar: { onde: PENDENTE, muda: Prisma.sql`status = 'cancelada', expira_em = NULL`, erro: 'Só reserva aguardando aprovação, dentro do prazo, pode ser recusada' },
  checkin: {
    onde: Prisma.sql`status = 'confirmada' AND (lower(periodo) AT TIME ZONE ${FUSO})::date = (now() AT TIME ZONE ${FUSO})::date`,
    muda: Prisma.sql`status = 'em_uso', checkin_em = now()`,
    erro: 'O check-in só pode ser registrado no dia de uma reserva confirmada',
  },
  concluir: { onde: Prisma.sql`status = 'em_uso'`, muda: Prisma.sql`status = 'concluida'`, erro: 'Só reserva em uso pode ser concluída' },
  nao_compareceu: {
    onde: Prisma.sql`status = 'confirmada' AND lower(periodo) <= now()`,
    muda: Prisma.sql`status = 'nao_compareceu'`,
    erro: 'Não comparecimento só depois do horário de início de uma reserva confirmada',
  },
};

// avisos ao cliente (RF17); as demais ações não geram aviso
const AVISOS = {
  aprovar: { tipo: 'reserva_aprovada', titulo: 'Reserva aprovada', texto: `aprovada. Pague em até ${PRE_RESERVA_MIN} min para confirmar` },
  recusar: { tipo: 'reserva_cancelada', titulo: 'Reserva recusada', texto: 'recusada pela empresa' },
  confirmar_pagamento: { tipo: 'reserva_aprovada', titulo: 'Reserva confirmada', texto: 'pagamento recebido. Sua reserva está confirmada' },
};

const s = {
  acao: z.strictObject({ acao: z.enum(Object.keys(ACOES)) }),
};

/** Reserva de espaço fora do alcance do usuário (outra empresa ou espaço não permitido ao atendente) responde 404. */
export async function executar(usuario, id, acao) {
  const atual = await prisma.reserva.findFirst({ where: { id, espaco: filtroEspacos(usuario) }, select: { cliente_id: true, espaco: { select: { nome: true } } } });
  if (!atual) throw naoEncontrado('Reserva');
  const { onde, muda, erro, pagamento } = ACOES[acao];
  const reserva = await prisma.$transaction(async (tx) => {
    const [linha] = await tx.$queryRaw`
      UPDATE reserva r SET ${muda}, atualizado_em = now() WHERE r.id = ${id}::uuid AND ${onde}
      RETURNING ${COLUNAS}, r.checkin_em`;
    if (!linha) throw conflito('transicao_invalida', erro);
    if (pagamento) {
      await tx.pagamento.create({ data: { reserva_id: id, tipo: 'integral', metodo: 'local', status: 'aprovado', valor_centavos: linha.valor_total_centavos, pago_em: new Date() } });
    }
    return linha;
  });
  if (AVISOS[acao]) {
    const { texto, ...aviso } = AVISOS[acao];
    await notificar({ id: atual.cliente_id }, {
      ...aviso, mensagem: `${atual.espaco.nome}, ${quandoLocal(reserva.inicio)}: ${texto}.`, link: `/minhas-reservas/${reserva.codigo}`, email: true,
    });
  }
  return reserva;
}

const r = criarRotas('/reservas', 'Reservas');

r.patch('/:id', { resumo: 'Aprova, recusa, confirma o pagamento, registra check-in, conclusão ou não comparecimento', params, corpo: s.acao, perfis: ['gestor', 'atendente'] }, async (req) => ({
  data: await executar(req.usuario, req.parametros.id, req.corpo.acao),
}));

export default r;
