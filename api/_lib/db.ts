import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import * as schema from './schema';

let instance: ReturnType<typeof create> | null = null;

function create() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL não configurada');
  return drizzle(neon(url), { schema });
}

export function getDb() {
  if (!instance) instance = create();
  return instance;
}

export type Db = ReturnType<typeof getDb>;
export { schema };
