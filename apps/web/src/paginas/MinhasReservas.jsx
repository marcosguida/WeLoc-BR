import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api } from '../api.js';
import { SeloStatus } from '../componentes/SeloStatus.jsx';
import { dataCurta, dinheiro, hora } from '../formatos.js';

const FILTROS = { '': 'Todas', confirmada: 'Confirmadas', pre_reserva: 'Pré-reservas', aguardando_aprovacao: 'Aguardando', concluida: 'Concluídas', cancelada: 'Canceladas' };

/** RF11: minhas reservas, com filtro por situação. */
export default function MinhasReservas() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? '';
  const [lista, setLista] = useState(null);
  const [erro, setErro] = useState(null);
  useEffect(() => { setLista(null); api('/eu/reservas', { consulta: { status, limite: 50 } }).then((r) => setLista(r.data)).catch((e) => setErro(e.message)); }, [status]);

  return (
    <div className="container py-4">
      <h1 className="h2 mb-3">Minhas reservas</h1>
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
