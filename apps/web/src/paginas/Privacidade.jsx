import { Link } from 'react-router';
import { abrirCookies } from '../componentes/Cookies.jsx';

const ATUALIZADA = '25 de novembro de 2026';

// Cada item descreve o que o sistema faz hoje; ao mudar o tratamento de dados, atualize o texto e a data.
const SECOES = [
  ['quem', 'Quem somos', <>
    <p>O WeLoc BR é uma plataforma de reserva de espaços em Palmas-TO, desenvolvida como projeto acadêmico no Instituto Federal do Tocantins (IFTO). Para os dados tratados pela plataforma, o WeLoc BR é o controlador. Cada empresa locadora também é controladora dos dados das reservas feitas nos espaços dela.</p>
  </>],
  ['dados', 'Quais dados coletamos', <>
    <ul>
      <li><strong>Conta de cliente:</strong> nome, CPF, data de nascimento, e-mail, celular e senha (guardada só como hash, nunca em texto).</li>
      <li><strong>Conta de empresa:</strong> CNPJ, razão social, nome fantasia, e-mail, WhatsApp, endereço e CEP, além dos dados do gestor responsável.</li>
      <li><strong>Reservas:</strong> espaço, data, horário, número de convidados, observações, valores, pagamentos, reembolsos e situação da reserva.</li>
      <li><strong>Avaliações:</strong> nota e comentário que você deixa depois de usar um espaço. Na página do espaço aparece só o seu primeiro nome.</li>
      <li><strong>Pagamentos:</strong> nesta versão de demonstração o pagamento é simulado. Nenhum número de cartão é digitado no site nem chega aos nossos servidores.</li>
      <li><strong>Preferências:</strong> avisos que você quer receber e o consentimento para mensagens por WhatsApp.</li>
      <li><strong>Registros técnicos:</strong> data do aceite destes termos, tentativas de login (para bloquear ataques) e registros de erro do servidor, sem senhas, tokens, CPF, e-mail ou telefone.</li>
    </ul>
  </>],
  ['uso', 'Para que usamos e com qual base legal (LGPD, art. 7º)', <>
    <ul>
      <li><strong>Criar a conta e fazer reservas</strong>: execução de contrato.</li>
      <li><strong>Confirmar a idade mínima de 18 anos e identificar quem reserva (CPF)</strong>: execução de contrato e prevenção a fraudes.</li>
      <li><strong>Enviar e-mails de confirmação, redefinição de senha e avisos de reserva</strong>: execução de contrato.</li>
      <li><strong>Mensagens por WhatsApp</strong>: consentimento, que você pode retirar a qualquer momento em Meu perfil.</li>
      <li><strong>Bloquear login após tentativas erradas e manter registros de segurança</strong>: legítimo interesse.</li>
    </ul>
    <p>Não vendemos dados e não usamos seus dados para publicidade.</p>
  </>],
  ['compartilhamento', 'Com quem compartilhamos', <>
    <ul>
      <li><strong>Empresa locadora do espaço reservado:</strong> recebe seu nome e os dados da reserva para atender você. Uma empresa não vê reservas de outra.</li>
      <li><strong>Operadores que mantêm o serviço no ar:</strong> hospedagem do site e da API (Vercel), banco de dados e armazenamento de fotos (Supabase) e envio de e-mails (Brevo). Eles tratam os dados só para prestar esse serviço. A Vercel e a Brevo podem processar dados fora do Brasil, com as garantias contratuais previstas no art. 33 da LGPD.</li>
      <li><strong>Autoridades:</strong> quando houver obrigação legal ou ordem judicial.</li>
    </ul>
  </>],
  ['cookies', 'Cookies e armazenamento no navegador', <>
    <p>Usamos armazenamento essencial no navegador para manter você conectado e para guardar sua escolha sobre cookies. Com o seu aceite, carregamos a fonte do site pelo Google Fonts, que recebe o seu endereço IP. Recusar não muda nenhuma função. Não usamos cookies de análise nem de publicidade.</p>
    <p><button type="button" className="btn btn-contorno btn-sm" onClick={abrirCookies}>Rever minha escolha de cookies</button></p>
  </>],
  ['prazo', 'Por quanto tempo guardamos', <>
    <p>Enquanto a conta estiver ativa. Se você excluir a conta, os dados pessoais são apagados ou anonimizados na hora; as reservas continuam só com o código, sem identificar você, porque a empresa precisa delas para a própria contabilidade. Links de confirmação e de redefinição de senha expiram em até 24 horas e só podem ser usados uma vez.</p>
  </>],
  ['direitos', 'Seus direitos (LGPD, art. 18)', <>
    <p>Você pode, a qualquer momento:</p>
    <ul>
      <li><strong>Acessar e levar seus dados:</strong> em <Link to="/perfil">Meu perfil</Link>, baixe tudo em um arquivo JSON.</li>
      <li><strong>Corrigir:</strong> altere nome, celular e preferências em Meu perfil.</li>
      <li><strong>Excluir a conta:</strong> em Meu perfil, com confirmação da senha.</li>
      <li><strong>Retirar o consentimento</strong> para mensagens por WhatsApp.</li>
      <li><strong>Pedir informações</strong> sobre o tratamento ou fazer outra solicitação pelo contato abaixo.</li>
    </ul>
    <p>Se não ficar satisfeito com a resposta, você pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).</p>
  </>],
  ['seguranca', 'Como protegemos', <>
    <p>Conexão criptografada (HTTPS), senhas com hash, links de uso único com validade curta, bloqueio após tentativas de login erradas e separação entre empresas: cada empresa só acessa os próprios dados. O banco de dados não pode ser acessado diretamente da internet.</p>
  </>],
  ['contato', 'Contato e alterações', <>
    <p>Encarregado pelo tratamento de dados (art. 41 da LGPD): equipe WeLoc BR, pelo e-mail <a href="mailto:contato@weloc.com.br?subject=Privacidade">contato@weloc.com.br</a>. Respondemos em até 15 dias. Quando esta política mudar, atualizamos a data no topo.</p>
  </>],
];

/** Página de texto legal com sumário lateral; `secoes` = [id, título, corpo]. */
export function TextoLegal({ titulo, atualizada, intro, secoes }) {
  return (
    <div className="container py-5">
      <div className="row g-5">
        <nav className="col-lg-3 d-none d-lg-block" aria-label="Seções">
          <ul className="sumario">{secoes.map(([id, t]) => <li key={id}><a href={`#${id}`}>{t}</a></li>)}</ul>
        </nav>
        <article className="col-lg-8 texto-legal">
          <p className="sobretitulo mb-2">Atualizada em {atualizada}</p>
          <h1 className="display-lg mb-3">{titulo}</h1>
          <p className="fs-5 mb-5">{intro}</p>
          {secoes.map(([id, t, corpo]) => <section key={id} id={id}><h2 className="h4">{t}</h2>{corpo}</section>)}
        </article>
      </div>
    </div>
  );
}

export default function Privacidade() {
  return <TextoLegal titulo="Política de privacidade" atualizada={ATUALIZADA} secoes={SECOES}
    intro="Explicamos aqui, sem juridiquês, quais dados o WeLoc BR coleta, para que usa e como você controla tudo isso." />;
}
