import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api, useApi } from '../api.js';
import { SeloStatus } from '../componentes/SeloStatus.jsx';
import { dataCurta, dinheiro, hora } from '../formatos.js';

const FILTROS = { '': 'Todas', confirmada: 'Confirmadas', pre_reserva: 'Pré-reservas', aguardando_aprovacao: 'Aguardando', concluida: 'Concluídas', cancelada: 'Canceladas' };

/** RF11: minhas reservas, com filtro por situação. */
export default function MinhasReservas() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? '';
  const [lista, setLista] = useState(null);
  const [erro, setErro] = useState(null);
  const fiel = useApi('/eu/fidelidade').dados ?? [];
  useEffect(() => { setLista(null); api('/eu/reservas', { consulta: { status, limite: 50 } }).then((r) => setLista(r.data)).catch((e) => setErro(e.message)); }, [status]);

  return (
    <div className="container py-4">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3"><h1 className="h2 m-0">Minhas reservas</h1><Link to="/minhas-reservas/extrato" className="btn btn-contorno btn-sm">Extrato em PDF</Link></div>
      {fiel.length > 0 && (
        <section className="painel-dica mb-4" aria-label="Cliente Fiel">
          <strong>Cliente Fiel</strong>
          <ul className="list-unstyled m-0 small">
            {fiel.map((p) => <li key={p.id}>{p.nome_fantasia}: {p.ativo ? <strong>{p.percentual}% de desconto ativo</strong> : `${p.concluidas} de ${p.minimo} reservas concluídas, faltam ${p.faltam} para ${p.percentual}% de desconto`}</li>)}
          </ul>
        </section>
      )}
      <div className="abas-dias mb-4" role="group" aria-label="Filtrar por situação">
        {Object.entries(FILTROS).map(([v, t]) => <button key={v} type="button" aria-pressed={status === v} onClick={() => setParams(v ? { status: v } : {})}>{t}</button>)}
      </div>
      {erro && <div role="alert" className="alert alert-danger">{erro}</div>}
      {!lista && !erro && <p role="status">Carregando…</p>}
      {lista?.length === 0 && <div className="estado-vazio"><p>Nenhuma reserva por aqui.</p><Link to="/buscar" className="btn btn-contorno">Buscar espaços</Link></div>}
      {lista?.length > 0 && (
        <ul className="list-unstyled lista-linhas border-top">
          {lista.map((r) => (
            <li key={r.id} className="py-3 d-flex flex-wrap gap-2 justify-content-between align-items-center">
              <div>
                <Link to={`/minhas-reservas/${r.codigo}`} className="fw-bold text-dark">{r.espaco.nome}</Link>
                <div className="small tabular">{dataCurta(r.inicio)}, {hora(r.inicio)}–{hora(r.fim)} · código {r.codigo}</div>
              </div>
              <div className="text-end"><SeloStatus status={r.status} /><div className="tabular fw-bold">{dinheiro(r.valor_total_centavos)}</div></div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
