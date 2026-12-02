# WeLoc BR

Plataforma SaaS de reserva e gestão de espaços (salões de festas, quadras, coworkings, salas de reunião, auditórios e estúdios) em Palmas-TO. Projeto acadêmico do IFTO (CST em Sistemas para Internet).

Monorepo com npm workspaces:

- [apps/api](apps/api): API em Express 5, Prisma 7 e PostgreSQL no Supabase, com deploy na Vercel.
- [apps/web](apps/web): site em React 19, Vite, Bootstrap 5 e Sass. Tem a vitrine pública, a área do cliente, o painel da empresa (`/painel`) e a administração geral (`/admin`).

O histórico de decisões está em [Docs/HISTORICO.md](Docs/HISTORICO.md) e o sistema visual em [Docs/DESIGN.md](Docs/DESIGN.md).

## Setup local (até 10 passos)

1. Instale o Node.js 24 (LTS).
2. `npm install` na raiz. O `postinstall` gera o Prisma Client.
3. Crie o projeto **weloc-dev** no Supabase, na região South America (São Paulo).
4. Copie `apps/api/.env.example` para `apps/api/.env` e preencha as variáveis. As URLs estão em Supabase > **Connect** > ORMs > Prisma. A `TESTE_DATABASE_URL` é a `DIRECT_URL` com `/weloc_teste` no lugar de `/postgres`.
5. Gere o segredo do JWT com `openssl rand -base64 48`.
6. No Supabase, desligue a Data API em Project Settings > Data API. Crie também dois buckets em Storage: `espacos` (público, 5 MB, `image/jpeg` e `image/png`), com as fotos dos espaços, e `documentos` (**privado**, 10 MB, PDF, JPG e PNG), com os documentos das empresas.
7. `npm run db:migrate` cria as tabelas, a restrição de exclusão e o RLS.
8. `npm run db:seed` carrega os dados fictícios de Palmas. Pode rodar quantas vezes quiser.
9. `npm run dev` sobe a API em http://localhost:3000/api/v1 e a documentação em http://localhost:3000/api/v1/docs.
10. Em outro terminal, `npm run dev:web` sobe o site em http://localhost:5173 (o Vite repassa `/api` para a API local). Suba a API antes: sem ela o site mostra erros `ECONNREFUSED` no terminal.
11. `npm test` e `npm run lint` validam tudo.

Contas criadas pelo seed (senhas em `ADMIN_SENHA` e `SEED_SENHA` do `.env`): `admin@weloc.com.br` (administração), `gestor@arenapalmas.exemplo`, `gestor@celebrar.exemplo`, `gestor@flusports.exemplo`, `gestor@escolaflamengo.exemplo`, `gestor@ifto.exemplo`, `gestor@cmto.exemplo`, `gestor@lean.exemplo`, `gestor@mercatto.exemplo` e `gestor@padrealcides.exemplo` (empresas), `ana@cliente.exemplo` e `bruno@cliente.exemplo` (clientes).

## Scripts (raiz)

| Script | O que faz |
|---|---|
| `npm run dev` | API com recarga automática |
| `npm run dev:local` | API usando o Postgres local do Docker (`weloc-postgres`, porta 5434), para redes que bloqueiam o Supabase |
| `npm run dev:web` | Site (Vite) em http://localhost:5173 |
| `npm run build:web` | Gera o site em `apps/web/dist` (na Vercel: projeto com Root Directory `apps/web` e `VITE_API_URL`) |
| `npm test` | Recria o banco `weloc_teste` e roda os testes (Vitest + Supertest) |
| `npm run lint` | ESLint |
| `npm run db:migrate` | `prisma migrate dev` no banco de desenvolvimento |
| `npm run db:seed` | Dados fictícios (categorias, planos, admin, 9 empresas (7 delas locais reais de Palmas com valores aproximados), 21 espaços, 2 clientes, Cliente Fiel de 10% na Arena Palmas e 30 dias de eventos de uso) |

O `.env` e as variáveis da Vercel só guardam segredos; nada disso vai para o Git.

## Variáveis de ambiente

Estão todas documentadas em [apps/api/.env.example](apps/api/.env.example). Segredos ficam só no `.env`, que está fora do Git, e nas variáveis de ambiente da Vercel.

## Deploy (Vercel + Supabase)

- A API usa um projeto da Vercel com **Root Directory `apps/api`**. O site é outro projeto, com **Root Directory `apps/web`**, as variáveis `VITE_API_URL` (e `VITE_WHATSAPP_COMERCIAL`, opcional) e o endereço do site em `CORS_ORIGENS` da API.
- Em Settings → Functions, defina a região **`gru1` (São Paulo)**.
- O Express é detectado sem configuração a partir de `src/app.js`.
- O build roda `prisma generate`. Em **produção**, roda também `prisma migrate deploy`, que usa a `DIRECT_URL`. Previews nunca migram.
- Produção sai da branch `main`; os outros pushes geram previews.
- Cadastre as variáveis do `.env.example` em Production e em Preview. Não cadastre `TESTE_DATABASE_URL`, `ADMIN_*` nem `SEED_SENHA`.
- Para conferir o deploy: `curl https://<projeto>.vercel.app/api/v1/saude`.
- **Rotinas automáticas:** cadastre `CRON_SECRET` na Vercel. O `apps/api/vercel.json` agenda o Vercel Cron 1x por dia (limite do plano Hobby). Para rodar a cada 5 min, crie um job no cron-job.org com `GET https://<api>/api/v1/rotinas` e o cabeçalho `Authorization: Bearer <CRON_SECRET>`.
- **Pagamento:** é simulado (demonstração). O cliente paga a pré-reserva por Pix ou cartão fictícios em Minhas reservas; cartão com final 0002 simula recusa. Nenhum dado de cartão vai ao servidor.

## Padrões da API

- Prefixo `/api/v1`.
- Sucesso: `{ data, meta? }`.
- Erro: `{ erro: { codigo, mensagem, detalhes? } }`.
- Paginação: `?pagina=&limite=` (máximo 50).
- Autenticação: `Authorization: Bearer <jwt>`, com validade de 8 h.
