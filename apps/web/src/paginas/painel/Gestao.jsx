import { useState } from 'react';
import { useSessao } from '../../sessao.jsx';
import { api, useApi } from '../../api.js';
import { Alerta, Campo, dadosDe, useEnvio } from '../../componentes/Formulario.jsx';
import { Seletor } from '../../componentes/Seletor.jsx';
import { dataCurta } from '../../formatos.js';
import { DocumentosEmpresa } from '../../componentes/Documentos.jsx';

const PERFIS = [{ valor: 'atendente', rotulo: 'Atendente' }, { valor: 'gestor', rotulo: 'Gestor' }];

/** Equipe: membros, convites pendentes e novo convite. O limite do plano e "ao menos um gestor" são checados na API. */
export function Equipe() {
  const { dados, erro: erroLista, recarregar } = useApi('/equipe');
  const { enviando, erro, campos, enviar } = useEnvio();
  const [falha, setFalha] = useState(null);
  const [enviado, setEnviado] = useState(null);

  async function convidar(ev) {
    ev.preventDefault();
    const form = ev.target;
    const r = await enviar(() => api('/equipe/convites', { metodo: 'POST', corpo: dadosDe(form) }));
    if (r) { setEnviado(form.email.value); form.reset(); recarregar(); }
  }
  const agir = (fn) => { setFalha(null); fn().then(recarregar, (e) => setFalha(e.message)); };

  return (
    <>
      
      <Alerta>{erroLista ?? falha}</Alerta>
      <ul className="lista-painel mb-4">
        {dados?.membros.map((m) => (
          <li key={m.id}>
            <div className="flex-grow-1"><div className="fw-semibold text-dark">{m.usuario.nome}</div><div className="apagado small">{m.usuario.email}</div></div>
            <div style={{ width: 160 }}>
              <Seletor value={m.perfil} opcoes={PERFIS} aria-label={`Perfil de ${m.usuario.nome}`}
                onChange={(perfil) => agir(() => api(`/equipe/${m.id}`, { metodo: 'PATCH', corpo: { perfil } }))} />
            </div>
            <button type="button" className="btn btn-sm btn-perigo" onClick={() => agir(() => api(`/equipe/${m.id}`, { metodo: 'DELETE' }))}>Remover</button>
          </li>
        ))}
        {dados?.convites.map((c) => (
          <li key={c.id}>
            <div className="flex-grow-1"><div className="fw-semibold text-dark">{c.dados?.nome ?? c.email}</div><div className="apagado small">{c.email}</div></div>
            <span className="selo selo-aviso">Convite até {dataCurta(c.expira_em)}</span>
          </li>
        ))}
      </ul>

      <form onSubmit={convidar} noValidate className="painel-cartao">
        <h2 className="h6 sobretitulo">Convidar pessoa</h2>
        <div className="row g-2">
          <div className="col-md-4"><Campo rotulo="Nome" nome="nome" erros={campos} required /></div>
          <div className="col-md-4"><Campo rotulo="E-mail" nome="email" type="email" erros={campos} required /></div>
          <div className="col-md-4"><Campo as={Seletor} rotulo="Perfil" nome="perfil" defaultValue="atendente" opcoes={PERFIS} erros={campos} /></div>
        </div>
        <Alerta>{erro}</Alerta>
        {enviado && <p role="status" className="text-success small">Convite enviado para {enviado}. Ele vale 48 horas.</p>}
        <button className="btn btn-primary" disabled={enviando}>Enviar convite</button>
      </form>
    </>
  );
}

/** Encerrar a conta: exige senha e o nome da empresa digitado; a API recusa se houver reserva futura ativa. */
function EncerrarConta({ nome }) {
  const { sair } = useSessao();
  const [aberto, setAberto] = useState(false);
  const { enviando, erro, campos, enviar } = useEnvio();
  async function encerrar(ev) {
    ev.preventDefault();
    if (await enviar(() => api('/empresa', { metodo: 'DELETE', corpo: dadosDe(ev.target) }))) sair();
  }
  return (
    <section className="painel-cartao zona-perigo mt-3" style={{ maxWidth: 760 }}>
      {!aberto ? (
        <div className="d-flex justify-content-between align-items-center gap-3 flex-wrap">
          <div><h2 className="h6 m-0">Encerrar a conta da empresa</h2><p className="small apagado m-0">Apaga a assinatura e todas as cobranças, tira os espaços da vitrine e exclui o acesso da equipe.</p></div>
          <button type="button" className="btn-sair" onClick={() => setAberto(true)}>Encerrar conta</button>
        </div>
      ) : (
        <form onSubmit={encerrar} noValidate>
          <h2 className="h6">Encerrar a conta de {nome}</h2>
          <ul className="small mb-3">
            <li>A assinatura e as cobranças são apagadas; nada mais será cobrado.</li>
            <li>Os espaços saem da vitrine e as contas da equipe são excluídas.</li>
            <li>Reservas futuras precisam ser concluídas ou canceladas antes.</li>
            <li>Não dá para desfazer.</li>
          </ul>
          <div className="row g-2">
            <div className="col-md-6"><Campo rotulo={`Digite "${nome}" para confirmar`} nome="confirmacao" autoComplete="off" erros={campos} /></div>
            <div className="col-md-6"><Campo rotulo="Sua senha" nome="senha" type="password" autoComplete="current-password" erros={campos} /></div>
          </div>
          <Alerta>{erro}</Alerta>
          <div className="d-flex gap-2">
            <button className="btn btn-perigo" disabled={enviando}>Encerrar definitivamente</button>
            <button type="button" className="btn btn-contorno" onClick={() => setAberto(false)}>Voltar</button>
          </div>
        </form>
      )}
    </section>
  );
}

/** Programa Cliente Fiel: desconto automático a partir de N reservas concluídas na empresa. */
function ClienteFiel({ dados, aoSalvar }) {
  const { enviando, erro, campos, enviar } = useEnvio();
  const [salvo, setSalvo] = useState(false);
  async function salvar(ev) {
    ev.preventDefault();
    const f = new FormData(ev.target);
    const corpo = { fidelidade_percentual: Number(f.get('fidelidade_percentual')), fidelidade_minimo: Number(f.get('fidelidade_minimo')) };
    setSalvo(false);
    if (await enviar(() => api('/empresa', { metodo: 'PATCH', corpo }))) { setSalvo(true); aoSalvar(); }
  }
  return (
    <form onSubmit={salvar} noValidate className="painel-cartao mt-3" style={{ maxWidth: 760 }}>
      <h2 className="h6 m-0">Programa Cliente Fiel</h2>
      <p className="small apagado">Quem volta ganha desconto automático em todos os seus espaços. O selo aparece na vitrine e o cliente acompanha o progresso. Use 0% para desligar.</p>
      <div className="row g-2">
        <div className="col-md-6"><Campo rotulo="Desconto (%)" nome="fidelidade_percentual" type="number" min="0" max="30" defaultValue={dados.fidelidade_percentual} erros={campos} /></div>
        <div className="col-md-6"><Campo rotulo="A partir de quantas reservas concluídas" nome="fidelidade_minimo" type="number" min="1" max="20" defaultValue={dados.fidelidade_minimo} erros={campos} /></div>
      </div>
      <Alerta>{erro}</Alerta>
      {salvo && <p role="status" className="text-success small">Programa atualizado.</p>}
      <button className="btn btn-primary" disabled={enviando}>Salvar programa</button>
    </form>
  );
}

/** Dados cadastrais da empresa (o CNPJ não muda). */
export function Empresa() {
  const { dados, recarregar } = useApi('/empresa');
  const { enviando, erro, campos, enviar } = useEnvio();
  const [salvo, setSalvo] = useState(false);
  if (!dados) return <p role="status">Carregando…</p>;

  async function salvar(ev) {
    ev.preventDefault();
    setSalvo(false);
    if (await enviar(() => api('/empresa', { metodo: 'PATCH', corpo: dadosDe(ev.target) }))) { setSalvo(true); recarregar(); }
  }
  return (
    <>
      <p className="apagado mb-3">CNPJ {dados.cnpj} · <span className="selo selo-ok">{dados.status}</span></p>
      <form onSubmit={salvar} noValidate className="painel-cartao" style={{ maxWidth: 760 }}>
        <div className="row g-2">
          <div className="col-md-6"><Campo rotulo="Nome fantasia" nome="nome_fantasia" defaultValue={dados.nome_fantasia} erros={campos} /></div>
          <div className="col-md-6"><Campo rotulo="Razão social" nome="razao_social" defaultValue={dados.razao_social} erros={campos} /></div>
          <div className="col-md-6"><Campo rotulo="E-mail" nome="email" type="email" defaultValue={dados.email} erros={campos} /></div>
          <div className="col-md-6"><Campo rotulo="WhatsApp" nome="whatsapp" type="tel" defaultValue={dados.whatsapp} erros={campos} /></div>
          <div className="col-md-8"><Campo rotulo="Endereço" nome="endereco" defaultValue={dados.endereco} erros={campos} /></div>
          <div className="col-md-4"><Campo rotulo="CEP" nome="cep" inputMode="numeric" defaultValue={dados.cep} erros={campos} /></div>
        </div>
        <Alerta>{erro}</Alerta>
        {salvo && <p role="status" className="text-success small">Dados salvos.</p>}
        <button className="btn btn-primary" disabled={enviando}>Salvar</button>
      </form>
      <ClienteFiel dados={dados} aoSalvar={recarregar} />
      <DocumentosEmpresa />
      <EncerrarConta nome={dados.nome_fantasia} />
    </>
  );
}
