import { defineConfig } from 'vitest/config';

try {
  process.loadEnvFile();
} catch {
  // CI: variáveis já vêm do ambiente
}

if (!process.env.TESTE_DATABASE_URL) throw new Error('Defina TESTE_DATABASE_URL (banco descartável, recriado a cada npm test)');
if ([process.env.DATABASE_URL, process.env.DIRECT_URL].includes(process.env.TESTE_DATABASE_URL)) {
  throw new Error('TESTE_DATABASE_URL precisa ser diferente de DATABASE_URL e DIRECT_URL: os testes apagam o banco');
}
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.TESTE_DATABASE_URL)) {
  throw new Error('TESTE_DATABASE_URL precisa apontar para um banco local (localhost): os testes rodam "prisma migrate reset" e apagam tudo');
}

export default defineConfig({
  test: {
    globalSetup: './tests/setup-global.js',
    fileParallelism: false, // todos os arquivos usam o mesmo banco de teste
    testTimeout: 30_000,
    hookTimeout: 120_000,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: process.env.TESTE_DATABASE_URL,
      BREVO_API_KEY: '',
      SUPABASE_URL: '',
    },
  },
});
