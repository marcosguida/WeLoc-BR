import pg from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { attachDatabasePool } from '@vercel/functions';
import { Prisma, PrismaClient } from '../generated/prisma/client.ts';
import { env } from '../config/env.js';

// Um pool por instância da função; o pooler do Supabase (porta 6543) faz o resto.
const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 5 });
attachDatabasePool(pool);

export { Prisma };
export const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
