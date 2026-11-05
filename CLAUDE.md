# WeLoc BR: convenções

Projeto acadêmico individual (IFTO), com entrega em 23/11/2026. Sprints semanais. O histórico e as decisões estão em [Docs/HISTORICO.md](Docs/HISTORICO.md). O sistema visual (cores, tipografia, componentes) está em [Docs/DESIGN.md](Docs/DESIGN.md).

## Regras de trabalho
- Crie só o que é usado na sprint atual. Nada de pastas vazias, reexportações, placeholders ou TODO de sprint futura.
- Código, tabelas, rotas e mensagens em português. Comentários só onde a regra não é óbvia.
- Commits pequenos em Conventional Commits, em português e **sem emoji**: `feat(auth): cadastro de cliente pessoa física`. Esta regra vale mesmo que alguma skill de commit sugira emojis.

## Branches
- `main`: produção (deploy da Vercel). Só recebe merge vindo de `developer`.
- `developer`: integração. Ajustes do dia a dia e o merge das features acontecem aqui.
- Cada alteração vira uma branch própria criada a partir da `developer` (`feature/<nome-curto>`, ou `fix/<nome-curto>` para correção). Ela abre um PR para `developer` com `Closes #<issue>`, e nunca se commita direto na `main`.
- As issues do GitHub seguem os pacotes da EAP (título `[1.4.4] ...`) e os marcos M2, M3 e M4.
- Nunca peça nem manipule senhas. Segredos ficam no `apps/api/.env` (fora do Git) e na Vercel. Não leia o `.env`.
- Arquivos .md de documentação ficam em `Docs/`. README.md e CLAUDE.md ficam na raiz.

## Stack (apps/api)
- Node 24, ES Modules, Express 5 (erros assíncronos nativos, sem wrapper).
- Prisma 7 com o gerador `prisma-client`, saída em `src/generated/prisma` (TypeScript importado pelo type-stripping do Node), adapter `@prisma/adapter-pg` e `prisma.config.js`.
- Supabase: `DATABASE_URL` = pooler 6543 com `pgbouncer=true`; `DIRECT_URL` = 5432, só para o CLI.
- Zod 4 em toda entrada (`z.strictObject`), com OpenAPI gerado por `zod-openapi` e servido em `/api/v1/docs`.
- JWT próprio (8 h), bcryptjs, Day.js no fuso `America/Araguaina`, pino com redact.

## Organização
- Arquivos pequenos (até ~100 linhas), um por assunto: `src/app.js`, `src/lib/` (utilitários; campos Zod comuns em `campos.js`) e `src/modulos/`.
- Módulo pequeno é um arquivo (`modulos/eu.js`); módulo grande vira pasta, com um arquivo por assunto (`modulos/espacos/tarifas.js`). Nada de camadas, pastas vazias ou arquivos sem uso.
- Cada arquivo segue a ordem: imports, schemas Zod (os das rotas no objeto `s`), funções de regra + banco e, se tiver rotas, `export default r` no fim, registrado na lista do `app.js`.
- As rotas são declaradas com `criarRotas(prefixo, tag)` ([src/lib/rota.js](apps/api/src/lib/rota.js)):
  - opções: `{ resumo, corpo, params, query, perfis, status }`;
  - o handler devolve `{ data, meta? }`;
  - a validação e o OpenAPI saem dessa mesma declaração.
- `perfis`: ausente = rota pública; `[]` = qualquer usuário logado; `['gestor']` = só esse perfil.
- Erros: `throw new ErroApi(status, codigo, mensagem)` ou os atalhos de [src/lib/erros.js](apps/api/src/lib/erros.js).

## Regras de segurança que não podem quebrar
- O `empresa_id` vem sempre de `req.usuario.empresaId`, nunca do corpo ou da URL. Recurso de outra empresa responde **404**.
- Valores, status e `empresa_id` nunca vêm do cliente quando quem decide é o servidor.
- Limite de plano e "ao menos um gestor": dentro de `$transaction` com `travarEmpresaComPlano` / `SELECT ... FOR UPDATE`.
- SQL bruto só com `` $queryRaw`...` `` parametrizado.
- Login: mensagem genérica, bloqueio no banco (5 tentativas → 15 min).
- Tokens de e-mail, senha e convite: só o hash sha256 vai para a tabela `token`, com uso único e expiração.
- Dinheiro sempre em centavos (`Int`). Datas gravadas em UTC (`timestamptz`); colunas TIME trafegam como `HH:mm`.
- Reserva: o `periodo`/`periodo_bloqueio` usa `tstzrange` (Unsupported no Prisma), então é gravado via SQL. A restrição `reserva_sem_sobreposicao` (EXCLUDE gist) garante RN01.

## Banco
- O schema fica em `prisma/schema/`, um `.prisma` por assunto. Mudança de schema: edite o arquivo do assunto e rode `npx prisma migrate dev --create-only --name <nome>` em `apps/api`. Revise o SQL e aplique com `npm run db:migrate`.
- Toda tabela nova precisa de RLS ligado (a migração inicial cobre as existentes e revoga `anon`/`authenticated`).
- Testes usam o banco `weloc_teste`, recriado a cada `npm test`, e rodam em sequência.

## Comandos (raiz)
`npm run dev` · `npm test` · `npm run lint` · `npm run db:migrate` · `npm run db:seed`
