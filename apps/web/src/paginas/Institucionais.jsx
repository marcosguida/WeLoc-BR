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
        <ol className="pipeline pipeline-4">
          {PASSOS.map(([t, d], i) => (
            <li key={t}>
              <span className="marco" aria-hidden="true">{i + 1}</span>
              <div className="sobretitulo">Passo {i + 1}</div><h2 className="h5 mt-1">{t}</h2><p className="mb-0">{d}</p>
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

const VALORES = [
  ['Horário de verdade', 'O que aparece livre está livre. O banco de dados impede duas reservas no mesmo horário.'],
  ['Preço sem surpresa', 'O valor sai fechado antes de pagar, com taxa de limpeza e política de cancelamento à vista.'],
  ['Feito para Palmas', 'Começamos pelos bairros, quadras e salões da capital, com o fuso e o jeito de reservar daqui.'],
  ['Dados protegidos', 'Seguimos a LGPD: você exporta ou exclui sua conta quando quiser.'],
];

export function QuemSomos() {
  return (
    <>
      <section className="hero-foto hero-onda-base" style={{ '--foto': 'url(/fotos/auditorio.jpg)' }}>
        <div className="container py-5">
          <p className="sobretitulo-claro mb-3">Quem somos</p>
          <h1 className="display-xl mb-3" style={{ maxWidth: 720 }}>Conectamos quem tem espaço a quem <em>precisa</em> dele</h1>
          <p className="fs-5 mb-0" style={{ maxWidth: 600 }}>O WeLoc BR reúne os espaços de Palmas num só lugar, com agenda em tempo real.</p>
        </div>
      </section>
      <div className="container">
        <ul className="mosaico-fotos">
          {[['Quadras', 'quadra'], ['Salões de festa', 'salao-p'], ['Salas de reunião', 'sala-reuniao'], ['Auditórios', 'auditorio-p']].map(([t, f]) => (
            <li key={f} style={{ '--foto': `url(/fotos/${f}.jpg)` }}><span>{t}</span></li>
          ))}
        </ul>
      </div>

      <div className="container py-5">
        <div className="row g-5 align-items-center mb-5">
          <div className="col-lg-6">
            <h2 className="h3">Nossa história</h2>
            <p>Reservar uma quadra ou um salão ainda depende de ligação, mensagem sem resposta e planilha. Do outro lado, quem administra o espaço perde horário com cliente que não aparece.</p>
            <p className="mb-0">O WeLoc BR nasceu como projeto acadêmico no Instituto Federal do Tocantins (IFTO) para resolver isso: o cliente vê o horário livre e reserva na hora, e a empresa organiza agenda, equipe e sinal num painel só.</p>
          </div>
          <div className="col-lg-6"><div className="secao-menta p-4 p-md-5">
            <div className="sobretitulo">Missão</div>
            <p className="fs-5 fw-semibold text-dark mb-0">Fazer a reserva de qualquer espaço em Palmas ser tão simples quanto escolher um horário.</p>
          </div></div>
        </div>

        <h2 className="h3 mb-4">No que acreditamos</h2>
        <div className="row g-4 mb-5">
          {VALORES.map(([t, d]) => (
            <div key={t} className="col-12 col-md-6 col-lg-3"><div className="border rounded-4 p-4 h-100">
              <h3 className="h6">{t}</h3><p className="small mb-0">{d}</p>
            </div></div>
          ))}
        </div>

        <div className="d-flex flex-wrap gap-2">
          <Link to="/buscar" className="btn btn-primary">Buscar espaços</Link>
          <Link to="/para-empresas" className="btn btn-secondary">Tenho um espaço</Link>
        </div>
      </div>
    </>
  );
}
