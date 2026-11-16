import { useState } from 'react';
import { useApi } from '../../api.js';
import { ListaReservas } from './Reservas.jsx';

// mesma ordem e chaves de ETAPAS na API (reservas/operacao.js)
const ETAPAS = [
  ['aprovar', 'Aprovar pedido', 'Pedidos que expiram em 24 h sem resposta.'],
  ['receber', 'Receber pagamento', 'Pré-reservas guardadas por 30 min: confirme quando o cliente pagar.'],
  ['checkin', 'Check-in hoje', 'Reservas confirmadas para hoje.'],
  ['concluir', 'Em uso', 'Conclua ao entregar o espaço.'],
  ['falta', 'Sem check-in', 'Já começaram e ninguém registrou a chegada.'],
  ['preparar', 'Próximos 7 dias', 'Confirmadas: prepare o espaço.'],
];

/** Controle da contratação: cada reserva aparece na etapa da próxima ação da equipe. */
export default function Operacao() {
  const { dados, erro, recarregar } = useApi('/reservas/operacao');
  const [etapa, setEtapa] = useState(null);
  if (erro) return <div role="alert" className="alert alert-danger">{erro}</div>;
  if (!dados) return <p role="status">Carregando…</p>;
  const atual = etapa ?? ETAPAS.find(([k]) => dados.etapas[k].length)?.[0] ?? 'aprovar';
  const [, titulo, dica] = ETAPAS.find(([k]) => k === atual);
  return (
    <>
      <div className="row g-2 mb-3">
        {ETAPAS.map(([k, t]) => (
          <div key={k} className="col-6 col-md-4 col-xl-2">
            <button type="button" aria-pressed={k === atual} onClick={() => setEtapa(k)} className={`painel-cartao etapa w-100 text-start${k === atual ? ' selecionado' : ''}`}>
              <div className="small apagado">{t}</div><div className="kpi-valor tabular">{dados.etapas[k].length}</div>
            </button>
          </div>
        ))}
      </div>
      <h2 className="h6 mb-1">{titulo}</h2>
      <p className="small apagado">{dica}</p>
      <ListaReservas dados={{ espacos: dados.espacos, reservas: dados.etapas[atual] }} aoMudar={recarregar} vazio="Nada nesta etapa." />
    </>
  );
}
