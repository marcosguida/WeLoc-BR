import { z } from 'zod';
import { Prisma, prisma } from '../../lib/prisma.js';
import { naoEncontrado } from '../../lib/erros.js';
import { meta, paginacao, pular } from '../../lib/paginacao.js';
import { criarRotas } from '../../lib/rota.js';
import { params } from '../../lib/campos.js';
import { filtroEspacos } from '../espacos/acesso.js';
import { STATUS, filtros, listar } from './consulta.js';

// Só o necessário para atender o cliente: nada de CPF nem data de nascimento.
const DADOS = { id: true, nome: true, email: true, telefone: true };

const s = {
  listar: z.strictObject({ busca: z.string().trim().min(2).max(100).optional().meta({ description: 'nome ou e-mail' }), ...paginacao }),
  ficha: z.strictObject(filtros),
};

/** Mesmo recorte de filtroEspacos, em SQL (alias e). */
const espacosDoPainel = (u) =>
  u.perfil === 'atendente' && u.espacosPermitidos.length
    ? Prisma.sql`e.empresa_id = ${u.empresaId}::uuid AND e.id = ANY(${u.espacosPermitidos}::uuid[])`
    : Prisma.sql`e.empresa_id = ${u.empresaId}::uuid`;

export async function listarClientes(usuario, { busca, ...pag }) {
  const daEmpresa = { espaco: filtroEspacos(usuario) };
  const where = {
    reservas: { some: daEmpresa },
    ...(busca && { OR: [{ nome: { contains: busca, mode: 'insensitive' } }, { email: { contains: busca, mode: 'insensitive' } }] }),
  };
  const [clientes, total] = await Promise.all([
    prisma.usuario.findMany({ where, select: { ...DADOS, _count: { select: { reservas: { where: daEmpresa } } } }, orderBy: { nome: 'asc' }, ...pular(pag) }),
    prisma.usuario.count({ where }),
  ]);
  return {
    data: clientes.map(({ _count, ...c }) => ({ ...c, reservas: _count.reservas })),
    meta: meta(pag, total),
  };
}

/** RF13: ficha com resumo por situação e as reservas do cliente nos espaços da empresa. Cliente sem reserva aqui responde 404. */
export async function ficha(usuario, clienteId, consulta) {
  const condicoes = [Prisma.sql`r.cliente_id = ${clienteId}::uuid`, espacosDoPainel(usuario)];
  const [cliente, resumo, reservas] = await Promise.all([
    prisma.usuario.findUnique({ where: { id: clienteId }, select: DADOS }),
    prisma.$queryRaw`
      SELECT ${STATUS} AS status, count(*)::int AS quantidade, sum(r.valor_total_centavos)::int AS valor_total_centavos
        FROM reserva r JOIN espaco e ON e.id = r.espaco_id WHERE ${Prisma.join(condicoes, ' AND ')} GROUP BY 1 ORDER BY 1`,
    listar(condicoes, consulta),
  ]);
  if (!cliente || !resumo.length) throw naoEncontrado('Cliente');
  return { data: { ...cliente, resumo, reservas: reservas.data }, meta: reservas.meta };
}

const r = criarRotas('/clientes', 'Clientes da empresa');

r.get('/', { resumo: 'Clientes com reserva nos espaços da empresa', query: s.listar, perfis: ['gestor', 'atendente'] }, (req) => listarClientes(req.usuario, req.consulta));

r.get('/:id', { resumo: 'Ficha do cliente: resumo por situação e histórico de reservas', params, query: s.ficha, perfis: ['gestor', 'atendente'] }, (req) =>
  ficha(req.usuario, req.parametros.id, req.consulta),
);

export default r;
