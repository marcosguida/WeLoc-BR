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
