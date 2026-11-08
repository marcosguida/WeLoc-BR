import { z } from 'zod';
import { paginacao, meta, pular } from '../../lib/paginacao.js';
import { prisma } from '../../lib/prisma.js';
import { invalido, naoEncontrado } from '../../lib/erros.js';
import { criarRotas } from '../../lib/rota.js';
import { params } from '../../lib/campos.js';
import { notificar } from '../notificacoes.js';
import { abrir, camposDocumento } from '../empresas/documentos.js';

const s = {
  listar: z.strictObject({ status: z.enum(['pendente', 'aprovado', 'recusado']).optional(), empresa_id: z.uuid().optional(), ...paginacao }),
  analisar: z.strictObject({ status: z.enum(['aprovado', 'recusado']), observacao: z.string().trim().max(500).optional() })
    .refine((d) => d.status === 'aprovado' || d.observacao, { message: 'Explique o motivo da recusa', path: ['observacao'] }),
};

export async function listar({ status, empresa_id, ...pag }) {
  const where = { ...(status && { status }), ...(empresa_id && { empresa_id }) };
  const [data, total, pendentes] = await Promise.all([
    prisma.documento_empresa.findMany({
      where, orderBy: { criado_em: 'desc' }, ...pular(pag),
      select: { ...camposDocumento, empresa: { select: { id: true, nome_fantasia: true, cnpj: true, status: true } } },
    }),
    prisma.documento_empresa.count({ where }),
    prisma.documento_empresa.count({ where: { status: 'pendente' } }),
  ]);
  return { data, meta: { ...meta(pag, total), pendentes } };
}

/** Aprova ou recusa (com motivo); os gestores da empresa recebem o resultado. */
export async function analisar(adminId, id, { status, observacao }) {
  const d = await prisma.documento_empresa.findUnique({ where: { id }, select: { empresa_id: true, status: true } });
  if (!d) throw naoEncontrado('Documento');
  if (d.status !== 'pendente') throw invalido('ja_analisado', 'Este documento já foi analisado');
  const doc = await prisma.documento_empresa.update({
    where: { id }, data: { status, observacao: observacao ?? null, analisado_por: adminId, analisado_em: new Date() }, select: camposDocumento,
  });
  await notificar({ membro: { empresa_id: d.empresa_id, perfil: 'gestor' } }, {
    tipo: 'documento_analisado', titulo: status === 'aprovado' ? 'Documento aprovado' : 'Documento recusado',
    mensagem: status === 'aprovado' ? 'Um documento da empresa foi aprovado.' : `Um documento foi recusado: ${observacao}`, link: '/painel/empresa',
  });
  return doc;
}

const r = criarRotas('/admin', 'Administração');
const admin = ['admin'];

r.get('/documentos', { resumo: 'Documentos das empresas para conferência', perfis: admin, query: s.listar }, (req) => listar(req.consulta));

r.patch('/documentos/:id', { resumo: 'Aprova ou recusa um documento', perfis: admin, params, corpo: s.analisar }, async (req) => ({
  data: await analisar(req.usuario.id, req.parametros.id, req.corpo),
}));

r.get('/documentos/:id/arquivo', { resumo: 'Link temporário (5 min) para abrir o documento', perfis: admin, params }, async (req) => ({ data: await abrir(null, req.parametros.id) }));

export default r;
