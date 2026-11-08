import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { conflito, invalido, naoEncontrado } from '../../lib/erros.js';
import { DOCUMENTOS, arquivoExiste, removerArquivo, urlLeituraAssinada, urlUploadAssinada } from '../../lib/storage.js';
import { criarRotas } from '../../lib/rota.js';
import { params } from '../../lib/campos.js';
import { notificar } from '../notificacoes.js';

export const TIPOS_DOCUMENTO = ['cartao_cnpj', 'contrato_social', 'comprovante_endereco', 'documento_responsavel', 'alvara', 'outro'];
const EXTENSAO = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' };
const MAX_DOCUMENTOS = 30;

const s = {
  urlUpload: z.strictObject({ tipo_arquivo: z.enum(Object.keys(EXTENSAO)) }),
  registrar: z.strictObject({ tipo: z.enum(TIPOS_DOCUMENTO), caminho: z.string().max(200), nome_arquivo: z.string().trim().min(1).max(150) }),
};

export const camposDocumento = { id: true, tipo: true, nome_arquivo: true, status: true, observacao: true, analisado_em: true, criado_em: true };
const prefixo = (empresaId) => `${empresaId}/`;

export const listar = (empresaId) => prisma.documento_empresa.findMany({ where: { empresa_id: empresaId }, select: camposDocumento, orderBy: { criado_em: 'desc' } });

export async function gerarUrl(empresaId, { tipo_arquivo }) {
  if ((await prisma.documento_empresa.count({ where: { empresa_id: empresaId } })) >= MAX_DOCUMENTOS) throw invalido('limite_documentos', `Máximo de ${MAX_DOCUMENTOS} documentos`);
  const caminho = `${prefixo(empresaId)}${randomUUID()}.${EXTENSAO[tipo_arquivo]}`;
  return { caminho, url: await urlUploadAssinada(caminho, DOCUMENTOS), metodo: 'PUT', content_type: tipo_arquivo };
}

/** Registra o arquivo já enviado; fica pendente até o admin analisar, e os admins recebem um aviso. */
export async function registrar(usuario, { tipo, caminho, nome_arquivo }) {
  if (!new RegExp(`^${prefixo(usuario.empresaId)}[0-9a-f-]{36}\\.(pdf|jpg|png)$`).test(caminho)) throw invalido('caminho_invalido', 'Caminho de arquivo inválido');
  if (!(await arquivoExiste(caminho, DOCUMENTOS))) throw invalido('arquivo_nao_enviado', 'O arquivo ainda não foi enviado');
  const doc = await prisma.documento_empresa.create({
    data: { empresa_id: usuario.empresaId, tipo, caminho, nome_arquivo, enviado_por: usuario.id },
    select: { ...camposDocumento, empresa: { select: { nome_fantasia: true } } },
  });
  const { empresa, ...d } = doc;
  await notificar({ tipo: 'admin' }, { tipo: 'documento_enviado', titulo: 'Documento para conferir', mensagem: `${empresa.nome_fantasia} enviou um documento.`, link: '/admin/documentos' });
  return d;
}

/** Link temporário para abrir o arquivo. `empresaId` nulo = admin (vê de qualquer empresa). */
export async function abrir(empresaId, id) {
  const d = await prisma.documento_empresa.findFirst({ where: { id, ...(empresaId && { empresa_id: empresaId }) }, select: { caminho: true } });
  if (!d) throw naoEncontrado('Documento');
  return { url: await urlLeituraAssinada(d.caminho) };
}

/** Documento aprovado fica como registro; pendente ou recusado pode ser retirado. */
export async function remover(empresaId, id) {
  const d = await prisma.documento_empresa.findFirst({ where: { id, empresa_id: empresaId }, select: { caminho: true, status: true } });
  if (!d) throw naoEncontrado('Documento');
  if (d.status === 'aprovado') throw conflito('documento_aprovado', 'Documento aprovado não pode ser removido');
  await prisma.documento_empresa.delete({ where: { id } });
  await removerArquivo(d.caminho, DOCUMENTOS).catch(() => {});
}

const r = criarRotas('/empresa', 'Empresa');
const gestor = ['gestor'];

r.get('/documentos', { resumo: 'Documentos enviados pela empresa e a análise de cada um', perfis: gestor }, async (req) => ({ data: await listar(req.usuario.empresaId) }));

r.post('/documentos/url-upload', { resumo: 'URL assinada para enviar o documento (PDF, JPG ou PNG) ao armazenamento privado', perfis: gestor, corpo: s.urlUpload, status: 200 }, async (req) => ({
  data: await gerarUrl(req.usuario.empresaId, req.corpo),
}));

r.post('/documentos', { resumo: 'Registra o documento enviado (fica pendente de análise)', perfis: gestor, corpo: s.registrar }, async (req) => ({
  data: await registrar(req.usuario, req.corpo),
}));

r.get('/documentos/:id/arquivo', { resumo: 'Link temporário (5 min) para abrir o documento', perfis: gestor, params }, async (req) => ({
  data: await abrir(req.usuario.empresaId, req.parametros.id),
}));

r.delete('/documentos/:id', { resumo: 'Remove documento pendente ou recusado', perfis: gestor, params, status: 204 }, (req) => remover(req.usuario.empresaId, req.parametros.id));

export default r;
