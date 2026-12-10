# WeLoc BR

[![CI](https://github.com/marcosguida/WeLoc-BR/actions/workflows/ci.yml/badge.svg)](https://github.com/marcosguida/WeLoc-BR/actions/workflows/ci.yml)
![Node](https://img.shields.io/badge/Node-24-339933?logo=nodedotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Bootstrap](https://img.shields.io/badge/Bootstrap-5-7952B3?logo=bootstrap&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-4169E1?logo=postgresql&logoColor=white)
![Vercel](https://img.shields.io/badge/deploy-Vercel-000000?logo=vercel&logoColor=white)

Plataforma para reservar espaços em Palmas-TO: quadras, salões de festa, salas de reunião, auditórios e coworkings. O cliente escolhe o espaço, vê os horários livres, faz a pré-reserva e paga. A empresa dona do espaço gerencia agenda, preços, equipe e financeiro num painel próprio.

Projeto acadêmico do IFTO (CST em Sistemas para Internet).

## Requisitos da disciplina

| Pedido | Onde está no WeLoc |
|---|---|
| **Página inicial**: banner, destaques, categorias, ofertas | `/`: hero com busca, carrossel de artes, categorias, espaços em destaque, comparativo de preços e o desconto Cliente Fiel |
| **Catálogo**: nome, foto, descrição, valor, avaliação | `/buscar` (filtros e mapa) e `/espacos/:id` (fotos, descrição, preço a partir de, nota e avaliações) |
| **Serviços / Locação** | Os "produtos" são espaços para locação, por hora, período ou diária, em 8 categorias |
| **Carrinho**: itens, cálculo automático, frete fictício | Pré-reserva: escolha de dia e horário, valor calculado pela API (tarifa, taxa de limpeza e desconto) e pagamento **simulado** por Pix ou cartão |
| **Login**: cadastro, login, recuperação de senha | `/cadastro`, `/entrar`, `/esqueci-senha` (link por e-mail; sem chave do Brevo, o link aparece no log da API) |
| **Painel do cliente**: pedidos, serviços, dados | `/minhas-reservas` (com recibo e extrato), `/notificacoes` e `/perfil` |
| HTML5, CSS3, JavaScript, responsivo, GitHub | React (JSX → HTML5), Sass + Bootstrap 5, layout mobile-first com barra inferior no celular |
| Diferenciais: API, framework CSS, banco, backend | API REST documentada (OpenAPI), Bootstrap, PostgreSQL e Node/Express |
| Acessibilidade básica | Rótulos visíveis, foco visível, `aria-*`, status com texto (não só cor) e respeito a movimento reduzido |

Além disso: painel da empresa (`/painel`) e administração da plataforma (`/admin`).

## Arquitetura

```mermaid
flowchart LR
  U[Navegador] --> W["apps/web<br/>React + Vite + Bootstrap<br/>(Vercel, site estático)"]
  W -- "HTTPS + JSON (JWT)" --> A["apps/api<br/>Express 5 + Zod<br/>(Vercel Function)"]
  A -- Prisma --> DB[("PostgreSQL<br/>Supabase")]
  A -. fotos e documentos .-> S[(Supabase Storage)]
  A -. e-mails .-> B[Brevo]
  C[Vercel Cron] -. "GET /rotinas" .-> A
```

```
apps/
  api/                 API REST (Node 24, Express 5, Prisma 7)
    prisma/schema/     um .prisma por assunto
    prisma/migrations/ SQL versionado (inclui RLS e a trava de horário sobreposto)
    prisma/seed*.js    dados de Palmas para demonstração
    src/app.js         monta as rotas
    src/lib/           utilitários (rotas + OpenAPI, erros, datas, e-mail, storage)
    src/modulos/       um arquivo por assunto: auth, espacos, reservas, pagamentos...
    tests/             Vitest + Supertest em banco descartável
  web/                 site (React 19, React Router, Bootstrap 5, Sass)
    public/fotos/      fotos dos espaços usadas pelo seed
    src/paginas/       vitrine, conta, área do cliente, painel/ e admin/
    src/componentes/   peças reutilizadas (layout, formulários, mapa, gráficos)
Docs/                  ERS, EAP, histórico de decisões, design e figuras
```

Regras que valem em toda a API: tudo é validado com Zod, o `empresa_id` sai sempre do token (nunca do pedido), dinheiro fica em centavos e o banco recusa dois agendamentos no mesmo horário (restrição `EXCLUDE`).

## Rodar localmente

Pré-requisitos: Node 24 e um PostgreSQL (o Supabase ou um Docker local).

Passo a passo:

1. Instale as dependências (também gera o Prisma Client):
   ```bash
   npm install
   ```
2. Copie o `.env` de exemplo e preencha as variáveis (fora do Git): `DATABASE_URL`, `DIRECT_URL`, `JWT_SEGREDO` (mínimo 32 bytes), `CORS_ORIGENS`, `APP_URL` e as contas de demonstração (`ADMIN_EMAIL`, `ADMIN_SENHA`, `SEED_SENHA`):
   ```bash
   cp apps/api/.env.example apps/api/.env
   ```
3. Crie o banco: com Supabase, as variáveis do `.env` já apontam para ele. Sem Supabase, use o Postgres do Docker na porta 5434 — `npm run dev:local` aponta a API para esse Postgres, ou ajuste `DATABASE_URL` e `DIRECT_URL` no `.env` para `postgresql://postgres:weloc_local@localhost:5434/weloc`:
   ```bash
   docker run -d --name weloc-postgres -e POSTGRES_PASSWORD=weloc_local -e POSTGRES_DB=weloc -p 5434:5432 postgres:17-alpine
   ```
4. Crie as tabelas: `npm run db:migrate`.
5. Dados de demonstração: `npm run db:seed`.
6. Suba a API: `npm run dev` (em http://localhost:3000/api/v1) e o site: `npm run dev:web` (em http://localhost:5173).

Confira: `curl http://localhost:3000/api/v1/saude` deve responder `{"data":{"status":"ok","banco":"ok"}}`. Documentação da API: http://localhost:3000/api/v1/docs

**Contas de demonstração** (senhas em `ADMIN_SENHA` e `SEED_SENHA` do `.env`):

| Perfil | E-mail |
|---|---|
| Administração | `admin@weloc.com.br` |
| Empresa | `gestor@arenapalmas.exemplo`, `gestor@celebrar.exemplo`, `gestor@lean.exemplo` e outros 6 |
| Cliente | `ana@cliente.exemplo`, `bruno@cliente.exemplo` |

## Backup do banco

Um backup do schema `public` inclui as tabelas, os dados, os enums, os índices e as restrições da aplicação. As senhas não aparecem em texto puro: `usuario.senha_hash` e `token.token_hash` guardam apenas os hashes (bcrypt / sha256).

Para gerar um backup do schema `public`:

```bash
pg_dump -n public -f weloc_br_backup_public.sql <banco>
```

Guarde o arquivo fora do repositório (ele não vai para o GitHub). Ao restaurar num Postgres novo, antes rode `CREATE EXTENSION IF NOT EXISTS btree_gist;` (a restrição de sobreposição de `reserva` usa `EXCLUDE gist`).

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` / `npm run dev:local` | API com recarga automática (Supabase / Docker) |
| `npm run dev:web` | Site |
| `npm run build:web` | Gera o site em `apps/web/dist` |
| `npm test` | Recria o banco `weloc_teste` e roda os testes da API |
| `npm run lint` | ESLint |
| `npm run db:migrate` / `npm run db:seed` | Migrações e dados de demonstração |

## Deploy (Vercel + Supabase)

São dois projetos na Vercel apontando para este repositório. Produção sai da `main`.

1. **Supabase**: crie o projeto na região São Paulo. Em Storage, crie os buckets `espacos` (público, 5 MB, JPG/PNG) e `documentos` (privado, 10 MB, PDF/JPG/PNG). Desligue a Data API.
2. **API**: novo projeto na Vercel com Root Directory `apps/api` e região de funções `gru1`. Cadastre as variáveis de [apps/api/.env.example](apps/api/.env.example), menos `TESTE_DATABASE_URL`, `ADMIN_*` e `SEED_SENHA`. O build gera o Prisma Client e, em produção, aplica as migrações.
3. **Site**: novo projeto com Root Directory `apps/web` e a variável `VITE_API_URL=https://<api>.vercel.app/api/v1`.
4. Volte à API e preencha `CORS_ORIGENS` e `APP_URL` com o endereço do site. Faça um redeploy.
5. Carregue os dados de demonstração uma vez, do seu computador, com o `.env` apontando para o banco de produção: `npm run db:seed`.
6. Confira: `curl https://<api>.vercel.app/api/v1/saude` deve responder `{"data":{"status":"ok","banco":"ok"}}`.

O pagamento é simulado: nenhum dado de cartão vai ao servidor, e um cartão com final 0002 simula recusa. As rotinas (expirar pré-reservas, lembretes, faturas) rodam 1x por dia pelo Vercel Cron com `CRON_SECRET`. Para rodar a cada 5 minutos, agende `GET /api/v1/rotinas` no cron-job.org com o cabeçalho `Authorization: Bearer <CRON_SECRET>`.

## Padrões da API

- Prefixo `/api/v1`, autenticação `Authorization: Bearer <jwt>` (8 h).
- Sucesso `{ data, meta? }`, erro `{ erro: { codigo, mensagem, detalhes? } }`.
- Paginação `?pagina=&limite=` (máximo 50).

## Documentos

- [Histórico de sprints e decisões](Docs/HISTORICO.md)
- [Sistema visual](Docs/DESIGN.md)
- Especificação (ERS), EAP, pré-projeto e termo de abertura em [Docs/](Docs/)
