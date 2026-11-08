import { useEffect, useId, useRef, useState } from 'react';
import { hojeLocal } from '../formatos.js';

// Campos suspensos com o visual do menu da barra: o <select>, o date e o time nativos não aceitam estilo na parte que abre.
// Todos enviam o valor num input escondido (funcionam em qualquer <form>) e aceitam uso controlado (value + onChange).

function useSuspenso() {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef(null);
  useEffect(() => {
    if (!aberto) return;
    const fora = (ev) => (ev.key === 'Escape' || (ev.type === 'click' && !caixa.current.contains(ev.target))) && setAberto(false);
    document.addEventListener('click', fora);
    document.addEventListener('keydown', fora);
    return () => { document.removeEventListener('click', fora); document.removeEventListener('keydown', fora); };
  }, [aberto]);
  return { aberto, setAberto, caixa };
}

function useValor(value, defaultValue, onChange) {
  const [interno, setInterno] = useState(defaultValue ?? '');
  const valor = value ?? interno;
  return [valor, (v) => { setInterno(v); onChange?.(v); }];
}

const classe = (className = '') => `${className.replace('form-control', '')} form-select text-start`;

/** Lista de opções [{ valor, rotulo }]. Teclado: setas, Enter, Esc. */
export function Seletor({ id, name, opcoes, value, defaultValue, onChange, placeholder = 'Selecione', className, ...aria }) {
  const [valor, mudar] = useValor(value, defaultValue, onChange);
  const { aberto, setAberto, caixa } = useSuspenso();
  const [foco, setFoco] = useState(0);
  const lista = useId();
  const atual = opcoes.find((o) => o.valor === valor);
  const abrir = () => { setAberto(true); setFoco(Math.max(0, opcoes.indexOf(atual))); };
  const escolher = (o) => { mudar(o.valor); setAberto(false); };

  function teclar(ev) {
    const passo = { ArrowDown: 1, ArrowUp: -1 }[ev.key];
    if (passo) { ev.preventDefault(); aberto ? setFoco((f) => (f + passo + opcoes.length) % opcoes.length) : abrir(); }
    else if (ev.key === 'Enter' && aberto) { ev.preventDefault(); escolher(opcoes[foco]); }
  }

  return (
    <div className="seletor" ref={caixa}>
      <input type="hidden" name={name} value={valor} />
      <button id={id} type="button" className={classe(className)} role="combobox" aria-expanded={aberto} aria-controls={lista}
        aria-activedescendant={aberto ? `${lista}-${foco}` : undefined} onClick={() => (aberto ? setAberto(false) : abrir())} onKeyDown={teclar} {...aria}>
        {atual ? atual.rotulo : <span className="apagado">{placeholder}</span>}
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

/** Horários de meia em meia hora, das 06:00 às 23:30 (o passo das reservas). */
export const HORARIOS = Array.from({ length: 36 }, (_, i) => {
  const h = `${String(6 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`;
  return { valor: h, rotulo: h };
});
export const SeletorHora = (props) => <Seletor opcoes={HORARIOS} placeholder="--:--" {...props} />;

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const ymd = (a, m, d) => `${a}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const br = (v) => v.split('-').reverse().join('/');

/** Calendário do mês, com dias antes de `min` desativados. Valor em YYYY-MM-DD. */
export function Calendario({ id, name, value, defaultValue, onChange, min = hojeLocal(), placeholder = 'Qualquer dia', className, ...aria }) {
  const [valor, mudar] = useValor(value, defaultValue, onChange);
  const { aberto, setAberto, caixa } = useSuspenso();
  const base = (valor || min).split('-').map(Number);
  const [mes, setMes] = useState({ a: base[0], m: base[1] - 1 });
  const primeiro = new Date(mes.a, mes.m, 1).getDay();
  const dias = new Date(mes.a, mes.m + 1, 0).getDate();
  const andar = (n) => setMes(({ a, m }) => ({ a: a + Math.floor((m + n) / 12), m: (m + n + 12) % 12 }));
  const hoje = hojeLocal();

  return (
    <div className="seletor" ref={caixa}>
      <input type="hidden" name={name} value={valor} />
      <button id={id} type="button" className={classe(className)} aria-haspopup="dialog" aria-expanded={aberto} onClick={() => setAberto(!aberto)} {...aria}>
        {valor ? br(valor) : <span className="apagado">{placeholder}</span>}
      </button>
      <div role="dialog" aria-label="Escolher data" className={`menu-flutuante calendario${aberto ? ' show' : ''}`}>
        <div className="d-flex justify-content-between align-items-center mb-2">
          <button type="button" className="seta-mes" aria-label="Mês anterior" onClick={() => andar(-1)}>‹</button>
          <strong className="text-capitalize">{MESES[mes.m]} {mes.a}</strong>
          <button type="button" className="seta-mes" aria-label="Próximo mês" onClick={() => andar(1)}>›</button>
        </div>
        <div className="grade-dias">
          {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => <small key={i}>{d}</small>)}
          {Array.from({ length: primeiro }, (_, i) => <span key={`v${i}`} />)}
          {Array.from({ length: dias }, (_, i) => {
            const v = ymd(mes.a, mes.m, i + 1);
            return (
              <button key={v} type="button" disabled={v < min} aria-pressed={v === valor} className={v === hoje ? 'hoje' : undefined}
                onClick={() => { mudar(v); setAberto(false); }}>{i + 1}</button>
            );
          })}
        </div>
        {valor && <button type="button" className="btn btn-link btn-sm p-0 mt-2" onClick={() => { mudar(''); setAberto(false); }}>Limpar</button>}
      </div>
    </div>
  );
}

/** Data de nascimento em três listas (dia, mês, ano): mais rápido que andar décadas num calendário. */
export function DataNascimento({ id, name, className, ...aria }) {
  const [p, setP] = useState({ d: '', m: '', a: '' });
  const ano = new Date().getFullYear();
  const valor = p.d && p.m && p.a ? `${p.a}-${p.m}-${p.d}` : '';
  const num = (n, ini = 1) => Array.from({ length: n }, (_, i) => { const v = String(i + ini).padStart(2, '0'); return { valor: v, rotulo: v }; });
  return (
    <div className="d-flex gap-2">
      <input type="hidden" name={name} value={valor} />
      <Seletor id={id} opcoes={num(31)} value={p.d} onChange={(d) => setP({ ...p, d })} placeholder="Dia" className={className} aria-label="Dia" {...aria} />
      <Seletor opcoes={MESES.map((r, i) => ({ valor: String(i + 1).padStart(2, '0'), rotulo: r }))} value={p.m} onChange={(m) => setP({ ...p, m })}
        placeholder="Mês" className={className} aria-label="Mês" />
      <Seletor opcoes={Array.from({ length: 100 }, (_, i) => ({ valor: String(ano - 18 - i), rotulo: String(ano - 18 - i) }))} value={p.a}
        onChange={(a) => setP({ ...p, a })} placeholder="Ano" className={className} aria-label="Ano" />
    </div>
  );
}
