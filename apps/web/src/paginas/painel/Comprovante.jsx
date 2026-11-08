import { Link, useParams } from 'react-router';
import { useApi } from '../../api.js';
import { dinheiro } from '../../formatos.js';

const data = (d) => new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Araguaina' });
const cnpj = (c) => c.replace(/^(\w{2})(\w{3})(\w{3})(\w{4})(\w{2})$/, '$1.$2.$3/$4-$5');
const SITUACAO = { aberta: 'Em aberto', vencida: 'Vencida', paga: 'Paga', cancelada: 'Cancelada' };

/** Fatura ou comprovante de pagamento de uma mensalidade, pronto para imprimir ou salvar em PDF. */
export default function Comprovante() {
  const { id } = useParams();
  const { dados: f, erro } = useApi(`/assinatura/faturas/${id}`);
  if (!f) return <p role="status">{erro ?? 'Carregando…'}</p>;
  const pago = f.situacao === 'paga';
  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3 nao-imprimir">
        <Link to="/painel/faturas" className="small">← Faturas</Link>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>Imprimir ou salvar PDF</button>
      </div>
      <article className="documento">
        <header className="d-flex justify-content-between align-items-start mb-4">
          <div><div className="logo">We<span>Loc</span> BR</div><div className="small apagado">Plataforma de reserva de espaços · Palmas-TO</div></div>
          <div className="text-end"><div className="h5 m-0">{pago ? 'Comprovante de pagamento' : 'Fatura'}</div><div className="small apagado">Nº {f.numero}</div></div>
        </header>
        <section className="mb-4">
          <div className="sobretitulo">Cliente</div>
          <div className="fw-bold text-dark">{f.empresa.razao_social}</div>
          <div className="small">{f.empresa.nome_fantasia} · CNPJ {cnpj(f.empresa.cnpj)}</div>
          <div className="small">{f.empresa.endereco} · CEP {f.empresa.cep.replace(/(\d{5})(\d{3})/, '$1-$2')}</div>
        </section>
        <table className="table">
          <thead><tr><th>Descrição</th><th>Período</th><th className="text-end">Valor</th></tr></thead>
          <tbody><tr><td>Assinatura WeLoc BR · plano {f.plano_nome}</td><td className="tabular">{data(f.vencimento)} a {data(f.periodo_fim)}</td><td className="text-end tabular">{dinheiro(f.valor_centavos)}</td></tr></tbody>
          <tfoot><tr><th colSpan="2">Total</th><th className="text-end tabular">{dinheiro(f.valor_centavos)}</th></tr></tfoot>
        </table>
        <dl className="tabela-info">
          <div><dt>Situação</dt><dd>{SITUACAO[f.situacao]}</dd></div>
          <div><dt>Vencimento</dt><dd className="tabular">{data(f.vencimento)}</dd></div>
          {pago && <div><dt>Pago em</dt><dd className="tabular">{data(f.pago_em)}</dd></div>}
          <div><dt>Emitido em</dt><dd className="tabular">{data(new Date())}</dd></div>
        </dl>
        <p className="small apagado mt-4 mb-0">{pago ? 'Este comprovante confirma o recebimento da mensalidade acima.' : 'Documento informativo. O pagamento online chega em breve.'} Não é nota fiscal.</p>
      </article>
    </>
  );
}
