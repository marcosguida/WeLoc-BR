import { useState } from 'react';
import { api } from '../../api.js';
import { Alerta } from '../../componentes/Formulario.jsx';
import { Seletor, SeletorHora } from '../../componentes/Seletor.jsx';
import { DIAS, MODALIDADE, dinheiro } from '../../formatos.js';

// ponytail: um turno por dia; a API aceita vários (ex.: manhã e noite), dá para abrir mais linhas quando alguém pedir
const turnoInicial = (horarios) => DIAS.map((_, d) => {
  const h = horarios.find((x) => x.dia_semana === d);
  return { aberto: Boolean(h), abre: h?.abre ?? '08:00', fecha: h?.fecha ?? '22:00' };
});

/** Horário de funcionamento (PUT substitui a semana) e tabela de preços por dia e faixa. */
export function AgendaEspaco({ espaco, aoMudar }) {
  const [semana, setSemana] = useState(() => turnoInicial(espaco.horarios));
  const [nova, setNova] = useState({ modalidade: 'hora', dias: [1, 2, 3, 4, 5], inicio: '08:00', fim: '18:00', valor: '' });
  const [aviso, setAviso] = useState({ erro: null, ok: null });
  const mudar = (d, campo, v) => setSemana(semana.map((x, i) => (i === d ? { ...x, [campo]: v } : x)));

  async function tentar(fn, ok) {
    setAviso({ erro: null, ok: null });
    try { await fn(); setAviso({ erro: null, ok }); aoMudar(); } catch (e) { setAviso({ erro: e.message, ok: null }); }
  }
  const salvarHorarios = () => tentar(() => api(`/espacos/${espaco.id}/horarios`, {
    metodo: 'PUT', corpo: { horarios: semana.flatMap((h, d) => (h.aberto ? [{ dia_semana: d, abre: h.abre, fecha: h.fecha }] : [])) },
  }), 'Horários salvos.');

  const adicionarTarifa = () => tentar(async () => {
    const valor_centavos = Math.round(Number(nova.valor.replace(',', '.')) * 100);
    const faixa = nova.modalidade === 'diaria' ? {} : { inicio: nova.inicio, fim: nova.fim };
    for (const dia_semana of nova.dias) {
      await api(`/espacos/${espaco.id}/tarifas`, { metodo: 'POST', corpo: { modalidade: nova.modalidade, dia_semana, valor_centavos, ...faixa } });
    }
  }, 'Preço adicionado.');

  return (
    <div className="row g-4 mb-4">
      <section className="col-xl-5"><div className="painel-cartao h-100">
        <h2 className="h6 sobretitulo">Funcionamento</h2>
        {semana.map((h, d) => (
          <div key={d} className="linha-horario">
            <div className="form-check form-switch m-0">
              <input className="form-check-input" type="checkbox" role="switch" id={`dia-${d}`} checked={h.aberto} onChange={(ev) => mudar(d, 'aberto', ev.target.checked)} />
              <label className="form-check-label" htmlFor={`dia-${d}`}>{DIAS[d]}</label>
            </div>
            {h.aberto ? (
              <div className="d-flex gap-2 align-items-center">
                <SeletorHora value={h.abre} onChange={(v) => mudar(d, 'abre', v)} aria-label={`${DIAS[d]}, abre`} />
                <span className="apagado">às</span>
                <SeletorHora value={h.fecha} onChange={(v) => mudar(d, 'fecha', v)} aria-label={`${DIAS[d]}, fecha`} />
              </div>
            ) : <span className="apagado small">Fechado</span>}
          </div>
        ))}
        <button type="button" className="btn btn-primary btn-sm mt-3" onClick={salvarHorarios}>Salvar horários</button>
      </div></section>

      <section className="col-xl-7"><div className="painel-cartao h-100">
        <h2 className="h6 sobretitulo">Preços</h2>
        {espaco.tarifas.length === 0 && <p className="apagado small">Sem preço, o espaço não aparece na vitrine.</p>}
        <ul className="lista-painel compacta">
          {espaco.tarifas.map((t) => (
            <li key={t.id}>
              <span className="flex-grow-1 tabular">{DIAS[t.dia_semana]} · {t.inicio ? `${t.inicio}–${t.fim}` : 'dia todo'}</span>
              <strong className="tabular">{dinheiro(t.valor_centavos)}{MODALIDADE[t.modalidade]}</strong>
              <button type="button" className="btn btn-sm btn-perigo" aria-label="Remover preço"
                onClick={() => tentar(() => api(`/espacos/${espaco.id}/tarifas/${t.id}`, { metodo: 'DELETE' }), 'Preço removido.')}>Remover</button>
            </li>
          ))}
        </ul>
        <div className="border-top pt-3 mt-2">
          <div className="d-flex flex-wrap gap-1 mb-2" role="group" aria-label="Dias do novo preço">
            {DIAS.map((n, d) => (
              <button key={d} type="button" className="chip-dia" aria-pressed={nova.dias.includes(d)}
                onClick={() => setNova({ ...nova, dias: nova.dias.includes(d) ? nova.dias.filter((x) => x !== d) : [...nova.dias, d] })}>{n.slice(0, 3)}</button>
            ))}
          </div>
          <div className="row g-2 align-items-end">
            <div className="col-6 col-md-3"><Seletor value={nova.modalidade} onChange={(modalidade) => setNova({ ...nova, modalidade })} aria-label="Cobrança"
              opcoes={[{ valor: 'hora', rotulo: 'Por hora' }, { valor: 'periodo', rotulo: 'Por período' }, { valor: 'diaria', rotulo: 'Diária' }]} /></div>
            {nova.modalidade !== 'diaria' && <>
              <div className="col-3 col-md-2"><SeletorHora value={nova.inicio} onChange={(inicio) => setNova({ ...nova, inicio })} aria-label="Início da faixa" /></div>
              <div className="col-3 col-md-2"><SeletorHora value={nova.fim} onChange={(fim) => setNova({ ...nova, fim })} aria-label="Fim da faixa" /></div>
            </>}
            <div className="col-6 col-md-2"><input className="form-control" inputMode="decimal" placeholder="R$ 0,00" aria-label="Valor em reais"
              value={nova.valor} onChange={(ev) => setNova({ ...nova, valor: ev.target.value })} /></div>
            <div className="col-6 col-md-3"><button type="button" className="btn btn-primary w-100" disabled={!nova.dias.length || !nova.valor} onClick={adicionarTarifa}>Adicionar</button></div>
          </div>
        </div>
      </div></section>
      <div className="col-12">
        <Alerta>{aviso.erro}</Alerta>
        {aviso.ok && <p role="status" className="text-success small m-0">{aviso.ok}</p>}
      </div>
    </div>
  );
}

/** Fotos: a API devolve uma URL assinada, o navegador envia o arquivo direto ao Storage e depois registra o caminho. */
export function FotosEspaco({ espaco, aoMudar }) {
  const [estado, setEstado] = useState({ enviando: false, erro: null });
  async function enviar(ev) {
    const arquivo = ev.target.files[0];
    ev.target.value = '';
    if (!arquivo) return;
    setEstado({ enviando: true, erro: null });
    try {
      const { data } = await api(`/espacos/${espaco.id}/fotos/url-upload`, { metodo: 'POST', corpo: { tipo: arquivo.type === 'image/png' ? 'image/png' : 'image/jpeg' } });
      const up = await fetch(data.url, { method: 'PUT', headers: { 'content-type': data.content_type }, body: arquivo });
      if (!up.ok) throw new Error('Não foi possível enviar a foto. Tente de novo.');
      await api(`/espacos/${espaco.id}/fotos`, { metodo: 'POST', corpo: { caminho: data.caminho } });
      setEstado({ enviando: false, erro: null });
      aoMudar();
    } catch (e) { setEstado({ enviando: false, erro: e.message }); }
  }
  const remover = (f) => api(`/espacos/${espaco.id}/fotos/${f.id}`, { metodo: 'DELETE' }).then(aoMudar, (e) => setEstado({ enviando: false, erro: e.message }));

  return (
    <section className="painel-cartao">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h2 className="h6 sobretitulo m-0">Fotos ({espaco.fotos.length}/10)</h2>
        <label className={`btn btn-sm btn-primary m-0${estado.enviando || espaco.fotos.length >= 10 ? ' disabled' : ''}`}>
          {estado.enviando ? 'Enviando…' : 'Adicionar foto'}
          <input type="file" accept="image/jpeg,image/png" hidden onChange={enviar} disabled={estado.enviando || espaco.fotos.length >= 10} />
        </label>
      </div>
      <Alerta>{estado.erro}</Alerta>
      {espaco.fotos.length === 0 ? <p className="apagado small m-0">A primeira foto é a capa do espaço na vitrine.</p> : (
        <div className="grade-fotos">
          {espaco.fotos.map((f, i) => (
            <figure key={f.id} className="m-0">
              <img src={f.url} alt={`Foto ${i + 1} de ${espaco.nome}`} />
              <figcaption className="d-flex justify-content-between align-items-center mt-1">
                <span className="small apagado">{i === 0 ? 'Capa' : `Foto ${i + 1}`}</span>
                <button type="button" className="btn btn-sm btn-perigo py-0" onClick={() => remover(f)}>Remover</button>
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </section>
  );
}
