import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { api } from '../api.js';
import { MapaPonto } from '../componentes/Mapa.jsx';
import { Reservar } from '../componentes/Reservar.jsx';
import { DIAS, MODALIDADE, dinheiro } from '../formatos.js';

const Ficha = ({ rotulo, children }) => <div className="col-6 col-md-3 ficha-item mb-3"><div className="rotulo">{rotulo}</div><div className="valor tabular">{children}</div></div>;

/** RF08: página do espaço com fotos, ficha, regras, política e o card de reserva. */
export default function Espaco() {
  const { id } = useParams();
  const [e, setE] = useState(null);
  const [erro, setErro] = useState(null);
  const [foto, setFoto] = useState(0);
  useEffect(() => { api(`/publico/espacos/${id}`).then((r) => { setE(r.data); document.title = `${r.data.nome} · WeLoc BR`; }).catch((x) => setErro(x.message)); }, [id]);

  if (erro) return <div className="container py-5"><div className="estado-vazio">{erro}</div></div>;
  if (!e) return <p className="container py-5" role="status">Carregando…</p>;
  const menor = e.tarifas.reduce((m, t) => (t.valor_centavos < m.valor_centavos ? t : m), e.tarifas[0]);

  return (
    <div className="container py-4">
      <div className="sobretitulo">{e.categoria} · {e.regiao}</div>
      <h1 className="display-lg mb-1">{e.nome}</h1>
      <p className="apagado">{e.endereco} · {e.empresa.nome_fantasia}
        {e.avaliacoes.total > 0 && <> · <span aria-label={`nota ${Number(e.avaliacoes.media).toFixed(1)} de 5`}><span className="text-primary">★</span> {Number(e.avaliacoes.media).toFixed(1)} ({e.avaliacoes.total})</span></>}</p>

      <div className="row g-4">
        <div className="col-12 col-lg-8">
          <div className="galeria mb-2"><img src={e.fotos[foto]} alt={`${e.nome}, foto ${foto + 1} de ${e.fotos.length}`} /></div>
          {e.fotos.length > 1 && (
            <div className="d-flex gap-2 mb-4 overflow-auto" role="group" aria-label="Fotos">
              {e.fotos.map((f, i) => <button key={f} className="btn p-0 border-0" style={{ width: 88 }} aria-pressed={i === foto} onClick={() => setFoto(i)}>
                <div className="moldura rounded-2"><img src={f} alt={`Ver foto ${i + 1}`} /></div></button>)}
            </div>
          )}

          <div className="row border-top pt-3 mb-3">
            <Ficha rotulo="Capacidade">até {e.capacidade} pessoas</Ficha>
            <Ficha rotulo="Duração mínima">{e.duracao_minima} min</Ficha>
            <Ficha rotulo="Antecedência">{e.antecedencia_min >= 60 ? `${Math.round(e.antecedencia_min / 60)} h` : `${e.antecedencia_min} min`}</Ficha>
            <Ficha rotulo="Sinal">{e.sinal_percentual}%</Ficha>
            {e.taxa_limpeza_centavos > 0 && <Ficha rotulo="Taxa de limpeza">{dinheiro(e.taxa_limpeza_centavos)}</Ficha>}
          </div>

          {e.descricao && <p className="fs-6">{e.descricao}</p>}
          {e.exige_aprovacao && <div className="painel-dica mb-3"><strong>Esta reserva precisa de aprovação</strong> da empresa, em até 24 h.</div>}

          {e.comodidades.length > 0 && <details className="linha-acordeao" open><summary>Comodidades</summary><p>{e.comodidades.join(' · ')}</p></details>}
          {e.regras && <details className="linha-acordeao"><summary>Regras de uso</summary><p style={{ whiteSpace: 'pre-line' }}>{e.regras}</p></details>}
          <details className="linha-acordeao"><summary>Política de cancelamento</summary>
            {e.politica ? (
              <ul>{e.politica.faixas.map((f) => <li key={f.dias_antecedencia}>Até {f.dias_antecedencia} dia(s) antes: {f.percentual_reembolso}% de reembolso</li>)}
                <li>Sinal {e.politica.sinal_reembolsavel ? 'reembolsável' : 'não reembolsável'}</li></ul>
            ) : <p>Política padrão do WeLoc BR.</p>}
          </details>
          <details className="linha-acordeao"><summary>Funcionamento e preços</summary>
            <ul className="tabular">{e.horarios.map((h) => <li key={`${h.dia_semana}${h.abre}`}>{DIAS[h.dia_semana]}: {h.abre}–{h.fecha}</li>)}</ul>
            <ul className="tabular">{e.tarifas.map((t, i) => <li key={i}>{DIAS[t.dia_semana]}{t.inicio ? ` ${t.inicio}–${t.fim}` : ''}: {dinheiro(t.valor_centavos)}{MODALIDADE[t.modalidade]}</li>)}</ul>
          </details>
          {e.latitude != null && <div className="mt-4"><h2 className="h5">Localização</h2><MapaPonto lat={e.latitude} lng={e.longitude} /></div>}
        </div>

        <aside className="col-12 col-lg-4">
          <div className="card cartao-reserva p-3">
            <div className="mb-3"><span className="apagado small">a partir de </span><span className="valor-destaque tabular">{dinheiro(menor?.valor_centavos)}</span>
              <span className="apagado small">{MODALIDADE[menor?.modalidade]}</span></div>
            <Reservar espaco={e} />
          </div>
        </aside>
      </div>
    </div>
  );
}
