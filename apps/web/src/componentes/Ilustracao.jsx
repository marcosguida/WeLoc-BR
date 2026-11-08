/** Ilustração própria em SVG: celular com a grade de horários, um pino de mapa e uma quadra. Decorativa. */
export function Ilustracao({ className }) {
  return (
    <svg className={className} viewBox="0 0 400 340" aria-hidden="true" focusable="false">
      <ellipse cx="210" cy="318" rx="170" ry="14" fill="#00482f" opacity=".18" />
      <rect x="40" y="200" width="200" height="110" rx="10" fill="#9ae600" opacity=".9" />
      <rect x="52" y="212" width="176" height="86" rx="4" fill="none" stroke="#fff" strokeWidth="3" />
      <line x1="140" y1="212" x2="140" y2="298" stroke="#fff" strokeWidth="3" />
      <circle cx="140" cy="255" r="16" fill="none" stroke="#fff" strokeWidth="3" />
      <rect x="200" y="30" width="150" height="270" rx="22" fill="#1f2a26" />
      <rect x="210" y="44" width="130" height="242" rx="14" fill="#fff" />
      <rect x="250" y="50" width="50" height="8" rx="4" fill="#1f2a26" />
      <rect x="222" y="72" width="70" height="10" rx="5" fill="#00482f" />
      <rect x="222" y="88" width="46" height="7" rx="3.5" fill="#b1b3b5" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <rect key={i} x={222 + (i % 2) * 56} y={108 + Math.floor(i / 2) * 34} width="50" height="26" rx="5"
          fill={i === 3 ? '#008254' : '#e3faf2'} stroke="#b7ecda" />
      ))}
      <rect x="222" y="222" width="106" height="30" rx="6" fill="#008254" />
      <rect x="248" y="234" width="54" height="6" rx="3" fill="#fff" />
      <path d="M110 40c-26 0-46 20-46 45 0 34 46 80 46 80s46-46 46-80c0-25-20-45-46-45z" fill="#fff" />
      <circle cx="110" cy="85" r="17" fill="#008254" />
      <path d="M102 85l6 6 11-12" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
