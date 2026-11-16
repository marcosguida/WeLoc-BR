import { useState } from 'react';
import { api, useApi } from '../../api.js';
import { Alerta } from '../../componentes/Formulario.jsx';
import { AreaAdmin, Icone } from '../../componentes/AreaAdmin.jsx';
import { Seletor } from '../../componentes/Seletor.jsx';
import { dataCurta, dinheiro } from '../../formatos.js';

const FILTROS = [['pendente', 'Pendentes'], ['aprovada', 'Aprovadas'], ['suspensa', 'Suspensas'], ['', 'Todas']];
const SELO = { pendente: 'selo-aviso', aprovada: 'selo-ok', suspensa: 'selo-erro' };
const cnpj = (c) => c.replace(/^(\w{2})(\w{3})(\w{3})(\w{4})(\w{2})$/, '$1.$2.$3/$4-$5');

/** Administração geral: aprovar empresas (escolhendo o plano na primeira vez), suspender e reativar. */
export const AreaAdministracao = () => (
  <AreaAdmin subtitulo="Administração geral" notificacoes="/admin/notificacoes" menu={[
    { grupo: 'Plataforma', itens: [['/admin', 'Visão geral', 'painel', true], ['/admin/financeiro', 'Financeiro', 'financeiro'], ['/admin/comportamento', 'Comportamento', 'cliente']] },
    { grupo: 'Cadastros', itens: [['/admin/empresas', 'Empresas', 'empresa'], ['/admin/clientes', 'Pessoas físicas', 'cliente'], ['/admin/documentos', 'Documentos', 'documento']] },
  ]} />
);

export default function Admin() {
  const [status, setStatus] = useState('pendente');
  const [pagina, setPagina] = useState(1);
  const lista = useApi('/admin/empresas', { status, pagina, limite: 20 }, `${status}-${pagina}`);
  const planos = useApi('/admin/planos').dados ?? [];
  const contagem = Object.fromEntries(FILTROS.map(([s]) => [s, useApi('/admin/empresas', { status: s, limite: 1 }, `${s}-${lista.dados?.map((x) => x.status).join()}`).meta?.total])); // eslint-disable-line react-hooks/rules-of-hooks
  const [plano, setPlano] = useState({});
  const [erro, setErro] = useState(null);
  const total = lista.meta?.total ?? 0;

  async function darBaixa(id) {
    setErro(null);
    try { await api(`/admin/faturas/${id}`, { metodo: 'PATCH', corpo: { status: 'paga' } }); lista.recarregar(); } catch (x) { setErro(x.message); }
  }

  async function mudar(e, corpo) {
    setErro(null);
    try { await api(`/admin/empresas/${e.id}`, { metodo: 'PATCH', corpo }); lista.recarregar(); } catch (x) { setErro(x.message); }
  }

  return (
    <>
      <div className="row g-3 mb-4">
        {FILTROS.slice(0, 3).map(([s, t], i) => (
          <div key={s} className="col-12 col-md-4"><div className={`kpi-cor kpi-cor-${[2, 0, 1][i]}`}><span className="kpi-cor-icone"><Icone nome="empresa" tamanho={22} /></span>
            <div className="kpi-cor-corpo"><div className="small">Empresas {t.toLowerCase()}</div><div className="kpi-valor tabular">{contagem[s] ?? '–'}</div></div></div></div>
        ))}
      </div>
      <div className="abas-conta mb-3" style={{ gridTemplateColumns: 'repeat(4, 1fr)', maxWidth: 520 }} role="tablist" aria-label="Situação">
        {FILTROS.map(([s, t]) => (
          <a key={s} href="#" role="tab" aria-selected={status === s} className={status === s ? 'active' : undefined}
            onClick={(ev) => { ev.preventDefault(); setStatus(s); setPagina(1); }}>{t}</a>
        ))}
      </div>
      <Alerta>{lista.erro ?? erro}</Alerta>
      {lista.dados?.length === 0 && <div className="estado-vazio">Nenhuma empresa nesta situação.</div>}
      <ul className="lista-painel">
        {lista.dados?.map((e) => (
          <li key={e.id}>
            <div className="flex-grow-1">
              <div className="fw-semibold text-dark">{e.nome_fantasia} <span className={`selo ${SELO[e.status]}`}>{e.status}</span></div>
              <div className="apagado small">{e.razao_social} · CNPJ {cnpj(e.cnpj)} · cadastro em {dataCurta(e.criado_em)}</div>
              {e.assinatura && <div className="apagado small">Plano {e.assinatura.plano.nome} · {e.assinatura.status.replace('_', ' ')}
                {e.assinatura.teste_ate && ` até ${dataCurta(e.assinatura.teste_ate)}`}</div>}
              {e.assinatura?.faturas[0] && <div className="small">Fatura em aberto: <strong className="tabular">{dinheiro(e.assinatura.faturas[0].valor_centavos)}</strong>, vence {dataCurta(e.assinatura.faturas[0].vencimento)}
                {' '}<button type="button" className="btn btn-link btn-sm p-0 align-baseline" onClick={() => darBaixa(e.assinatura.faturas[0].id)}>registrar pagamento</button></div>}
            </div>
            {e.status !== 'aprovada' && !e.assinatura && (
              <div style={{ width: 220 }}>
                <Seletor value={plano[e.id] ?? ''} onChange={(v) => setPlano({ ...plano, [e.id]: v })} placeholder="Escolha o plano" aria-label={`Plano de ${e.nome_fantasia}`}
                  opcoes={planos.map((p) => ({ valor: p.id, rotulo: `${p.nome} · ${dinheiro(p.preco_mensal_centavos)}/mês` }))} />
              </div>
            )}
            {e.status !== 'aprovada' && (
              <button type="button" className="btn btn-sm btn-primary" disabled={!e.assinatura && !plano[e.id]}
                onClick={() => mudar(e, { status: 'aprovada', ...(!e.assinatura && { plano_id: plano[e.id] }) })}>{e.assinatura ? 'Reativar' : 'Aprovar'}</button>
            )}
            {e.status === 'aprovada' && e.assinatura && (
              <div className="d-flex gap-2 align-items-center">
                <div style={{ width: 200 }}>
                  <Seletor value={plano[e.id] ?? ''} onChange={(v) => setPlano({ ...plano, [e.id]: v })} placeholder="Trocar plano" aria-label={`Trocar plano de ${e.nome_fantasia}`}
                    opcoes={planos.filter((p) => p.nome !== e.assinatura.plano.nome).map((p) => ({ valor: p.id, rotulo: `${p.nome} · ${dinheiro(p.preco_mensal_centavos)}` }))} />
                </div>
                <button type="button" className="btn btn-sm btn-contorno" disabled={!plano[e.id]} onClick={() => mudar(e, { status: 'aprovada', plano_id: plano[e.id] })}>Trocar</button>
              </div>
            )}
            {e.status === 'aprovada' && <button type="button" className="btn btn-sm btn-perigo" onClick={() => mudar(e, { status: 'suspensa' })}>Suspender</button>}
          </li>
        ))}
      </ul>
      {total > 20 && (
        <nav className="d-flex gap-2 justify-content-center mt-3" aria-label="Páginas">
          <button type="button" className="btn btn-sm btn-contorno" disabled={pagina === 1} onClick={() => setPagina(pagina - 1)}>Anterior</button>
          <span className="align-self-center small apagado">Página {pagina} de {Math.ceil(total / 20)}</span>
          <button type="button" className="btn btn-sm btn-contorno" disabled={pagina * 20 >= total} onClick={() => setPagina(pagina + 1)}>Próxima</button>
        </nav>
      )}
    </>
  );
}
