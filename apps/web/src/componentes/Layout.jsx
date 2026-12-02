import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router';
import { api } from '../api.js';
import { useSessao } from '../sessao.jsx';
import { AvisoCookies, abrirCookies } from './Cookies.jsx';
import { BarraInferior, BotaoTopo, RolarAoTopo, TrilhaAutomatica } from './Navegacao.jsx';

/** RF17: o sino consulta a API a cada 30 s, assim o aviso aparece em até 1 minuto sem recarregar. */
export function Sino({ para = '/notificacoes', rotulo = 'Notificações' }) {
  const [nao, setNao] = useState(0);
  useEffect(() => {
    const ler = () => api('/notificacoes', { consulta: { limite: 1 } }).then((r) => setNao(r.meta.nao_lidas)).catch(() => {});
    ler();
    const t = setInterval(ler, 30_000);
    window.addEventListener('weloc:lidas', ler);
    return () => { clearInterval(t); window.removeEventListener('weloc:lidas', ler); };
  }, []);
  return (
    <NavLink to={para} className="nav-link position-relative" aria-label={`Notificações, ${nao} não lidas`}>
      {rotulo} {nao > 0 && <span className="badge rounded-pill bg-primary contador">{nao}</span>}
    </NavLink>
  );
}

/** Dropdown do Bootstrap sem o JS dele: fecha ao trocar de página, clicar fora ou apertar Esc. */
export function Suspenso({ rotulo, children }) {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef(null);
  const { pathname } = useLocation();
  // tira o foco do item clicado, senão o :focus-within mantém o menu aberto na página nova
  useEffect(() => { setAberto(false); if (caixa.current?.contains(document.activeElement)) document.activeElement.blur(); }, [pathname]);
  useEffect(() => {
    if (!aberto) return;
    const fora = (ev) => (ev.key === 'Escape' || (ev.type === 'click' && !caixa.current.contains(ev.target))) && setAberto(false);
    document.addEventListener('click', fora);
    document.addEventListener('keydown', fora);
    return () => { document.removeEventListener('click', fora); document.removeEventListener('keydown', fora); };
  }, [aberto]);
  return (
    <li className="nav-item dropdown" ref={caixa}>
      <button type="button" className="nav-link dropdown-toggle border-0 bg-transparent" aria-expanded={aberto} onClick={() => setAberto(!aberto)}>{rotulo}</button>
      <ul className={`dropdown-menu${aberto ? ' show' : ''}`}>{children}</ul>
    </li>
  );
}

export const Item = ({ to, children }) => <li><Link to={to} className="dropdown-item">{children}</Link></li>;

function BarraNav() {
  const { usuario, sair } = useSessao();
  const [aberto, setAberto] = useState(false);
  const [categorias, setCategorias] = useState([]);
  const { pathname } = useLocation();
  useEffect(() => setAberto(false), [pathname]);
  useEffect(() => { api('/publico/categorias').then((r) => setCategorias(r.data)).catch(() => {}); }, []);

  return (
    <nav className="barra-nav navbar navbar-expand-lg" aria-label="Principal">
      <div className="container">
        <Link to="/" className="logo me-lg-5">We<span>Loc</span> BR</Link>
        <button className="navbar-toggler" type="button" aria-expanded={aberto} aria-controls="menu" onClick={() => setAberto(!aberto)}>
          <span className="navbar-toggler-icon" /><span className="visually-hidden">Menu</span>
        </button>
        <div id="menu" className={`collapse navbar-collapse${aberto ? ' show' : ''}`}>
          <ul className="navbar-nav mx-lg-auto gap-lg-3">
            <Suspenso rotulo="Espaços">
              <Item to="/buscar">Todos os espaços</Item>
              <li><hr className="dropdown-divider" /></li>
              {categorias.map((c) => <Item key={c.id} to={`/buscar?categoria_id=${c.id}`}>{c.nome}</Item>)}
            </Suspenso>
            <li className="nav-item"><NavLink to="/para-empresas" className="nav-link">Para empresas</NavLink></li>
            <li className="nav-item"><NavLink to="/como-funciona" className="nav-link">Como funciona</NavLink></li>
            <li className="nav-item"><NavLink to="/quem-somos" className="nav-link">Quem somos</NavLink></li>
          </ul>
          {usuario ? (
            <ul className="navbar-nav align-items-lg-center gap-lg-2">
              <li className="nav-item"><Sino /></li>
              <Suspenso rotulo={usuario.nome.split(' ')[0]}>
                {usuario.tipo === 'cliente' && <Item to="/minhas-reservas">Minhas reservas</Item>}
                {usuario.tipo === 'membro' && <Item to="/painel">Painel da empresa</Item>}
                {usuario.tipo === 'admin' && <Item to="/admin">Administração</Item>}
                <Item to="/perfil">Meu perfil</Item>
                <li><hr className="dropdown-divider" /></li>
                <li><button type="button" className="dropdown-item item-sair" onClick={sair}>Sair</button></li>
              </Suspenso>
            </ul>
          ) : usuario === null && (
            <div className="d-flex gap-2 py-2 py-lg-0">
              <Link to="/entrar" className="btn btn-secondary">Entrar</Link>
              <Link to="/cadastro" className="btn btn-primary">Cadastrar</Link>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}

const RODAPE = [
  ['Espaços', [['/buscar', 'Buscar espaços'], ['/como-funciona', 'Como funciona']]],
  ['Para empresas', [['/para-empresas', 'Cadastrar empresa'], ['/entrar', 'Entrar no painel']]],
  ['Conta', [['/cadastro', 'Criar conta'], ['/minhas-reservas', 'Minhas reservas'], ['/perfil', 'Meu perfil']]],
  ['Ajuda', [['/quem-somos', 'Quem somos'], ['/contato', 'Contato e dúvidas'], ['/termos', 'Termos de uso'], ['/privacidade', 'Política de privacidade'], ['/esqueci-senha', 'Esqueci a senha']]],
];

export function Layout() {
  return (
    <>
      <a href="#conteudo" className="visually-hidden-focusable">Pular para o conteúdo</a>
      <BarraNav />
      <RolarAoTopo />
      <main id="conteudo"><TrilhaAutomatica /><Outlet /></main>
      <footer className="rodape mt-5">
        <div className="container py-5">
          <div className="row g-4">
            <div className="col-12 col-lg-4">
              <Link to="/" className="logo">We<span>Loc</span> BR</Link>
              <p className="mt-3 mb-0">Quadras, salões e salas em Palmas com horário livre na hora e preço fechado antes de pagar.</p>
            </div>
            {RODAPE.map(([titulo, links]) => (
              <nav key={titulo} className="col-6 col-md-4 col-lg-2" aria-label={titulo}>
                <h2 className="rodape-titulo">{titulo}</h2>
                <ul className="list-unstyled m-0">{links.map(([to, rotulo]) => <li key={to}><Link to={to}>{rotulo}</Link></li>)}</ul>
              </nav>
            ))}
          </div>
        </div>
        <div className="rodape-base">
          <div className="container d-flex flex-wrap gap-2 justify-content-between py-3">
            <span>© {new Date().getFullYear()} WeLoc BR · Palmas-TO</span>
            <span className="d-flex gap-3"><button type="button" className="btn-link-rodape" onClick={abrirCookies}>Preferências de cookies</button>Projeto acadêmico · IFTO</span>
          </div>
        </div>
      </footer>
      <AvisoCookies />
      <BotaoTopo />
      <BarraInferior />
    </>
  );
}

/** Rota da área logada: sem login vai para /entrar e volta depois. */
export function ExigirLogin({ tipo }) {
  const { usuario } = useSessao();
  const { pathname } = useLocation();
  if (usuario === undefined) return <p className="container py-5" role="status">Carregando…</p>;
  if (!usuario) return <Navigate to={`/entrar?voltar=${encodeURIComponent(pathname)}`} replace />;
  if (tipo && usuario.tipo !== tipo) return <Navigate to="/" replace />;
  return <Outlet />;
}
