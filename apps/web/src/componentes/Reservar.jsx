import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { api } from '../api.js';
import { useSessao } from '../sessao.jsx';
import { Alerta, Campo, useEnvio } from './Formulario.jsx';
import { MODALIDADE, dia, hojeLocal, somarDias } from '../formatos.js';

const MODOS = { hora: 'Por hora', periodo: 'Por período', diaria: 'Diária' };
const somaMin = (hhmm, min) => { const t = +hhmm.slice(0, 2) * 60 + +hhmm.slice(3) + min; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };

/** RF08/RF09: escolhe dia e horário livre e cria a pré-reserva. O valor é calculado pela API (RN03). */
export function Reservar({ espaco: e }) {
  const { usuario } = useSessao();
  const navegar = useNavigate();
  const { pathname } = useLocation();
  const modos = [...new Set(e.tarifas.map((t) => t.modalidade))];
  const [modalidade, setModalidade] = useState(modos[0] ?? 'hora');
  const [dias, setDias] = useState([]);
  const [data, setData] = useState(null);
  const [faixa, setFaixa] = useState({ inicio: '', fim: '' });
  const { enviando, erro, campos, enviar } = useEnvio();
  const [livresSugeridos, setLivresSugeridos] = useState(null);

  useEffect(() => {
    const de = hojeLocal();
    api(`/publico/espacos/${e.id}/horarios`, { consulta: { de, ate: somarDias(de, 13) } }).then((r) => {
      setDias(r.data);
      setData(r.data.find((d) => d.livres.length)?.data ?? null);
    }).catch(() => {});
  }, [e.id]);

  const livres = dias.find((d) => d.data === data)?.livres ?? [];
  const diaSemana = data && new Date(`${data}T12:00:00Z`).getUTCDay();
  const periodos = e.tarifas.filter((t) => t.modalidade === 'periodo' && t.dia_semana === diaSemana);

  async function reservar(ev) {
    ev.preventDefault();
    if (!usuario) return navegar(`/entrar?voltar=${encodeURIComponent(pathname)}`);
    const f = new FormData(ev.target);
    const corpo = {
      espaco_id: e.id, data, modalidade, convidados: Number(f.get('convidados')), aceite_regras: f.get('aceite') === 'on',
      ...(modalidade !== 'diaria' && faixa), ...(f.get('observacoes') && { observacoes: f.get('observacoes') }),
    };
    setLivresSugeridos(null);
    const r = await enviar(() => api('/reservas', { metodo: 'POST', corpo }).catch((x) => { if (x.codigo === 'horario_ocupado') setLivresSugeridos(x.detalhes?.livres ?? []); throw x; }));
    if (r) navegar(`/minhas-reservas/${r.data.codigo}`, { state: { nova: true } });
  }

  if (usuario && usuario.tipo !== 'cliente') return <p className="apagado">Entre com uma conta de cliente para reservar.</p>;

  return (
    <form onSubmit={reservar} noValidate>
      {modos.length > 1 && (
        <Campo rotulo="Modalidade" nome="modalidade" as="select" value={modalidade} onChange={(x) => { setModalidade(x.target.value); setFaixa({ inicio: '', fim: '' }); }}>
          {modos.map((m) => <option key={m} value={m}>{MODOS[m]}</option>)}
        </Campo>
      )}

      <div className="form-label">Dia</div>
      <div className="abas-dias mb-3" role="group" aria-label="Dia">
        {dias.filter((d) => d.livres.length).map((d) => (
          <button type="button" key={d.data} aria-pressed={d.data === data} onClick={() => { setData(d.data); setFaixa({ inicio: '', fim: '' }); }}>{dia(d.data)}</button>
        ))}
        {!dias.some((d) => d.livres.length) && <span className="apagado small">Sem horário livre nos próximos 14 dias.</span>}
      </div>

      {data && modalidade === 'hora' && (
        <>
          <div className="form-label">Horários livres</div>
          <div className="grade-horarios mb-3" role="group" aria-label="Horários livres">
            {livres.map((l) => (
              <button type="button" key={l.inicio} aria-pressed={faixa.inicio >= l.inicio && faixa.inicio < l.fim}
                onClick={() => setFaixa({ inicio: l.inicio, fim: [somaMin(l.inicio, Math.max(e.duracao_minima, 60)), l.fim].sort()[0] })}>
                {l.inicio}–{l.fim}
              </button>
            ))}
          </div>
          <div className="row g-2">
            <div className="col"><Campo rotulo="Início" nome="inicio" type="time" step="1800" erros={campos} value={faixa.inicio} onChange={(x) => setFaixa({ ...faixa, inicio: x.target.value })} required /></div>
            <div className="col"><Campo rotulo="Fim" nome="fim" type="time" step="1800" erros={campos} value={faixa.fim} onChange={(x) => setFaixa({ ...faixa, fim: x.target.value })} required /></div>
          </div>
        </>
      )}
      {data && modalidade === 'periodo' && (
        <div className="grade-horarios mb-3" role="group" aria-label="Períodos">
          {periodos.map((p) => (
            <button type="button" key={p.inicio} aria-pressed={faixa.inicio === p.inicio} onClick={() => setFaixa({ inicio: p.inicio, fim: p.fim })}>{p.inicio}–{p.fim}</button>
          ))}
          {!periodos.length && <span className="apagado small">Sem período neste dia.</span>}
        </div>
      )}

      <Campo rotulo="Convidados" nome="convidados" type="number" min="1" max={e.capacidade} inputMode="numeric" defaultValue={Math.min(10, e.capacidade)} erros={campos} required />
      <Campo rotulo="Observações (opcional)" nome="observacoes" as="textarea" rows="2" maxLength="500" erros={campos} />
      <div className="form-check mb-3">
        <input className="form-check-input" type="checkbox" id="aceite" name="aceite" required />
        <label className="form-check-label" htmlFor="aceite">Li e aceito as regras do espaço e a política de cancelamento</label>
      </div>

      <Alerta>{erro}</Alerta>
      {livresSugeridos?.length > 0 && <p className="small">Livres neste dia: {livresSugeridos.map((l) => `${l.inicio}–${l.fim}`).join(', ')}</p>}
      <button className="btn btn-primary w-100" disabled={enviando || !data}>{enviando ? 'Reservando…' : 'Reservar'}</button>
      <p className="apagado small mt-2 mb-0">
        {e.exige_aprovacao ? 'A empresa aprova o pedido em até 24 h; depois você paga.' : 'O horário fica guardado por 30 min até o pagamento.'}
        {' '}O valor final ({MODALIDADE[modalidade]}, mais a limpeza) aparece no resumo.
      </p>
    </form>
  );
}
