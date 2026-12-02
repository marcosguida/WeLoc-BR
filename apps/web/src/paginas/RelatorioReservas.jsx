import { Fragment, useState } from 'react';
import { useApi } from '../api.js';
import { useSessao } from '../sessao.jsx';
import { Documento, cnpj, dataCompleta } from '../componentes/Documento.jsx';
import { Calendario, Seletor } from '../componentes/Seletor.jsx';
import { SeloStatus } from '../componentes/SeloStatus.jsx';
import { dinheiro, hojeLocal, hora } from '../formatos.js';

const ORIGEM = { vitrine: 'Site', painel: 'Balcão', recorrencia: 'Horário fixo' };
// colunas somadas no subtotal de cada grupo e no total geral
const VALORES = [['total', 'Valor'], ['desconto', 'Desconto'], ['pago', 'Pago on-line'], ['reembolsado', 'Reembolsado']];
const soma = (linhas) => Object.fromEntries(VALORES.map(([k]) => [k, linhas.reduce((t, l) => t + l[k], 0)]));

/**
 * Relatório de reservas do período para imprimir ou salvar em PDF, agrupado com subtotais e total geral.
 * Empresa (/painel/relatorios/reservas): por espaço. Cliente (/minhas-reservas/extrato): por empresa.
 */
export default function RelatorioReservas({ cliente = false }) {
  const { usuario } = useSessao();
  // padrão: o mês inteiro, para incluir as reservas que ainda vão acontecer
  const [ano, mes] = hojeLocal().split('-').map(Number);
  const [f, setF] = useState({ de: `${hojeLocal().slice(0, 7)}-01`, ate: new Date(Date.UTC(ano, mes, 0)).toISOString().slice(0, 10), espaco_id: '' });
  const { dados, erro } = useApi(cliente ? '/eu/extrato' : '/relatorios/reservas', cliente ? { de: f.de, ate: f.ate } : f, JSON.stringify(f));
  const empresa = useApi(cliente ? null : '/empresa').dados;
  const espacos = useApi(cliente ? null : '/espacos', { limite: 50 }).dados ?? [];

  const grupos = Object.entries(Object.groupBy(dados?.itens ?? [], (l) => (cliente ? l.empresa : l.espaco)));
  const geral = soma(dados?.itens ?? []);
  const colunas = cliente ? 8 : 9;

  return (
    <div className={cliente ? 'container py-4' : undefined}>
      <div className="d-flex flex-wrap gap-2 align-items-end mb-3 nao-imprimir">
        <div><label className="form-label" htmlFor="rr-de">De</label><Calendario id="rr-de" min="2000-01-01" value={f.de} onChange={(de) => de && setF({ ...f, de, ate: f.ate < de ? de : f.ate })} /></div>
        <div><label className="form-label" htmlFor="rr-ate">Até</label><Calendario id="rr-ate" min={f.de} value={f.ate} onChange={(ate) => ate && setF({ ...f, ate })} /></div>
        {!cliente && <div><label className="form-label" htmlFor="rr-esp">Espaço</label>
          <Seletor id="rr-esp" value={f.espaco_id} onChange={(espaco_id) => setF({ ...f, espaco_id })} opcoes={[{ valor: '', rotulo: 'Todos os espaços' }, ...espacos.map((e) => ({ valor: e.id, rotulo: e.nome }))]} /></div>}
      </div>
      {erro && <div role="alert" className="alert alert-danger">{erro}</div>}
      <Documento voltar={cliente ? ['/minhas-reservas', 'Minhas reservas'] : ['/painel/relatorios', 'Relatórios']} titulo={cliente ? 'Extrato de reservas' : 'Relatório de reservas'}
        rodape={`${dados?.itens.length ?? 0} reserva(s). Pago on-line inclui sinal e pagamentos integrais; o saldo restante é pago no local.`}>
        <dl className="tabela-info mb-3">
          <div><dt>{cliente ? 'Cliente' : 'Empresa'}</dt><dd>{cliente ? usuario.nome : empresa && `${empresa.razao_social} · CNPJ ${cnpj(empresa.cnpj)}`}</dd></div>
          <div><dt>Período</dt><dd className="tabular">{dataCompleta(`${f.de}T12:00:00-03:00`)} a {dataCompleta(`${f.ate}T12:00:00-03:00`)}</dd></div>
          {!cliente && <div><dt>Espaço</dt><dd>{espacos.find((e) => e.id === f.espaco_id)?.nome ?? 'Todos'}</dd></div>}
        </dl>
        {!dados ? <p role="status">Carregando…</p> : !dados.itens.length ? <p className="apagado">Nenhuma reserva no período.</p> : (
          <div className="table-responsive">
            <table className="table table-sm tabela-relatorio">
              <thead><tr><th>Data</th><th>Horário</th><th>Código</th>{!cliente && <th>Cliente</th>}<th>{cliente ? 'Espaço' : 'Origem'}</th><th>Situação</th>
                {VALORES.map(([k, t]) => <th key={k} className="text-end">{t}</th>)}</tr></thead>
              <tbody>
                {grupos.map(([nome, linhas]) => {
                  const sub = soma(linhas);
                  return (
                    <Fragment key={nome}>
                      <tr className="linha-grupo"><td colSpan={colunas + 1}>{cliente ? 'Empresa' : 'Espaço'}: {nome}</td></tr>
                      {linhas.map((l) => (
                        <tr key={l.codigo}>
                          <td className="tabular">{dataCompleta(l.inicio)}</td><td className="tabular">{hora(l.inicio)}–{hora(l.fim)}</td><td className="tabular">{l.codigo}</td>
                          {!cliente && <td>{l.cliente}</td>}<td>{cliente ? l.espaco : ORIGEM[l.origem]}</td><td><SeloStatus status={l.status} /></td>
                          {VALORES.map(([k]) => <td key={k} className="text-end tabular">{dinheiro(l[k])}</td>)}
                        </tr>
                      ))}
                      <tr className="linha-subtotal"><td colSpan={colunas - 4 + 1}>Total de {nome} ({linhas.length})</td>{VALORES.map(([k]) => <td key={k} className="text-end tabular">{dinheiro(sub[k])}</td>)}</tr>
                    </Fragment>
                  );
                })}
              </tbody>
              <tfoot><tr className="linha-total"><th colSpan={colunas - 4 + 1}>Total geral ({dados.itens.length})</th>{VALORES.map(([k]) => <th key={k} className="text-end tabular">{dinheiro(geral[k])}</th>)}</tr></tfoot>
            </table>
          </div>
        )}
      </Documento>
    </div>
  );
}
