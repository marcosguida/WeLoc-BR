import { prisma } from '../../lib/prisma.js';
import { invalido, naoEncontrado } from '../../lib/erros.js';
import { meta, pular } from '../../lib/paginacao.js';
import { exigirEspaco, filtroEspacos } from '../espacos/espacos.servico.js';

const campos = { id: true, espaco_id: true, inicio: true, fim: true, motivo: true, criado_em: true };

const doUsuario = (usuario, id) => ({ id, espaco: filtroEspacos(usuario) });

export async function listar(usuario, { espaco_id, de, ate, ...pag }) {
  const where = {
    espaco: filtroEspacos(usuario),
    ...(espaco_id && { espaco_id }),
    ...(ate && { inicio: { lt: ate } }),
    ...(de && { fim: { gt: de } }),
  };
  const [data, total] = await Promise.all([
    prisma.bloqueio.findMany({ where, select: campos, orderBy: { inicio: 'asc' }, ...pular(pag) }),
    prisma.bloqueio.count({ where }),
  ]);
  return { data, meta: meta(pag, total) };
}

export async function criar(usuario, dados) {
  await exigirEspaco(prisma, usuario, dados.espaco_id);
  return prisma.bloqueio.create({ data: { ...dados, criado_por: usuario.id }, select: campos });
}

export async function atualizar(usuario, id, dados) {
  const atual = await prisma.bloqueio.findFirst({ where: doUsuario(usuario, id), select: { inicio: true, fim: true } });
  if (!atual) throw naoEncontrado('Bloqueio');
  if ((dados.inicio ?? atual.inicio) >= (dados.fim ?? atual.fim)) throw invalido('periodo_invalido', 'inicio deve ser antes de fim');
  return prisma.bloqueio.update({ where: { id }, data: dados, select: campos });
}

export async function remover(usuario, id) {
  const { count } = await prisma.bloqueio.deleteMany({ where: doUsuario(usuario, id) });
  if (count === 0) throw naoEncontrado('Bloqueio');
}
