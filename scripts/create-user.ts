// Uso: npm run create-user -- --name "Fulano" --email fulano@x.com --password "senha-forte" [--role member|owner]
import './env';
import { getDb } from '../api/_lib/db';
import { users } from '../api/_lib/schema';
import { hashPassword } from '../api/_lib/auth';
import { createUserSchema } from '../shared/schemas';
import { required } from './env';

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  required('DATABASE_URL');
  const parsed = createUserSchema.safeParse({
    name: arg('name'),
    email: arg('email'),
    password: arg('password'),
    role: arg('role') ?? 'member',
  });
  if (!parsed.success) {
    console.error(parsed.error.issues[0]?.message ?? 'Dados inválidos');
    console.error('Uso: npm run create-user -- --name "Nome" --email a@b.com --password "min 8 chars" [--role member|owner]');
    process.exit(1);
  }
  const { name, email, password, role } = parsed.data;
  if (!email || !password) {
    console.error('Informe --email e --password (pessoas sem acesso se cadastram no app, em Ajustes → Pessoas).');
    process.exit(1);
  }
  await getDb().insert(users).values({ name, email, role, passwordHash: await hashPassword(password) });
  console.log(`✔ Usuário ${email} (${role}) criado.`);
}

main().catch((err) => {
  console.error(err?.code === '23505' ? 'Já existe um usuário com esse e-mail.' : err);
  process.exit(1);
});
