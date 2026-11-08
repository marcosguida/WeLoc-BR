import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { useSessao } from '../sessao.jsx';
import { Item, Sino, Suspenso } from './Layout.jsx';
import { RolarAoTopo, useTitulo } from './Navegacao.jsx';

// ícones de traço (24×24), só os usados no menu
const TRACOS = {
  painel: 'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z',
  agenda: 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4',
  espaco: 'M3 21V8l9-5 9 5v13M9 21v-6h6v6',
  equipe: 'M16 21v-2a4 4 0 0 0-8 0v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.9M2 21v-2a4 4 0 0 1 3-3.9',
  empresa: 'M4 21V4h10v17M14 9h6v12M8 8h2M8 12h2M8 16h2',
  fatura: 'M6 2h9l5 5v15H6zM14 2v6h6M9 13h7M9 17h5',
  sino: 'M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  menu: 'M3 6h18M3 12h18M3 18h18',
  sair: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  site: 'M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6',
};
export const Icone = ({ nome, tamanho = 18 }) => (
  <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={TRACOS[nome]} />
  </svg>
);

/**
 * Casca das áreas administrativas: sem cabeçalho nem rodapé do site, menu lateral (vira gaveta no celular),
 * barra superior com o título da seção, sino e menu da conta. `menu`: [{ grupo, itens: [[to, rotulo, icone, fim?]] }].
 */
export function AreaAdmin({ menu, subtitulo, notificacoes, upgrade }) {
  const { usuario, sair } = useSessao();
  const { pathname } = useLocation();
  const [gaveta, setGaveta] = useState(false);
  useEffect(() => setGaveta(false), [pathname]);
  const itens = menu.flatMap((g) => g.itens);
  const atual = [...itens].sort((a, b) => b[0].length - a[0].length).find(([to]) => pathname.startsWith(to));

  useTitulo(`${atual?.[1] ?? 'Notificações'} · ${subtitulo}`);
  return (
    <div className="area-admin">
      <RolarAoTopo />
      <aside className={`area-lateral${gaveta ? ' aberta' : ''}`}>
        <Link to={itens[0][0]} className="logo logo-claro d-block px-3 mb-1">We<span>Loc</span> BR</Link>
        <div className="small apagado px-3 mb-4">{subtitulo}</div>
        {menu.map((g) => (
          <nav key={g.grupo} aria-label={g.grupo} className="mb-3">
            <div className="rotulo-grupo">{g.grupo}</div>
            {g.itens.map(([to, rotulo, icone, fim]) => (
              <NavLink key={to} to={to} end={fim}><Icone nome={icone} /> {rotulo}</NavLink>
            ))}
          </nav>
        ))}
        {upgrade && (
          <div className="cartao-upgrade">
            <strong>Precisa de mais espaços?</strong>
            <p>Troque de plano e libere mais espaços e pessoas na equipe.</p>
            <Link to={upgrade} className="btn btn-upgrade btn-sm w-100">Fazer upgrade</Link>
          </div>
        )}
        <Link to="/" className="ver-site"><Icone nome="site" /> Ver o site</Link>
      </aside>
      {gaveta && <button type="button" className="area-veu" aria-label="Fechar menu" onClick={() => setGaveta(false)} />}

      <div className="area-conteudo">
        <header className="area-topo">
          <button type="button" className="btn-icone d-lg-none" aria-label="Abrir menu" aria-expanded={gaveta} onClick={() => setGaveta(true)}><Icone nome="menu" /></button>
          <div className="me-auto">
            <div className="fw-bold text-dark">{atual?.[3] === true ? `Olá, ${usuario.nome.split(' ')[0]}!` : atual?.[1] ?? 'Notificações'}</div>
            <div className="small apagado">{subtitulo} <span aria-hidden="true">›</span> {atual?.[1] ?? 'Notificações'}</div>
          </div>
          <ul className="navbar-nav flex-row align-items-center gap-3 barra-nav border-0 p-0 bg-transparent">
            {upgrade && <li className="nav-item d-none d-md-block"><Link to={upgrade} className="btn btn-upgrade btn-sm">Upgrade de plano</Link></li>}
            <li className="nav-item"><Sino para={notificacoes} rotulo={<Icone nome="sino" tamanho={20} />} /></li>
            <Suspenso rotulo={<span className="d-inline-flex align-items-center gap-2"><span className="avatar">{usuario.nome[0]}</span><span className="d-none d-md-inline">{usuario.nome.split(' ')[0]}</span></span>}>
              <li className="px-3 py-2 small apagado">{usuario.email}</li>
              <Item to="/perfil">Meu perfil</Item>
              <li><hr className="dropdown-divider" /></li>
              <li><button type="button" className="dropdown-item item-sair" onClick={sair}>Sair</button></li>
            </Suspenso>
            <li className="nav-item"><button type="button" className="btn-sair" onClick={sair}><Icone nome="sair" /> <span className="d-none d-md-inline">Sair</span></button></li>
          </ul>
        </header>
        <main id="conteudo" className="area-principal"><Outlet /></main>
      </div>
    </div>
  );
}
