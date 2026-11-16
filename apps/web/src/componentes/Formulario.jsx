import { useId, useState } from 'react';

/** Estado de envio de formulário: mensagem geral e erros por campo vindos de `erro.detalhes` da API. */
export function useEnvio() {
  const [estado, setEstado] = useState({ enviando: false, erro: null, campos: {} });
  async function enviar(fn) {
    setEstado({ enviando: true, erro: null, campos: {} });
    try {
      const r = await fn();
      setEstado({ enviando: false, erro: null, campos: {} });
      return r;
    } catch (e) {
      setEstado({ enviando: false, erro: e.message, campos: e.campos ?? {} });
      return undefined;
    }
  }
  return { ...estado, enviar };
}

/** Rótulo sempre visível acima; erro ligado por aria-describedby (DESIGN.md: campo-texto). */
export function Campo({ rotulo, nome, erros = {}, ajuda, as: Tag = 'input', children, ...props }) {
  const id = useId();
  const erro = erros[nome]?.[0];
  return (
    <div className="mb-3">
      <label className="form-label" htmlFor={id}>{rotulo}</label>
      <Tag id={id} name={nome} className={`${Tag === 'select' ? 'form-select' : 'form-control'}${erro ? ' is-invalid' : ''}`}
        aria-invalid={Boolean(erro)} aria-describedby={erro ? `${id}-erro` : ajuda ? `${id}-ajuda` : undefined} {...props}>
        {children}
      </Tag>
      {erro && <div id={`${id}-erro`} className="invalid-feedback">{erro}</div>}
      {ajuda && !erro && <div id={`${id}-ajuda`} className="form-text">{ajuda}</div>}
    </div>
  );
}

export const Alerta = ({ children }) => children ? <div role="alert" className="alert alert-danger py-2">{children}</div> : null;

/** FormData → objeto, sem campos vazios. */
export const dadosDe = (form) => Object.fromEntries([...new FormData(form)].filter(([, v]) => v !== ''));
