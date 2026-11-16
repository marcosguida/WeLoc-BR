import { Link } from 'react-router';
import { MODALIDADE, dinheiro } from '../formatos.js';

/** O card inteiro é um único link, sem botão interno (DESIGN.md: card-espaco). */
export function CardEspaco({ espaco: e }) {
  return (
    <Link to={`/espacos/${e.id}`} className="card-espaco">
      <div className="moldura"><img src={e.foto} alt={`${e.nome}, foto principal`} loading="lazy" /></div>
      <div className="p-3">
        <div className="sobretitulo">{e.categoria}</div>
        <h3>{e.nome}</h3>
        <div className="apagado small mb-2">{e.regiao} · até {e.capacidade} pessoas</div>
        <div><span className="apagado small">a partir de </span><span className="valor-destaque tabular">{dinheiro(e.preco_a_partir_centavos)}</span>
          <span className="apagado small">{MODALIDADE[e.modalidade_preco]}</span></div>
      </div>
    </Link>
  );
}
