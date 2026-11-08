import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { api, useApi } from '../../api.js';
import { Alerta } from '../../componentes/Formulario.jsx';
import { Icone } from '../../componentes/AreaAdmin.jsx';
import { dinheiro } from '../../formatos.js';

const data = (d) => new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'America/Araguaina' });
const SITUACAO = { aberta: ['Em aberto', 'selo-aviso'], vencida: ['Vencida', 'selo-erro'], paga: ['Paga', 'selo-ok'], cancelada: ['Cancelada', 'selo-apagado'] };

function situacaoDaAssinatura(a) {
  if (a.status === 'cancelada') return ['Cancelada', 'selo-erro', 'Seus espaços saíram da vitrine. Fale com a equipe comercial para voltar.'];
  if (a.cancela_em) return ['Cancelamento agendado', 'selo-aviso', `Tudo continua funcionando até ${data(a.cancela_em)}.`];
  if (a.faturas.some((f) => f.situacao === 'vencida')) return ['Pagamento pendente', 'selo-erro', 'Há fatura vencida. Regularize para não ter os espaços suspensos.'];
  if (a.status === 'em_teste') return ['Em teste grátis', 'selo-ok', `O teste vai até ${data(a.teste_ate)}; a primeira mensalidade vence nesse dia.`];
  return ['Ativa', 'selo-ok', a.proximo_vencimento ? `Coberta até ${data(a.proximo_vencimento)}.` : 'Assinatura em dia.'];
}

const Uso = ({ rotulo, usado, limite }) => (
  <div className="mb-3">
    <div className="d-flex justify-content-between small"><span className="fw-semibold text-dark">{rotulo}</span>
      <span className="tabular">{usado} de {limite ?? 'ilimitado'}</span></div>
    <div className="barra-progresso"><span style={{ width: limite ? `${Math.min(100, (usado / limite) * 100)}%` : '8%' }} /></div>
  </div>
);

/** Assinatura do sistema: plano, uso dos limites, faturas e cancelamento (só gestor). */
/** Planos lado a lado; o gestor pede a troca e a equipe confirma (a contratação é feita pelo comercial). */
function Planos({ atual }) {
  const planos = useApi('/assinatura/planos').dados ?? [];
  const [pedido, setPedido] = useState({ id: null, erro: null });
  const pedir = (p) => api('/assinatura/upgrade', { metodo: 'POST', corpo: { plano_id: p.id } })
    .then(() => setPedido({ id: p.id, erro: null }), (e) => setPedido({ id: null, erro: e.message }));
  const precoAtual = planos.find((p) => p.nome === atual)?.preco_mensal_centavos ?? 0;
  const { hash } = useLocation();
  useEffect(() => { if (hash === '#planos' && planos.length) document.getElementById('planos')?.scrollIntoView({ behavior: 'smooth' }); }, [hash, planos.length]);
  return (
    <section id="planos" className="mb-3">
      <h2 className="h6 mb-3">Planos</h2>
      <Alerta>{pedido.erro}</Alerta>
      <div className="row g-3">
        {planos.map((p) => {
          const meu = p.nome === atual;
          return (
            <div key={p.id} className="col-md-6 col-xl-4">
              <div className={`plano${meu ? ' plano-atual' : ''}`}>
                <div className="d-flex justify-content-between align-items-start">
                  <div className="h5 m-0">{p.nome}</div>{meu && <span className="selo selo-uso">Plano atual</span>}
                </div>
                <div className="my-2"><span className="h3 tabular">{dinheiro(p.preco_mensal_centavos)}</span><span className="apagado">/mês</span></div>
                <ul className="lista-check lista-check-escura small mb-3">
                  <li>{p.limite_espacos ?? 'Espaços ilimitados'}{p.limite_espacos ? ' espaços ativos' : ''}</li>
                  <li>{p.limite_membros ?? 'Equipe ilimitada'}{p.limite_membros ? ' pessoas na equipe' : ''}</li>
                </ul>
                {meu ? <button type="button" className="btn btn-secondary w-100" disabled>Seu plano</button>
                  : pedido.id === p.id ? <p role="status" className="small text-success m-0">Pedido enviado. A equipe confirma a troca em até 1 dia útil.</p>
                  : <button type="button" className={`btn w-100 ${p.preco_mensal_centavos > precoAtual ? 'btn-primary' : 'btn-contorno'}`} onClick={() => pedir(p)}>
                      {p.preco_mensal_centavos > precoAtual ? 'Fazer upgrade' : 'Mudar para este plano'}</button>}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function Faturas() {
  const { dados: a, erro, recarregar } = useApi('/assinatura');
  const [cancelando, setCancelando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [falha, setFalha] = useState(null);
  if (erro) return <div role="alert" className="alert alert-danger">{erro}</div>;
  if (!a) return <p role="status">Carregando…</p>;

  const [rotulo, selo, explicacao] = situacaoDaAssinatura(a);
  const proxima = [...a.faturas].reverse().find((f) => f.situacao === 'aberta' || f.situacao === 'vencida');
  const pago = a.faturas.filter((f) => f.situacao === 'paga').reduce((s, f) => s + f.valor_centavos, 0);
  const emAberto = a.faturas.filter((f) => f.situacao === 'vencida');
  const agir = (caminho, corpo) => { setFalha(null); api(caminho, { metodo: 'POST', corpo }).then(() => { setCancelando(false); recarregar(); }, (e) => setFalha(e.message)); };

  return (
    <>
      <div className="row g-3 mb-3">
        <div className="col-xl-8"><div className="painel-cartao h-100 d-flex flex-column">
          <div className="d-flex justify-content-between align-items-start gap-3 flex-wrap">
            <div>
              <div className="sobretitulo">Seu plano</div>
              <div className="h3 m-0">{a.plano.nome}</div>
              <div className="apagado"><strong className="text-dark tabular">{dinheiro(a.plano.preco_mensal_centavos)}</strong> por mês · cliente desde {data(a.desde)}</div>
            </div>
            <span className={`selo ${selo}`}>{rotulo}</span>
          </div>
          <p className="small mt-3 mb-0">{explicacao}</p>
          <div className="mt-auto pt-3"><a href="#planos" className="btn btn-upgrade btn-sm">Fazer upgrade de plano</a></div>
        </div></div>
        <div className="col-xl-4"><div className="painel-cartao h-100">
          <div className="sobretitulo mb-3">Uso do plano</div>
          <Uso rotulo="Espaços ativos" usado={a.uso.espacos} limite={a.plano.limite_espacos} />
          <Uso rotulo="Pessoas na equipe" usado={a.uso.membros} limite={a.plano.limite_membros} />
        </div></div>
      </div>

      <div className="row g-3 mb-3">
        {[
          ['fatura', 'Próxima fatura', proxima ? dinheiro(proxima.valor_centavos) : '–', proxima ? `vence em ${data(proxima.vencimento)}` : 'nenhuma em aberto'],
          ['sino', 'Vencidas', emAberto.length, emAberto.length ? dinheiro(emAberto.reduce((s, f) => s + f.valor_centavos, 0)) : 'tudo em dia'],
          ['empresa', 'Total pago', dinheiro(pago), `${a.faturas.filter((f) => f.situacao === 'paga').length} fatura(s)`],
        ].map(([icone, t, v, sub]) => (
          <div key={t} className="col-md-4"><div className="kpi"><span className="kpi-icone"><Icone nome={icone} /></span>
            <div><div className="kpi-valor tabular">{v}</div><div className="small fw-semibold text-dark">{t}</div><div className="small apagado">{sub}</div></div></div></div>
        ))}
      </div>

      <section className="painel-cartao mb-3 p-0">
        <h2 className="h6 px-3 pt-3">Faturas</h2>
        {a.faturas.length === 0 ? <p className="apagado small px-3">Nenhuma fatura ainda.</p> : (
          <div className="table-responsive">
            <table className="table tabela-painel align-middle mb-0">
              <thead><tr><th>Vencimento</th><th>Período</th><th>Plano</th><th className="text-end">Valor</th><th>Situação</th><th>Pagamento</th></tr></thead>
              <tbody>
                {a.faturas.map((f) => {
                  const [t, c] = SITUACAO[f.situacao];
                  return (
                    <tr key={f.id}>
                      <td className="tabular">{data(f.vencimento)}</td>
                      <td className="tabular apagado small">{data(f.vencimento)} a {data(f.periodo_fim)}</td>
                      <td>{f.plano_nome}</td>
                      <td className="text-end tabular fw-semibold">{dinheiro(f.valor_centavos)}</td>
                      <td><span className={`selo ${c}`}>{t}</span></td>
                      <td className="small">{f.pago_em ? `em ${data(f.pago_em)}` : ['aberta', 'vencida'].includes(f.situacao) ? <span className="apagado">pagamento online em breve</span> : '–'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {a.status !== 'cancelada' && <Planos atual={a.plano.nome} />}

      <section className="painel-cartao zona-perigo">
        <Alerta>{falha}</Alerta>
        {a.status === 'cancelada' ? <p className="m-0 small">Esta assinatura foi encerrada.</p> : a.cancela_em ? (
          <div className="d-flex justify-content-between align-items-center gap-3 flex-wrap">
            <div><h2 className="h6 m-0">Cancelamento agendado para {data(a.cancela_em)}</h2><p className="small apagado m-0">Mudou de ideia? Mantenha a assinatura e nada muda.</p></div>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => agir('/assinatura/manter')}>Manter assinatura</button>
          </div>
        ) : !cancelando ? (
          <div className="d-flex justify-content-between align-items-center gap-3 flex-wrap">
            <div><h2 className="h6 m-0">Cancelar assinatura</h2><p className="small apagado m-0">Vale no fim do período já coberto. Até lá, tudo continua funcionando.</p></div>
            <button type="button" className="btn-sair" onClick={() => setCancelando(true)}>Cancelar assinatura</button>
          </div>
        ) : (
          <>
            <h2 className="h6">Tem certeza?</h2>
            <ul className="small mb-3">
              <li>No fim do período, seus espaços saem da vitrine e não recebem novas reservas.</li>
              <li>As reservas e o histórico continuam guardados; faturas futuras são canceladas.</li>
              <li>Você pode desfazer até a data do cancelamento.</li>
            </ul>
            <label className="form-label" htmlFor="motivo">Por que está cancelando? (opcional)</label>
            <textarea id="motivo" className="form-control mb-3" rows="2" maxLength={500} value={motivo} onChange={(ev) => setMotivo(ev.target.value)} />
            <div className="d-flex gap-2">
              <button type="button" className="btn btn-perigo" onClick={() => agir('/assinatura/cancelar', motivo.trim() ? { motivo: motivo.trim() } : {})}>Confirmar cancelamento</button>
              <button type="button" className="btn btn-contorno" onClick={() => setCancelando(false)}>Voltar</button>
            </div>
          </>
        )}
      </section>
    </>
  );
}
