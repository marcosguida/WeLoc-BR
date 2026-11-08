import { Link } from 'react-router';
import { useApi } from '../../api.js';
import { Icone } from '../../componentes/AreaAdmin.jsx';
import { dinheiro } from '../../formatos.js';

const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** Barras do recebido por mês (últimos 6). */
function GraficoMeses({ meses }) {
  const max = Math.max(1, ...meses.map((m) => m.recebido));
  return (
    <div className="grafico-meses" role="img" aria-label={meses.map((m) => `${m.mes}: ${dinheiro(m.recebido)}`).join(', ')}>
      {meses.map((m) => (
        <div key={m.mes} className="coluna">
          <span className="valor tabular">{m.recebido ? dinheiro(m.recebido).replace(',00', '') : ''}</span>
          <span className="barra" style={{ height: `${Math.max(2, (m.recebido / max) * 100)}%` }} />
          <span className="rotulo">{MES[Number(m.mes.slice(5)) - 1]}</span>
        </div>
      ))}
    </div>
  );
}

/** Visão geral da plataforma: receita, assinaturas, empresas, clientes e documentos a conferir. */
export default function VisaoAdmin() {
  const fin = useApi('/admin/financeiro').dados;
  const pendentes = useApi('/admin/empresas', { status: 'pendente', limite: 1 }).meta?.total;
  const clientes = useApi('/admin/clientes', { limite: 1 }).meta;
  const docs = useApi('/admin/documentos', { status: 'pendente', limite: 1 }).meta?.pendentes;
  if (!fin) return <p role="status">Carregando…</p>;
  const a = fin.assinaturas;
  const kpis = [
    ['financeiro', 'Receita mensal recorrente', dinheiro(fin.receita_mensal_recorrente), `${a.ativa ?? 0} assinatura(s) ativa(s)`],
    ['fatura', 'Recebido no mês', dinheiro(fin.recebido_mes.total), `${fin.recebido_mes.quantidade} fatura(s) paga(s)`],
    ['sino', 'Vencido', dinheiro(fin.vencido.total), `${fin.vencido.quantidade} fatura(s) em atraso`],
    ['cliente', 'Clientes', clientes?.total ?? '–', `${clientes?.novos_30_dias ?? 0} novos em 30 dias`],
  ];
  return (
    <>
      <div className="row g-3 mb-3">
        {kpis.map(([icone, t, v, sub], i) => (
          <div key={t} className="col-6 col-xl-3">
            <div className={`kpi-cor kpi-cor-${i}`}><span className="kpi-cor-icone"><Icone nome={icone} tamanho={22} /></span>
              <div className="kpi-cor-corpo"><div className="small">{t}</div><div className="kpi-valor tabular">{v}</div></div>
              <div className="kpi-cor-rodape small">{sub}</div></div>
          </div>
        ))}
      </div>
      <div className="row g-3">
        <section className="col-xl-8"><div className="painel-cartao h-100">
          <div className="d-flex justify-content-between mb-3"><h2 className="h6 m-0">Recebido por mês</h2><Link to="/admin/financeiro" className="small">Ver faturas</Link></div>
          <GraficoMeses meses={fin.meses} />
        </div></section>
        <section className="col-xl-4"><div className="painel-cartao h-100">
          <h2 className="h6 mb-3">Pede sua atenção</h2>
          <ul className="lista-atalhos">
            <li><Link to="/admin/empresas"><span>Empresas aguardando aprovação</span><strong>{pendentes ?? '–'}</strong></Link></li>
            <li><Link to="/admin/documentos"><span>Documentos para conferir</span><strong>{docs ?? '–'}</strong></Link></li>
            <li><Link to="/admin/financeiro?situacao=vencida"><span>Faturas vencidas</span><strong>{fin.vencido.quantidade}</strong></Link></li>
            <li><Link to="/admin/financeiro?situacao=aberta"><span>Faturas a vencer</span><strong>{fin.em_aberto.quantidade}</strong></Link></li>
          </ul>
          <h3 className="h6 mt-4 mb-2">Assinaturas</h3>
          <div className="d-flex flex-wrap gap-2 small">
            {[['em_teste', 'Em teste'], ['ativa', 'Ativas'], ['cancelada', 'Canceladas']].map(([k, t]) => <span key={k} className="selo selo-neutro">{t}: {a[k] ?? 0}</span>)}
          </div>
        </div></section>
      </div>
    </>
  );
}
