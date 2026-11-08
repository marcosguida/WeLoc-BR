import { Link } from 'react-router';

const PASSOS = [
  ['Busque', 'Filtre por categoria, data, horário e número de pessoas. Só aparecem espaços livres no período.'],
  ['Reserve', 'Escolha o horário. O preço sai fechado, com a taxa de limpeza, e o horário fica guardado por 30 minutos.'],
  ['Pague o sinal', 'O sinal confirma a reserva; o saldo é pago como a empresa combinar.'],
  ['Use o espaço', 'Leve o código da reserva. A empresa faz o check-in na chegada.'],
];

export function ComoFunciona() {
  return (
    <div className="container py-5">
      <h1 className="h2 mb-4">Como funciona</h1>
      <section className="secao-menta p-4 p-md-5">
        <ol className="row g-4 list-unstyled m-0">
          {PASSOS.map(([t, d], i) => (
            <li key={t} className="col-12 col-md-6 col-lg-3">
              <div className="sobretitulo">Passo {i + 1}</div><h2 className="h5">{t}</h2><p className="mb-0">{d}</p>
            </li>
          ))}
        </ol>
      </section>
      <div className="mt-4 d-flex gap-2"><Link to="/buscar" className="btn btn-primary">Buscar espaços</Link><Link to="/para-empresas" className="btn btn-secondary">Tenho um espaço</Link></div>
    </div>
  );
}

const PERGUNTAS = [
  ['Preciso pagar tudo na hora?', 'Não. O sinal confirma a reserva; o percentual aparece na página de cada espaço.'],
  ['Posso cancelar?', 'Sim. O reembolso segue a política de cancelamento mostrada no espaço e vale a que estava em vigor quando você reservou.'],
  ['Por que minha reserva expirou?', 'A pré-reserva guarda o horário por 30 minutos. Sem pagamento nesse prazo, o horário volta a ficar livre.'],
  ['O que é "aguardando aprovação"?', 'Alguns espaços aprovam cada pedido. A empresa responde em até 24 horas e você recebe o aviso.'],
  ['Como excluo minha conta?', 'Em Meu perfil. Seus dados pessoais são apagados e as reservas ficam só com o código.'],
];

export function Contato() {
  return (
    <div className="container py-5" style={{ maxWidth: 760 }}>
      <h1 className="h2 mb-3">Contato e dúvidas</h1>
      <p>Fale com a gente pelo e-mail <a href="mailto:contato@weloc.com.br">contato@weloc.com.br</a>. Dúvidas sobre uma reserva vão direto à empresa, pelo botão de WhatsApp no detalhe da reserva.</p>
      <h2 className="h4 mt-4">Perguntas frequentes</h2>
      {PERGUNTAS.map(([p, r]) => <details key={p} className="linha-acordeao"><summary>{p}</summary><p>{r}</p></details>)}
    </div>
  );
}

export function NaoEncontrada() {
  return (
    <section className="pagina-404 container">
      <span className="numero" aria-hidden="true">404</span>
      <div className="conteudo">
        <h1 className="display-lg mb-3">Página não encontrada</h1>
        <p className="mb-4">O endereço pode ter mudado ou o espaço não está mais disponível.</p>
        <div className="d-flex flex-wrap gap-2 justify-content-center">
          <Link to="/" className="btn btn-primary">Voltar ao início →</Link>
          <Link to="/buscar" className="btn btn-secondary">Buscar espaços</Link>
        </div>
      </div>
    </section>
  );
}
