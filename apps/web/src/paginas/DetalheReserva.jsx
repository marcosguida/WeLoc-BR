import { useEffect, useState } from 'react';
import { Trilha } from '../componentes/Navegacao.jsx';
import { Link, useLocation, useParams } from 'react-router';
import { api, token, urlApi } from '../api.js';
import { SeloStatus } from '../componentes/SeloStatus.jsx';
import { Avaliar, Cancelar, Pagar, Reagendar } from '../componentes/AcoesReserva.jsx';
import { dataCurta, dataHora, dinheiro, hora } from '../formatos.js';

const Linha = ({ rotulo, children }) => <div className="d-flex justify-content-between py-2 border-bottom"><span>{rotulo}</span><span className="tabular fw-bold text-dark">{children}</span></div>;

/** O .ics exige o token, então é baixado por fetch em vez de link direto. */
async function baixarIcs(codigo) {
  const res = await fetch(urlApi(`/eu/reservas/${codigo}/agenda.ics`), { headers: { authorization: `Bearer ${token.ler()}` } });
  const url = URL.createObjectURL(await res.blob());
  Object.assign(document.createElement('a'), { href: url, download: `reserva-${codigo}.ics` }).click();
  URL.revokeObjectURL(url);
}

/** RF11: detalhe da reserva e comprovante para imprimir. */
export default function DetalheReserva() {
  const { codigo } = useParams();
  const { state } = useLocation();
  const [r, setR] = useState(null);
  const [erro, setErro] = useState(null);
  const [versao, setVersao] = useState(0);
  const recarregar = () => setVersao((v) => v + 1);
  useEffect(() => { api(`/eu/reservas/${codigo}`).then((x) => setR(x.data)).catch((e) => setErro(e.message)); }, [codigo, versao]);

  if (erro) return <div className="container py-5"><div className="estado-vazio">{erro}</div></div>;
  if (!r) return <p className="container py-5" role="status">Carregando…</p>;
  const desfeita = ['cancelada', 'expirada'].includes(r.status); // não há saldo a pagar nem compromisso na agenda

  return (
    <div className="container py-4" style={{ maxWidth: 760 }}>
      {state?.nova && ['pre_reserva', 'aguardando_aprovacao'].includes(r.status) && <div className="painel-dica mb-4" role="status">
        <strong>{r.status === 'aguardando_aprovacao' ? 'Pedido enviado' : 'Horário guardado'}</strong>{' '}
        {r.status === 'aguardando_aprovacao' ? 'A empresa responde em até 24 h; você recebe um aviso no sino.' : `até ${hora(r.expira_em)}. Pague abaixo para confirmar.`}
      </div>}
      <Trilha itens={[['Minhas reservas', '/minhas-reservas'], [`Reserva ${r.codigo}`]]} />
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mt-2">
        <div><div className="sobretitulo">Reserva {r.codigo}</div><h1 className="h2 mb-1">{r.espaco.nome}</h1><p className="apagado">{r.espaco.endereco}</p></div>
        <SeloStatus status={r.status} />
      </div>

      <section className="mb-4">
        <Linha rotulo="Data">{dataCurta(r.inicio)}</Linha>
        <Linha rotulo="Horário">{hora(r.inicio)}–{hora(r.fim)}</Linha>
        <Linha rotulo="Convidados">{r.convidados}</Linha>
        {r.desconto_centavos > 0 && <Linha rotulo="Desconto Cliente Fiel">−{dinheiro(r.desconto_centavos)}</Linha>}
        <Linha rotulo="Valor total">{dinheiro(r.valor_total_centavos)}</Linha>
        <Linha rotulo={r.valor_sinal_centavos < r.valor_total_centavos ? 'Sinal (pago on-line)' : 'Pago on-line'}>{dinheiro(r.valor_sinal_centavos)}</Linha>
        {!desfeita && <Linha rotulo="Saldo no local">{dinheiro(r.saldo_centavos)}</Linha>}
        {r.expira_em && ['pre_reserva', 'aguardando_aprovacao'].includes(r.status) && <Linha rotulo="Válida até">{dataHora(r.expira_em)}</Linha>}
      </section>

      {r.status === 'pre_reserva' && <Pagar codigo={r.codigo} aoMudar={recarregar} />}

      {r.pagamentos.length > 0 && <section className="mb-4"><h2 className="h5">Pagamentos</h2>
        {r.pagamentos.map((p, i) => <Linha key={i} rotulo={`${p.tipo} · ${p.metodo} · ${p.status}`}>{dinheiro(p.valor_centavos)}</Linha>)}
        {r.pagamentos.flatMap((p) => p.reembolsos).map((x, i) => <Linha key={`r${i}`} rotulo={`Reembolso · ${x.status}`}>−{dinheiro(x.valor_centavos)}</Linha>)}</section>}

      {r.status === 'concluida' && <Avaliar codigo={r.codigo} avaliacao={r.avaliacao} aoMudar={recarregar} />}

      {r.observacoes && <p><strong>Observações:</strong> {r.observacoes}</p>}
      {r.politica_cancelamento && <details className="linha-acordeao mb-3"><summary>Política de cancelamento desta reserva</summary>
        <ul>{r.politica_cancelamento.faixas.map((f) => <li key={f.dias_antecedencia}>Até {f.dias_antecedencia} dia(s) antes: {f.percentual_reembolso}%</li>)}</ul></details>}

      <div className="d-flex flex-wrap gap-2 d-print-none">
        {!desfeita && <button className="btn btn-contorno" onClick={() => baixarIcs(r.codigo)}>Adicionar à agenda (.ics)</button>}
        <Link className="btn btn-contorno" to={`/minhas-reservas/${r.codigo}/recibo`}>Recibo em PDF</Link>
        {r.status === 'confirmada' && <Reagendar codigo={r.codigo} aoMudar={recarregar} />}
        {['pre_reserva', 'aguardando_aprovacao', 'confirmada'].includes(r.status) && new Date(r.inicio) > new Date() && <Cancelar codigo={r.codigo} aoMudar={recarregar} />}
        {r.espaco.empresa.whatsapp && <a className="btn btn-contorno" href={`https://wa.me/${r.espaco.empresa.whatsapp.length <= 11 ? '55' : ''}${r.espaco.empresa.whatsapp}`} target="_blank" rel="noreferrer">Falar com {r.espaco.empresa.nome_fantasia}</a>}
      </div>
    </div>
  );
}
