import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate, useSearchParams } from 'react-router';
import { api } from '../api.js';
import { useSessao } from '../sessao.jsx';
import { Alerta, Campo, dadosDe, useEnvio } from '../componentes/Formulario.jsx';

/** Telas de conta: formulário enxuto à esquerda e foto com os benefícios à direita (some no celular). */
export const Cartao = ({ titulo, subtitulo, abas, children }) => (
  <div className="container py-4 py-md-5">
    <div className="cartao-conta">
      <div className="formulario">
        {abas && (
          <nav className="abas-conta mb-4" aria-label="Conta">
            <NavLink to="/entrar">Entrar</NavLink><NavLink to="/cadastro">Criar conta</NavLink>
          </nav>
        )}
        <h1 className="h4 mb-1">{titulo}</h1>
        {subtitulo && <p className="apagado small mb-4">{subtitulo}</p>}
        {children}
      </div>
      <aside className="painel d-none d-lg-flex" style={{ '--foto': 'url(/fotos/futsal.jpg)' }}>
        <p className="h3 text-white mb-3">Reserve sem ligação e sem espera.</p>
        <ul className="lista-check">
          <li>Horário livre na hora</li><li>Preço fechado antes de pagar</li><li>Confirmação no celular</li>
        </ul>
      </aside>
    </div>
  </div>
);

/** Para onde ir depois de entrar: o `voltar` da URL, só se for caminho interno. */
const destino = (params, usuario) => {
  const v = params.get('voltar');
  if (v?.startsWith('/') && !v.startsWith('//')) return v;
  return { cliente: '/minhas-reservas', membro: '/painel', admin: '/admin' }[usuario.tipo] ?? '/';
};

export function Entrar() {
  const [params] = useSearchParams();
  const navegar = useNavigate();
  const { entrar } = useSessao();
  const { enviando, erro, campos, enviar } = useEnvio();
  async function aoEnviar(ev) {
    ev.preventDefault();
    const r = await enviar(() => api('/auth/login', { metodo: 'POST', corpo: dadosDe(ev.target) }));
    if (r) { await entrar(r.data.token); navegar(destino(params, r.data.usuario), { replace: true }); }
  }
  return (
    <Cartao titulo="Bem-vindo de volta" subtitulo="Entre com o e-mail e a senha da sua conta." abas>
      <form onSubmit={aoEnviar} noValidate>
        <Campo rotulo="E-mail" nome="email" type="email" autoComplete="email" erros={campos} required />
        <Campo rotulo="Senha" nome="senha" type="password" autoComplete="current-password" erros={campos} required />
        <Alerta>{erro}</Alerta>
        <button className="btn btn-primary w-100 mb-3" disabled={enviando}>Entrar</button>
      </form>
      <p className="text-center small mb-0"><Link to="/esqueci-senha">Esqueci minha senha</Link></p>
    </Cartao>
  );
}

export function EsqueciSenha() {
  const [enviado, setEnviado] = useState(false);
  const { enviando, erro, campos, enviar } = useEnvio();
  async function aoEnviar(ev) {
    ev.preventDefault();
    if (await enviar(() => api('/auth/esqueci-senha', { metodo: 'POST', corpo: dadosDe(ev.target) }))) setEnviado(true);
  }
  return (
    <Cartao titulo="Esqueci minha senha">
      {enviado ? <p role="status">Se o e-mail estiver cadastrado, você vai receber um link para criar uma nova senha. Ele vale por 1 hora.</p> : (
        <form onSubmit={aoEnviar} noValidate>
          <Campo rotulo="E-mail" nome="email" type="email" autoComplete="email" erros={campos} required />
          <Alerta>{erro}</Alerta>
          <button className="btn btn-primary w-100" disabled={enviando}>Enviar link</button>
        </form>
      )}
    </Cartao>
  );
}

export function RedefinirSenha() {
  const [params] = useSearchParams();
  const [feito, setFeito] = useState(false);
  const { enviando, erro, campos, enviar } = useEnvio();
  async function aoEnviar(ev) {
    ev.preventDefault();
    const corpo = { token: params.get('token') ?? '', nova_senha: new FormData(ev.target).get('nova_senha') };
    if (await enviar(() => api('/auth/redefinir-senha', { metodo: 'POST', corpo }))) setFeito(true);
  }
  return (
    <Cartao titulo="Criar nova senha">
      {feito ? <p role="status">Senha alterada. <Link to="/entrar">Entrar</Link></p> : (
        <form onSubmit={aoEnviar} noValidate>
          <Campo rotulo="Nova senha" nome="nova_senha" type="password" autoComplete="new-password" minLength="8" ajuda="Ao menos 8 caracteres" erros={campos} required />
          <Alerta>{erro}</Alerta>
          <button className="btn btn-primary w-100" disabled={enviando}>Salvar senha</button>
        </form>
      )}
    </Cartao>
  );
}

export function ConfirmarEmail() {
  const [params] = useSearchParams();
  const { recarregar } = useSessao();
  const [estado, setEstado] = useState('Confirmando…');
  const chamado = useRef(false);
  useEffect(() => {
    // o token vale uma vez: sem a trava, o StrictMode repete o efeito e a 2ª chamada mostra "link inválido"
    if (chamado.current) return;
    chamado.current = true;
    api('/auth/verificar-email', { metodo: 'POST', corpo: { token: params.get('token') ?? '' } })
      .then(() => { setEstado('E-mail confirmado. Agora você já pode reservar.'); recarregar(); })
      .catch((e) => setEstado(e.message));
  }, []);
  return <Cartao titulo="Confirmação de e-mail"><p role="status">{estado}</p><Link to="/buscar" className="btn btn-primary">Buscar espaços</Link></Cartao>;
}
