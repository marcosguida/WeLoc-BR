import { Link } from 'react-router';
import { TextoLegal } from './Privacidade.jsx';

// Versão 2026-11 (TERMOS_VERSAO na API): ao mudar o texto, mude a versão e a data juntas.
const ATUALIZADOS = '25 de novembro de 2026';

const SECOES = [
  ['servico', 'O que é o WeLoc BR', <>
    <p>O WeLoc BR é uma plataforma que liga quem quer reservar um espaço (cliente) às empresas que alugam espaços em Palmas-TO (empresa locadora). O WeLoc BR intermedeia a reserva e o pagamento; quem presta o serviço de locação é a empresa locadora.</p>
    <p>Esta é uma versão de demonstração de um projeto acadêmico do IFTO. Os pagamentos são simulados e nenhum valor é cobrado.</p>
  </>],
  ['conta', 'Sua conta', <ul>
    <li>Para reservar, você precisa ter 18 anos ou mais, informar dados verdadeiros e confirmar o e-mail.</li>
    <li>A senha é pessoal. Trocar a senha encerra as sessões abertas em outros aparelhos.</li>
    <li>Você pode excluir a conta a qualquer momento em <Link to="/perfil">Meu perfil</Link>.</li>
  </ul>],
  ['reserva', 'Reserva e pagamento', <ul>
    <li>O valor é calculado pela plataforma a partir das tarifas da empresa, mais a taxa de limpeza e menos o desconto do Cliente Fiel.</li>
    <li>O horário fica guardado por 30 minutos como pré-reserva. A reserva só é confirmada com o pagamento do sinal (ou do valor total, quando o sinal é 100%). Sem pagamento no prazo, a pré-reserva expira e o horário é liberado.</li>
    <li>Espaços que exigem aprovação são respondidos pela empresa em até 24 horas; aprovada, a reserva segue o mesmo prazo de pagamento.</li>
    <li>O saldo, quando houver, é pago direto à empresa no local.</li>
  </ul>],
  ['cancelamento', 'Cancelamento, reagendamento e reembolso', <ul>
    <li>Você pode cancelar em Minhas reservas antes do início. O reembolso segue a política de cancelamento do espaço <strong>vigente no dia em que você reservou</strong>, e o valor é mostrado antes de confirmar.</li>
    <li>Sem política própria, vale a padrão: 100% até 7 dias antes, 50% até 2 dias antes e nada depois disso.</li>
    <li>Se a empresa cancelar, você recebe de volta tudo o que pagou.</li>
    <li>Reservas por hora podem ser reagendadas até 24 horas antes, para um horário livre; o valor é recalculado e o que já foi pago continua valendo.</li>
  </ul>],
  ['uso', 'Uso do espaço e avaliações', <ul>
    <li>Respeite as regras do espaço e a capacidade informada. Danos e regras locais são tratados entre você e a empresa.</li>
    <li>Depois de usar o espaço, você pode avaliá-lo. A avaliação precisa ser verdadeira e respeitosa; a empresa pode responder publicamente.</li>
  </ul>],
  ['empresas', 'Para empresas locadoras', <ul>
    <li>A empresa é responsável pelas informações dos espaços, pelos preços, pela política de cancelamento e pelo atendimento no local.</li>
    <li>O uso da plataforma é cobrado por assinatura mensal do plano contratado, mais a comissão do plano sobre os pagamentos feitos pela plataforma.</li>
    <li>Com fatura vencida há mais de 5 dias, os espaços saem da vitrine até o pagamento.</li>
    <li>A empresa trata os dados dos clientes só para atender as reservas, conforme a <Link to="/privacidade">política de privacidade</Link>.</li>
  </ul>],
  ['responsabilidade', 'Limites da plataforma', <p>O WeLoc BR se esforça para manter o serviço no ar e os horários corretos, mas não responde pela qualidade do espaço nem pelo atendimento da empresa locadora. Problemas com a reserva podem ser enviados pelo <Link to="/contato">contato</Link>.</p>],
  ['alteracoes', 'Alterações e foro', <p>Quando estes termos mudarem, atualizamos a data no topo e pedimos um novo aceite. Fica eleito o foro de Palmas-TO, ressalvado o direito do consumidor de usar o foro do próprio domicílio.</p>],
];

export default function Termos() {
  return <TextoLegal titulo="Termos de uso" atualizada={ATUALIZADOS} secoes={SECOES}
    intro="As regras para usar o WeLoc BR, reservar espaços e oferecer espaços para reserva." />;
}
