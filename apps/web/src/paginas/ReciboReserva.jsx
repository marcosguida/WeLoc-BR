import { useParams } from 'react-router';
import { useApi } from '../api.js';
import { dinheiro, hora } from '../formatos.js';
import { Documento, cnpj, dataCompleta } from '../componentes/Documento.jsx';
import { SeloStatus } from '../componentes/SeloStatus.jsx';

const PAGAMENTO = { sinal: 'Sinal', integral: 'Pagamento integral', restante: 'Restante' };
const METODO = { pix: 'Pix', boleto: 'Boleto', cartao: 'Cartão', local: 'no local' };

/** Recibo da reserva para o cliente (/minhas-reservas/:codigo/recibo) e para a empresa (/painel/reservas/:id/recibo). */
export default function ReciboReserva() {
  const { codigo, id } = useParams();
  const { dados: r, erro } = useApi(codigo ? `/eu/reservas/${codigo}` : `/reservas/${id}`);
  if (!r) return <p className="container py-5" role="status">{erro ?? 'Carregando…'}</p>;
  const pago = r.pagamentos.filter((p) => ['aprovado', 'estornado'].includes(p.status)).reduce((t, p) => t + p.valor_centavos, 0);
  const emp = r.espaco.empresa;
  const reembolsos = r.pagamentos.flatMap((p) => p.reembolsos ?? []);
  const devolvido = reembolsos.reduce((t, x) => t + x.valor_centavos, 0);
  const cancelada = r.status === 'cancelada';
  return (
    <div className={codigo ? 'container py-4' : undefined}>
      <Documento voltar={codigo ? [`/minhas-reservas/${codigo}`, 'Reserva'] : ['/painel/reservas', 'Reservas']}
        titulo={cancelada ? 'Comprovante de cancelamento' : pago ? 'Recibo de pagamento' : 'Comprovante de reserva'} numero={r.codigo}
        rodape={cancelada ? `Reserva cancelada.${devolvido ? ` Reembolso de ${dinheiro(devolvido)}.` : ' Sem valor a devolver.'}`
          : pago ? `Recebemos ${dinheiro(pago)} referente à reserva acima.` : 'Comprovante dos dados da reserva; o pagamento ainda não foi registrado.'}>
        <div className="row mb-4">
          <section className="col-6">
            <div className="sobretitulo">Empresa</div>
            <div className="fw-bold text-dark">{emp.razao_social}</div>
            <div className="small">{emp.nome_fantasia} · CNPJ {cnpj(emp.cnpj)}</div>
          </section>
          <section className="col-6">
            <div className="sobretitulo">Cliente</div>
            <div className="fw-bold text-dark">{r.cliente.nome}</div>
            <div className="small">{r.cliente.email}</div>
          </section>
        </div>
        <table className="table">
          <thead><tr><th>Descrição</th><th>Quando</th><th className="text-end">Valor</th></tr></thead>
          <tbody>
            <tr>
              <td>{r.espaco.nome}<div className="small apagado">{r.espaco.endereco} · {r.convidados} convidado(s)</div></td>
              <td className="tabular">{dataCompleta(r.inicio)}, {hora(r.inicio)}–{hora(r.fim)}</td>
              <td className="text-end tabular">{dinheiro(r.valor_total_centavos + r.desconto_centavos)}</td>
            </tr>
            {r.desconto_centavos > 0 && <tr><td colSpan="2">Desconto Cliente Fiel</td><td className="text-end tabular">−{dinheiro(r.desconto_centavos)}</td></tr>}
            {r.pagamentos.filter((p) => ['aprovado', 'estornado'].includes(p.status)).map((p, i) => (
              <tr key={i}><td colSpan="2">{PAGAMENTO[p.tipo]} {METODO[p.metodo]} em {dataCompleta(p.pago_em)}</td><td className="text-end tabular">−{dinheiro(p.valor_centavos)}</td></tr>
            ))}
            {reembolsos.map((x, i) => (
              <tr key={`r${i}`}><td colSpan="2">Reembolso de {x.percentual}% ({x.status === 'processado' ? `devolvido em ${dataCompleta(x.processado_em)}` : 'a devolver pela empresa'})</td><td className="text-end tabular">+{dinheiro(x.valor_centavos)}</td></tr>
            ))}
          </tbody>
          <tfoot>
            <tr><th colSpan="2">Total da reserva</th><th className="text-end tabular">{dinheiro(r.valor_total_centavos)}</th></tr>
            {cancelada ? <tr><th colSpan="2">Total reembolsado</th><th className="text-end tabular">{dinheiro(devolvido)}</th></tr>
              : <tr><th colSpan="2">Saldo a pagar</th><th className="text-end tabular">{dinheiro(r.valor_total_centavos - pago)}</th></tr>}
          </tfoot>
        </table>
        <dl className="tabela-info">
          <div><dt>Situação</dt><dd><SeloStatus status={r.status} /></dd></div>
          <div><dt>Sinal exigido</dt><dd className="tabular">{dinheiro(r.valor_sinal_centavos)}</dd></div>
          <div><dt>Reservado em</dt><dd className="tabular">{dataCompleta(r.criado_em)}</dd></div>
        </dl>
      </Documento>
    </div>
  );
}
