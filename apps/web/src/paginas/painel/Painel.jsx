import { Link } from 'react-router';
import { useApi } from '../../api.js';
import { useSessao } from '../../sessao.jsx';
import { AreaAdmin, Icone } from '../../componentes/AreaAdmin.jsx';
import { dinheiro, hojeLocal, somarDias } from '../../formatos.js';
import { ListaReservas } from './Reservas.jsx';
import { GraficoDias, Rosca } from '../../componentes/Graficos.jsx';
import { PrimeirosPassos } from './Resultados.jsx';

/** Área da empresa. O atendente não vê equipe nem dados da empresa. */
export function Painel() {
  const { usuario } = useSessao();
  const gestor = usuario.perfil === 'gestor';
  const menu = [
    { grupo: 'Operação', itens: [['/painel', 'Visão geral', 'painel', true], ['/painel/operacao', 'Operação', 'documento'], ['/painel/reservas', 'Reservas', 'agenda'], ['/painel/espacos', 'Espaços', 'espaco']] },
    ...(gestor ? [{ grupo: 'Gestão', itens: [['/painel/relatorios', 'Relatórios', 'financeiro'], ['/painel/financeiro', 'Financeiro', 'fatura'], ['/painel/avaliacoes', 'Avaliações', 'cliente'], ['/painel/equipe', 'Equipe', 'equipe'], ['/painel/empresa', 'Empresa', 'empresa'], ['/painel/faturas', 'Faturas', 'fatura'], ['/painel/planos', 'Planos', 'plano']] }] : []),
  ];
  return <AreaAdmin menu={menu} subtitulo={usuario.empresa?.nome_fantasia} notificacoes="/painel/notificacoes" upgrade={gestor ? '/painel/planos' : undefined} />;
}

const VALIDAS = ['pre_reserva', 'aguardando_aprovacao', 'confirmada', 'em_uso', 'concluida', 'nao_compareceu'];
const PAGAS = ['confirmada', 'em_uso', 'concluida', 'nao_compareceu'];

/** Visão geral analítica: 14 dias para trás e 14 para frente. */
export function VisaoGeral() {
  const { usuario } = useSessao();
  const hoje = hojeLocal();
  const de = somarDias(hoje, -13);
  const ate = somarDias(hoje, 14);
  const { dados, erro, recarregar } = useApi('/reservas', { de, ate });
  if (erro) return <div role="alert" className="alert alert-danger">{erro}</div>;
  if (!dados) return <p role="status">Carregando…</p>;

  const diaDe = (r) => new Date(r.inicio).toLocaleDateString('en-CA', { timeZone: 'America/Araguaina' });
  const validas = dados.reservas.filter((r) => VALIDAS.includes(r.status));
  const passadas = validas.filter((r) => diaDe(r) <= hoje);
  const receita = passadas.filter((r) => PAGAS.includes(r.status)).reduce((s, r) => s + r.valor_total_centavos, 0);
  const faltas = passadas.filter((r) => r.status === 'nao_compareceu').length;
  const pendentes = dados.reservas.filter((r) => r.status === 'aguardando_aprovacao');
  const dias = Array.from({ length: 28 }, (_, i) => {
    const dia = somarDias(de, i);
    const doDia = validas.filter((r) => diaDe(r) === dia);
    return { dia, n: doDia.length, receita: doDia.filter((r) => PAGAS.includes(r.status)).reduce((s, r) => s + r.valor_total_centavos, 0) };
  });
  const conta = (...st) => dados.reservas.filter((r) => st.includes(r.status)).length;
  const porEspaco = dados.espacos.map((e) => ({ ...e, n: validas.filter((r) => r.espaco_id === e.id).length })).sort((a, b) => b.n - a.n);
  const hojeLista = { ...dados, reservas: dados.reservas.filter((r) => diaDe(r) === hoje) };

  const kpis = [
    ['agenda', 'Reservas hoje', hojeLista.reservas.length, `${dias.slice(14).reduce((s, d) => s + d.n, 0)} nos próximos 14 dias`],
    ['empresa', 'Receita (14 dias)', dinheiro(receita), 'reservas pagas até hoje'],
    ['sino', 'Aguardando resposta', pendentes.length, pendentes.length ? 'responda antes do prazo' : 'nada pendente'],
    ['equipe', 'Não comparecimento', passadas.length ? `${Math.round((faltas / passadas.length) * 100)}%` : '–', `${faltas} de ${passadas.length} reservas`],
  ];

  return (
    <>
      {usuario.perfil === 'gestor' && <PrimeirosPassos />}
      <div className="row g-3 mb-3">
        {kpis.map(([icone, t, v, sub], i) => (
          <div key={t} className="col-6 col-xl-3">
            <div className={`kpi-cor kpi-cor-${i}`}>
              <span className="kpi-cor-icone"><Icone nome={icone} tamanho={22} /></span>
              <div className="kpi-cor-corpo"><div className="small">{t}</div><div className="kpi-valor tabular">{v}</div></div>
              <div className="kpi-cor-rodape small">{sub}</div>
            </div>
          </div>
        ))}
      </div>
      <div className="row g-3 mb-3">
        <section className="col-xl-8"><div className="painel-cartao h-100">
          <div className="d-flex justify-content-between mb-2"><h2 className="h6 m-0">Reservas por dia</h2><span className="small apagado">últimos 14 e próximos 14 dias</span></div>
          <GraficoDias dias={dias} hoje={hoje} />
        </div></section>
        <section className="col-xl-4"><div className="painel-cartao h-100">
          <h2 className="h6 mb-3">Situação das reservas</h2>
          <Rosca fatias={[
            { rotulo: 'Confirmadas', valor: conta('confirmada', 'em_uso'), cor: '#008254' },
            { rotulo: 'Concluídas', valor: conta('concluida'), cor: '#00482f' },
            { rotulo: 'Pendentes', valor: conta('pre_reserva', 'aguardando_aprovacao'), cor: '#9ae600' },
            { rotulo: 'Canceladas e faltas', valor: conta('cancelada', 'nao_compareceu'), cor: '#b7ecda' },
          ]} />
          <h3 className="h6 mt-4 mb-2">Por espaço</h3>
          {porEspaco.map((e) => (
            <div key={e.id} className="mb-2">
              <div className="d-flex justify-content-between small"><span className="text-dark fw-semibold">{e.nome}</span><span className="tabular">{e.n}</span></div>
              <div className="barra-progresso"><span style={{ width: `${(e.n / Math.max(1, validas.length)) * 100}%` }} /></div>
            </div>
          ))}
        </div></section>
      </div>
      {pendentes.length > 0 && (
        <section className="mb-3"><h2 className="h6">Esperando sua resposta</h2><ListaReservas dados={{ ...dados, reservas: pendentes }} aoMudar={recarregar} /></section>
      )}
      <section>
        <div className="d-flex justify-content-between align-items-center mb-2"><h2 className="h6 m-0">Agenda de hoje</h2><Link to="/painel/reservas" className="small">Ver agenda completa</Link></div>
        <ListaReservas dados={hojeLista} aoMudar={recarregar} vazio="Nenhuma reserva para hoje." />
      </section>
    </>
  );
}
