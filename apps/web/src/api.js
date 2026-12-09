import { useEffect, useState } from 'react';
const BASE = import.meta.env.VITE_API_URL ?? '/api/v1';

export class ErroApi extends Error {
  constructor(status, erro = {}) {
    super(erro.mensagem ?? 'Não foi possível concluir. Tente de novo.');
    this.status = status;
    this.codigo = erro.codigo;
    this.campos = erro.detalhes?.fieldErrors ?? {};
    this.detalhes = erro.detalhes;
  }
}

export const token = {
  ler: () => { try { return localStorage.getItem('weloc_token'); } catch { return null; } },
  gravar: (t) => { try { t ? localStorage.setItem('weloc_token', t) : localStorage.removeItem('weloc_token'); } catch { /* sem storage */ } },
};

/** Chama a API e devolve o corpo `{ data, meta }`. Erro vira ErroApi com a mensagem e os erros por campo. */
export async function api(caminho, { metodo = 'GET', corpo, consulta } = {}) {
  const qs = consulta ? '?' + new URLSearchParams(Object.entries(consulta).filter(([, v]) => v !== '' && v != null)) : '';
  const t = token.ler();
  const res = await fetch(BASE + caminho + qs, {
    method: metodo,
    headers: { ...(corpo && { 'content-type': 'application/json' }), ...(t && { authorization: `Bearer ${t}` }) },
    body: corpo && JSON.stringify(corpo),
  });
  if (res.status === 204) return {};
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && t) { token.gravar(null); window.dispatchEvent(new Event('weloc:sair')); }
    throw new ErroApi(res.status, json.erro);
  }
  return json;
}

export const urlApi = (caminho) => BASE + caminho;

// As categorias não mudam durante a navegação e o Layout as pede em toda página:
// uma promessa só, reaproveitada, no lugar de uma requisição por componente.
let promessaCategorias;
export function useCategorias() {
  const [categorias, setCategorias] = useState([]);
  useEffect(() => {
    let vivo = true;
    promessaCategorias ??= api('/publico/categorias').then((r) => r.data);
    promessaCategorias.then((d) => vivo && setCategorias(d)).catch(() => { promessaCategorias = undefined; });
    return () => { vivo = false; };
  }, []);
  return categorias;
}

/** Carrega `caminho` ao montar e quando `chave` muda. `recarregar()` busca de novo (depois de salvar algo). */
export function useApi(caminho, consulta, chave = '') {
  const [estado, setEstado] = useState({ dados: null, meta: null, erro: null });
  const [versao, setVersao] = useState(0);
  useEffect(() => {
    if (!caminho) return;
    let vivo = true;
    api(caminho, { consulta })
      .then((r) => vivo && setEstado({ dados: r.data, meta: r.meta, erro: null }))
      .catch((e) => vivo && setEstado({ dados: null, meta: null, erro: e.message }));
    return () => { vivo = false; };
  }, [caminho, chave, versao]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...estado, recarregar: () => setVersao((v) => v + 1) };
}
