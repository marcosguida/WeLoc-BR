import { Link } from 'react-router';
import { useApi } from '../../api.js';
import { useSessao } from '../../sessao.jsx';
import { AreaAdmin, Icone } from '../../componentes/AreaAdmin.jsx';
import { dinheiro, hojeLocal, somarDias } from '../../formatos.js';
import { ListaReservas } from './Reservas.jsx';

/** Área da empresa. O atendente não vê equipe nem dados da empresa. */
export function Painel() {
  const { usuario } = useSessao();
  const gestor = usuario.perfil === 'gestor';
  const menu = [
    { grupo: 'Operação', itens: [['/painel', 'Visão geral', 'painel', true], ['/painel/reservas', 'Reservas', 'agenda'], ['/painel/espacos', 'Espaços', 'espaco']] },
    ...(gestor ? [{ grupo: 'Gestão', itens: [['/painel/equipe', 'Equipe', 'equipe'], ['/painel/empresa', 'Empresa', 'empresa'], ['/painel/faturas', 'Assinatura e faturas', 'fatura']] }] : []),
  ];
  return <AreaAdmin menu={menu} subtitulo={usuario.empresa?.nome_fantasia} notificacoes="/painel/notificacoes" />;
}

const VALIDAS = ['pre_reserva', 'aguardando_aprovacao', 'confirmada', 'em_uso', 'concluida', 'nao_compareceu'];
const PAGAS = ['confirmada', 'em_uso', 'concluida', 'nao_compareceu'];

/** Barras por dia: altura = reservas do dia; hoje em destaque. SVG puro, sem biblioteca de gráfico. */
function GraficoDias({ dias, hoje }) {
  const max = Math.max(1, ...dias.map((d) => d.n));
  const L = 100 / dias.length;
  return (
    <figure className="m-0">
      <svg viewBox="0 0 100 42" preserveAspectRatio="none" className="grafico" role="img"
        aria-label={`Reservas por dia: ${dias.map((d) => `${d.dia.slice(8)}/${d.dia.slice(5, 7)} ${d.n}`).join(', ')}`}>
        {[0.25, 0.5, 0.75].map((y) => <line key={y} x1="0" x2="100" y1={40 * y} y2={40 * y} className="grade" />)}
        {dias.map((d, i) => (
          <rect key={d.dia} x={i * L + L * 0.2} width={L * 0.6} y={40 - (d.n / max) * 38} height={(d.n / max) * 38 || 0.4} rx="0.6"
            className={d.dia === hoje ? 'hoje' : d.dia < hoje ? 'passado' : undefined} />
        ))}
      </svg>
      <figcaption className="d-flex justify-content-between small apagado mt-1">
        <span>{dias[0].dia.split('-').reverse().slice(0, 2).join('/')}</span><span>hoje</span><span>{dias.at(-1).dia.split('-').reverse().slice(0, 2).join('/')}</span>
      </figcaption>
    </figure>
  );
}

/** Visão geral analítica: 14 dias para trás e 14 para frente. */
export function VisaoGeral() {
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
  const dias = Array.from({ length: 28 }, (_, i) => { const dia = somarDias(de, i); return { dia, n: validas.filter((r) => diaDe(r) === dia).length }; });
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
      <div className="row g-3 mb-3">
        {kpis.map(([icone, t, v, sub]) => (
          <div key={t} className="col-6 col-xl-3">
            <div className="kpi"><span className="kpi-icone"><Icone nome={icone} /></span>
              <div><div className="kpi-valor tabular">{v}</div><div className="small fw-semibold text-dark">{t}</div><div className="small apagado">{sub}</div></div>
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
          <h2 className="h6 mb-3">Por espaço</h2>
          {porEspaco.map((e) => (
            <div key={e.id} className="mb-3">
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
