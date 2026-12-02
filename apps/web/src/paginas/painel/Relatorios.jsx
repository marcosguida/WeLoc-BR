import { useState } from 'react';
import { Link } from 'react-router';
import { useApi } from '../../api.js';
import { Calendario } from '../../componentes/Seletor.jsx';
import { Barras, Funil, MapaCalor, Rosca, nomeMes } from '../../componentes/Graficos.jsx';
import { dinheiro, hojeLocal, somarDias } from '../../formatos.js';

const pct = (v) => (v == null ? '–' : `${v}%`);
const Cartao = ({ titulo, classe = 'col-xl-6', children }) => (
  <section className={classe}><div className="painel-cartao h-100"><h2 className="h6 mb-3">{titulo}</h2>{children}</div></section>
);

/** Relatórios da empresa: financeiro, ocupação, marketing (origem, funil, clientes) e mercado por região. */
export default function Relatorios() {
  const [f, setF] = useState({ de: somarDias(hojeLocal(), -29), ate: hojeLocal() });
  const { dados: d, erro } = useApi('/relatorios', f, JSON.stringify(f));
  const i = d?.indicadores;
  return (
    <>
      <div className="d-flex flex-wrap gap-2 align-items-end mb-3 nao-imprimir">
        <div><label className="form-label" htmlFor="rel-de">De</label><Calendario id="rel-de" min="2000-01-01" value={f.de} onChange={(de) => de && setF({ de, ate: f.ate < de ? de : f.ate })} /></div>
        <div><label className="form-label" htmlFor="rel-ate">Até</label><Calendario id="rel-ate" min={f.de} value={f.ate} onChange={(ate) => ate && setF({ ...f, ate })} /></div>
        <Link to="/painel/relatorios/reservas" className="btn btn-contorno ms-auto">Relatório de reservas (PDF)</Link>
        <button type="button" className="btn btn-contorno" onClick={() => window.print()}>Baixar PDF</button>
      </div>
      {erro && <div role="alert" className="alert alert-danger">{erro}</div>}
      {!d ? !erro && <p role="status">Carregando…</p> : (
        <>
          <div className="row g-3 mb-3">
            {[['Receita', dinheiro(i.receita), `${i.reservas} reserva(s) paga(s)`], ['Líquido estimado', dinheiro(i.liquido), `comissão ${dinheiro(i.comissao)}`],
              ['Ticket médio', dinheiro(i.ticket_medio), `${dinheiro(i.descontos_fidelidade)} em descontos Cliente Fiel`], ['Ocupação', pct(i.ocupacao), `cancelamento ${pct(i.cancelamento)} · faltas ${pct(i.nao_comparecimento)}`]]
              .map(([t, v, sub], n) => (
                <div key={t} className="col-6 col-xl-3"><div className={`kpi-cor kpi-cor-${n}`}>
                  <div className="kpi-cor-corpo"><div className="small">{t}</div><div className="kpi-valor tabular">{v}</div></div>
                  <div className="kpi-cor-rodape small">{sub}</div></div></div>
              ))}
          </div>
          <div className="row g-3 mb-3">
            <Cartao titulo="Receita por mês" classe="col-xl-8">
              <Barras itens={d.meses.map((m) => ({ rotulo: nomeMes(m.mes), valor: m.receita, texto: dinheiro(m.receita).replace(',00', '') }))} />
            </Cartao>
            <Cartao titulo="Funil de contratação" classe="col-xl-4">
              <Funil etapas={[['Visitas às páginas', d.funil.visitas], ['Pedidos', d.funil.pedidos], ['Confirmadas', d.funil.confirmadas], ['Concluídas', d.funil.concluidas]]} />
              <p className="small apagado mt-2 mb-0">{d.funil.perdidas} pedido(s) perdido(s) por cancelamento ou falta de pagamento.</p>
            </Cartao>
          </div>
          <div className="row g-3 mb-3">
            <Cartao titulo="De onde vêm as reservas">
              <Rosca fatias={[
                { rotulo: 'Vitrine WeLoc', valor: d.origem.vitrine, cor: '#008254' },
                { rotulo: 'Balcão e telefone', valor: d.origem.painel, cor: '#9ae600' },
                { rotulo: 'Horário fixo', valor: d.origem.recorrencia, cor: '#00482f' },
              ]} />
            </Cartao>
            <Cartao titulo="Clientes">
              <p className="small">{d.clientes.unicos} cliente(s): <strong>{d.clientes.novos}</strong> novo(s) e <strong>{d.clientes.recorrentes}</strong> que já tinham reservado.</p>
              <ul className="lista-atalhos">{d.clientes.principais.map((c) => <li key={c.nome}><span className="d-flex justify-content-between px-2 py-1"><span>{c.nome} · {c.reservas}</span><strong>{dinheiro(c.receita)}</strong></span></li>)}</ul>
            </Cartao>
          </div>
          <div className="row g-3 mb-3">
            <Cartao titulo="Por espaço">
              <table className="table table-sm small mb-0">
                <thead><tr><th>Espaço</th><th className="text-end">Reservas</th><th className="text-end">Receita</th><th className="text-end">Ocupação</th><th className="text-end">Visitas</th></tr></thead>
                <tbody>{d.espacos.map((e) => <tr key={e.id}><td>{e.nome}</td><td className="text-end tabular">{e.reservas}</td><td className="text-end tabular">{dinheiro(e.receita)}</td><td className="text-end tabular">{pct(e.ocupacao)}</td><td className="text-end tabular">{e.visitas}</td></tr>)}</tbody>
              </table>
            </Cartao>
            <Cartao titulo="Dias e horários mais procurados"><MapaCalor matriz={d.calor} rotulo="Reservas por dia e hora" /></Cartao>
          </div>
          <div className="row g-3"><Cartao titulo="Mercado por região (toda a plataforma)" classe="col-12">
            <table className="table table-sm small mb-1">
              <thead><tr><th>Região</th><th className="text-end">Buscas</th><th className="text-end">Espaços</th><th className="text-end">Reservas</th><th className="text-end">Sua fatia</th><th className="text-end">Ticket médio</th></tr></thead>
              <tbody>{d.regioes.map((g) => <tr key={g.regiao}><td>{g.regiao}</td><td className="text-end tabular">{g.buscas}</td><td className="text-end tabular">{g.espacos}</td><td className="text-end tabular">{g.reservas}</td><td className="text-end tabular">{pct(g.sua_participacao)}</td><td className="text-end tabular">{g.ticket_medio == null ? '–' : dinheiro(g.ticket_medio)}</td></tr>)}</tbody>
            </table>
            <p className="small apagado m-0">Muitas buscas e poucas reservas indicam demanda sem oferta. O ticket médio só aparece em regiões com 3 ou mais empresas.</p>
          </Cartao></div>
        </>
      )}
    </>
  );
}
