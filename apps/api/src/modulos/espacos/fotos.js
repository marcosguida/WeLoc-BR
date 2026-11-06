import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { prisma } from '../../lib/prisma.js';
import { invalido, naoEncontrado } from '../../lib/erros.js';
import { arquivoExiste, removerArquivo, urlPublica, urlUploadAssinada } from '../../lib/storage.js';
import { criarRotas } from '../../lib/rota.js';
import { params } from '../../lib/campos.js';
import { exigirEspaco, travarEspaco } from './acesso.js';

const MAX_FOTOS = 10;

const prefixoFotos = (empresaId, espacoId) => `${empresaId}/${espacoId}/`;

export async function gerarUrlUpload(usuario, id, { tipo }) {
  await exigirEspaco(prisma, usuario, id);
  if ((await prisma.espaco_foto.count({ where: { espaco_id: id } })) >= MAX_FOTOS) throw invalido('limite_fotos', `Máximo de ${MAX_FOTOS} fotos por espaço`);
  const caminho = `${prefixoFotos(usuario.empresaId, id)}${randomUUID()}.${tipo === 'image/png' ? 'png' : 'jpg'}`;
  return { caminho, url: await urlUploadAssinada(caminho), metodo: 'PUT', content_type: tipo };
}

export async function registrarFoto(usuario, id, { caminho }) {
  if (!new RegExp(`^${prefixoFotos(usuario.empresaId, id)}[0-9a-f-]{36}\\.(jpg|png)$`).test(caminho)) {
    throw invalido('caminho_invalido', 'Caminho de foto inválido para este espaço');
  }
  if (!(await arquivoExiste(caminho))) throw invalido('foto_nao_enviada', 'O arquivo ainda não foi enviado ao armazenamento');
  return prisma.$transaction(async (tx) => {
    await exigirEspaco(tx, usuario, id);
    await travarEspaco(tx, id);
    const total = await tx.espaco_foto.count({ where: { espaco_id: id } });
    if (total >= MAX_FOTOS) throw invalido('limite_fotos', `Máximo de ${MAX_FOTOS} fotos por espaço`);
    const f = await tx.espaco_foto.create({ data: { espaco_id: id, caminho, ordem: total }, select: { id: true, caminho: true, ordem: true } });
    return { ...f, url: urlPublica(f.caminho) };
  });
}

export async function removerFoto(usuario, id, fotoId) {
  await exigirEspaco(prisma, usuario, id);
  const foto = await prisma.espaco_foto.findFirst({ where: { id: fotoId, espaco_id: id }, select: { caminho: true } });
  if (!foto) throw naoEncontrado('Foto');
  await prisma.espaco_foto.delete({ where: { id: fotoId } });
  await removerArquivo(foto.caminho).catch(() => {});
}

const s = {
  urlUpload: z.strictObject({ tipo: z.enum(['image/jpeg', 'image/png']) }),
  foto: z.strictObject({ caminho: z.string().max(200) }),
  paramsFoto: z.strictObject({ id: z.uuid(), fotoId: z.uuid() }),
};

const r = criarRotas('/espacos', 'Espaços');
const gestor = ['gestor'];

r.post('/:id/fotos/url-upload', { resumo: 'Gera URL assinada para enviar a foto direto ao Storage (PUT)', perfis: gestor, params, corpo: s.urlUpload, status: 200 }, async (req) => ({
  data: await gerarUrlUpload(req.usuario, req.parametros.id, req.corpo),
}));

r.post('/:id/fotos', { resumo: 'Registra a foto já enviada (até 10 por espaço)', perfis: gestor, params, corpo: s.foto }, async (req) => ({
  data: await registrarFoto(req.usuario, req.parametros.id, req.corpo),
}));

r.delete('/:id/fotos/:fotoId', { resumo: 'Remove uma foto', perfis: gestor, params: s.paramsFoto, status: 204 }, (req) =>
  removerFoto(req.usuario, req.parametros.id, req.parametros.fotoId),
);

export default r;
