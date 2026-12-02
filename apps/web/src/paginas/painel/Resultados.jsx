import { useState } from 'react';
import { Link } from 'react-router';
import { api, useApi } from '../../api.js';
import { Alerta } from '../../componentes/Formulario.jsx';
import { Documento, cnpj, dataCompleta } from '../../componentes/Documento.jsx';
import { Calendario } from '../../componentes/Seletor.jsx';
import { dinheiro, hojeLocal } from '../../formatos.js';

const TIPO = { receita: 'Receita', comissao: 'Comissão', reembolso: 'Reembolso', taxa_gateway: 'Taxa', mensalidade: 'Mensalidade' };
const dataBr = (d) => new Date(d).toLocaleDateString('pt-BR', { timeZone: 'UTC' });

/** RF15: extrato dos pagamentos on-line da empresa (receita, comissão e reembolsos) e o líquido do período. */
export function Financeiro() {
  const [f, setF] = useState({ de: `${hojeLocal().slice(0, 7)}-01`, ate: hojeLocal(), limite: 50 });
  const { dados, erro } = useApi('/financeiro', f, JSON.stringify(f));
  const empresa = useApi('/empresa').dados;
  if (erro) return <div role="alert" className="alert alert-danger">{erro}</div>;
  return (
    <>
      <div className="row g-2 align-items-end mb-3 nao-imprimir">
        <div className="col-6 col-md-3"><label className="form-label" htmlFor="f-de">De</label><Calendario id="f-de" min="2000-01-01" value={f.de} onChange={(de) => de && setF({ ...f, de })} /></div>
        <div className="col-6 col-md-3"><label className="form-label" htmlFor="f-ate">Até</label><Calendario id="f-ate" min={f.de} value={f.ate} onChange={(ate) => ate && setF({ ...f, ate })} /></div>
      </div>
      <Documento voltar={['/painel/relatorios', 'Relatórios']} titulo="Extrato financeiro" rodape="Pagamentos on-line do período; o saldo pago no local não entra.">
      <dl className="tabela-info mb-3">
        <div><dt>Empresa</dt><dd>{empresa && `${empresa.razao_social} · CNPJ ${cnpj(empresa.cnpj)}`}</dd></div>
        <div><dt>Período</dt><dd className="tabular">{dataCompleta(`${f.de}T12:00:00-03:00`)} a {dataCompleta(`${f.ate}T12:00:00-03:00`)}</dd></div>
      </dl>
      {!dados ? <p role="status">Carregando…</p> : <>
        <div className="row g-3 mb-3">
          {[['Receita', dados.totais.receita], ['Comissão WeLoc', dados.totais.comissao], ['Reembolsos', dados.totais.reembolso], ['Líquido', dados.totais.liquido]].map(([t, v], i) => (
            <div key={t} className="col-6 col-xl-3"><div className={`kpi-cor kpi-cor-${i}`}><div className="kpi-cor-corpo"><div className="small">{t}</div><div className="kpi-valor tabular">{dinheiro(v)}</div></div></div></div>
          ))}
        </div>
        {dados.reembolsos_pendentes.quantidade > 0 && <div className="painel-dica mb-3"><strong>{dados.reembolsos_pendentes.quantidade} reembolso(s) de pagamento no local</strong> para devolver ao cliente: {dinheiro(dados.reembolsos_pendentes.total)}.</div>}
        <section className="painel-cartao p-0">
          {!dados.lancamentos.length ? <p className="apagado small p-3 m-0">Nenhum lançamento no período. Os pagamentos on-line das reservas aparecem aqui.</p> : (
            <div className="table-responsive"><table className="table tabela-painel align-middle mb-0">
              <thead><tr><th>Data</th><th>Tipo</th><th>Descrição</th><th className="text-end">Valor</th></tr></thead>
              <tbody>{dados.lancamentos.map((l) => (
                <tr key={l.id}><td className="tabular">{dataBr(l.competencia)}</td><td>{TIPO[l.tipo]}</td><td className="small">{l.descricao}</td>
                  <td className={`text-end tabular fw-semibold ${l.valor_centavos < 0 ? 'text-danger' : ''}`}>{dinheiro(l.valor_centavos)}</td></tr>
              ))}</tbody>
            </table></div>
          )}
        </section>
      </>}
      </Documento>
    </>
  );
}

function Responder({ a, aoMudar }) {
  const [texto, setTexto] = useState(a.resposta ?? '');
  const [erro, setErro] = useState(null);
  const salvar = (ev) => { ev.preventDefault(); setErro(null); api(`/avaliacoes/${a.id}`, { metodo: 'PATCH', corpo: { resposta: texto.trim() } }).then(aoMudar, (e) => setErro(e.message)); };
  return (
    <form onSubmit={salvar} className="mt-2">
      <Alerta>{erro}</Alerta>
      <textarea className="form-control mb-2" rows="2" maxLength={1000} aria-label="Resposta pública" placeholder="Resposta pública" value={texto} onChange={(e) => setTexto(e.target.value)} />
      <button className="btn btn-sm btn-primary" disabled={texto.trim().length < 2}>{a.resposta ? 'Atualizar resposta' : 'Responder'}</button>
    </form>
  );
}

/** RF16: avaliações dos espaços, com resposta pública da empresa. */
export function Avaliacoes() {
  const { dados, erro, recarregar } = useApi('/avaliacoes', { limite: 50 });
  if (erro) return <div role="alert" className="alert alert-danger">{erro}</div>;
  if (!dados) return <p role="status">Carregando…</p>;
  if (!dados.length) return <div className="estado-vazio">Nenhuma avaliação ainda. Os clientes avaliam depois que a reserva é concluída.</div>;
  const media = dados.reduce((t, a) => t + a.nota, 0) / dados.length;
  return (
    <>
      <p className="apagado">Média de {dados.length === 1 ? '1 avaliação' : `${dados.length} avaliações`}: <strong className="text-dark">{media.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} de 5</strong></p>
      {dados.map((a) => (
        <section key={a.id} className="painel-cartao mb-2">
          <div className="d-flex justify-content-between flex-wrap gap-2">
            <div><span className="text-primary">{'★'.repeat(a.nota)}</span>{'☆'.repeat(5 - a.nota)} <strong>{a.cliente}</strong> · <span className="apagado">{a.espaco.nome}</span></div>
            <span className="small apagado">{new Date(a.criado_em).toLocaleDateString('pt-BR')}</span>
          </div>
          {a.comentario && <p className="mb-0 mt-1">{a.comentario}</p>}
          <Responder a={a} aoMudar={recarregar} />
        </section>
      ))}
    </>
  );
}

const PASSOS = [
  ['documento', 'Enviar os documentos da empresa', '/painel/empresa'],
  ['espaco', 'Cadastrar o primeiro espaço', '/painel/espacos'],
  ['horario', 'Definir os horários de funcionamento', '/painel/espacos'],
  ['tarifa', 'Cadastrar as tarifas', '/painel/espacos'],
  ['foto', 'Enviar ao menos uma foto', '/painel/espacos'],
  ['politica', 'Criar uma política de cancelamento', '/painel/espacos'],
];

/** Checklist do gestor até o primeiro espaço aparecer na vitrine. Some quando tudo está feito. */
export function PrimeirosPassos() {
  const { dados } = useApi('/empresa/primeiros-passos');
  if (!dados || (dados.publicado && PASSOS.every(([k]) => dados[k]))) return null;
  return (
    <section className="painel-cartao mb-3">
      <h2 className="h6">Primeiros passos</h2>
      <ul className="list-unstyled mb-0">
        {PASSOS.map(([k, t, link]) => <li key={k} className="py-1">{dados[k] ? <span className="text-primary" aria-label="feito">✓</span> : <span aria-label="pendente">○</span>} {dados[k] ? t : <Link to={link}>{t}</Link>}</li>)}
      </ul>
      {!dados.publicado && <p className="small apagado mt-2 mb-0">Com espaço, horário, tarifa e foto, o espaço aparece na vitrine.</p>}
    </section>
  );
}
