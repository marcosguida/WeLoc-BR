import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate, useSearchParams } from 'react-router';
import { api } from '../api.js';
import { useSessao } from '../sessao.jsx';
import { Ilustracao } from '../componentes/Ilustracao.jsx';
import { Alerta, Campo, dadosDe, useEnvio } from '../componentes/Formulario.jsx';

/** Telas de conta: formulário à esquerda e painel verde com a ilustração à direita (some no celular). */
export const Cartao = ({ titulo, abas, children }) => (
  <div className="container py-4 py-md-5">
    <div className="cartao-conta">
      <div className="formulario">
        <h1 className="h3 mb-3">{titulo}</h1>
        {abas && (
          <nav className="abas-conta mb-4" aria-label="Conta">
            <NavLink to="/cadastro">Criar conta</NavLink><NavLink to="/entrar">Acessar conta</NavLink>
          </nav>
        )}
        {children}
      </div>
      <aside className="painel d-none d-lg-flex">
        <p className="display-lg fw-light">Comece a <strong>reservar</strong> com a gente</p>
        <p className="mb-0">Horário livre na hora, preço fechado e confirmação no celular.</p>
        <Ilustracao className="mt-auto" />
      </aside>
    </div>
  </div>
);

/** Para onde ir depois de entrar: o `voltar` da URL, só se for caminho interno. */
const destino = (params, usuario) => {
  const v = params.get('voltar');
  if (v?.startsWith('/') && !v.startsWith('//')) return v;
  return usuario.tipo === 'cliente' ? '/minhas-reservas' : '/';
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
    <Cartao titulo="Entrar" abas>
      <form onSubmit={aoEnviar} noValidate>
        <Campo rotulo="E-mail" nome="email" type="email" autoComplete="email" erros={campos} required />
        <Campo rotulo="Senha" nome="senha" type="password" autoComplete="current-password" erros={campos} required />
        <Alerta>{erro}</Alerta>
        <button className="btn btn-primary w-100 mb-3" disabled={enviando}>Entrar</button>
      </form>
      <p className="d-flex justify-content-between"><Link to="/esqueci-senha">Esqueci minha senha</Link><Link to="/cadastro">Criar conta</Link></p>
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
  useEffect(() => {
    api('/auth/verificar-email', { metodo: 'POST', corpo: { token: params.get('token') ?? '' } })
      .then(() => { setEstado('E-mail confirmado. Agora você já pode reservar.'); recarregar(); })
      .catch((e) => setEstado(e.message));
  }, []);
  return <Cartao titulo="Confirmação de e-mail"><p role="status">{estado}</p><Link to="/buscar" className="btn btn-primary">Buscar espaços</Link></Cartao>;
}
