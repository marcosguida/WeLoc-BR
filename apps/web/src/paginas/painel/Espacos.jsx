import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api, useApi } from '../../api.js';
import { useSessao } from '../../sessao.jsx';
import { Alerta, Campo, useEnvio } from '../../componentes/Formulario.jsx';
import { Seletor } from '../../componentes/Seletor.jsx';
import { AgendaEspaco, FotosEspaco } from './EspacoDetalhes.jsx';

export default function Espacos() {
  const { usuario } = useSessao();
  const { dados, erro } = useApi('/espacos', { limite: 50 });
  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <span className="apagado small">{dados ? `${dados.length} espaço(s)` : ''}</span>
        {usuario.perfil === 'gestor' && <Link to="/painel/espacos/novo" className="btn btn-primary">Novo espaço</Link>}
      </div>
      {erro && <div role="alert" className="alert alert-danger">{erro}</div>}
      {dados?.length === 0 && <div className="estado-vazio">Nenhum espaço ainda. Cadastre o primeiro para aparecer na vitrine.</div>}
      <ul className="lista-painel">
        {dados?.map((e) => (
          <li key={e.id}>
            <div className="flex-grow-1">
              <div className="fw-semibold text-dark">{e.nome} <span className={`selo ${e.ativo ? 'selo-ok' : 'selo-apagado'}`}>{e.ativo ? 'Ativo' : 'Inativo'}</span></div>
              <div className="apagado small">{e.categoria.nome} · {e.regiao} · até {e.capacidade} pessoas</div>
            </div>
            {usuario.perfil === 'gestor' && <Link to={`/painel/espacos/${e.id}`} className="btn btn-sm btn-contorno">Editar</Link>}
          </li>
        ))}
      </ul>
    </>
  );
}

const NUMEROS = ['capacidade', 'duracao_minima', 'intervalo_preparo', 'antecedencia_min', 'antecedencia_max', 'sinal_percentual'];

/** Monta o corpo da API a partir do formulário: números, reais → centavos, listas e caixas de seleção. */
function corpoDe(form) {
  const d = Object.fromEntries(new FormData(form));
  const corpo = { ...d, exige_aprovacao: d.exige_aprovacao === 'on', ativo: d.ativo === 'on' };
  for (const k of NUMEROS) corpo[k] = d[k] === '' ? undefined : Number(d[k]);
  corpo.taxa_limpeza_centavos = Math.round(Number(String(d.taxa_limpeza || 0).replace(',', '.')) * 100);
  delete corpo.taxa_limpeza;
  corpo.comodidades = String(d.comodidades ?? '').split(',').map((c) => c.trim()).filter(Boolean);
  corpo.politica_id = d.politica_id || null;
  for (const k of ['descricao', 'regras']) corpo[k] = d[k]?.trim() || null;
  return corpo;
}

/** Cadastro e edição do espaço (só gestor). Na edição, mostra também horários, tarifas e fotos. */
export function EditarEspaco() {
  const { id } = useParams();
  const novo = id === 'novo';
  const navegar = useNavigate();
  const espaco = useApi(novo ? null : `/espacos/${id}`);
  const categorias = useApi('/publico/categorias').dados ?? [];
  const politicas = useApi('/politicas-cancelamento').dados ?? [];
  const { enviando, erro, campos, enviar } = useEnvio();
  const [salvo, setSalvo] = useState(false);
  const e = espaco.dados ?? {};

  async function salvar(ev) {
    ev.preventDefault();
    setSalvo(false);
    const r = await enviar(() => api(novo ? '/espacos' : `/espacos/${id}`, { metodo: novo ? 'POST' : 'PATCH', corpo: corpoDe(ev.target) }));
    if (r && novo) navegar(`/painel/espacos/${r.data.id}`, { replace: true });
    else if (r) { setSalvo(true); espaco.recarregar(); }
  }
  if (!novo && !espaco.dados) return <p role="status">{espaco.erro ?? 'Carregando…'}</p>;

  return (
    <>
      <Link to="/painel/espacos" className="small">← Espaços</Link>
      <h1 className="h3 mt-2 mb-4">{novo ? 'Novo espaço' : e.nome}</h1>
      <form key={e.id ?? 'novo'} onSubmit={salvar} noValidate className="painel-cartao mb-4">
        <h2 className="h6 sobretitulo">Dados</h2>
        <div className="row g-2">
          <div className="col-md-8"><Campo rotulo="Nome" nome="nome" defaultValue={e.nome} erros={campos} required /></div>
          <div className="col-md-4"><Campo as={Seletor} rotulo="Categoria" nome="categoria_id" defaultValue={e.categoria?.id} erros={campos}
            opcoes={categorias.map((c) => ({ valor: c.id, rotulo: c.nome }))} /></div>
          <div className="col-md-8"><Campo rotulo="Endereço" nome="endereco" defaultValue={e.endereco} erros={campos} required /></div>
          <div className="col-md-4"><Campo rotulo="Bairro ou região" nome="regiao" defaultValue={e.regiao} erros={campos} required /></div>
          <div className="col-12"><Campo as="textarea" rows="3" rotulo="Descrição" nome="descricao" defaultValue={e.descricao ?? ''} erros={campos} /></div>
          <div className="col-12"><Campo rotulo="Comodidades" nome="comodidades" defaultValue={e.comodidades?.join(', ')} ajuda="Separe por vírgula: Vestiário, Estacionamento" erros={campos} /></div>
          <div className="col-12"><Campo as="textarea" rows="3" rotulo="Regras de uso" nome="regras" defaultValue={e.regras ?? ''} erros={campos} /></div>
        </div>
        <h2 className="h6 sobretitulo mt-3">Reserva</h2>
        <div className="row g-2">
          <div className="col-6 col-md-3"><Campo rotulo="Capacidade (pessoas)" nome="capacidade" type="number" min="1" defaultValue={e.capacidade} erros={campos} required /></div>
          <div className="col-6 col-md-3"><Campo rotulo="Duração mínima (min)" nome="duracao_minima" type="number" min="15" step="15" defaultValue={e.duracao_minima ?? 60} erros={campos} /></div>
          <div className="col-6 col-md-3"><Campo rotulo="Preparo entre reservas (min)" nome="intervalo_preparo" type="number" min="0" defaultValue={e.intervalo_preparo ?? 0} erros={campos} /></div>
          <div className="col-6 col-md-3"><Campo rotulo="Sinal (%)" nome="sinal_percentual" type="number" min="0" max="100" defaultValue={e.sinal_percentual ?? 30} erros={campos} /></div>
          <div className="col-6 col-md-3"><Campo rotulo="Antecedência mínima (h)" nome="antecedencia_min" type="number" min="0" defaultValue={e.antecedencia_min ?? 0} erros={campos} /></div>
          <div className="col-6 col-md-3"><Campo rotulo="Reserva até (dias)" nome="antecedencia_max" type="number" min="1" defaultValue={e.antecedencia_max ?? 90} erros={campos} /></div>
          <div className="col-6 col-md-3"><Campo rotulo="Taxa de limpeza (R$)" nome="taxa_limpeza" inputMode="decimal" defaultValue={((e.taxa_limpeza_centavos ?? 0) / 100).toFixed(2).replace('.', ',')} erros={campos} /></div>
          <div className="col-6 col-md-3"><Campo as={Seletor} rotulo="Política de cancelamento" nome="politica_id" defaultValue={e.politica_id ?? ''} erros={campos}
            opcoes={[{ valor: '', rotulo: 'Padrão do WeLoc' }, ...politicas.map((p) => ({ valor: p.id, rotulo: p.nome }))]} /></div>
        </div>
        <div className="form-check form-switch my-2">
          <input className="form-check-input" type="checkbox" role="switch" id="aprov" name="exige_aprovacao" defaultChecked={e.exige_aprovacao} />
          <label className="form-check-label" htmlFor="aprov">Aprovar cada pedido antes de confirmar</label>
        </div>
        <div className="form-check form-switch mb-3">
          <input className="form-check-input" type="checkbox" role="switch" id="ativo" name="ativo" defaultChecked={novo || e.ativo} />
          <label className="form-check-label" htmlFor="ativo">Ativo (aparece na vitrine quando tiver foto, horário e preço)</label>
        </div>
        <Alerta>{erro}</Alerta>
        {salvo && <p role="status" className="text-success small">Alterações salvas.</p>}
        <button className="btn btn-primary" disabled={enviando}>{novo ? 'Cadastrar espaço' : 'Salvar dados'}</button>
      </form>
      {!novo && (
        <>
          <AgendaEspaco espaco={e} aoMudar={espaco.recarregar} />
          <FotosEspaco espaco={e} aoMudar={espaco.recarregar} />
        </>
      )}
    </>
  );
}
