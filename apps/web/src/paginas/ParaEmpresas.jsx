import { useState } from 'react';
import { api } from '../api.js';
import { useSessao } from '../sessao.jsx';
import { Alerta, Campo, dadosDe, useEnvio } from '../componentes/Formulario.jsx';

const VANTAGENS = [
  ['Agenda sem conflito', 'O sistema não deixa dois clientes reservarem o mesmo horário.'],
  ['Sinal garantido', 'O cliente paga o sinal para confirmar; menos falta e menos ligação.'],
  ['14 dias de teste', 'Depois da aprovação, use tudo por 14 dias antes de escolher o plano.'],
];

/** RF01: cadastro da empresa e do gestor principal; a empresa fica pendente até a aprovação. */
export default function ParaEmpresas() {
  const { entrar } = useSessao();
  const [criada, setCriada] = useState(null);
  const { enviando, erro, campos, enviar } = useEnvio();
  const erroResp = Object.fromEntries(Object.entries(campos).filter(([k]) => k === 'responsavel'));

  async function aoEnviar(ev) {
    ev.preventDefault();
    const d = dadosDe(ev.target);
    const responsavel = Object.fromEntries(['nome', 'cpf', 'email', 'telefone', 'senha'].map((k) => [k, d[`r_${k}`] ?? '']));
    const empresa = Object.fromEntries(Object.entries(d).filter(([k]) => !k.startsWith('r_') && k !== 'aceite_termos'));
    const r = await enviar(() => api('/empresas', { metodo: 'POST', corpo: { ...empresa, responsavel, aceite_termos: d.aceite_termos === 'on' } }));
    if (r) { await entrar(r.data.token); setCriada(r.data.empresa); }
  }

  return (
    <>
      <section className="hero py-5"><div className="container">
        <h1 className="display-xl">Seu espaço <em>cheio</em>, sem planilha</h1>
        <p className="fs-5 mb-0">Calendário, reservas, sinal e clientes num só lugar, para quadras, salões e salas de Palmas.</p>
      </div></section>

      <div className="container py-5">
        <div className="row g-4 mb-5">{VANTAGENS.map(([t, d]) => <div key={t} className="col-12 col-md-4"><h2 className="h5">{t}</h2><p className="mb-0">{d}</p></div>)}</div>

        <section className="row" aria-labelledby="t-cad"><div className="col-12 col-lg-8">
          <h2 id="t-cad" className="h3 mb-3">Cadastre sua empresa</h2>
          {criada ? (
            <div className="painel-dica" role="status"><strong>Cadastro enviado.</strong> A {criada.nome_fantasia} está em análise. Você recebe um e-mail quando for aprovada; confirme também seu e-mail pelo link que enviamos.</div>
          ) : (
            <form onSubmit={aoEnviar} noValidate>
              <fieldset className="mb-3"><legend className="sobretitulo mb-3">Empresa</legend>
                <div className="row g-2">
                  <div className="col-md-6"><Campo rotulo="CNPJ" nome="cnpj" placeholder="00.000.000/0000-00" erros={campos} required /></div>
                  <div className="col-md-6"><Campo rotulo="Nome fantasia" nome="nome_fantasia" erros={campos} required /></div>
                  <div className="col-12"><Campo rotulo="Razão social" nome="razao_social" erros={campos} required /></div>
                  <div className="col-md-6"><Campo rotulo="E-mail da empresa" nome="email" type="email" erros={campos} required /></div>
                  <div className="col-md-6"><Campo rotulo="WhatsApp" nome="whatsapp" type="tel" inputMode="numeric" placeholder="(63) 90000-0000" erros={campos} required /></div>
                  <div className="col-md-8"><Campo rotulo="Endereço" nome="endereco" erros={campos} required /></div>
                  <div className="col-md-4"><Campo rotulo="CEP" nome="cep" inputMode="numeric" placeholder="00000-000" erros={campos} required /></div>
                </div>
              </fieldset>
              <fieldset className="mb-3"><legend className="sobretitulo mb-3">Responsável (gestor principal)</legend>
                <div className="row g-2">
                  <div className="col-md-6"><Campo rotulo="Nome completo" nome="r_nome" autoComplete="name" required /></div>
                  <div className="col-md-6"><Campo rotulo="CPF" nome="r_cpf" inputMode="numeric" required /></div>
                  <div className="col-md-6"><Campo rotulo="E-mail de acesso" nome="r_email" type="email" autoComplete="email" required /></div>
                  <div className="col-md-6"><Campo rotulo="Celular" nome="r_telefone" type="tel" inputMode="numeric" required /></div>
                  <div className="col-md-6"><Campo rotulo="Senha" nome="r_senha" type="password" autoComplete="new-password" minLength="8" ajuda="Ao menos 8 caracteres" required /></div>
                </div>
                {erroResp.responsavel && <p className="text-danger small">{erroResp.responsavel[0]}</p>}
              </fieldset>
              <div className="form-check mb-3">
                <input className="form-check-input" type="checkbox" id="termos-emp" name="aceite_termos" />
                <label className="form-check-label" htmlFor="termos-emp">Li e aceito os termos de uso e a política de privacidade</label>
              </div>
              <Alerta>{erro}</Alerta>
              <button className="btn btn-primary" disabled={enviando}>Enviar cadastro</button>
            </form>
          )}
        </div></section>
      </div>
    </>
  );
}
