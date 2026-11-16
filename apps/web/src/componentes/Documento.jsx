import { Link } from 'react-router';

export const dataCompleta = (d) => new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Araguaina' });
export const cnpj = (c) => c.replace(/^(\w{2})(\w{3})(\w{3})(\w{4})(\w{2})$/, '$1.$2.$3/$4-$5');

/** Documento para imprimir ou salvar em PDF pelo navegador (fatura, comprovante, recibo, relatório). */
export function Documento({ voltar, titulo, numero, rodape, children }) {
  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3 nao-imprimir">
        <Link to={voltar[0]} className="small">← {voltar[1]}</Link>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>Baixar PDF ou imprimir</button>
      </div>
      <article className="documento">
        <header className="d-flex justify-content-between align-items-start mb-4">
          <div><div className="logo">We<span>Loc</span> BR</div><div className="small apagado">Plataforma de reserva de espaços · Palmas-TO</div></div>
          <div className="text-end"><div className="h5 m-0">{titulo}</div>{numero && <div className="small apagado">Nº {numero}</div>}</div>
        </header>
        {children}
        <p className="small apagado mt-4 mb-0">{rodape} Emitido em {dataCompleta(new Date())}. Não é nota fiscal.</p>
      </article>
    </>
  );
}
