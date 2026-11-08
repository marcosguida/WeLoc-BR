import { useState } from 'react';
import { Link } from 'react-router';
import { api, useApi } from '../../api.js';
import { Alerta } from '../../componentes/Formulario.jsx';
import { SELO_DOC, TIPO_DOC, abrirDocumento } from '../../componentes/Documentos.jsx';
import { dataCurta } from '../../formatos.js';

const FILTROS = [['pendente', 'Em análise'], ['aprovado', 'Aprovados'], ['recusado', 'Recusados'], ['', 'Todos']];
const cnpj = (c) => c.replace(/^(\w{2})(\w{3})(\w{3})(\w{4})(\w{2})$/, '$1.$2.$3/$4-$5');

/** Conferência dos documentos das empresas: abrir, aprovar ou recusar com motivo. */
export default function Documentos() {
  const [status, setStatus] = useState('pendente');
  const lista = useApi('/admin/documentos', { status, limite: 50 }, status);
  const [recusa, setRecusa] = useState({ id: null, motivo: '' });
  const [erro, setErro] = useState(null);

  const analisar = (id, corpo) => {
    setErro(null);
    api(`/admin/documentos/${id}`, { metodo: 'PATCH', corpo }).then(() => { setRecusa({ id: null, motivo: '' }); lista.recarregar(); }, (e) => setErro(e.message));
  };

  return (
    <>
      <div className="abas-conta mb-3" style={{ gridTemplateColumns: 'repeat(4, 1fr)', maxWidth: 560 }} role="tablist" aria-label="Situação">
        {FILTROS.map(([s, t]) => (
          <a key={s} href="#" role="tab" aria-selected={status === s} className={status === s ? 'active' : undefined} onClick={(ev) => { ev.preventDefault(); setStatus(s); }}>
            {t}{s === 'pendente' && lista.meta?.pendentes ? ` (${lista.meta.pendentes})` : ''}</a>
        ))}
      </div>
      <Alerta>{lista.erro ?? erro}</Alerta>
      {lista.dados?.length === 0 && <div className="estado-vazio">Nenhum documento nesta situação.</div>}
      <ul className="lista-painel">
        {lista.dados?.map((d) => (
          <li key={d.id}>
            <div className="flex-grow-1">
              <div className="fw-semibold text-dark">{TIPO_DOC[d.tipo]} <span className={`selo ${SELO_DOC[d.status][1]}`}>{SELO_DOC[d.status][0]}</span></div>
              <div className="small apagado"><Link to={`/admin/empresas/${d.empresa.id}`}>{d.empresa.nome_fantasia}</Link> · CNPJ {cnpj(d.empresa.cnpj)} · {d.nome_arquivo} · {dataCurta(d.criado_em)}</div>
              {d.observacao && <div className="small">Motivo: {d.observacao}</div>}
              {recusa.id === d.id && (
                <div className="d-flex gap-2 mt-2">
                  <input className="form-control form-control-sm" placeholder="Motivo da recusa (o gestor vai ver)" value={recusa.motivo} maxLength={500} aria-label="Motivo da recusa"
                    onChange={(ev) => setRecusa({ ...recusa, motivo: ev.target.value })} />
                  <button type="button" className="btn btn-sm btn-perigo" disabled={!recusa.motivo.trim()} onClick={() => analisar(d.id, { status: 'recusado', observacao: recusa.motivo.trim() })}>Recusar</button>
                </div>
              )}
            </div>
            <button type="button" className="btn btn-sm btn-contorno" onClick={() => abrirDocumento(`/admin/documentos/${d.id}/arquivo`).catch((e) => setErro(e.message))}>Abrir</button>
            {d.status === 'pendente' && <>
              <button type="button" className="btn btn-sm btn-primary" onClick={() => analisar(d.id, { status: 'aprovado' })}>Aprovar</button>
              <button type="button" className="btn btn-sm btn-perigo" onClick={() => setRecusa({ id: d.id, motivo: '' })}>Recusar…</button>
            </>}
          </li>
        ))}
      </ul>
    </>
  );
}
