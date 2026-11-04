import { env } from '../config/env.js';
import { ErroApi } from './erros.js';

// API REST do Supabase Storage (mesmos endpoints usados pelo storage-js). Bucket público, criado no painel.
const BUCKET = 'espacos';

const base = () => {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) throw new ErroApi(503, 'storage_indisponivel', 'Armazenamento de fotos não configurado');
  return `${env.SUPABASE_URL}/storage/v1`;
};
const cabecalhos = () => ({ authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, apikey: env.SUPABASE_SERVICE_ROLE_KEY });

/** URL para o navegador enviar o arquivo direto ao Storage (PUT, válida por 2 h). */
export async function urlUploadAssinada(caminho) {
  const resposta = await fetch(`${base()}/object/upload/sign/${BUCKET}/${caminho}`, { method: 'POST', headers: cabecalhos() });
  if (!resposta.ok) throw new ErroApi(502, 'storage_falhou', 'Não foi possível gerar a URL de envio');
  const { url } = await resposta.json();
  return `${base()}${url}`;
}

export const urlPublica = (caminho) =>
  env.SUPABASE_URL ? `${env.SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${caminho}` : null;

export async function arquivoExiste(caminho) {
  const resposta = await fetch(`${base()}/object/info/${BUCKET}/${caminho}`, { headers: cabecalhos() });
  return resposta.ok;
}

export async function removerArquivo(caminho) {
  await fetch(`${base()}/object/${BUCKET}`, {
    method: 'DELETE',
    headers: { ...cabecalhos(), 'content-type': 'application/json' },
    body: JSON.stringify({ prefixes: [caminho] }),
  });
}
