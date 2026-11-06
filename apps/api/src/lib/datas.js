import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';

dayjs.extend(utc);
dayjs.extend(timezone);

export const FUSO = 'America/Araguaina';

export const agoraLocal = () => dayjs().tz(FUSO);
export const hoje = () => agoraLocal().format('YYYY-MM-DD');
export const horaLocal = (d) => dayjs(d).tz(FUSO).format('HH:mm');
export const quandoLocal = (d) => dayjs(d).tz(FUSO).format('DD/MM/YYYY [às] HH:mm');

/** Idade em anos completos na data de hoje em Palmas. `nascimento` = 'YYYY-MM-DD'. */
export const idade = (nascimento) => agoraLocal().diff(dayjs.tz(nascimento, FUSO), 'year');

/** 'YYYY-MM-DD' + 'HH:mm' no fuso de Palmas → Date (UTC). */
export const localParaUtc = (data, hora) => dayjs.tz(`${data} ${hora}`, 'YYYY-MM-DD HH:mm', FUSO).toDate();

// Colunas TIME do Prisma chegam/saem como Date em 1970-01-01 UTC.
export const horaParaDate = (hhmm) => new Date(`1970-01-01T${hhmm}:00Z`);
export const dateParaHora = (d) => (d ? d.toISOString().slice(11, 16) : null);

export const dateParaDia = (d) => (d ? d.toISOString().slice(0, 10) : null);
