import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { useSessao } from '../sessao.jsx';

/** Ao trocar de página, volta ao topo (o SPA mantém a rolagem da anterior). Com #âncora, rola até ela. */
export function RolarAoTopo() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    const alvo = hash && document.getElementById(hash.slice(1));
    alvo ? alvo.scrollIntoView() : window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

/** Título da aba: "Seção · WeLoc BR", para achar a aba certa e para o histórico do navegador. */
export function useTitulo(titulo) {
  useEffect(() => { document.title = titulo ? `${titulo} · WeLoc BR` : 'WeLoc BR: espaços para reservar em Palmas'; }, [titulo]);
}

/** Trilha de navegação: [[rótulo, link?]]; o último item é a página atual. */
export function Trilha({ itens }) {
  return (
    <nav aria-label="Você está em" className="trilha">
      <ol>
        <li><Link to="/">Início</Link></li>
        {itens.map(([rotulo, to], i) => (
          <li key={rotulo} aria-current={i === itens.length - 1 ? 'page' : undefined}>{to && i < itens.length - 1 ? <Link to={to}>{rotulo}</Link> : rotulo}</li>
        ))}
      </ol>
    </nav>
  );
}

// trilha automática das páginas simples do site (as com faixa de foto ou trilha própria ficam de fora)
const PAGINAS = {
  '/buscar': [['Buscar espaços']],
  '/minhas-reservas': [['Minhas reservas']],
  '/perfil': [['Meu perfil']],
  '/notificacoes': [['Notificações']],
  '/como-funciona': [['Como funciona']],
  '/contato': [['Contato e dúvidas']],
  '/privacidade': [['Política de privacidade']],
  '/termos': [['Termos de uso']],
  '/entrar': [['Entrar']],
  '/cadastro': [['Criar conta']],
};

export function TrilhaAutomatica() {
  const { pathname } = useLocation();
  const itens = PAGINAS[pathname];
  useTitulo(itens?.at(-1)[0]);
  return itens ? <div className="container pt-3"><Trilha itens={itens} /></div> : null;
}

/** Botão flutuante de voltar ao topo, que aparece depois de rolar uma tela. */
export function BotaoTopo() {
  const [visivel, setVisivel] = useState(false);
  useEffect(() => {
    const ver = () => setVisivel(window.scrollY > window.innerHeight);
    window.addEventListener('scroll', ver, { passive: true });
    return () => window.removeEventListener('scroll', ver);
  }, []);
  if (!visivel) return null;
  return <button type="button" className="botao-topo" aria-label="Voltar ao topo" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>↑</button>;
}

/** Barra inferior no celular: os quatro destinos mais usados sempre a um toque. */
export function BarraInferior() {
  const { usuario } = useSessao();
  const conta = !usuario ? ['/entrar', 'Entrar'] : usuario.tipo === 'membro' ? ['/painel', 'Painel'] : usuario.tipo === 'admin' ? ['/admin', 'Admin'] : ['/perfil', 'Conta'];
  const itens = [
    ['/', 'Início', 'M3 11 12 3l9 8M5 10v10h14V10'],
    ['/buscar', 'Buscar', 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-4.3-4.3'],
    usuario?.tipo === 'cliente' ? ['/minhas-reservas', 'Reservas', 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4'] : ['/como-funciona', 'Ajuda', 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.1 9a3 3 0 0 1 5.8 1c0 2-3 2-3 4M12 17h.01'],
    [...conta, 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'],
  ];
  return (
    <nav className="barra-inferior d-lg-none" aria-label="Atalhos">
      {itens.map(([to, rotulo, d]) => (
        <NavLink key={to} to={to} end={to === '/'}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
          {rotulo}
        </NavLink>
      ))}
    </nav>
  );
}
