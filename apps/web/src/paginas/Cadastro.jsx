import { useNavigate } from 'react-router';
import { api } from '../api.js';
import { useSessao } from '../sessao.jsx';
import { Alerta, Campo, dadosDe, useEnvio } from '../componentes/Formulario.jsx';
import { Cartao } from './Conta.jsx';
import { DataNascimento } from '../componentes/Seletor.jsx';

/** RF04/RN10: cadastro de cliente pessoa física. Termos e WhatsApp são caixas separadas e desmarcadas (LGPD). */
export default function Cadastro() {
  const navegar = useNavigate();
  const { entrar } = useSessao();
  const { enviando, erro, campos, enviar } = useEnvio();

  async function aoEnviar(ev) {
    ev.preventDefault();
    const { aceite_termos, whatsapp_optin, ...d } = dadosDe(ev.target);
    const corpo = { ...d, aceite_termos: aceite_termos === 'on', whatsapp_optin: whatsapp_optin === 'on' };
    const r = await enviar(() => api('/auth/cadastro', { metodo: 'POST', corpo }));
    if (r) { await entrar(r.data.token); navegar('/perfil', { state: { boasVindas: true } }); }
  }

  return (
    <Cartao titulo="Crie sua conta" subtitulo="Leva menos de um minuto." abas>
      <form onSubmit={aoEnviar} noValidate>
        <Campo rotulo="Nome completo" nome="nome" autoComplete="name" erros={campos} required />
        <div className="row g-2">
          <div className="col-sm-6"><Campo rotulo="CPF" nome="cpf" inputMode="numeric" placeholder="000.000.000-00" erros={campos} required /></div>
          <div className="col-sm-6"><Campo as={DataNascimento} rotulo="Nascimento" nome="data_nascimento" ajuda="18 anos ou mais" erros={campos} /></div>
          <div className="col-sm-6"><Campo rotulo="E-mail" nome="email" type="email" autoComplete="email" erros={campos} required /></div>
          <div className="col-sm-6"><Campo rotulo="Celular" nome="telefone" type="tel" inputMode="numeric" placeholder="(63) 90000-0000" autoComplete="tel" erros={campos} required /></div>
        </div>
        <Campo rotulo="Senha" nome="senha" type="password" autoComplete="new-password" minLength="8" ajuda="Ao menos 8 caracteres" erros={campos} required />
        <div className="form-check mb-2">
          <input className={`form-check-input${campos.aceite_termos ? ' is-invalid' : ''}`} type="checkbox" id="termos" name="aceite_termos" />
          <label className="form-check-label" htmlFor="termos">Li e aceito os <a href="/termos" target="_blank" rel="noopener">termos de uso</a> e a <a href="/privacidade" target="_blank" rel="noopener">política de privacidade</a></label>
          {campos.aceite_termos && <div className="invalid-feedback">{campos.aceite_termos[0]}</div>}
        </div>
        <div className="form-check mb-3">
          <input className="form-check-input" type="checkbox" id="whats" name="whatsapp_optin" />
          <label className="form-check-label" htmlFor="whats">Quero receber avisos das reservas pelo WhatsApp (opcional). Você pode desativar quando quiser.</label>
        </div>
        <Alerta>{erro}</Alerta>
        <button className="btn btn-primary w-100" disabled={enviando}>Criar conta</button>
      </form>
    </Cartao>
  );
}
