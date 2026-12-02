import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { Trilha } from '../componentes/Navegacao.jsx';
import { api, useApi } from '../api.js';
import { MapaPonto } from '../componentes/Mapa.jsx';
import { Reservar } from '../componentes/Reservar.jsx';
import { DIAS, MODALIDADE, dinheiro } from '../formatos.js';

const nota = (n) => Number(n).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const Ficha =({ rotulo, children }) => <div className="col-6 col-md-3 ficha-item mb-3"><div className="rotulo">{rotulo}</div><div className="valor tabular">{children}</div></div>;

/** Junta dias seguidos com o mesmo horário e as mesmas faixas de preço ("Segunda a Sexta"). Tarifa sem dia vale todos. */
function semana(horarios, tarifas) {
  const grupos = [];
  for (let d = 0; d < 7; d++) {
    const h = horarios.find((x) => x.dia_semana === d);
    const faixas = tarifas.filter((t) => t.dia_semana === d || t.dia_semana == null)
      .sort((a, b) => (a.inicio ?? '').localeCompare(b.inicio ?? ''));
    const chave = JSON.stringify([h?.abre, h?.fecha, faixas.map((t) => [t.inicio, t.fim, t.valor_centavos, t.modalidade])]);
    const ultimo = grupos.at(-1);
    if (ultimo?.chave === chave) ultimo.ate = d;
    else grupos.push({ chave, de: d, ate: d, h, faixas });
  }
  return grupos;
}

function Avaliacoes({ id }) {
  const { dados } = useApi(`/publico/espacos/${id}/avaliacoes`, { limite: 10 });
  if (!dados?.length) return null;
  return (
    <section className="mt-4"><h2 className="h5">Avaliações</h2>
      {dados.map((a) => (
        <div key={a.id} className="border-bottom py-2">
          <div><span className="text-primary" aria-label={`${a.nota} de 5`}>{'★'.repeat(a.nota)}</span>{'☆'.repeat(5 - a.nota)} <strong>{a.cliente}</strong> <span className="apagado small">{new Date(a.criado_em).toLocaleDateString('pt-BR')}</span></div>
          {a.comentario && <p className="mb-1">{a.comentario}</p>}
          {a.resposta && <p className="small apagado mb-0">Resposta da empresa: {a.resposta}</p>}
        </div>
      ))}
    </section>
  );
}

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
      <Trilha itens={[['Buscar espaços', '/buscar'], [e.nome]]} />
      <div className="sobretitulo">{e.categoria} · {e.regiao}</div>
      <h1 className="display-lg mb-1">{e.nome}</h1>
      <p className="apagado">{e.endereco} · {e.empresa.nome_fantasia}
        {e.avaliacoes.total > 0 && <> · <span aria-label={`nota ${nota(e.avaliacoes.media)} de 5`}><span className="text-primary">★</span> {nota(e.avaliacoes.media)} ({e.avaliacoes.total})</span></>}</p>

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
          {e.empresa.fidelidade_percentual > 0 && <div className="painel-dica mb-3"><strong>Cliente Fiel: {e.empresa.fidelidade_percentual}% de desconto</strong> em todos os espaços de {e.empresa.nome_fantasia} a partir da sua {e.empresa.fidelidade_minimo + 1}ª reserva (depois de {e.empresa.fidelidade_minimo} concluída{e.empresa.fidelidade_minimo > 1 ? 's' : ''}).</div>}
          {e.exige_aprovacao && <div className="painel-dica mb-3"><strong>Esta reserva precisa de aprovação</strong> da empresa, em até 24 h.</div>}

          {e.comodidades.length > 0 && <details className="linha-acordeao" open><summary>Comodidades</summary>
            <ul className="lista-chips">{e.comodidades.map((c) => <li key={c}>{c}</li>)}</ul></details>}
          {e.regras && <details className="linha-acordeao"><summary>Regras de uso</summary><p style={{ whiteSpace: 'pre-line' }}>{e.regras}</p></details>}
          <details className="linha-acordeao"><summary>Política de cancelamento</summary>
            {e.politica ? (
              <>
                <dl className="tabela-info tabular">
                  {[...e.politica.faixas].sort((a, b) => b.dias_antecedencia - a.dias_antecedencia).map((f) => (
                    <div key={f.dias_antecedencia}>
                      <dt>{f.dias_antecedencia ? `Até ${f.dias_antecedencia} ${f.dias_antecedencia > 1 ? 'dias' : 'dia'} antes` : 'No dia da reserva'}</dt>
                      <dd><span className={`selo ${f.percentual_reembolso ? 'selo-ok' : 'selo-apagado'}`}>{f.percentual_reembolso}% de reembolso</span></dd>
                    </div>
                  ))}
                </dl>
                <p className="small apagado">O sinal {e.politica.sinal_reembolsavel ? 'entra no reembolso' : 'não é devolvido'}.</p>
              </>
            ) : <p>Política padrão do WeLoc BR.</p>}
          </details>
          <details className="linha-acordeao"><summary>Funcionamento e preços</summary>
            <dl className="tabela-info tabular">
              {semana(e.horarios, e.tarifas).map((g) => (
                <div key={g.de}>
                  <dt>{g.de === g.ate ? DIAS[g.de] : `${DIAS[g.de]} a ${DIAS[g.ate]}`}<span className="d-block small apagado fw-normal">{g.h ? `${g.h.abre}–${g.h.fecha}` : 'Fechado'}</span></dt>
                  <dd>{g.h && g.faixas.map((t, i) => (
                    <span key={i} className="faixa-preco">{t.inicio ? `${t.inicio}–${t.fim}` : 'Dia todo'} <strong>{dinheiro(t.valor_centavos)}{MODALIDADE[t.modalidade]}</strong></span>
                  ))}</dd>
                </div>
              ))}
            </dl>
          </details>
          {e.avaliacoes.total > 0 && <Avaliacoes id={e.id} />}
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
