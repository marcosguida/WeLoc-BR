import { z } from 'zod';
import { paginacao, meta, pular } from '../../lib/paginacao.js';
import { prisma } from '../../lib/prisma.js';
import { naoEncontrado } from '../../lib/erros.js';
import { criarRotas } from '../../lib/rota.js';
import { params } from '../../lib/campos.js';

const s = {
  listar: z.strictObject({ q: z.string().trim().min(2).max(80).optional(), ...paginacao }),
};

// LGPD (minimização): o admin vê o CPF mascarado; o completo não sai da API
const mascararCpf = (cpf) => (cpf ? `***.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-**` : null);
const campos = { id: true, nome: true, email: true, cpf: true, telefone: true, criado_em: true, email_verificado_em: true, _count: { select: { reservas: true } } };
const formatar = ({ cpf, _count, email_verificado_em, ...c }) => ({ ...c, cpf: mascararCpf(cpf), email_verificado: Boolean(email_verificado_em), reservas: _count.reservas });

/** Clientes pessoa física ativos (contas excluídas já estão anonimizadas e ficam de fora). */
export async function listar({ q, ...pag }) {
  const where = {
    tipo: 'cliente', excluido_em: null,
    ...(q && { OR: [{ nome: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }] }),
  };
  const [itens, total, novos] = await Promise.all([
    prisma.usuario.findMany({ where, select: campos, orderBy: { criado_em: 'desc' }, ...pular(pag) }),
    prisma.usuario.count({ where }),
    prisma.usuario.count({ where: { tipo: 'cliente', excluido_em: null, criado_em: { gte: new Date(Date.now() - 30 * 864e5) } } }),
  ]);
  return { data: itens.map(formatar), meta: { ...meta(pag, total), novos_30_dias: novos } };
}

export async function obter(id) {
  const c = await prisma.usuario.findFirst({ where: { id, tipo: 'cliente', excluido_em: null }, select: campos });
  if (!c) throw naoEncontrado('Cliente');
  const reservas = await prisma.$queryRaw`
    SELECT r.codigo, r.status, lower(r.periodo) AS inicio, r.valor_total_centavos, e.nome AS espaco, emp.nome_fantasia AS empresa
      FROM reserva r JOIN espaco e ON e.id = r.espaco_id JOIN empresa emp ON emp.id = e.empresa_id
     WHERE r.cliente_id = ${id}::uuid ORDER BY lower(r.periodo) DESC LIMIT 20`;
  return { ...formatar(c), ultimas_reservas: reservas };
}

const r = criarRotas('/admin', 'Administração');
const admin = ['admin'];

r.get('/clientes', { resumo: 'Clientes pessoa física (busca por nome ou e-mail)', perfis: admin, query: s.listar }, (req) => listar(req.consulta));

r.get('/clientes/:id', { resumo: 'Ficha do cliente com as últimas reservas', perfis: admin, params }, async (req) => ({ data: await obter(req.parametros.id) }));

export default r;
