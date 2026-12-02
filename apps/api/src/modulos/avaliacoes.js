import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { conflito, naoEncontrado } from '../lib/erros.js';
import { criarRotas } from '../lib/rota.js';
import { params } from '../lib/campos.js';
import { meta, paginacao, pular } from '../lib/paginacao.js';
import { equipeDoEspaco, notificar } from './notificacoes.js';

const s = {
  codigo: z.strictObject({ codigo: z.string().trim().toUpperCase().min(4).max(10) }),
  avaliar: z.strictObject({ nota: z.number().int().min(1).max(5), comentario: z.string().trim().max(1000).optional() }),
  responder: z.strictObject({ resposta: z.string().trim().min(2).max(1000) }),
  listar: z.strictObject(paginacao),
};

const primeiroNome = (nome) => nome.split(' ')[0];

/** RF16: só reserva concluída, uma avaliação por reserva. */
export async function avaliar(clienteId, codigo, { nota, comentario }) {
  const r = await prisma.reserva.findFirst({ where: { codigo, cliente_id: clienteId }, select: { id: true, status: true, espaco_id: true, espaco: { select: { nome: true } }, avaliacao: { select: { id: true } } } });
  if (!r) throw naoEncontrado('Reserva');
  if (r.status !== 'concluida') throw conflito('nao_concluida', 'Só é possível avaliar depois de usar o espaço');
  if (r.avaliacao) throw conflito('ja_avaliada', 'Você já avaliou esta reserva');
  const a = await prisma.avaliacao.create({ data: { reserva_id: r.id, espaco_id: r.espaco_id, cliente_id: clienteId, nota, comentario }, select: { id: true, nota: true, comentario: true, criado_em: true } });
  await notificar(equipeDoEspaco(r.espaco_id), { tipo: 'avaliacao', titulo: `Nova avaliação: ${nota} de 5`, mensagem: `${r.espaco.nome}${comentario ? `: "${comentario.slice(0, 120)}"` : ''}`, link: '/painel/avaliacoes' });
  return a;
}

export async function doEspaco(espacoId, pag) {
  const where = { espaco_id: espacoId, oculta: false };
  const [itens, total] = await Promise.all([
    prisma.avaliacao.findMany({ where, orderBy: { criado_em: 'desc' }, ...pular(pag), select: { id: true, nota: true, comentario: true, resposta: true, respondida_em: true, criado_em: true, cliente: { select: { nome: true } } } }),
    prisma.avaliacao.count({ where }),
  ]);
  // só o primeiro nome do cliente fica público (LGPD: minimização)
  return { data: itens.map(({ cliente, ...a }) => ({ ...a, cliente: primeiroNome(cliente.nome) })), meta: meta(pag, total) };
}

export async function daEmpresa(empresaId, pag) {
  const where = { espaco: { empresa_id: empresaId } };
  const [itens, total] = await Promise.all([
    prisma.avaliacao.findMany({ where, orderBy: { criado_em: 'desc' }, ...pular(pag), select: { id: true, nota: true, comentario: true, resposta: true, respondida_em: true, criado_em: true, espaco: { select: { nome: true } }, cliente: { select: { nome: true } } } }),
    prisma.avaliacao.count({ where }),
  ]);
  return { data: itens.map(({ cliente, ...a }) => ({ ...a, cliente: primeiroNome(cliente.nome) })), meta: meta(pag, total) };
}

/** Resposta pública da empresa; pode ser editada. Avaliação de outra empresa responde 404. */
export async function responder(empresaId, id, { resposta }) {
  const a = await prisma.avaliacao.findFirst({ where: { id, espaco: { empresa_id: empresaId } }, select: { cliente_id: true, reserva: { select: { codigo: true } }, espaco: { select: { nome: true } } } });
  if (!a) throw naoEncontrado('Avaliação');
  const feita = await prisma.avaliacao.update({ where: { id }, data: { resposta, respondida_em: new Date() }, select: { id: true, resposta: true, respondida_em: true } });
  await notificar({ id: a.cliente_id }, { tipo: 'avaliacao', titulo: 'A empresa respondeu sua avaliação', mensagem: `${a.espaco.nome}: "${resposta.slice(0, 120)}"`, link: `/minhas-reservas/${a.reserva.codigo}` });
  return feita;
}

const r = criarRotas('', 'Avaliações');

r.post('/eu/reservas/:codigo/avaliacao', { resumo: 'Avalia o espaço depois de uma reserva concluída (nota 1 a 5)', params: s.codigo, corpo: s.avaliar, perfis: ['cliente'] }, async (req) => ({
  data: await avaliar(req.usuario.id, req.parametros.codigo, req.corpo),
}));

r.get('/publico/espacos/:id/avaliacoes', { resumo: 'Avaliações públicas do espaço', params, query: s.listar }, (req) => doEspaco(req.parametros.id, req.consulta));

r.get('/avaliacoes', { resumo: 'Avaliações dos espaços da empresa', query: s.listar, perfis: ['gestor'] }, (req) => daEmpresa(req.usuario.empresaId, req.consulta));

r.patch('/avaliacoes/:id', { resumo: 'Responde (ou edita a resposta) a uma avaliação', params, corpo: s.responder, perfis: ['gestor'] }, async (req) => ({
  data: await responder(req.usuario.empresaId, req.parametros.id, req.corpo),
}));

export default r;
