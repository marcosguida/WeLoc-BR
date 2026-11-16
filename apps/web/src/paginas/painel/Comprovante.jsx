import { useParams } from 'react-router';
import { useApi } from '../../api.js';
import { dinheiro } from '../../formatos.js';
import { Documento, cnpj, dataCompleta as data } from '../../componentes/Documento.jsx';

const SITUACAO = { aberta: 'Em aberto', vencida: 'Vencida', paga: 'Paga', cancelada: 'Cancelada' };

/** Fatura ou comprovante de pagamento de uma mensalidade, pronto para imprimir ou salvar em PDF. */
export default function Comprovante() {
  const { id } = useParams();
  const { dados: f, erro } = useApi(`/assinatura/faturas/${id}`);
  if (!f) return <p role="status">{erro ?? 'Carregando…'}</p>;
  const pago = f.situacao === 'paga';
  return (
    <Documento voltar={['/painel/faturas', 'Faturas']} titulo={pago ? 'Comprovante de pagamento' : 'Fatura'} numero={f.numero}
      rodape={pago ? 'Este comprovante confirma o recebimento da mensalidade acima.' : 'Documento informativo. O pagamento online chega em breve.'}>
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
      </dl>
    </Documento>
  );
}
