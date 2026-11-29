import { config } from 'dotenv';

// `vercel env pull` grava .env.local; .env é o fallback.
config({ path: '.env.local', quiet: true });
config({ path: '.env', quiet: true });

export function required(name: string): string {
  const v = process.env[name];
  if (!v) {
    console.error(`Variável de ambiente ausente: ${name}`);
    process.exit(1);
  }
  return v;
}
