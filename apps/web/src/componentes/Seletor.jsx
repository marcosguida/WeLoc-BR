import { useEffect, useId, useRef, useState } from 'react';

/**
 * Lista de opções com o mesmo visual do menu suspenso da barra (o <select> nativo não aceita estilo na lista).
 * Envia o valor num input escondido, então funciona dentro de qualquer <form>. Teclado: setas, Enter, Esc.
 */
export function Seletor({ id, nome, opcoes, valorInicial = '', rotulo }) {
  const [valor, setValor] = useState(valorInicial ?? '');
  const [aberto, setAberto] = useState(false);
  const [foco, setFoco] = useState(0);
  const caixa = useRef(null);
  const lista = useId();
  const atual = opcoes.find((o) => o.valor === valor) ?? opcoes[0];

  useEffect(() => {
    if (!aberto) return;
    const fora = (ev) => !caixa.current.contains(ev.target) && setAberto(false);
    document.addEventListener('click', fora);
    return () => document.removeEventListener('click', fora);
  }, [aberto]);

  function escolher(o) { setValor(o.valor); setAberto(false); }
  function teclar(ev) {
    const i = { ArrowDown: 1, ArrowUp: -1 }[ev.key];
    if (i) {
      ev.preventDefault();
      if (!aberto) { setAberto(true); setFoco(Math.max(0, opcoes.indexOf(atual))); return; }
      setFoco((f) => (f + i + opcoes.length) % opcoes.length);
    } else if (ev.key === 'Enter' && aberto) { ev.preventDefault(); escolher(opcoes[foco]); }
    else if (ev.key === 'Escape') setAberto(false);
  }

  return (
    <div className="seletor" ref={caixa}>
      <input type="hidden" name={nome} value={valor} />
      <button id={id} type="button" className="form-select text-start" role="combobox" aria-expanded={aberto} aria-controls={lista}
        aria-label={rotulo} aria-activedescendant={aberto ? `${lista}-${foco}` : undefined}
        onClick={() => { setAberto(!aberto); setFoco(Math.max(0, opcoes.indexOf(atual))); }} onKeyDown={teclar}>
        {atual?.rotulo}
      </button>
      <ul id={lista} role="listbox" className={`menu-flutuante${aberto ? ' show' : ''}`}>
        {opcoes.map((o, i) => (
          <li key={o.valor} id={`${lista}-${i}`} role="option" aria-selected={o.valor === valor}
            className={`item-menu${i === foco ? ' foco' : ''}`} onMouseEnter={() => setFoco(i)} onClick={() => escolher(o)}>{o.rotulo}</li>
        ))}
      </ul>
    </div>
  );
}
