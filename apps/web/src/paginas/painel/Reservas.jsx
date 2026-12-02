import { useState } from 'react';
import { Link } from 'react-router';
import { api, useApi } from '../../api.js';
import { SeloStatus } from '../../componentes/SeloStatus.jsx';
import { Calendario, Seletor } from '../../componentes/Seletor.jsx';
import { dataCurta, dinheiro, hojeLocal, hora, somarDias } from '../../formatos.js';

// ações que a API aceita em cada situação (RF13)
const ACOES = {
  aguardando_aprovacao: [['aprovar', 'Aprovar', 'btn-primary'], ['recusar', 'Recusar', 'btn-perigo']],
  pre_reserva: [['confirmar_pagamento', 'Recebi o pagamento', 'btn-primary']],
  confirmada: [['checkin', 'Check-in', 'btn-primary'], ['nao_compareceu', 'Não compareceu', 'btn-contorno']],
  em_uso: [['concluir', 'Concluir', 'btn-primary']],
};

/** Linhas de reserva com as ações do status. Recebe a resposta de GET /reservas (calendário). */
export function ListaReservas({ dados, aoMudar, vazio = 'Nenhuma reserva no período.' }) {
  const [erro, setErro] = useState(null);
  if (!dados) return <p className="apagado" role="status">Carregando…</p>;
  const nomes = Object.fromEntries(dados.espacos.map((e) => [e.id, e.nome]));
  if (!dados.reservas.length) return <div className="estado-vazio my-3">{vazio}</div>;

  async function agir(id, acao) {
    setErro(null);
    try { await api(`/reservas/${id}`, { metodo: 'PATCH', corpo: { acao } }); aoMudar(); } catch (e) { setErro(e.message); }
  }
  // a empresa que cancela devolve tudo o que o cliente pagou
  async function cancelar(id) {
    if (!window.confirm('Cancelar esta reserva? O cliente recebe de volta tudo o que pagou.')) return;
    setErro(null);
    try { await api(`/reservas/${id}/cancelar`, { metodo: 'POST', corpo: {} }); aoMudar(); } catch (e) { setErro(e.message); }
  }
  return (
    <>
      {erro && <div role="alert" className="alert alert-danger py-2 mt-2">{erro}</div>}
      <ul className="lista-painel">
        {dados.reservas.map((r) => (
          <li key={r.id}>
            <div className="quando tabular"><strong>{hora(r.inicio)}–{hora(r.fim)}</strong><span className="apagado small">{dataCurta(r.inicio)}</span></div>
            <div className="flex-grow-1">
              <div className="fw-semibold text-dark">{r.cliente_nome} <SeloStatus status={r.status} /></div>
              <div className="apagado small">{nomes[r.espaco_id]} · {r.convidados} pessoa(s) · {dinheiro(r.valor_total_centavos)} · cód. {r.codigo}</div>
            </div>
            <div className="d-flex gap-2 flex-wrap">
              {(ACOES[r.status] ?? []).map(([acao, rotulo, estilo]) => (
                <button key={acao} type="button" className={`btn btn-sm ${estilo}`} onClick={() => agir(r.id, acao)}>{rotulo}</button>
              ))}
              {['pre_reserva', 'aguardando_aprovacao', 'confirmada'].includes(r.status) && new Date(r.inicio) > new Date() &&
                <button type="button" className="btn btn-sm btn-contorno" onClick={() => cancelar(r.id)}>Cancelar</button>}
              <Link to={`/painel/reservas/${r.id}/recibo`} className="btn btn-sm btn-contorno">Recibo</Link>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Agenda por período (até 62 dias, limite da API) e por espaço. */
export default function Reservas() {
  const [f, setF] = useState({ de: hojeLocal(), ate: somarDias(hojeLocal(), 6), espaco_id: '' });
  const res = useApi('/reservas', f, JSON.stringify(f));
  const espacos = useApi('/espacos', { limite: 50 }).dados ?? [];
  return (
    <>
      
      <div className="row g-2 align-items-end mb-3">
        <div className="col-6 col-md-3"><label className="form-label" htmlFor="r-de">De</label>
          <Calendario id="r-de" min="2000-01-01" value={f.de} onChange={(de) => de && setF({ ...f, de, ate: f.ate < de ? de : f.ate })} /></div>
        <div className="col-6 col-md-3"><label className="form-label" htmlFor="r-ate">Até</label>
          <Calendario id="r-ate" min={f.de} value={f.ate} onChange={(ate) => ate && setF({ ...f, ate })} /></div>
        <div className="col-12 col-md-4"><label className="form-label" htmlFor="r-esp">Espaço</label>
          <Seletor id="r-esp" value={f.espaco_id} onChange={(espaco_id) => setF({ ...f, espaco_id })}
            opcoes={[{ valor: '', rotulo: 'Todos os espaços' }, ...espacos.map((e) => ({ valor: e.id, rotulo: e.nome }))]} /></div>
      </div>
      {res.erro ? <div role="alert" className="alert alert-danger">{res.erro}</div> : <ListaReservas dados={res.dados} aoMudar={res.recarregar} />}
    </>
  );
}
