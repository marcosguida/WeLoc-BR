# WeLoc BR

Plataforma SaaS de reserva e gestão de espaços (salões de festas, quadras, coworkings, salas de reunião, auditórios e estúdios) em Palmas-TO. Projeto acadêmico do IFTO (CST em Sistemas para Internet).

Monorepo com npm workspaces. Por enquanto só existe a API em [apps/api](apps/api): Express 5, Prisma 7, PostgreSQL no Supabase e deploy na Vercel.

## Setup local (até 10 passos)

1. Instale o Node.js 24 (LTS).
2. `npm install` na raiz. O `postinstall` gera o Prisma Client.
3. Crie o projeto **weloc-dev** no Supabase, na região South America (São Paulo).
4. Copie `apps/api/.env.example` para `apps/api/.env` e preencha as variáveis. As URLs estão em Supabase > **Connect** > ORMs > Prisma. A `TESTE_DATABASE_URL` é a `DIRECT_URL` com `/weloc_teste` no lugar de `/postgres`.
5. Gere o segredo do JWT com `openssl rand -base64 48`.
6. No Supabase, desligue a Data API em Project Settings > Data API. Crie também o bucket público `espacos` em Storage, com limite de 5 MB e tipos `image/jpeg` e `image/png`.
7. `npm run db:migrate` cria as tabelas, a restrição de exclusão e o RLS.
8. `npm run db:seed` carrega os dados fictícios de Palmas. Pode rodar quantas vezes quiser.
9. `npm run dev` sobe a API em http://localhost:3000/api/v1 e a documentação em http://localhost:3000/api/v1/docs.
10. `npm test` e `npm run lint` validam tudo.

## Testar pelo Swagger

1. Com `npm run dev` rodando, abra http://localhost:3000/api/v1/docs.
2. Em **Autenticação → POST /auth/login**, clique em **Execute** com um usuário do seed:
   - o admin (`ADMIN_EMAIL`);
   - um gestor, como `gestor@arenapalmas.exemplo`;
   - um cliente, como `ana@cliente.exemplo`.

   Gestor e cliente usam a `SEED_SENHA`.
3. O token da resposta vai sozinho para o botão **Authorize** e fica salvo no navegador. As rotas com cadeado já funcionam.
4. Para trocar de perfil, faça login com outro usuário. Para sair, use **Authorize → Logout**.

## Scripts (raiz)

| Script | O que faz |
|---|---|
| `npm run dev` | API com recarga automática |
| `npm test` | Recria o banco `weloc_teste` e roda os testes (Vitest + Supertest) |
| `npm run lint` | ESLint |
| `npm run db:migrate` | `prisma migrate dev` no banco de desenvolvimento |
| `npm run db:seed` | Dados fictícios (categorias, planos, admin, 2 empresas, 4 espaços, 2 clientes) |

## Variáveis de ambiente

Estão todas documentadas em [apps/api/.env.example](apps/api/.env.example). Segredos ficam só no `.env`, que está fora do Git, e nas variáveis de ambiente da Vercel.

## Deploy (Vercel + Supabase)

- O projeto da Vercel usa **Root Directory `apps/api`**. O front-end será outro projeto no mesmo repositório.
- Em Settings → Functions, defina a região **`gru1` (São Paulo)**.
- O Express é detectado sem configuração a partir de `src/app.js`.
- O build roda `prisma generate`. Em **produção**, roda também `prisma migrate deploy`, que usa a `DIRECT_URL`. Previews nunca migram.
- Produção sai da branch `main`; os outros pushes geram previews.
- Cadastre as variáveis do `.env.example` em Production e em Preview. Não cadastre `TESTE_DATABASE_URL`, `ADMIN_*` nem `SEED_SENHA`.
- Para conferir o deploy: `curl https://<projeto>.vercel.app/api/v1/saude`.

## Padrões da API

- Prefixo `/api/v1`.
- Sucesso: `{ data, meta? }`.
- Erro: `{ erro: { codigo, mensagem, detalhes? } }`.
- Paginação: `?pagina=&limite=` (máximo 50).
- Autenticação: `Authorization: Bearer <jwt>`, com validade de 8 h.
