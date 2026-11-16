// iCalendar (RFC 5545) mínimo: um VEVENT por item, datas em UTC.
// ponytail: sem dobra de linhas > 75 bytes; Google e Outlook aceitam, dobrar se algum cliente reclamar.

const data = (d) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const texto = (t = '') => String(t).replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n');

/** eventos: [{ uid, inicio, fim, titulo, local?, descricao?, status? (CONFIRMED | TENTATIVE | CANCELLED) }] */
export const ics = (eventos) =>
  [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//WeLoc BR//Reservas//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    ...eventos.flatMap((e) => [
      'BEGIN:VEVENT',
      `UID:${e.uid}@weloc.com.br`,
      `DTSTAMP:${data(Date.now())}`,
      `DTSTART:${data(e.inicio)}`,
      `DTEND:${data(e.fim)}`,
      `SUMMARY:${texto(e.titulo)}`,
      ...(e.local ? [`LOCATION:${texto(e.local)}`] : []),
      ...(e.descricao ? [`DESCRIPTION:${texto(e.descricao)}`] : []),
      ...(e.status ? [`STATUS:${e.status}`] : []),
      'END:VEVENT',
    ]),
    'END:VCALENDAR',
  ].join('\r\n') + '\r\n';
