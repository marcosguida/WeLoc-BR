export const somenteDigitos = (s) => String(s).replace(/\D/g, '');

const repetido = (s) => /^(.)\1+$/.test(s);

export function cpfValido(valor) {
  const cpf = somenteDigitos(valor);
  if (cpf.length !== 11 || repetido(cpf)) return false;
  const dv = (n) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(cpf[i]) * (n + 1 - i);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return dv(9) === Number(cpf[9]) && dv(10) === Number(cpf[10]);
}

// CNPJ alfanumérico (IN RFB 2.229/2024, a partir de jul/2026): 12 posições [0-9A-Z] + 2 DVs numéricos.
// Cada caractere vale (código ASCII − 48), o que mantém o cálculo antigo para CNPJs só numéricos.
export const normalizarCnpj = (valor) => String(valor).toUpperCase().replace(/[^0-9A-Z]/g, '');

export function cnpjValido(valor) {
  const cnpj = normalizarCnpj(valor);
  if (!/^[0-9A-Z]{12}\d{2}$/.test(cnpj) || repetido(cnpj)) return false;
  const dv = (n) => {
    const pesos = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const soma = pesos.reduce((acc, p, i) => acc + (cnpj.charCodeAt(i) - 48) * p, 0);
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  return dv(12) === Number(cnpj[12]) && dv(13) === Number(cnpj[13]);
}
