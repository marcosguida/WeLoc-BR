// Gráficos em SVG puro (sem biblioteca), com as cores do DESIGN.md e descrição em texto para leitor de tela.

/** Barras = reservas do dia; linha = receita do dia (escala própria). Hoje em destaque. */
export function GraficoDias({ dias, hoje }) {
  const maxN = Math.max(1, ...dias.map((d) => d.n));
  const maxR = Math.max(1, ...dias.map((d) => d.receita));
  const L = 100 / dias.length;
  const y = (v, max) => 40 - (v / max) * 36;
  const linha = dias.map((d, i) => `${i ? 'L' : 'M'}${i * L + L / 2},${y(d.receita, maxR)}`).join(' ');
  const rotulo = (ymd) => ymd.split('-').reverse().slice(0, 2).join('/');
  return (
    <figure className="m-0">
      <div className="d-flex gap-3 small mb-2"><span className="legenda legenda-barra">Reservas</span><span className="legenda legenda-linha">Receita</span></div>
      <svg viewBox="0 0 100 42" preserveAspectRatio="none" className="grafico" role="img"
        aria-label={`Por dia: ${dias.map((d) => `${rotulo(d.dia)} ${d.n} reserva(s)`).join(', ')}`}>
        {[0.25, 0.5, 0.75].map((f) => <line key={f} x1="0" x2="100" y1={40 * f} y2={40 * f} className="grade" />)}
        {dias.map((d, i) => (
          <rect key={d.dia} x={i * L + L * 0.22} width={L * 0.56} y={y(d.n, maxN)} height={40 - y(d.n, maxN) || 0.4} rx="0.5"
            className={d.dia === hoje ? 'hoje' : d.dia < hoje ? 'passado' : undefined} />
        ))}
        <path d={linha} className="linha" vectorEffect="non-scaling-stroke" />
      </svg>
      <figcaption className="d-flex justify-content-between small apagado mt-1">
        <span>{rotulo(dias[0].dia)}</span><span>hoje</span><span>{rotulo(dias.at(-1).dia)}</span>
      </figcaption>
    </figure>
  );
}

/** Rosca de participação: fatias [{ rotulo, valor, cor }], com o total no centro e legenda ao lado. */
export function Rosca({ fatias, centro }) {
  const total = fatias.reduce((s, f) => s + f.valor, 0);
  const C = 2 * Math.PI * 15.9155; // circunferência 100: cada fatia usa a própria porcentagem como comprimento
  let feito = 0;
  return (
    <div className="d-flex align-items-center gap-4 flex-wrap">
      <svg viewBox="0 0 42 42" width="150" height="150" role="img" aria-label={fatias.map((f) => `${f.rotulo}: ${f.valor}`).join(', ')}>
        <circle cx="21" cy="21" r="15.9155" fill="none" stroke="#ebebec" strokeWidth="5" />
        {total > 0 && fatias.filter((f) => f.valor).map((f) => {
          const p = (f.valor / total) * 100;
          const el = <circle key={f.rotulo} cx="21" cy="21" r="15.9155" fill="none" stroke={f.cor} strokeWidth="5"
            strokeDasharray={`${(p * C) / 100} ${C}`} strokeDashoffset={(-feito * C) / 100 + C / 4} />;
          feito += p;
          return el;
        })}
        <text x="21" y="22.5" textAnchor="middle" className="rosca-centro">{centro ?? total}</text>
      </svg>
      <ul className="list-unstyled m-0 small">
        {fatias.map((f) => (
          <li key={f.rotulo} className="d-flex align-items-center gap-2 mb-1">
            <span className="ponto" style={{ background: f.cor }} />{f.rotulo}<strong className="ms-auto ps-3 tabular">{f.valor}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const nomeMes = (aaaaMm) => MESES[Number(aaaaMm.slice(5)) - 1];

/** Colunas verticais: itens [{ rotulo, valor, texto }]; a última fica em destaque. */
export function Barras({ itens }) {
  const max = Math.max(1, ...itens.map((i) => i.valor));
  return (
    <div className="grafico-meses" style={{ gridTemplateColumns: `repeat(${itens.length}, 1fr)` }} role="img" aria-label={itens.map((i) => `${i.rotulo}: ${i.texto}`).join(', ')}>
      {itens.map((i) => (
        <div key={i.rotulo} className="coluna">
          <span className="valor tabular">{i.valor ? i.texto : ''}</span>
          <span className="barra" style={{ height: `${Math.max(2, (i.valor / max) * 100)}%` }} />
          <span className="rotulo">{i.rotulo}</span>
        </div>
      ))}
    </div>
  );
}

const SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/** Mapa de calor 7 dias × 24 horas (matriz[dia][hora]), das 6h às 23h. */
export function MapaCalor({ matriz, rotulo }) {
  const max = Math.max(1, ...matriz.flat());
  const horas = Array.from({ length: 18 }, (_, i) => i + 6);
  return (
    <div className="mapa-calor" role="img" aria-label={`${rotulo}: ${matriz.map((l, d) => `${SEMANA[d]} pico às ${l.indexOf(Math.max(...l))}h`).join(', ')}`}>
      <span />
      {horas.map((h) => <span key={h} className="rotulo">{h % 3 ? '' : `${h}h`}</span>)}
      {matriz.map((linha, d) => [
        <span key={d} className="rotulo">{SEMANA[d]}</span>,
        ...horas.map((h) => <span key={`${d}-${h}`} title={`${SEMANA[d]} ${h}h: ${linha[h]}`} style={{ opacity: linha[h] ? 0.15 + (linha[h] / max) * 0.85 : 0.06 }} className="celula" />),
      ])}
    </div>
  );
}

/** Funil: etapas [[rotulo, n]], largura proporcional à primeira e taxa em relação à anterior. */
export function Funil({ etapas }) {
  const topo = Math.max(1, etapas[0][1]);
  return (
    <ol className="funil">
      {etapas.map(([rotulo, n], i) => (
        <li key={rotulo}>
          <span className="faixa" style={{ width: `${Math.max(4, (n / topo) * 100)}%` }} />
          <span>{rotulo}</span><strong className="tabular">{n}</strong>
          {i > 0 && <small className="apagado tabular">{etapas[i - 1][1] ? `${Math.round((n / etapas[i - 1][1]) * 100)}%` : '–'}</small>}
        </li>
      ))}
    </ol>
  );
}
