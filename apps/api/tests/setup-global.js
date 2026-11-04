import { execSync } from 'node:child_process';

// Recria o banco de teste do zero com as migrações (inclusive EXCLUDE e RLS).
export default function () {
  execSync('npx prisma migrate reset --force', {
    stdio: 'inherit',
    env: { ...process.env, DIRECT_URL: process.env.TESTE_DATABASE_URL },
  });
}
