import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api, useApi } from '../../api.js';
import { Alerta } from '../../componentes/Formulario.jsx';
import { dinheiro } from '../../formatos.js';

const data = (d) => new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'America/Araguaina' });
const SITUACOES = [['', 'Todas'], ['vencida', 'Vencidas'], ['aberta', 'A vencer'], ['paga', 'Pagas'], ['cancelada', 'Canceladas']];
const SELO = { aberta: ['A vencer', 'selo-aviso'], vencida: ['Vencida', 'selo-erro'], paga: ['Paga', 'selo-ok'], cancelada: ['Cancelada', 'selo-apagado'] };

/** Faturas de todas as empresas, com filtro por situação e baixa manual. */
export default function Financeiro() {
  const [params, setParams] = useSearchParams();
  const situacao = params.get('situacao') ?? '';
  const [pagina, setPagina] = useState(1);
  const lista = useApi('/admin/faturas', { situacao, pagina, limite: 20 }, `${situacao}-${pagina}`);
  const [erro, setErro] = useState(null);
  const total = lista.meta?.total ?? 0;
  const baixa = (id) => { setErro(null); api(`/admin/faturas/${id}`, { metodo: 'PATCH', corpo: { status: 'paga' } }).then(lista.recarregar, (e) => setErro(e.message)); };

  return (
    <>
      <div className="abas-conta mb-3" style={{ gridTemplateColumns: 'repeat(5, 1fr)', maxWidth: 640 }} role="tablist" aria-label="Situação">
        {SITUACOES.map(([s, t]) => (
          <a key={s} href="#" role="tab" aria-selected={situacao === s} className={situacao === s ? 'active' : undefined}
            onClick={(ev) => { ev.preventDefault(); setParams(s ? { situacao: s } : {}); setPagina(1); }}>{t}</a>
        ))}
      </div>
      <Alerta>{lista.erro ?? erro}</Alerta>
      <section className="painel-cartao p-0">
        {lista.dados?.length === 0 ? <div className="estado-vazio m-3">Nenhuma fatura nesta situação.</div> : (
          <div className="table-responsive">
            <table className="table tabela-painel align-middle mb-0">
              <thead><tr><th>Empresa</th><th>Plano</th><th>Vencimento</th><th className="text-end">Valor</th><th>Situação</th><th /></tr></thead>
              <tbody>
                {lista.dados?.map((f) => (
                  <tr key={f.id}>
                    <td><Link to={`/admin/empresas/${f.empresa.id}`} className="fw-semibold">{f.empresa.nome_fantasia}</Link></td>
                    <td>{f.plano_nome}</td>
                    <td className="tabular">{data(f.vencimento)}{f.pago_em && <div className="small apagado">pago {data(f.pago_em)}</div>}</td>
                    <td className="text-end tabular fw-semibold">{dinheiro(f.valor_centavos)}</td>
                    <td><span className={`selo ${SELO[f.situacao][1]}`}>{SELO[f.situacao][0]}</span></td>
                    <td className="text-end">{['aberta', 'vencida'].includes(f.situacao) && <button type="button" className="btn btn-sm btn-contorno" onClick={() => baixa(f.id)}>Registrar pagamento</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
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
