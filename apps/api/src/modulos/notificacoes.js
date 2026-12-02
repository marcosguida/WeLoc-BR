import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { log } from '../lib/log.js';
import { enviarEmail } from '../lib/email.js';
import { naoEncontrado } from '../lib/erros.js';
import { criarRotas } from '../lib/rota.js';
import { params } from '../lib/campos.js';
import { meta, paginacao, pular } from '../lib/paginacao.js';

/** Eventos que geram aviso hoje (RF17). Cada um pode ser desligado no sistema em preferencias.avisos. */
export const TIPOS = [
  'nova_reserva', 'aprovacao_pendente', 'reserva_aprovada', 'reserva_cancelada', 'empresa_pendente', 'plano_contratado', 'documento_enviado', 'documento_analisado',
  'pagamento', 'reserva_reagendada', 'lembrete', 'avaliacao', 'assinatura',
];

const s = {
  listar: z.strictObject(paginacao),
};

/** Quem opera o espaço: gestores e atendentes com o espaço permitido (lista vazia = todos). */
export const equipeDoEspaco = (espacoId) => ({
  membro: {
    empresa: { espacos: { some: { id: espacoId } } },
    OR: [{ perfil: 'gestor' }, { espacos_permitidos: { isEmpty: true } }, { espacos_permitidos: { has: espacoId } }],
  },
});

/**
 * Grava o aviso para cada usuário de `para` (um `where` de usuario) que não o desligou.
 * `email: true` manda o mesmo aviso por e-mail. Reserva, pagamento e assinatura não se desligam no e-mail;
 * só o lembrete segue preferencias.lembretes_email.
 * Falha aqui não desfaz a ação que gerou o aviso: só vai para o log.
 */
export async function notificar(para, { tipo, titulo, mensagem, link, email = false }) {
  try {
    const usuarios = await prisma.usuario.findMany({ where: { ...para, excluido_em: null }, select: { id: true, email: true, preferencias: true } });
    const data = usuarios.filter((u) => u.preferencias?.avisos?.[tipo]?.sistema !== false).map((u) => ({ usuario_id: u.id, tipo, titulo, mensagem, link }));
    if (data.length) await prisma.notificacao.createMany({ data });
    if (email) {
      const destinos = usuarios.filter((u) => tipo !== 'lembrete' || u.preferencias?.lembretes_email !== false);
      await Promise.all(destinos.map((u) => enviarEmail('aviso', u.email, { titulo, mensagem, link })));
    }
  } catch (e) {
    log.error({ err: e, tipo }, 'falha ao gravar notificação');
  }
}

export async function listar(usuarioId, pagina) {
  const onde = { usuario_id: usuarioId };
  const [itens, total, nao_lidas] = await Promise.all([
    prisma.notificacao.findMany({
      where: onde, orderBy: { criado_em: 'desc' }, ...pular(pagina),
      select: { id: true, tipo: true, titulo: true, mensagem: true, link: true, lida_em: true, criado_em: true },
    }),
    prisma.notificacao.count({ where: onde }),
    prisma.notificacao.count({ where: { ...onde, lida_em: null } }),
  ]);
  return { data: itens, meta: { ...meta(pagina, total), nao_lidas } };
}

/** Notificação de outro usuário responde 404. Marcar de novo mantém a data da primeira leitura. */
export async function marcarLida(usuarioId, id) {
  const n = await prisma.notificacao.findFirst({ where: { id, usuario_id: usuarioId }, select: { lida_em: true } });
  if (!n) throw naoEncontrado('Notificação');
  const lida_em = n.lida_em ?? (await prisma.notificacao.update({ where: { id }, data: { lida_em: new Date() } })).lida_em;
  return { id, lida_em };
}

const r = criarRotas('/notificacoes', 'Notificações');

r.get('/', { resumo: 'Lista as notificações do usuário; meta.nao_lidas é o contador do sino', query: s.listar, perfis: [] }, async (req) =>
  listar(req.usuario.id, req.consulta));

r.patch('/:id/lida', { resumo: 'Marca a notificação como lida', params, perfis: [] }, async (req) => ({
  data: await marcarLida(req.usuario.id, req.parametros.id),
}));

export default r;
