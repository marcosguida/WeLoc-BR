import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { api } from '../api.js';
import { useSessao } from '../sessao.jsx';
import { Alerta, Campo, useEnvio } from '../componentes/Formulario.jsx';

const AVISOS = { cliente: { reserva_aprovada: 'Reserva aprovada', reserva_cancelada: 'Reserva recusada, cancelada ou expirada', pagamento: 'Pagamento', reserva_reagendada: 'Reserva reagendada', lembrete: 'Lembrete na véspera', avaliacao: 'Resposta à minha avaliação' } };

/** Meu perfil: dados, consentimentos e direitos da LGPD (exportar e excluir a conta). */
export default function Perfil() {
  const { usuario, recarregar, sair } = useSessao();
  const { state } = useLocation();
  const navegar = useNavigate();
  const [dados, setDados] = useState(null);
  const [salvo, setSalvo] = useState(false);
  const envio = useEnvio();
  const exclusao = useEnvio();
  useEffect(() => { api('/eu/dados').then((r) => setDados(r.data)).catch(() => {}); }, []);

  async function salvar(ev) {
    ev.preventDefault();
    const f = new FormData(ev.target);
    const avisos = Object.fromEntries(Object.keys(AVISOS[usuario.tipo] ?? {}).map((t) => [t, { sistema: f.get(t) === 'on' }]));
    const corpo = { nome: f.get('nome'), telefone: f.get('telefone'), whatsapp_optin: f.get('whatsapp') === 'on', ...(Object.keys(avisos).length && { preferencias: { avisos } }) };
    setSalvo(false);
    if (await envio.enviar(() => api('/eu', { metodo: 'PATCH', corpo }))) { setSalvo(true); recarregar(); }
  }

  async function exportar() {
    const r = await api('/eu/dados');
    const url = URL.createObjectURL(new Blob([JSON.stringify(r.data, null, 2)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: 'meus-dados-weloc.json' }).click();
    URL.revokeObjectURL(url);
  }

  async function excluir(ev) {
    ev.preventDefault();
    if (!window.confirm('Excluir a conta? Seus dados pessoais serão apagados e isso não pode ser desfeito.')) return;
    const senha = new FormData(ev.target).get('senha');
    if (await exclusao.enviar(() => api('/eu', { metodo: 'DELETE', corpo: { senha } }))) { sair(); navegar('/'); }
  }

  if (!dados) return <p className="container py-5" role="status">Carregando…</p>;
  return (
    <div className="container py-4" style={{ maxWidth: 640 }}>
      <h1 className="h2 mb-3">Meu perfil</h1>
      {state?.boasVindas && <div className="painel-dica mb-3" role="status"><strong>Conta criada.</strong> Enviamos um link para confirmar seu e-mail; ele é exigido para reservar.</div>}
      {!usuario.email_verificado && !state?.boasVindas && <div className="painel-dica mb-3"><strong>Confirme seu e-mail</strong> pelo link que enviamos para reservar.</div>}

      <form onSubmit={salvar} noValidate className="mb-5">
        <Campo rotulo="Nome" nome="nome" defaultValue={dados.nome} erros={envio.campos} required />
        <Campo rotulo="E-mail" nome="email" defaultValue={dados.email} disabled />
        <Campo rotulo="Celular" nome="telefone" type="tel" inputMode="numeric" defaultValue={dados.telefone ?? ''} erros={envio.campos} />
        <div className="form-check mb-3">
          <input className="form-check-input" type="checkbox" id="whats" name="whatsapp" defaultChecked={dados.whatsapp_optin} />
          <label className="form-check-label" htmlFor="whats">Receber avisos pelo WhatsApp</label>
        </div>
        {AVISOS[usuario.tipo] && <fieldset className="mb-3"><legend className="form-label">Avisos no sino</legend>
          {Object.entries(AVISOS[usuario.tipo]).map(([t, rotulo]) => (
            <div className="form-check" key={t}>
              <input className="form-check-input" type="checkbox" id={t} name={t} defaultChecked={dados.preferencias?.avisos?.[t]?.sistema !== false} />
              <label className="form-check-label" htmlFor={t}>{rotulo}</label>
            </div>
          ))}</fieldset>}
        <Alerta>{envio.erro}</Alerta>
        {salvo && <p role="status" className="text-primary">Alterações salvas.</p>}
        <button className="btn btn-primary" disabled={envio.enviando}>Salvar</button>
      </form>

      <section className="border-top pt-4">
        <h2 className="h5">Seus dados (LGPD)</h2>
        <button className="btn btn-contorno mb-4" onClick={exportar}>Baixar meus dados (JSON)</button>
        <form onSubmit={excluir} noValidate>
          <Campo rotulo="Senha para excluir a conta" nome="senha" type="password" autoComplete="current-password" erros={exclusao.campos} required />
          <Alerta>{exclusao.erro}</Alerta>
          <button className="btn btn-perigo">Excluir minha conta</button>
        </form>
      </section>
    </div>
  );
}
