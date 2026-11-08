const STATUS = {
  pre_reserva: ['Pré-reserva (expira em 30 min)', 'aviso'],
  aguardando_aprovacao: ['Aguardando aprovação', 'aviso'],
  confirmada: ['Confirmada', 'ok'],
  em_uso: ['Em uso', 'uso'],
  concluida: ['Concluída', 'neutro'],
  cancelada: ['Cancelada', 'erro'],
  expirada: ['Expirada', 'apagado'],
  nao_compareceu: ['Não compareceu', 'erro'],
};

/** Status sempre com texto, nunca só com cor (WCAG 1.4.1). */
export function SeloStatus({ status }) {
  const [texto, estilo] = STATUS[status] ?? [status, 'neutro'];
  return <span className={`selo selo-${estilo}`}>{texto}</span>;
}
