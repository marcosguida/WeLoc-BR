import { env } from './env.js';
import { ErroApi } from './erros.js';

// API REST do Supabase Storage (mesmos endpoints usados pelo storage-js). Buckets criados no painel:
// 'espacos' é público (fotos da vitrine); 'documentos' é privado (só com link assinado de curta duração).
const BUCKET = 'espacos';
export const DOCUMENTOS = 'documentos';

const base = () => {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) throw new ErroApi(503, 'storage_indisponivel', 'Armazenamento de fotos não configurado');
  return `${env.SUPABASE_URL}/storage/v1`;
};
const cabecalhos = () => ({ authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, apikey: env.SUPABASE_SERVICE_ROLE_KEY });

/** URL para o navegador enviar o arquivo direto ao Storage (PUT, válida por 2 h). */
export async function urlUploadAssinada(caminho, bucket = BUCKET) {
  const resposta = await fetch(`${base()}/object/upload/sign/${bucket}/${caminho}`, { method: 'POST', headers: cabecalhos() });
  if (!resposta.ok) throw new ErroApi(502, 'storage_falhou', 'Não foi possível gerar a URL de envio');
  const { url } = await resposta.json();
  return `${base()}${url}`;
}

// caminho com '/' inicial é foto do próprio site (apps/web/public), usada só pelo seed; envios dos gestores nunca começam assim
export const urlPublica = (caminho) =>
  caminho.startsWith('/') ? caminho : env.SUPABASE_URL ?`${env.SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${caminho}` : null;

export async function arquivoExiste(caminho, bucket = BUCKET) {
  const resposta = await fetch(`${base()}/object/info/${bucket}/${caminho}`, { headers: cabecalhos() });
  return resposta.ok;
}

export async function removerArquivo(caminho, bucket = BUCKET) {
  await fetch(`${base()}/object/${bucket}`, {
    method: 'DELETE',
    headers: { ...cabecalhos(), 'content-type': 'application/json' },
    body: JSON.stringify({ prefixes: [caminho] }),
  });
}

/** Link de leitura temporário para arquivo de bucket privado (padrão 5 min). */
export async function urlLeituraAssinada(caminho, bucket = DOCUMENTOS, segundos = 300) {
  const resposta = await fetch(`${base()}/object/sign/${bucket}/${caminho}`, {
    method: 'POST', headers: { ...cabecalhos(), 'content-type': 'application/json' }, body: JSON.stringify({ expiresIn: segundos }),
  });
  if (!resposta.ok) throw new ErroApi(502, 'storage_falhou', 'Não foi possível gerar o link do arquivo');
  const { signedURL } = await resposta.json();
  return `${base()}${signedURL}`;
}
