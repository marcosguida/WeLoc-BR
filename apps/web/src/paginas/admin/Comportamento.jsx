import { useState } from 'react';
import { useApi } from '../../api.js';
import { Icone } from '../../componentes/AreaAdmin.jsx';
import { Barras, Funil, MapaCalor } from '../../componentes/Graficos.jsx';
import { Mapa } from '../../componentes/Mapa.jsx';

const PERIODOS = [7, 30, 90];

/** Comportamento dos usuários: uso diário, funil da busca à reserva, horários de pico, regiões e mapa dos espaços. */
export default function Comportamento() {
  const [dias, setDias] = useState(30);
  const { dados: d, erro } = useApi('/admin/comportamento', { dias }, dias);
  if (erro) return <div role="alert" className="alert alert-danger">{erro}</div>;
  if (!d) return <p role="status">Carregando…</p>;
  const t = d.totais;
  // ponto maior = mais visitas; o rótulo do mapa traz a conversão
  const maxVisitas = Math.max(1, ...d.espacos.map((e) => e.visitas));
  const pontos = d.espacos.filter((e) => e.latitude != null).map((e) => ({
    ...e, raio: 6 + (e.visitas / maxVisitas) * 16, rotulo: `${e.nome} (${e.empresa}): ${e.visitas} visita(s), ${e.reservas} reserva(s)`,
  }));
  // série agrupada em até 15 barras para caber no celular
  const passo = Math.ceil(d.serie.length / 15);
  const blocos = Array.from({ length: Math.ceil(d.serie.length / passo) }, (_, i) => d.serie.slice(i * passo, (i + 1) * passo));

  return (
    <>
      <div className="abas-dias mb-3" role="group" aria-label="Período">
        {PERIODOS.map((n) => <button key={n} type="button" aria-pressed={n === dias} onClick={() => setDias(n)}>{n} dias</button>)}
      </div>
      <div className="row g-3 mb-3">
        {[['cliente', 'Usuários ativos', d.ativos, `${t.logins} acesso(s) com login`], ['painel', 'Buscas', t.buscas, `${t.visitas} visita(s) a espaços`],
          ['agenda', 'Reservas criadas', t.reservas, `${t.confirmadas} confirmada(s)`], ['equipe', 'Novos cadastros', t.cadastros, 'pessoas físicas']]
          .map(([icone, titulo, v, sub], n) => (
            <div key={titulo} className="col-6 col-xl-3"><div className={`kpi-cor kpi-cor-${n}`}>
              <span className="kpi-cor-icone"><Icone nome={icone} tamanho={22} /></span>
              <div className="kpi-cor-corpo"><div className="small">{titulo}</div><div className="kpi-valor tabular">{v}</div></div>
              <div className="kpi-cor-rodape small">{sub}</div></div></div>
          ))}
      </div>
      <div className="row g-3 mb-3">
        <section className="col-xl-8"><div className="painel-cartao h-100">
          <h2 className="h6 mb-3">Visitas a espaços por {passo > 1 ? `bloco de ${passo} dias` : 'dia'}</h2>
          <Barras itens={blocos.map((b) => ({ rotulo: b[0].dia.slice(8, 10) + '/' + b[0].dia.slice(5, 7), valor: b.reduce((s, x) => s + x.visitas, 0), texto: String(b.reduce((s, x) => s + x.visitas, 0)) }))} />
        </div></section>
        <section className="col-xl-4"><div className="painel-cartao h-100">
          <h2 className="h6 mb-3">Da busca à reserva</h2>
          <Funil etapas={[['Buscas', d.funil.buscas], ['Visitas', d.funil.visitas], ['Reservas', d.funil.reservas], ['Confirmadas', d.funil.confirmadas]]} />
          <p className="small apagado mt-2 mb-0">Conversão de visita em reserva confirmada: {d.funil.conversao ?? '–'}{d.funil.conversao != null && '%'}.</p>
        </div></section>
      </div>
      <div className="row g-3 mb-3">
        <section className="col-xl-6"><div className="painel-cartao h-100">
          <h2 className="h6 mb-3">Horários de uso</h2>
          <MapaCalor matriz={d.calor} rotulo="Eventos por dia e hora" />
        </div></section>
        <section className="col-xl-6"><div className="painel-cartao h-100">
          <h2 className="h6 mb-3">Regiões: procura × reservas</h2>
          <table className="table table-sm small mb-0">
            <thead><tr><th>Região</th><th className="text-end">Buscas</th><th className="text-end">Reservas</th></tr></thead>
            <tbody>{d.regioes.map((g) => <tr key={g.regiao}><td className="text-capitalize">{g.regiao}</td><td className="text-end tabular">{g.buscas}</td><td className="text-end tabular">{g.reservas}</td></tr>)}</tbody>
          </table>
        </div></section>
      </div>
      <section className="painel-cartao mb-3">
        <h2 className="h6 mb-3">Mapa de interesse (tamanho = visitas)</h2>
        <Mapa espacos={pontos} />
      </section>
      <section className="painel-cartao">
        <h2 className="h6 mb-3">Espaços mais vistos</h2>
        <table className="table table-sm small mb-0">
          <thead><tr><th>Espaço</th><th>Empresa</th><th className="text-end">Visitas</th><th className="text-end">Reservas</th><th className="text-end">Conversão</th></tr></thead>
          <tbody>{d.espacos.slice(0, 10).map((e) => <tr key={e.id}><td>{e.nome}</td><td>{e.empresa}</td><td className="text-end tabular">{e.visitas}</td><td className="text-end tabular">{e.reservas}</td><td className="text-end tabular">{e.conversao == null ? '–' : `${e.conversao}%`}</td></tr>)}</tbody>
        </table>
      </section>
    </>
  );
}
