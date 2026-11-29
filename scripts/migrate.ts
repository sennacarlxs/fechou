import './env';
import { migrate } from 'drizzle-orm/neon-http/migrator';
import { getDb } from '../api/_lib/db';
import { required } from './env';

required('DATABASE_URL');
migrate(getDb(), { migrationsFolder: 'drizzle' })
  .then(() => console.log('✔ Migrações aplicadas.'))
  .catch((err) => {
    console.error('Falha na migração:', err);
    process.exit(1);
  });
