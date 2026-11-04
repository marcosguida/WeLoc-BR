import { defineConfig } from 'prisma/config';

try {
  process.loadEnvFile();
} catch {
  // sem .env (Vercel, CI): as variáveis já vêm do ambiente
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'node --env-file-if-exists=.env prisma/seed.js',
  },
  datasource: {
    // CLI (migrate) usa a conexão direta; a aplicação usa DATABASE_URL (pooler) em src/lib/prisma.js
    url: process.env.DIRECT_URL,
  },
});
