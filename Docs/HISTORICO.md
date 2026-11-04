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
- Motor de reservas (cálculo no servidor, código curto, expiração da pré-reserva) e `horários livres dos próximos dias` na página do espaço.
- Pagamentos/split (Asaas), webhooks, assinatura paga, recorrências, financeiro, indicadores, notificações, WhatsApp.
- Rotinas a cada 5 min via cron-job.org numa rota protegida por token.
- Fotos do seed (`seed/*.jpg`) precisam ser enviadas ao bucket `espacos` para aparecerem na vitrine.
