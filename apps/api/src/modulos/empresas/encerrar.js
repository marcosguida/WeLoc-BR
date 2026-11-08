import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { prisma } from '../../lib/prisma.js';
import { ErroApi, conflito, invalido } from '../../lib/erros.js';
import { criarRotas } from '../../lib/rota.js';
import { anonimizar } from '../eu.js';

const s = {
  encerrar: z.strictObject({ senha: z.string().min(1).max(200), confirmacao: z.string().trim().max(100) }),
};

/**
 * Encerra a conta da empresa: apaga a assinatura e as cobranças, tira os espaços da vitrine, desfaz convites e
 * anonimiza a conta de todos os membros (LGPD). Reservas passadas ficam para o histórico dos clientes.
 * Não encerra com reserva futura ativa: o cliente precisa ser atendido ou ter a reserva cancelada antes.
 */
export async function encerrar(usuario, { senha, confirmacao }) {
  const u = await prisma.usuario.findUnique({ where: { id: usuario.id }, select: { senha_hash: true } });
  if (!(await bcrypt.compare(senha, u.senha_hash))) throw new ErroApi(401, 'senha_incorreta', 'Senha incorreta');

  await prisma.$transaction(async (tx) => {
    const [empresa] = await tx.$queryRaw`SELECT id, nome_fantasia FROM empresa WHERE id = ${usuario.empresaId}::uuid FOR UPDATE`;
    if (confirmacao !== empresa.nome_fantasia) throw invalido('confirmacao_incorreta', `Digite exatamente "${empresa.nome_fantasia}" para confirmar`);
    const [{ futuras }] = await tx.$queryRaw`
      SELECT count(*)::int AS futuras FROM reserva r JOIN espaco e ON e.id = r.espaco_id
       WHERE e.empresa_id = ${usuario.empresaId}::uuid AND upper(r.periodo) > now()
         AND (r.status IN ('confirmada', 'em_uso') OR (r.status IN ('pre_reserva', 'aguardando_aprovacao') AND r.expira_em > now()))`;
    if (futuras > 0) throw conflito('reservas_futuras', `Há ${futuras} reserva(s) futura(s) ativa(s). Cancele ou conclua antes de encerrar a conta.`);

    await tx.assinatura_empresa.deleteMany({ where: { empresa_id: usuario.empresaId } }); // as faturas saem em cascata
    await tx.espaco.updateMany({ where: { empresa_id: usuario.empresaId }, data: { ativo: false } });
    await tx.token.deleteMany({ where: { empresa_id: usuario.empresaId } });
    const membros = await tx.membro_empresa.findMany({ where: { empresa_id: usuario.empresaId }, select: { usuario_id: true } });
    for (const m of membros) await anonimizar(tx, m.usuario_id);
    await tx.empresa.update({ where: { id: usuario.empresaId }, data: { status: 'encerrada', encerrada_em: new Date(), status_alterado_por: usuario.id, status_alterado_em: new Date() } });
  });
}

const r = criarRotas('', 'Empresa');

r.delete('/empresa', { resumo: 'Encerra a conta da empresa (apaga assinatura e cobranças; exige senha e o nome da empresa)', perfis: ['gestor'], corpo: s.encerrar, status: 204 }, (req) =>
  encerrar(req.usuario, req.corpo));

export default r;
