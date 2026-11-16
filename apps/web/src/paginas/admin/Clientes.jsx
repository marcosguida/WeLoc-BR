import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useApi } from '../../api.js';
import { SeloStatus } from '../../componentes/SeloStatus.jsx';
import { dataCurta, dinheiro } from '../../formatos.js';

/** Clientes pessoa física: busca, total de reservas e ficha com o histórico. */
export default function Clientes() {
  const { id } = useParams();
  const [q, setQ] = useState('');
  const [busca, setBusca] = useState('');
  const [pagina, setPagina] = useState(1);
  const lista = useApi('/admin/clientes', { q: busca.length >= 2 ? busca : undefined, pagina, limite: 20 }, `${busca}-${pagina}`);
  const ficha = useApi(id ? `/admin/clientes/${id}` : null, undefined, id);
  const total = lista.meta?.total ?? 0;

  return (
    <div className="row g-3">
      <section className={id ? 'col-xl-7' : 'col-12'}>
        <form className="d-flex gap-2 mb-3" role="search" onSubmit={(ev) => { ev.preventDefault(); setBusca(q.trim()); setPagina(1); }}>
          <input className="form-control" type="search" placeholder="Buscar por nome ou e-mail" value={q} onChange={(ev) => setQ(ev.target.value)} aria-label="Buscar cliente" />
          <button className="btn btn-primary">Buscar</button>
        </form>
        <div className="small apagado mb-2">{total} cliente(s){lista.meta ? ` · ${lista.meta.novos_30_dias} novos em 30 dias` : ''}</div>
        <ul className="lista-painel">
          {lista.dados?.map((c) => (
            <li key={c.id} className={c.id === id ? 'selecionado' : undefined}>
              <span className="avatar">{c.nome[0]}</span>
              <div className="flex-grow-1">
                <Link to={`/admin/clientes/${c.id}`} className="fw-semibold text-dark text-decoration-none">{c.nome}</Link>
                <div className="apagado small">{c.email} · CPF {c.cpf}</div>
              </div>
              <span className="small apagado">{c.reservas} reserva(s)</span>
              {!c.email_verificado && <span className="selo selo-aviso">E-mail não confirmado</span>}
            </li>
          ))}
        </ul>
        {lista.dados?.length === 0 && <div className="estado-vazio">Nenhum cliente encontrado.</div>}
        {total > 20 && (
          <nav className="d-flex gap-2 justify-content-center mt-3" aria-label="Páginas">
            <button type="button" className="btn btn-sm btn-contorno" disabled={pagina === 1} onClick={() => setPagina(pagina - 1)}>Anterior</button>
            <button type="button" className="btn btn-sm btn-contorno" disabled={pagina * 20 >= total} onClick={() => setPagina(pagina + 1)}>Próxima</button>
          </nav>
        )}
      </section>
      {id && (
        <aside className="col-xl-5">
          <div className="painel-cartao">
            {!ficha.dados ? <p role="status">{ficha.erro ?? 'Carregando…'}</p> : (
              <>
                <div className="d-flex justify-content-between align-items-start">
                  <div><h2 className="h5 m-0">{ficha.dados.nome}</h2><div className="small apagado">cliente desde {dataCurta(ficha.dados.criado_em)}</div></div>
                  <Link to="/admin/clientes" className="small" aria-label="Fechar ficha">Fechar</Link>
                </div>
                <dl className="tabela-info mt-3">
                  <div><dt>E-mail</dt><dd>{ficha.dados.email}</dd></div>
                  <div><dt>Celular</dt><dd>{ficha.dados.telefone ?? '–'}</dd></div>
                  <div><dt>CPF</dt><dd>{ficha.dados.cpf}</dd></div>
                  <div><dt>Reservas</dt><dd>{ficha.dados.reservas}</dd></div>
                </dl>
                <h3 className="h6 mt-3">Últimas reservas</h3>
                {ficha.dados.ultimas_reservas.length === 0 ? <p className="small apagado">Nenhuma reserva.</p> : (
                  <ul className="lista-painel compacta">
                    {ficha.dados.ultimas_reservas.map((r) => (
                      <li key={r.codigo}><div className="flex-grow-1"><div className="small fw-semibold text-dark">{r.espaco}</div><div className="small apagado">{r.empresa} · {dataCurta(r.inicio)}</div></div>
                        <span className="small tabular">{dinheiro(r.valor_total_centavos)}</span><SeloStatus status={r.status} /></li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        </aside>
      )}
    </div>
  );
}
