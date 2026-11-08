// Composições decorativas em HTML/CSS para os topos de página. Os dados são ilustrativos e ficam fora da leitura de tela.

export function MockReserva() {
  return (
    <div className="mock mock-reserva" aria-hidden="true">
      <div className="mock-card">
        <div className="mock-foto"><span className="mock-selo">Livre hoje</span></div>
        <div className="p-3">
          <div className="sobretitulo">Quadra esportiva</div>
          <div className="fw-bold text-dark">Quadra Society</div>
          <div className="d-flex gap-2 mt-3">{['18:00', '19:00', '20:00'].map((h, i) => <span key={h} className={`mock-hora${i === 1 ? ' ativa' : ''}`}>{h}</span>)}</div>
        </div>
      </div>
      <div className="mock-aviso"><span className="mock-check">✓</span><div><strong>Reserva confirmada</strong><small className="d-block apagado">Hoje, 19:00 – 20:00</small></div></div>
      <div className="mock-pino">● Palmas-TO</div>
    </div>
  );
}

const AGENDA = [[1, 2, 'ok'], [3, 2, 'uso'], [0, 1, 'aviso'], [2, 3, 'ok'], [1, 1, 'uso'], [4, 2, 'ok'], [0, 3, 'uso']];

export function MockPainel() {
  return (
    <div className="mock mock-painel" aria-hidden="true">
      <div className="mock-janela">
        <div className="d-flex gap-1 mb-3"><i /><i /><i /></div>
        <div className="d-flex justify-content-between align-items-center mb-3">
          <strong className="text-dark">Agenda da semana</strong><span className="mock-hora ativa">Hoje</span>
        </div>
        <div className="mock-grade">
          {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => (
            <div key={i} className="mock-coluna"><small>{d}</small>
              <span className={`bloco ${AGENDA[i][2]}`} style={{ marginTop: `${AGENDA[i][0] * 18}px`, height: `${AGENDA[i][1] * 22}px` }} />
            </div>
          ))}
        </div>
      </div>
      <div className="mock-aviso mock-aviso-topo"><span className="mock-check">+</span><div><strong>Nova reserva</strong><small className="d-block apagado">Salão de festas · sábado</small></div></div>
    </div>
  );
}
