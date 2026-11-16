// Utilitários das telas de indicadores (empresa e admin).

/** Percentual inteiro de a sobre b; null quando b = 0 (a tela mostra "–"). */
export const porcento = (a, b) => (b ? Math.round((a / b) * 100) : null);

/** Lista de dias 'YYYY-MM-DD' de `de` a `ate`, inclusive. */
export function dias(de, ate) {
  const lista = [];
  for (let t = Date.parse(`${de}T12:00:00Z`); t <= Date.parse(`${ate}T12:00:00Z`); t += 864e5) lista.push(new Date(t).toISOString().slice(0, 10));
  return lista;
}

/** Linhas { dia_semana (0 = domingo), hora, n } → matriz 7 × 24 para o mapa de calor. */
export function calor(linhas) {
  const m = Array.from({ length: 7 }, () => Array(24).fill(0));
  for (const l of linhas) m[l.dia_semana][l.hora] += l.n;
  return m;
}
