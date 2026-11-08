import { Link, NavLink, Outlet } from 'react-router';
import { useApi } from '../../api.js';
import { useSessao } from '../../sessao.jsx';
import { hojeLocal, somarDias } from '../../formatos.js';
import { ListaReservas } from './Reservas.jsx';

const MENU = [
  ['/painel', 'Visão geral', true],
  ['/painel/reservas', 'Reservas'],
  ['/painel/espacos', 'Espaços'],
  ['/painel/equipe', 'Equipe', 'gestor'],
  ['/painel/empresa', 'Empresa', 'gestor'],
];

/** Área da empresa: menu lateral fixo e o conteúdo da seção ao lado. O atendente não vê equipe nem dados da empresa. */
export function Painel() {
  const { usuario } = useSessao();
  return (
    <div className="container-fluid painel-area">
      <div className="row">
        <nav className="col-lg-2 painel-menu" aria-label="Painel da empresa">
          <div className="sobretitulo px-3 mb-2">{usuario.empresa?.nome_fantasia}</div>
          {MENU.filter(([, , so]) => typeof so !== 'string' || usuario.perfil === so).map(([to, rotulo, fim]) => (
            <NavLink key={to} to={to} end={fim === true}>{rotulo}</NavLink>
          ))}
        </nav>
        <main className="col-lg-10 py-4 px-lg-5"><Outlet /></main>
      </div>
    </div>
  );
}

/** Visão geral: o que acontece hoje e o que espera resposta nos próximos 30 dias. */
export function VisaoGeral() {
  const hoje = hojeLocal();
  const dia = useApi('/reservas', { de: hoje, ate: hoje });
  const mes = useApi('/reservas', { de: hoje, ate: somarDias(hoje, 30) });
  const r = dia.dados?.reservas ?? [];
  const pendentes = (mes.dados?.reservas ?? []).filter((x) => x.status === 'aguardando_aprovacao');
  const numeros = [
    ['Reservas hoje', r.length],
    ['Em uso agora', r.filter((x) => x.status === 'em_uso').length],
    ['Aguardando aprovação', pendentes.length],
    ['Próximos 30 dias', (mes.dados?.reservas ?? []).filter((x) => ['confirmada', 'pre_reserva'].includes(x.status)).length],
  ];
  return (
    <>
      <h1 className="h3 mb-4">Visão geral</h1>
      <div className="row g-3 mb-4">
        {numeros.map(([t, n]) => (
          <div key={t} className="col-6 col-xl-3"><div className="indicador"><span className="apagado small">{t}</span><strong className="tabular">{mes.dados ? n : '–'}</strong></div></div>
        ))}
      </div>
      {pendentes.length > 0 && (
        <section className="mb-4">
          <h2 className="h5">Esperando sua resposta</h2>
          <ListaReservas dados={{ ...mes.dados, reservas: pendentes }} aoMudar={() => { dia.recarregar(); mes.recarregar(); }} />
        </section>
      )}
      <section>
        <div className="d-flex justify-content-between align-items-center"><h2 className="h5 m-0">Hoje</h2><Link to="/painel/reservas">Ver agenda</Link></div>
        {dia.erro ? <p className="text-danger">{dia.erro}</p> : <ListaReservas dados={dia.dados} aoMudar={() => { dia.recarregar(); mes.recarregar(); }} vazio="Nenhuma reserva para hoje." />}
      </section>
    </>
  );
}
