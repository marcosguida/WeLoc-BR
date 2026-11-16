import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.js';
import { dataHora } from '../formatos.js';

/** RF17: avisos do usuário; abrir um aviso marca como lido. */
export default function Notificacoes() {
  const [lista, setLista] = useState(null);
  const carregar = () => api('/notificacoes', { consulta: { limite: 50 } }).then((r) => setLista(r.data)).catch(() => setLista([]));
  useEffect(() => { carregar(); }, []);

  async function ler(n) {
    if (n.lida_em) return;
    await api(`/notificacoes/${n.id}/lida`, { metodo: 'PATCH' }).catch(() => {});
    window.dispatchEvent(new Event('weloc:lidas'));
    carregar();
  }

  return (
    <div className="container py-4" style={{ maxWidth: 760 }}>
      <h1 className="h2 mb-3">Notificações</h1>
      {!lista && <p role="status">Carregando…</p>}
      {lista?.length === 0 && <div className="estado-vazio">Nenhum aviso por enquanto.</div>}
      <ul className="list-unstyled lista-linhas border-top">
        {lista?.map((n) => (
          <li key={n.id} className={`py-3 ${n.lida_em ? '' : 'bg-light px-2'}`}>
            <div className="d-flex justify-content-between gap-2">
              <strong className="text-dark">{!n.lida_em && <span className="visually-hidden">Não lida: </span>}{n.titulo}</strong>
              <span className="small apagado tabular">{dataHora(n.criado_em)}</span>
            </div>
            <p className="mb-1">{n.mensagem}</p>
            <div className="d-flex gap-3">
              {n.link?.startsWith('/minhas-reservas') && <Link to={n.link} onClick={() => ler(n)}>Ver reserva</Link>}
              {!n.lida_em && <button className="btn btn-link p-0 text-transform-none" onClick={() => ler(n)}>Marcar como lida</button>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
