import { createContext, useContext, useEffect, useState } from 'react';
import { api, token } from './api.js';

const Sessao = createContext(null);

/** Usuário logado vindo de GET /auth/eu; `undefined` enquanto carrega, `null` sem login. */
export function ProvedorSessao({ children }) {
  const [usuario, setUsuario] = useState(token.ler() ? undefined : null);

  const recarregar = () => api('/auth/eu').then((r) => setUsuario(r.data)).catch(() => setUsuario(null));
  const entrar = (t) => { token.gravar(t); return recarregar(); };
  const sair = () => { token.gravar(null); setUsuario(null); };

  useEffect(() => {
    if (token.ler()) recarregar();
    const aoSair = () => setUsuario(null);
    window.addEventListener('weloc:sair', aoSair);
    return () => window.removeEventListener('weloc:sair', aoSair);
  }, []);

  return <Sessao.Provider value={{ usuario, entrar, sair, recarregar }}>{children}</Sessao.Provider>;
}

export const useSessao = () => useContext(Sessao);
