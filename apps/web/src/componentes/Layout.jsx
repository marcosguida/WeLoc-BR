import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router';
import { api } from '../api.js';
import { useSessao } from '../sessao.jsx';

/** RF17: o sino consulta a API a cada 30 s, assim o aviso aparece em até 1 minuto sem recarregar. */
function Sino() {
  const [nao, setNao] = useState(0);
  useEffect(() => {
    const ler = () => api('/notificacoes', { consulta: { limite: 1 } }).then((r) => setNao(r.meta.nao_lidas)).catch(() => {});
    ler();
    const t = setInterval(ler, 30_000);
    window.addEventListener('weloc:lidas', ler);
    return () => { clearInterval(t); window.removeEventListener('weloc:lidas', ler); };
  }, []);
  return (
    <NavLink to="/notificacoes" className="nav-link position-relative" aria-label={`Notificações, ${nao} não lidas`}>
      Notificações {nao > 0 && <span className="badge rounded-pill bg-primary contador">{nao}</span>}
    </NavLink>
  );
}

function BarraNav() {
  const { usuario, sair } = useSessao();
  const [aberto, setAberto] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setAberto(false), [pathname]);

  return (
    <nav className="barra-nav navbar navbar-expand-lg" aria-label="Principal">
      <div className="container">
        <Link to="/" className="logo">We<span>Loc</span> BR</Link>
        <button className="navbar-toggler" type="button" aria-expanded={aberto} aria-controls="menu" onClick={() => setAberto(!aberto)}>
          <span className="navbar-toggler-icon" /><span className="visually-hidden">Menu</span>
        </button>
        <div id="menu" className={`collapse navbar-collapse${aberto ? ' show' : ''}`}>
          <ul className="navbar-nav me-auto">
            <li className="nav-item"><NavLink to="/buscar" className="nav-link">Espaços</NavLink></li>
            <li className="nav-item"><NavLink to="/para-empresas" className="nav-link">Para empresas</NavLink></li>
            <li className="nav-item"><NavLink to="/como-funciona" className="nav-link">Como funciona</NavLink></li>
          </ul>
          {usuario ? (
            <ul className="navbar-nav align-items-lg-center gap-lg-2">
              {usuario.tipo === 'cliente' && <li className="nav-item"><NavLink to="/minhas-reservas" className="nav-link">Minhas reservas</NavLink></li>}
              <li className="nav-item"><Sino /></li>
              <li className="nav-item"><NavLink to="/perfil" className="nav-link">{usuario.nome.split(' ')[0]}</NavLink></li>
              <li className="nav-item"><button className="btn btn-contorno" onClick={sair}>Sair</button></li>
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

export function Layout() {
  return (
    <>
      <a href="#conteudo" className="visually-hidden-focusable">Pular para o conteúdo</a>
      <BarraNav />
      <main id="conteudo"><Outlet /></main>
      <footer className="rodape mt-5 py-4">
        <div className="container d-flex flex-wrap gap-3 justify-content-between">
          <span>© 2026 WeLoc BR · Palmas-TO</span>
          <span className="d-flex gap-3"><Link to="/contato">Contato e dúvidas</Link><Link to="/como-funciona">Como funciona</Link></span>
        </div>
      </footer>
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
