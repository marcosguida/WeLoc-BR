import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api } from '../api.js';
import { CardEspaco } from '../componentes/CardEspaco.jsx';
import { Mapa } from '../componentes/Mapa.jsx';
import { FormBusca } from './Inicio.jsx';

const FILTROS = ['q', 'categoria_id', 'regiao', 'capacidade', 'preco_max', 'data', 'inicio', 'fim', 'pagina'];

/** RF07 / EAP 1.3.3: busca com filtros na URL (dá para compartilhar o link) e mapa. */
export default function Buscar() {
  const [params, setParams] = useSearchParams();
  const [categorias, setCategorias] = useState([]);
  const [res, setRes] = useState({ data: [], meta: { total: 0, pagina: 1, limite: 12 } });
  const [estado, setEstado] = useState('carregando');
  const [verMapa, setVerMapa] = useState(false);
  const consulta = Object.fromEntries(FILTROS.map((f) => [f, params.get(f)]).filter(([, v]) => v));

  useEffect(() => { api('/publico/categorias').then((r) => setCategorias(r.data)).catch(() => {}); }, []);
  useEffect(() => {
    setEstado('carregando');
    const { preco_max, ...q } = consulta;
    api('/publico/espacos', { consulta: { ...q, limite: 12, ...(preco_max && { preco_max: Math.round(preco_max * 100) }) } })
      .then((r) => { setRes(r); setEstado('ok'); })
      .catch((e) => setEstado(e.message));
  }, [params]);

  const mudar = (campo, valor) => { const p = new URLSearchParams(params); valor ? p.set(campo, valor) : p.delete(campo); if (campo !== 'pagina') p.delete('pagina'); setParams(p); };
  const paginas = Math.ceil(res.meta.total / res.meta.limite);

  return (
    <div className="container py-4">
      <h1 className="h2">Buscar espaços</h1>
      <div className="border rounded-3 mb-4"><FormBusca key={params.toString()} categorias={categorias} inicial={consulta} /></div>

      <div className="row g-4">
        <aside className="col-12 col-lg-3" aria-label="Mais filtros">
          <label className="form-label" htmlFor="f-reg">Região</label>
          <input id="f-reg" className="form-control mb-3" defaultValue={consulta.regiao} placeholder="Ex.: Plano Diretor Sul"
            onBlur={(e) => mudar('regiao', e.target.value.trim())} />
          <label className="form-label" htmlFor="f-preco">Preço máximo (R$)</label>
          <input id="f-preco" type="number" min="1" inputMode="numeric" className="form-control mb-3" defaultValue={consulta.preco_max}
            onBlur={(e) => mudar('preco_max', e.target.value)} />
          <Link to="/buscar" className="btn btn-contorno w-100">Limpar filtros</Link>
        </aside>

        <section className="col-12 col-lg-9" aria-live="polite" aria-busy={estado === 'carregando'}>
          <div className="d-flex justify-content-between align-items-center mb-3">
            <span className="apagado">{estado === 'ok' && `${res.meta.total} espaço(s)${consulta.data ? ' livres no horário' : ''}`}</span>
            <button className="btn btn-contorno" aria-pressed={verMapa} onClick={() => setVerMapa(!verMapa)}>{verMapa ? 'Ver lista' : 'Ver mapa'}</button>
          </div>

          {estado === 'carregando' && <p role="status">Carregando…</p>}
          {estado !== 'ok' && estado !== 'carregando' && <div role="alert" className="alert alert-danger">{estado}</div>}
          {estado === 'ok' && !res.data.length && (
            <div className="estado-vazio"><p className="mb-3">Nenhum espaço livre com esses filtros.</p><Link to="/buscar" className="btn btn-contorno">Limpar filtros</Link></div>
          )}
          {estado === 'ok' && res.data.length > 0 && (verMapa ? <Mapa espacos={res.data} /> : (
            <div className="row g-3">{res.data.map((e) => <div key={e.id} className="col-12 col-sm-6 col-xl-4"><CardEspaco espaco={e} /></div>)}</div>
          ))}

          {paginas > 1 && (
            <nav className="d-flex gap-2 justify-content-center mt-4" aria-label="Páginas">
              <button className="btn btn-contorno" disabled={res.meta.pagina <= 1} onClick={() => mudar('pagina', res.meta.pagina - 1)}>Anterior</button>
              <span className="align-self-center tabular">{res.meta.pagina} de {paginas}</span>
              <button className="btn btn-contorno" disabled={res.meta.pagina >= paginas} onClick={() => mudar('pagina', res.meta.pagina + 1)}>Próxima</button>
            </nav>
          )}
        </section>
      </div>
    </div>
  );
}
