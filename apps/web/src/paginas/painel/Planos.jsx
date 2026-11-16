import { useState } from 'react';
import { Link } from 'react-router';
import { api, useApi } from '../../api.js';
import { Alerta } from '../../componentes/Formulario.jsx';
import { dinheiro } from '../../formatos.js';

const limite = (n, um, ilimitado) => (n === null ? ilimitado : `${n} ${um}`);
const data = (d) => new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'America/Araguaina' });

/** Contratação em três passos: escolher o plano, revisar o que muda e confirmar. */
export default function Planos() {
  const assinatura = useApi('/assinatura');
  const planos = useApi('/assinatura/planos').dados ?? [];
  const [escolhido, setEscolhido] = useState(null);
  const [estado, setEstado] = useState({ enviando: false, erro: null, feito: null });
  const a = assinatura.dados;
  if (!a) return <p role="status">{assinatura.erro ?? 'Carregando…'}</p>;

  const atual = a.status === 'cancelada' ? null : a.plano;
  const passo = estado.feito ? 3 : escolhido ? 2 : 1;
  const cabe = (p) => (p.limite_espacos === null || a.uso.espacos <= p.limite_espacos) && (p.limite_membros === null || a.uso.membros <= p.limite_membros);
  const proxima = [...a.faturas].reverse().find((f) => ['aberta', 'vencida'].includes(f.situacao));

  async function confirmar() {
    setEstado({ enviando: true, erro: null, feito: null });
    try {
      const r = await api('/assinatura/contratar', { metodo: 'POST', corpo: { plano_id: escolhido.id } });
      setEstado({ enviando: false, erro: null, feito: r.data });
      assinatura.recarregar();
    } catch (e) { setEstado({ enviando: false, erro: e.message, feito: null }); }
  }

  return (
    <>
      <ol className="passos mb-4" aria-label="Etapas da contratação">
        {['Escolha o plano', 'Revise', 'Pronto'].map((t, i) => <li key={t} aria-current={passo === i + 1 ? 'step' : undefined} className={passo > i + 1 ? 'feito' : undefined}><span>{i + 1}</span>{t}</li>)}
      </ol>

      {passo === 1 && (
        <div className="row g-3">
          {planos.map((p) => {
            const meu = atual?.id === p.id && !a.cancela_em;
            return (
              <div key={p.id} className="col-md-6 col-xl-4">
                <div className={`plano${meu ? ' plano-atual' : ''}`}>
                  <div className="d-flex justify-content-between"><span className="fw-bold text-dark">{p.nome}</span>{meu && <span className="selo selo-uso">Atual</span>}</div>
                  <div className="my-3"><span className="h2 tabular">{dinheiro(p.preco_mensal_centavos)}</span><span className="apagado"> /mês</span></div>
                  <ul className="lista-check lista-check-escura small mb-4">
                    <li>{limite(p.limite_espacos, 'espaços ativos', 'Espaços ilimitados')}</li>
                    <li>{limite(p.limite_membros, 'pessoas na equipe', 'Equipe ilimitada')}</li>
                    <li>Vitrine, agenda e avisos</li>
                  </ul>
                  {meu ? <button type="button" className="btn btn-secondary w-100" disabled>Seu plano</button>
                    : <button type="button" className="btn btn-primary w-100" disabled={!cabe(p)} onClick={() => setEscolhido(p)}>
                        {!cabe(p) ? 'Seu uso passa do limite' : !atual ? 'Contratar' : p.preco_mensal_centavos > atual.preco_mensal_centavos ? 'Fazer upgrade' : 'Mudar para este'}</button>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {passo === 2 && (
        <div className="painel-cartao" style={{ maxWidth: 640 }}>
          <h2 className="h5 mb-3">Revise a contratação</h2>
          <dl className="tabela-info">
            <div><dt>Plano</dt><dd>{atual ? <>{atual.nome} <span aria-hidden="true">→</span> <strong>{escolhido.nome}</strong></> : <strong>{escolhido.nome}</strong>}</dd></div>
            <div><dt>Mensalidade</dt><dd className="tabular"><strong>{dinheiro(escolhido.preco_mensal_centavos)}</strong>{atual && <span className="apagado"> (antes {dinheiro(atual.preco_mensal_centavos)})</span>}</dd></div>
            <div><dt>Espaços ativos</dt><dd>{a.uso.espacos} de {limite(escolhido.limite_espacos, '', 'ilimitado')}</dd></div>
            <div><dt>Equipe</dt><dd>{a.uso.membros} de {limite(escolhido.limite_membros, '', 'ilimitado')}</dd></div>
            <div><dt>Cobrança</dt><dd>{!atual ? 'A primeira mensalidade vence hoje.' : proxima ? `O novo valor vale a partir da fatura de ${data(proxima.vencimento)}.` : 'O novo valor vale a partir da próxima fatura.'}</dd></div>
          </dl>
          {a.cancela_em && <p className="small">O cancelamento agendado será desfeito.</p>}
          <Alerta>{estado.erro}</Alerta>
          <div className="d-flex gap-2">
            <button type="button" className="btn btn-primary" disabled={estado.enviando} onClick={confirmar}>{estado.enviando ? 'Contratando…' : 'Confirmar contratação'}</button>
            <button type="button" className="btn btn-contorno" onClick={() => setEscolhido(null)}>Voltar</button>
          </div>
        </div>
      )}

      {passo === 3 && (
        <div className="painel-cartao text-center py-5" style={{ maxWidth: 640 }}>
          <div className="selo-grande mb-3" aria-hidden="true">✓</div>
          <h2 className="h4">Plano {estado.feito.plano.nome} ativo</h2>
          <p className="apagado">Os novos limites já valem. As próximas faturas saem com o valor de {dinheiro(estado.feito.plano.preco_mensal_centavos)}.</p>
          <Link to="/painel/faturas" className="btn btn-primary">Ver faturas</Link>
        </div>
      )}
    </>
  );
}
