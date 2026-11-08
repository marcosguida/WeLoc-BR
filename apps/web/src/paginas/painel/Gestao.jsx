import { useState } from 'react';
import { api, useApi } from '../../api.js';
import { Alerta, Campo, dadosDe, useEnvio } from '../../componentes/Formulario.jsx';
import { Seletor } from '../../componentes/Seletor.jsx';
import { dataCurta } from '../../formatos.js';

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
      <h1 className="h3 mb-4">Equipe</h1>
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
      <h1 className="h3 mb-1">Empresa</h1>
      <p className="apagado mb-4">CNPJ {dados.cnpj} · <span className="selo selo-ok">{dados.status}</span></p>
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
    </>
  );
}
