import { useState } from 'react';
import { api } from '../api.js';
import { Alerta, Campo, useEnvio } from './Formulario.jsx';
import { Calendario, SeletorHora } from './Seletor.jsx';
import { dinheiro } from '../formatos.js';

/**
 * Pagamento simulado (demonstração): a API gera a cobrança e o botão faz o papel do gateway.
 * Os dados do cartão não saem do navegador; terminar em 0002 simula um cartão recusado.
 */
export function Pagar({ codigo, aoMudar }) {
  const [cobranca, setCobranca] = useState(null);
  const [cartao, setCartao] = useState('');
  const { enviando, erro, enviar } = useEnvio();
  const cobrar = (metodo) => enviar(() => api(`/eu/reservas/${codigo}/pagamento`, { metodo: 'POST', corpo: { metodo } })).then((r) => r && setCobranca(r.data));
  const responder = (resultado) => enviar(() => api(`/pagamentos/${cobranca.id}/simular`, { metodo: 'POST', corpo: { resultado } })).then((r) => r && (setCobranca(null), aoMudar()));

  return (
    <section className="painel-cartao mb-4 d-print-none">
      <div className="d-flex justify-content-between align-items-center mb-2"><h2 className="h5 m-0">Pagamento</h2><span className="selo selo-aviso">Ambiente de demonstração</span></div>
      <Alerta>{erro}</Alerta>
      {!cobranca && <div className="d-flex gap-2 flex-wrap">
        <button className="btn btn-primary" disabled={enviando} onClick={() => cobrar('pix')}>Pagar com Pix</button>
        <button className="btn btn-contorno" disabled={enviando} onClick={() => cobrar('cartao')}>Pagar com cartão</button>
      </div>}
      {cobranca?.metodo === 'pix' && <>
        <p className="small mb-1">Pix copia e cola de {dinheiro(cobranca.valor_centavos)} (simulado):</p>
        <code className="d-block p-2 mb-3 bg-light text-break">{cobranca.pix_copia_e_cola}</code>
        <button className="btn btn-primary" disabled={enviando} onClick={() => responder('aprovado')}>Simular Pix pago</button>
      </>}
      {cobranca?.metodo === 'cartao' && <form onSubmit={(ev) => { ev.preventDefault(); responder(cartao.replace(/\D/g, '').endsWith('0002') ? 'recusado' : 'aprovado'); }}>
        <Campo rotulo="Número do cartão (fictício)" nome="cartao" inputMode="numeric" autoComplete="off" value={cartao} onChange={(e) => setCartao(e.target.value)}
          placeholder="4111 1111 1111 1111" ajuda="Use qualquer número. Final 0002 simula recusa. Nada é enviado ao servidor." required />
        <button className="btn btn-primary" disabled={enviando}>Pagar {dinheiro(cobranca.valor_centavos)}</button>
      </form>}
    </section>
  );
}

/** Mostra quanto volta (simulação na API) antes de confirmar o cancelamento. */
export function Cancelar({ codigo, aoMudar }) {
  const [previa, setPrevia] = useState(null);
  const { enviando, erro, enviar } = useEnvio();
  const chamar = (simular) => enviar(() => api(`/eu/reservas/${codigo}/cancelar`, { metodo: 'POST', corpo: { simular } }));
  if (!previa) return <><Alerta>{erro}</Alerta><button className="btn btn-perigo" disabled={enviando} onClick={() => chamar(true).then((r) => r && setPrevia(r.data))}>Cancelar reserva</button></>;
  return (
    <div className="painel-cartao zona-perigo w-100">
      <Alerta>{erro}</Alerta>
      <p className="mb-2">Cancelar agora devolve <strong>{dinheiro(previa.reembolso_centavos)}</strong> ({previa.percentual_reembolso}% pela política da reserva).</p>
      <div className="d-flex gap-2">
        <button className="btn btn-perigo" disabled={enviando} onClick={() => chamar(false).then((r) => r && aoMudar())}>Confirmar cancelamento</button>
        <button className="btn btn-contorno" onClick={() => setPrevia(null)}>Voltar</button>
      </div>
    </div>
  );
}

export function Reagendar({ codigo, aoMudar }) {
  const [aberto, setAberto] = useState(false);
  const [d, setD] = useState({ data: '', inicio: '', fim: '' });
  const { enviando, erro, campos, enviar } = useEnvio();
  if (!aberto) return <button className="btn btn-contorno" onClick={() => setAberto(true)}>Reagendar</button>;
  return (
    <form className="painel-cartao w-100" onSubmit={(ev) => { ev.preventDefault(); enviar(() => api(`/eu/reservas/${codigo}/reagendar`, { metodo: 'POST', corpo: d })).then((r) => r && aoMudar()); }}>
      <h2 className="h6">Novo horário</h2>
      <Alerta>{erro}</Alerta>
      <div className="row g-2">
        <div className="col-12 col-md-4"><label className="form-label" htmlFor="re-data">Dia</label><Calendario id="re-data" value={d.data} onChange={(data) => setD({ ...d, data })} placeholder="Escolha" /></div>
        <div className="col-6 col-md-4"><Campo as={SeletorHora} rotulo="Início" nome="inicio" erros={campos} value={d.inicio} onChange={(inicio) => setD({ ...d, inicio })} /></div>
        <div className="col-6 col-md-4"><Campo as={SeletorHora} rotulo="Fim" nome="fim" erros={campos} value={d.fim} onChange={(fim) => setD({ ...d, fim })} /></div>
      </div>
      <p className="small apagado">O valor é recalculado; o que você já pagou continua valendo.</p>
      <div className="d-flex gap-2"><button className="btn btn-primary" disabled={enviando || !d.data}>Reagendar</button><button type="button" className="btn btn-contorno" onClick={() => setAberto(false)}>Voltar</button></div>
    </form>
  );
}

export function Avaliar({ codigo, avaliacao, aoMudar }) {
  const [nota, setNota] = useState(0);
  const [comentario, setComentario] = useState('');
  const { enviando, erro, enviar } = useEnvio();
  if (avaliacao) return (
    <section className="mb-4"><h2 className="h5">Sua avaliação</h2>
      <p className="mb-1"><span className="text-primary">{'★'.repeat(avaliacao.nota)}</span>{'☆'.repeat(5 - avaliacao.nota)} {avaliacao.comentario}</p>
      {avaliacao.resposta && <p className="small apagado">Resposta da empresa: {avaliacao.resposta}</p>}</section>
  );
  return (
    <form className="painel-cartao mb-4 d-print-none" onSubmit={(ev) => { ev.preventDefault(); enviar(() => api(`/eu/reservas/${codigo}/avaliacao`, { metodo: 'POST', corpo: { nota, ...(comentario.trim() && { comentario: comentario.trim() }) } })).then((r) => r && aoMudar()); }}>
      <h2 className="h5">Como foi?</h2>
      <Alerta>{erro}</Alerta>
      <div className="mb-2" role="radiogroup" aria-label="Nota de 1 a 5">
        {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={nota === n} aria-label={`${n} de 5`} className="btn btn-link p-0 me-1 fs-3 text-decoration-none" onClick={() => setNota(n)}>{n <= nota ? '★' : '☆'}</button>)}
      </div>
      <textarea className="form-control mb-2" rows="2" maxLength={1000} placeholder="Comentário (opcional)" aria-label="Comentário" value={comentario} onChange={(e) => setComentario(e.target.value)} />
      <button className="btn btn-primary" disabled={enviando || !nota}>Enviar avaliação</button>
    </form>
  );
}
