import { useState } from 'react';
import { api } from '../api.js';
import { useSessao } from '../sessao.jsx';
import { Alerta, Campo, dadosDe, useEnvio } from '../componentes/Formulario.jsx';

const VANTAGENS = [
  ['Agenda sem conflito', 'O sistema não deixa dois clientes reservarem o mesmo horário.'],
  ['Sinal garantido', 'O cliente paga o sinal para confirmar; menos falta e menos ligação.'],
  ['Clientes na vitrine', 'Seus espaços aparecem na busca de Palmas com fotos, mapa e horários livres.'],
];

const ETAPAS = [
  ['Envie a solicitação', 'Preencha os dados da empresa e do responsável. Leva poucos minutos.'],
  ['Conversa com a equipe', 'Nossa equipe comercial liga ou chama no WhatsApp para entender seus espaços e apresentar o plano.'],
  ['Aprovação e início', 'Com o plano definido, a empresa é aprovada e você já cadastra espaços, horários e equipe.'],
];

// número com DDI e DDD, só dígitos (ex.: 5563999999999); sem ele o botão não aparece
const WHATSAPP = import.meta.env.VITE_WHATSAPP_COMERCIAL;
const linkWhats = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent('Olá! Tenho espaços para alugar em Palmas e quero conhecer o WeLoc BR.')}`;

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
      <section className="hero-dividido">
        <div className="container py-5">
          <div className="row align-items-center g-5">
            <div className="col-lg-5">
              <p className="sobretitulo mb-2">Para empresas</p>
              <h1 className="display-xl mb-3">Seu espaço <em>cheio</em>, sem planilha</h1>
              <p className="fs-5 mb-4">Calendário, reservas, sinal e clientes num só lugar, para quadras, salões e salas de Palmas.</p>
              <div className="d-flex flex-wrap gap-2">
                <a href="#solicitar" className="btn btn-primary btn-pilula">Falar com a equipe comercial →</a>
                <a href="mailto:contato@weloc.com.br?subject=WeLoc%20para%20empresas" className="btn btn-contorno btn-pilula">contato@weloc.com.br</a>
              </div>
            </div>
            <div className="col-lg-7">
              <div className="foto-destaque">
                <img src="/fotos/salao.jpg" alt="Salão de eventos com mesas redondas preparadas para uma festa" />
                <div className="mock-aviso" aria-hidden="true"><span className="mock-check">+</span><div><strong>Nova reserva</strong><small className="d-block apagado">Salão de festas · sábado, 19:00</small></div></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="container py-5">
        <div className="row g-4 mb-5">{VANTAGENS.map(([t, d]) => <div key={t} className="col-12 col-md-4"><h2 className="h5">{t}</h2><p className="mb-0">{d}</p></div>)}</div>

        <section className="secao-menta p-4 p-md-5 mb-5" aria-labelledby="t-como">
          <div className="row g-4 align-items-center">
            <div className="col-lg-4">
              <h2 id="t-como" className="h3">Plano sob medida</h2>
              <p className="mb-0">O valor depende de quantos espaços e pessoas da equipe sua empresa usa. Por isso a contratação é feita direto com a nossa equipe, sem preço de prateleira.</p>
            </div>
            <ol className="col-lg-8 pipeline">
              {ETAPAS.map(([t, d], i) => (
                <li key={t}>
                  <span className="marco" aria-hidden="true">{i + 1}</span>
                  <div className="sobretitulo mt-3">Etapa {i + 1}</div><h3 className="h6 mt-1">{t}</h3><p className="small mb-0">{d}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="solicitar" className="row g-4" aria-labelledby="t-cad"><div className="col-12 col-lg-8">
          <h2 id="t-cad" className="h3 mb-1">Solicite o contato da equipe comercial</h2>
          <p className="apagado mb-4">Respondemos em até 1 dia útil, pelo e-mail ou WhatsApp informados.</p>
          {criada ? (
            <div className="painel-dica" role="status"><strong>Solicitação enviada.</strong> Nossa equipe comercial vai entrar em contato com a {criada.nome_fantasia} para apresentar o plano. Enquanto isso, confirme seu e-mail pelo link que enviamos.</div>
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
                <label className="form-check-label" htmlFor="termos-emp">Li e aceito os <a href="/termos" target="_blank" rel="noopener">termos de uso</a> e a <a href="/privacidade" target="_blank" rel="noopener">política de privacidade</a></label>
              </div>
              <Alerta>{erro}</Alerta>
              <button className="btn btn-primary" disabled={enviando}>Solicitar contato</button>
            </form>
          )}
        </div>
        <aside className="col-12 col-lg-4"><div className="border rounded-4 p-4 cartao-reserva">
          <h2 className="h5">Prefere falar agora?</h2>
          <p className="small">Escreva para a equipe comercial e conte quantos espaços você tem.</p>
          {WHATSAPP && <a href={linkWhats} target="_blank" rel="noopener noreferrer" className="btn btn-whats w-100 mb-2">Conversar no WhatsApp</a>}
          <a href="mailto:contato@weloc.com.br?subject=WeLoc%20para%20empresas" className="btn btn-contorno w-100">contato@weloc.com.br</a>
        </div></aside></section>
      </div>
    </>
  );
}
