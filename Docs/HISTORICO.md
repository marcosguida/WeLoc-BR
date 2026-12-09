# Histórico do projeto

## Sprint 1: back-end base (marco M2, 08/11/2026)

EAP 1.4.1, 1.4.2 e 1.4.3, mais o back-end de 1.6.6 e 1.8.2.

### Entregue
- Monorepo com npm workspaces e `apps/api` (Express 5, Prisma 7.10, Zod 4, Node 24).
- Migração inicial com 22 tabelas, enums, índices, CHECKs, restrição de exclusão `reserva_sem_sobreposicao` (btree_gist), RLS em todas as tabelas e REVOKE para `anon`/`authenticated`.
- Módulos e rotas, todos documentados em `/api/v1/docs`:
  - **auth**: cadastro de cliente PF, login com bloqueio, verificação de e-mail, esqueci/redefinir senha, `/auth/eu`;
  - **eu**: exportação LGPD, preferências e opt-in de WhatsApp, exclusão por anonimização;
  - **empresas**: cadastro pendente + gestor principal, dados da empresa;
  - **admin**: aprovação com teste de 14 dias e suspensão, com autor e data;
  - **equipe**: convites de 48 h, limite do plano, sempre um gestor;
  - **espacos**: CRUD, limite do plano, horários, tarifas sem sobreposição, fotos por URL assinada;
  - **bloqueios** e **politicas-cancelamento**;
  - **publico**: categorias, vitrine com filtros e disponibilidade por data/horário, detalhe.
- E-mails transacionais (Brevo) em HTML responsivo: confirmação, redefinição, convite, empresa aprovada.
- Seed idempotente com dados fictícios de Palmas.
- Testes da seção 8 da especificação.

### Decisões e desvios da especificação
| Decisão | Motivo |
|---|---|
| Tabela 22, `token` (verificação, redefinição, convite) | A spec pede tokens guardados com hash, de uso único e com expiração; nenhuma das 21 tabelas comportava isso. |
| `empresa.status_alterado_por` / `status_alterado_em` | RF03: aprovação e suspensão registradas com autor e data. |
| Plano escolhido pelo admin na aprovação | Decisão do autor do projeto; empresa pendente não cria espaços nem convites. |
| `prisma-client` (TS) importado via type-stripping do Node 24 | Gerador atual do Prisma 7. Fallback: `prisma-client-js` se a Vercel não aceitar. |
| Migração inicial gerada com `prisma migrate diff` e editada à mão | Equivale ao `--create-only`; o banco ainda não existia quando o SQL foi escrito. |
| Página de docs com Scalar via CDN | O `express.static` não funciona na Vercel, então o swagger-ui-express não serviria os assets. |
| Brevo e Storage via `fetch`, sem SDK | Uma chamada HTTP cada; menos dependências na função. |
| `lib/rota.js` no lugar de `middlewares/validar.js` | Validação Zod e OpenAPI saem da mesma declaração de rota. |
| Bloqueio de login: 5 erros → 15 min; tokens: e-mail 24 h, senha 1 h, convite 48 h | Valores não definidos na spec. |
| Login não exige e-mail confirmado | A confirmação será exigida para reservar (sprint do motor de reservas). |
| Atendente: `GET /empresa`, `GET /espacos` e CRUD de bloqueios; lista vazia de `espacos_permitidos` = todos | RF06 / RN14. |
| `DELETE /eu` exige a senha | Evita exclusão irreversível com um token roubado. |
| Vitrine com data/horário também exige o espaço aberto no período | RF07: "só aparecem espaços livres no período". |
| Assinatura em teste vencida (`teste_ate` no passado) conta como fora do prazo | RN09: "assinatura em dia", sem esperar a rotina automática. |
| CNPJ aceita o formato alfanumérico | Em vigor desde jul/2026 (IN RFB 2.229/2024). |

### Pendências para as próximas sprints
- Pagamentos/split (Asaas), webhooks, assinatura paga, recorrências, financeiro, indicadores, notificações, WhatsApp.
- Rotinas a cada 5 min via cron-job.org numa rota protegida por token.
- Fotos do seed (`seed/*.jpg`) precisam ser enviadas ao bucket `espacos` para aparecerem na vitrine.

## Sprint 2: motor de reservas (marco M3, 15/11/2026)

EAP 1.4.4 (issue #9).

### Entregue
- `POST /reservas` (cliente com e-mail confirmado):
  - confere funcionamento, duração mínima, antecedência mínima e máxima, capacidade, bloqueios e conflitos com o intervalo de preparo;
  - calcula o valor no servidor: cada faixa por hora cobra os minutos que caem nela, período e diária usam a tarifa fixa, e soma a taxa de limpeza;
  - grava a pré-reserva por 30 min, ou `aguardando_aprovacao` por 24 h se o espaço exige aprovação, com código de 8 caracteres;
  - conflito, inclusive na corrida pela restrição do banco, responde 409 `horario_ocupado` com os horários livres do mesmo dia.
- `GET /publico/espacos/:id/horarios?de=&ate=`: janelas livres por dia (padrão 7 dias, máximo 31).
- Migração `reserva_observacoes_politica`.
- Minhas reservas (#12): `GET /eu/reservas` (filtros `status`, `de`, `ate`), `GET /eu/reservas/:codigo` (detalhe e dados do comprovante) e `GET /eu/reservas/:codigo/agenda.ics`.
- Painel (#14): `PATCH /reservas/:id` com `acao` = `aprovar`, `recusar`, `checkin`, `concluir` ou `nao_compareceu`; `GET /clientes` e `GET /clientes/:id` (ficha).
- Calendário (#13): `GET /reservas?de=&ate=&espaco_id=` (reservas, bloqueios e recorrências), `POST /reservas/balcao` e o feed iCal (`GET /agenda/:id` devolve o link; `GET /agenda/:id/:token.ics` é o feed).
- Recorrências (#10): `POST /recorrencias` (com `simular: true`, só lista as datas e os conflitos) e `POST /recorrencias/:id/encerrar`. Migração `recorrencia_sem_termino`.
- Notificações (#16): `GET /notificacoes` (paginado; `meta.nao_lidas` é o contador do sino) e `PATCH /notificacoes/:id/lida`. Avisos de nova reserva e de aprovação pendente para a equipe do espaço, de aprovação, recusa e fim de horário fixo para o cliente, e de empresa pendente para a administração. Cada tipo pode ser desligado em `PATCH /eu` (`preferencias.avisos`).
- Correção: o atendente com `espacos_permitidos` conseguia abrir e bloquear qualquer espaço da empresa, porque o `id` da rota apagava o filtro. Agora o filtro e o `id` vão num `AND`, e há um teste para isso.

### Decisões e desvios da especificação
| Decisão | Motivo |
|---|---|
| `reserva.observacoes` e `reserva.politica_cancelamento` (cópia em JSON) | RF09 recebe observações; RN06 manda reembolsar pela política vigente na data da reserva, e a empresa pode editar a política depois. Sem política no espaço fica `null`, e o cancelamento usa a padrão da ERS. |
| `em_uso` entra na restrição `reserva_sem_sobreposicao` | Uma reserva com check-in feito continua ocupando o espaço até o fim. |
| A reserva informa `modalidade` (`hora`, `periodo` ou `diaria`; padrão `hora`) | Período exige `inicio`/`fim` iguais a uma faixa cadastrada; diária ocupa o dia de funcionamento inteiro. |
| Pré-reservas vencidas são expiradas na hora de reservar o mesmo espaço | A restrição do banco ainda as vê até a rotina rodar; sem isso, o horário ficaria preso. O aviso de expiração continua com a rotina (#23). |
| Bloqueio é comparado com o período da reserva, sem o preparo | O bloqueio marca quando o espaço não pode ser usado; o preparo depois da reserva não é uso. |
| Valor enviado pelo navegador é recusado (422), não ignorado | Segue o `z.strictObject` de todo o projeto. |
| Horários livres começam no próximo múltiplo de 30 min depois da antecedência mínima | Evita janelas como 14:37 na tela. |
| Idade (RN10) não é conferida de novo na reserva | O cadastro já exige 18 anos ou mais. |
| Estrutura simples, com arquivos pequenos (até ~100 linhas), um por assunto; schema do Prisma em `prisma/schema/` | Pedido do autor do projeto. Saíram as camadas (rotas/serviço/schemas), `config/`, `middlewares/`, `server.js` (virou `if (import.meta.main)` no `app.js`) e o `vercel.json` (a região `gru1` vai no painel da Vercel). O OpenAPI gerado e o SQL do schema ficaram iguais. |
| As consultas mostram pré-reserva ou aprovação vencida como `expirada` | A rotina (#23) só grava depois; o cliente e a empresa não veem um status que já não vale. |
| Comprovante = os dados do `GET /eu/reservas/:codigo`; o front-end monta a versão para imprimir | Evita gerar PDF no servidor. |
| Aprovar leva a reserva para `pre_reserva` com 30 min para pagar | RN04: só o pagamento confirma. Sem pagamento, ela expira como qualquer pré-reserva. |
| Ações do painel numa só rota, `PATCH /reservas/:id` com `acao` | Segue a tabela de rotas da ERS. A condição de cada transição fica no próprio `UPDATE`, então duas ações simultâneas não passam juntas. |
| Atendente aprova, recusa e faz check-in nos espaços permitidos | ERS: o atendente "opera calendário, reservas, clientes e check-in". |
| Ficha do cliente sem CPF nem data de nascimento | Só o necessário para atender: nome, e-mail e telefone. |
| Ficam para depois: cancelar pela empresa (#17), observação interna e bloqueio de cliente | Precisam do reembolso ou de colunas novas. |
| Reserva de balcão identifica o cliente pelo e-mail; quem não tem conta ganha uma sem senha | O cliente ativa a conta por "esqueci minha senha" e passa a ver a reserva em Minhas reservas. E-mail de gestor, atendente ou admin é recusado. |
| Balcão ignora a antecedência mínima, mas não aceita horário passado | A antecedência existe para quem reserva sozinho pela vitrine. Conflito, funcionamento, duração, capacidade e preço seguem iguais. |
| Balcão com `pago_no_local` já sai `confirmada`, com pagamento integral `local` aprovado; sem ele, é pré-reserva de 30 min | RN04: "registrado pela empresa como recebido no local". |
| Calendário de 1 a 62 dias, sem as reservas expiradas | Cobre a visão de mês; reserva expirada nunca ocupou o espaço. |
| Token do feed iCal = HMAC do `JWT_SEGREDO` com o id do espaço | Dispensa coluna nova. Trocar o segredo invalida todos os links. O feed não mostra o nome do cliente, porque o link pode ser compartilhado. |
| Recorrência só semanal ou quinzenal; `data_fim` opcional | RF14 lista essas duas frequências e o término como opcional. O enum `mensal` continua no banco, sem uso. |
| Ocorrências da série saem `confirmada`, com `origem = recorrencia` | A série é criada pela empresa para um mensalista, que paga a cobrança mensal (#11/#23), e não reserva por reserva. |
| Cada ocorrência passa pelo mesmo `gravar` da reserva avulsa, uma de cada vez | Conflito, funcionamento e preço iguais; a restrição do banco resolve corrida com a vitrine. As antecedências do espaço não valem para a série. |
| Sem "valor mensal" informado: cada ocorrência tem o valor da tarifa | RN03: o valor é sempre calculado no servidor. A soma do mês vira a cobrança mensal. |
| Renovar as ocorrências quando o horizonte de 3 meses anda | Fica para a rotina (#23); hoje as ocorrências são geradas na criação. |
| O sino é atualizado pelo front-end consultando `GET /notificacoes` a cada 30 s | RF17 pede o aviso em até 1 minuto sem recarregar; consulta periódica dispensa WebSocket numa função serverless. |
| Aviso de espaço vai para os gestores e para os atendentes com aquele espaço permitido | Mesmo alcance do painel (RN14). |
| Falha ao gravar o aviso só vai para o log | A reserva, a aprovação ou o cadastro já aconteceram; um aviso perdido não pode desfazê-los. |
| Preferência só do canal sistema por enquanto | E-mail e WhatsApp por evento entram com os e-mails de reserva e o WhatsApp (#7 e #22), junto com a regra de que pagamento e segurança não se desligam no e-mail. Pagamento, avaliação, reagendamento, lembrete e assinatura geram aviso quando esses eventos existirem. |
| Alertas de atenção (aprovação pendente há mais de 12 h, saldo não pago) ficam para o painel (#20) | São consultas sobre o estado atual, não avisos gravados. |

## Sprint 3: front-end da vitrine e da área do cliente

EAP 1.3.1 a 1.3.4 e as telas de 1.5.1 e 1.8.1. O pagamento (#11) fica para depois, por decisão do autor do projeto.

### Entregue
- `apps/web`: Vite, React 19, React Router 7, Bootstrap 5 compilado com Sass a partir dos tokens do `Docs/DESIGN.md`, Leaflet com OpenStreetMap.
- Vitrine: Início (faixa verde com a busca e as categorias), Buscar espaços (filtros na URL, paginação, lista ou mapa), Página do espaço (galeria, ficha, comodidades, regras, política, funcionamento, mapa e card de reserva com os horários livres), Para empresas (cadastro da empresa e do gestor), Como funciona, Contato com perguntas frequentes.
- Conta: Entrar, Criar conta, Esqueci a senha, Redefinir senha e Confirmar e-mail, nos caminhos que os e-mails já usam.
- Área do cliente: Minhas reservas (filtro por situação), Detalhe da reserva (comprovante para imprimir, .ics e WhatsApp da empresa), Notificações e Meu perfil (dados, WhatsApp, avisos no sino, exportar e excluir a conta).

### Decisões e desvios da especificação
| Decisão | Motivo |
|---|---|
| React também na vitrine, num só app | A ERS pede HTML5, Sass, Bootstrap e JavaScript, com React nas áreas logadas. Um app só evita dois builds e dois layouts; as páginas da vitrine continuam com HTML semântico e Bootstrap. |
| Bootstrap sem o JavaScript dele | O único componente interativo usado é o menu do celular, feito em React. Acordeões usam `<details>` nativo. |
| Em desenvolvimento, o Vite repassa `/api` para a API local | Mesma origem: dispensa CORS no desenvolvimento. Em produção, `VITE_API_URL` aponta para a API. |
| Token no `localStorage` | A API autentica por `Authorization: Bearer`. Um 401 limpa o token e volta para Entrar. |
| Depois da reserva, o cliente vai direto ao detalhe dela | A tela "Reserva confirmada" depende do pagamento (#11); até lá, o detalhe mostra o prazo da pré-reserva e o contato da empresa. |
| Painel da empresa e administração ficam para a próxima sprint | Esta sprint cobre os pacotes 1.3 e a área do cliente. |
| Fotos institucionais do Unsplash em `apps/web/public/fotos` | Licença Unsplash (uso livre, inclusive comercial, sem exigir crédito). Ficam no próprio site, sem pedido a terceiros. Origem: unsplash.com/photos/ IDs 1683033316972-62d7eac88bec, 1519167758481-83f550bb49b3, 1511578314322-379afb476865, 1431540015161-0bf868a2d407 e 1521217078329-f8fc1becab68. |
| Faixa de parceiros só com empresas reais | `GET /publico/parceiros` lista empresas com espaço publicado; nada de logos de marcas que não usam o sistema. |
| Tabela `fatura_assinatura` (fora das 22 da especificação) | A mensalidade do plano precisa de histórico próprio; `pagamento` é ligado a reserva. Faturas são geradas sob demanda (a vencida e a próxima), com unique (assinatura, vencimento) contra duplicação. |
| Cancelamento da assinatura no fim do período coberto | O gestor cancela em Assinatura e faturas; vale até o fim do teste ou da última fatura paga, e pode ser desfeito até lá. Depois, os espaços saem da vitrine. |
| Baixa manual de fatura pelo admin | Até o gateway da #11 confirmar sozinho, o admin registra o pagamento; a assinatura vira `ativa`. |
| Contratação de plano direta pelo gestor | Troca na hora se o uso couber no plano novo; faturas futuras passam ao preço novo; assinatura cancelada volta ativa com cobrança a partir do dia (`cobranca_desde`). Os admins recebem um aviso. |
| Encerrar conta da empresa (`status_empresa = encerrada`) | Apaga assinatura e faturas, desativa os espaços e anonimiza os membros. Não encerra com reserva futura ativa; reservas passadas ficam para o histórico dos clientes. |
| Tabela `documento_empresa` e bucket privado `documentos` | O gestor envia cartão CNPJ, contrato social e outros; o admin abre por link assinado de 5 min e aprova ou recusa com motivo. O bucket precisa ser criado no Supabase como **privado**. |
| Admin vê CPF mascarado | Minimização (LGPD): a lista e a ficha de pessoas físicas mostram só os dígitos do meio. |
| Financeiro gera as faturas devidas ao abrir | Sem job agendado, o resumo do admin gera as faturas de todas as assinaturas em andamento antes de somar. Com muitas empresas, vira um job diário. |

## Sprint 4: recibos, relatórios, operação, comportamento e Cliente Fiel

### Entregue
- **Recibo de reserva em PDF**: `/minhas-reservas/:codigo/recibo` (cliente) e `/painel/reservas/:id/recibo` (empresa), com empresa, cliente, desconto, pagamentos e saldo. `GET /reservas/:id` dá o detalhe no painel. Fatura, comprovante e recibo usam o mesmo `componentes/Documento.jsx`.
- **Operação** (`GET /reservas/operacao`, tela `/painel/operacao`): cada reserva aparece na etapa da próxima ação (aprovar, receber pagamento, check-in, em uso, sem check-in, próximos 7 dias). Nova ação `confirmar_pagamento` em `PATCH /reservas/:id`: a pré-reserva vira confirmada e o pagamento integral "no local" é registrado na mesma transação.
- **Relatórios da empresa** (`GET /relatorios?de=&ate=`, só gestor, até 366 dias): receita, comissão estimada, líquido, ticket médio, ocupação, cancelamento, faltas, receita por mês, funil (visitas → pedidos → confirmadas → concluídas), origem das reservas, clientes novos e recorrentes, mapa de calor dia × hora e mercado por região (buscas, espaços, reservas e a fatia da empresa). Botão "Baixar PDF" pela impressão do navegador.
- **Comportamento** (`GET /admin/comportamento?dias=`, tela `/admin/comportamento`): usuários ativos, buscas, visitas, reservas e cadastros por dia, funil da busca à reserva, horários de uso, regiões procuradas × reservadas e mapa dos espaços com o tamanho do ponto pelas visitas.
- **Cliente Fiel**: a empresa define um desconto (0 a 30%) a partir de N reservas concluídas (Empresa > Programa Cliente Fiel). O desconto é aplicado no servidor em toda reserva nova, o selo aparece na página do espaço e o cliente acompanha o progresso em Minhas reservas (`GET /eu/fidelidade`).
- Migração `relatorios_fidelidade`: `empresa.fidelidade_percentual`/`fidelidade_minimo`, `reserva.desconto_centavos` e a tabela `evento_uso` (com RLS).

### Decisões e desvios da especificação
| Decisão | Motivo |
|---|---|
| PDF pela impressão do navegador | Mantém a decisão da Sprint 2: a API devolve os dados, o front monta o documento. Sem gerador de PDF no servidor. |
| Tabela `evento_uso` (login, busca, visita a espaço) | O comportamento do usuário não sai das tabelas existentes. Sem IP nem texto digitado (minimização, LGPD); a busca guarda só região e categoria. Falha ao gravar só vai para o log. |
| Relatório calculado em JS (`resumir`) sobre as reservas do período | Função pura, testada sem banco. Se o volume crescer, as somas vão para o SQL. |
| Comissão estimada só sobre reservas da vitrine | Reserva de balcão não passa pela plataforma. Os lançamentos reais entram com o gateway (#11). |
| Ticket médio da região só com 3 ou mais empresas | Com menos, o número revelaria o faturamento do concorrente. |
| `confirmar_pagamento` como ação do painel | Sem gateway, a pré-reserva só expirava; a empresa agora confirma o Pix ou o dinheiro recebido. |
| Desconto do Cliente Fiel sai do total, e o sinal é calculado depois | O sinal continua sendo o percentual do valor que o cliente paga de fato. |

## Sprint 5: pagamento simulado, cancelamento, rotinas e avaliações

EAP 1.4.5, 1.5.2, 1.5.3, 1.6.4, 1.8.2 e 1.8.4 (issues #11, #17, #18, #19, #7 e #23).

### Entregue
- **Pagamento simulado** (`modulos/pagamentos.js`): `POST /eu/reservas/:codigo/pagamento` gera a cobrança Pix ou cartão do sinal; `POST /pagamentos/:id/simular` faz o papel do webhook do gateway. Aprovado confirma a reserva e lança receita e comissão do plano. A fatura da assinatura também é paga pelo simulador (`POST /assinatura/faturas/:id/pagar`).
- **Cancelamento** (`reservas/cancelar.js`): o cliente cancela em Minhas reservas, vê antes quanto volta (`simular: true`) e recebe o reembolso pela política gravada na reserva; a empresa cancela pelo painel e devolve tudo. A comissão é estornada na mesma proporção.
- **Reagendamento** (`reservas/reagendar.js`): reserva por hora confirmada, até 24 h antes, com valor recalculado.
- **Rotinas** (`GET /rotinas`, com `Authorization: Bearer CRON_SECRET`): expira pré-reservas e cancela a cobrança pendente, lembra 24 h antes, conclui reservas em uso esquecidas, renova as séries até 3 meses à frente, gera faturas, vence cancelamentos e marca inadimplência.
- **E-mails de reserva**: `notificar(..., { email: true })` manda o mesmo aviso do sino por e-mail (modelo `aviso`).
- **Avaliações**: o cliente avalia a reserva concluída; a página do espaço lista as avaliações e a empresa responde em Painel > Avaliações.
- **Financeiro da empresa** (`GET /financeiro`, Painel > Financeiro): extrato de receita, comissão e reembolsos, com o líquido do período.
- **Relatórios e comprovantes em PDF** (`reservas/extrato.js`, página `RelatorioReservas`): relatório de reservas da empresa por espaço (`GET /relatorios/reservas`, Painel > Relatórios) e extrato do cliente por empresa (`GET /eu/extrato`, Minhas reservas), com subtotal por grupo e total geral de valor, desconto, pago e reembolsado; período de até 366 dias. O recibo da reserva vira comprovante de cancelamento quando a reserva é cancelada e lista os reembolsos.
- **Primeiros passos** (`GET /empresa/primeiros-passos`): checklist no painel até o primeiro espaço aparecer na vitrine.
- **Termos de uso** (`/termos`), política de privacidade atualizada, `robots.txt`, `sitemap.xml`, Open Graph e CI no GitHub Actions.
- Sessão: o JWT leva a versão da senha; trocar a senha ou excluir a conta derruba os tokens antigos.

### Decisões e desvios da especificação
| Decisão | Motivo |
|---|---|
| Gateway simulado no lugar da Asaas | Projeto de demonstração: nenhum dinheiro circula e nenhum dado de cartão chega ao servidor. Para ligar a Asaas, `criarCobranca` passa a chamar a API dela e o webhook real chama `processar()` com o id do evento. |
| Idempotência pelo `webhook_evento.evento_id` | A segunda entrega do mesmo evento não faz nada. |
| Pagar depois do prazo da pré-reserva é recusado | No simulador, o pagamento é a própria chamada. Com gateway real, vira reembolso automático. |
| Política padrão sem política no espaço: 100% até 7 dias, 50% até 2 dias, 0 depois | A ERS cita a política padrão sem fixar valores. Mostrada nos Termos de uso. |
| Reembolso de pagamento "no local" fica `pendente` | A empresa devolve o dinheiro por fora; o painel financeiro mostra o total a devolver. |
| Reagendar exige novo total maior ou igual ao já pago | O que foi pago continua valendo; para um horário mais barato, o cliente cancela e reserva de novo. |
| Lembrete deduplicado por `mensagem_log` (`lembrete:<codigo>`) | Funciona mesmo quando o cliente desliga o aviso no sino. |
| Inadimplência após 5 dias de fatura vencida | Os espaços saem da vitrine (RN09); a baixa da fatura volta a assinatura para ativa. |
| Vercel Cron 1x por dia (`apps/api/vercel.json`) + cron-job.org a cada 5 min | O plano Hobby só roda cron diário. A expiração também é vista na hora pelas consultas, então o atraso não libera nem prende horário. |
| Rate limit de escrita (30/min) em reserva, pagamento e ações do cliente | Contador em memória, um por instância serverless; para limite global, store no Postgres ou Redis. |
| Sem página de preços pública | A página Para empresas mantém o plano sob medida, decisão anterior do autor. |
| WhatsApp (#22) e ocultar/denunciar avaliação ficam para depois | Precisam de conta na Meta e de moderação pelo admin. |

## Preparação para produção (07/12/2026)

- As fotos reais das empresas saíram de `apps/api/prisma/fotos-seed` e foram para `apps/web/public/fotos/seed`. O seed grava `/fotos/seed/...`, servido pelo próprio site, e não precisa mais de envio manual ao bucket `espacos`.
- Quatro fotos que só existiam no Storage do projeto de desenvolvimento passaram a usar as fotos genéricas do site.
- O seed quebrava num banco novo: a foto `escola-flamengo-fachada.jpg` estava em dois espaços, e `espaco_foto.caminho` é único. Corrigido com sufixo `?society`.
- Limpeza: cópia salva da LGPD (`LGDP_files/`) removida, figuras do pré-projeto movidas para `Docs/figuras`, `export` sem uso removido de 28 funções.
- README reescrito com badges, mapa dos requisitos da disciplina, arquitetura e passo a passo do deploy.

## Deploy na Vercel e acessibilidade (09/12/2026)

Marco M4. Site em `https://weloc.vercel.app` e API em `https://weloc-api.vercel.app`, com o banco do Supabase (`weloc-dev`, região `sa-east-1`) em produção.

### Entregue
- **Entrada de função da Vercel** (`apps/api/api/index.js`): a Vercel só publica como função o que está em `api/`. O arquivo reexporta o `app` do Express e o `rewrites` do `vercel.json` manda todo `/(.*)` para ele. Sem isso, toda rota respondia 404.
- **`functions.includeFiles`** no `apps/api/vercel.json`: `src/generated/prisma/**`. O rastreador de dependências da Vercel não segue um import `.ts` feito de um arquivo `.js`, então o client gerado pelo Prisma ficava de fora do pacote e a função quebrava com `ERR_MODULE_NOT_FOUND` em tempo de execução, mesmo com o build verde.
- **Contraste WCAG AA**: `.marca` e `.monograma` passaram de `$fraco` para `$apagado` (2,10:1 para 5,75:1). O `.logo span` em `$lima-logo` continua como está, pela exceção de logotipo da WCAG 1.4.3.
- **Uma requisição de categorias por sessão** (`useCategorias()` em `apps/web/src/api.js`): o Layout e cada página pediam a mesma lista em paralelo. Agora é uma promessa reaproveitada, o que tirou 2,5 s do caminho crítico medido no PageSpeed.
- **Fotos reduzidas pela metade** (8,6 MB para 4,1 MB), recomprimidas com `sips`, mantendo o arquivo original sempre que a versão nova ficava maior.

### Decisões e desvios da especificação
| Decisão | Motivo |
|---|---|
| Dois projetos na Vercel (`weloc-api` com raiz `apps/api`, `weloc` com raiz `apps/web`) em vez do "multi-service project" | O modo multi-service exige um `vercel.json` novo na raiz com a seção `services`. Os dois `vercel.json` por app já funcionavam, e reestruturar às vésperas da entrega não se pagava. |
| O projeto `weloc-dev` do Supabase é também o de produção | O plano gratuito dá dois projetos e os dois já estavam em uso. O banco de testes continua sendo o `weloc_teste` local. |
| O cron diário (`GET /api/v1/rotinas`) também serve para manter o Supabase acordado | O plano gratuito pausa o projeto após 7 dias sem atividade, o que já derrubou o banco uma vez. A rotina escreve no banco todo dia às 9h. |
| Sem `BREVO_API_KEY` em produção | `enviarEmail` registra o link no log e retorna, sem erro. O login não exige e-mail verificado e os usuários do seed já vêm verificados, então a demonstração roda inteira. Perde-se o e-mail real de redefinição de senha. |
| Os 26 avisos de "RLS sem policy" do verificador do Supabase ficam como estão | É o comportamento desejado: sem policy e com `anon`/`authenticated` revogados, ninguém alcança as tabelas por fora. Quem lê é a API, pelo dono do banco. O `btree_gist` em `public` sustenta a restrição `reserva_sem_sobreposicao`. |

## Limpeza do histórico e proteção do banco de teste (09/12/2026)

### Autoria dos commits
- As linhas `Co-Authored-By` e `Generated with Claude Code` saíram de todos os 118 commits (`git filter-repo`) e das descrições de 18 PRs (#25 a #48). Todos os SHAs mudaram, com force-push em `main`, `developer` e nas branches de feature; cópia do estado anterior em `~/weloc-backup-pre-rewrite.bundle`.
- As abas "Commits" dos PRs já fechados continuam mostrando os commits originais: o GitHub congela esse conteúdo em `refs/pull/N/head` e só o suporte apaga. O histórico das branches, que é o que aparece em qualquer clone, está limpo.
- O force-push disparou um redeploy de produção (`462655b`) e previews em todas as branches. Produção subiu sem erro.

### Banco de teste
- `TESTE_DATABASE_URL` apontava para o servidor do Supabase, o mesmo que atende a produção, e o `npm test` roda `prisma migrate reset --force`. Agora aponta para o contêiner local (`localhost:5434/weloc_teste`).
- `vitest.config.js` ganhou uma terceira verificação: recusa qualquer host que não seja `localhost`, junto das duas que já existiam (variável definida e diferente de `DATABASE_URL`/`DIRECT_URL`).

### Verificação de produção
Site, `/saude`, rotas públicas da vitrine, 404 de espaço inexistente, 401 sem token, login inválido, CORS e HSTS conferidos no ar; nenhum erro de runtime na Vercel nas 24 h; `npm run lint` limpo e 102 testes passando.

### Pendências conhecidas
| Pendência | Situação |
|---|---|
| `DATABASE_URL` e `DIRECT_URL` também marcados para `preview` na Vercel | Todo preview escreve no banco de produção. O schema está protegido (o `migrate deploy` só roda em produção), os dados não. |
| Projeto `we-loc-br` na Vercel | Terceiro projeto, duplicado, falha em todo deploy e não serve nenhum domínio. Só `weloc` e `weloc-api` estão no ar. |
