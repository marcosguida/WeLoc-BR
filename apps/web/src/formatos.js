// RNF13: dinheiro em reais, data curta em português e hora no fuso de Palmas
const FUSO = 'America/Araguaina';
const real = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export const dinheiro = (centavos) => real.format((centavos ?? 0) / 100);
export const dataCurta = (d) => new Date(d).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: FUSO });
export const hora = (d) => new Date(d).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: FUSO });
export const dataHora = (d) => `${dataCurta(d)}, ${hora(d)}`;
/** 'YYYY-MM-DD' (dia de Palmas) → "sáb., 7 de dez." sem deslocar o dia pelo fuso do navegador */
export const dia = (ymd) => dataCurta(`${ymd}T12:00:00-03:00`);
export const hojeLocal = () => new Date().toLocaleDateString('en-CA', { timeZone: FUSO });
export const somarDias = (ymd, n) => new Date(Date.parse(`${ymd}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

export const MODALIDADE = { hora: '/hora', periodo: '/período', diaria: '/diária' };
export const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
