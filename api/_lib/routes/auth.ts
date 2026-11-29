import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { getDb } from '../db';
import { users } from '../schema';
import { checkPassword, clearSessionCookie, getSessionUser, setSessionCookie } from '../auth';
import { HttpError, parse, type Route } from '../http';
import { loginSchema } from '../../../shared/schemas';

let dummyHash: string | null = null;

export const authRoutes: Route[] = [
  {
    method: 'POST',
    path: '/auth/login',
    auth: 'public',
    async handler({ body, res }) {
      const { email, password } = parse(loginSchema, body);
      const [row] = await getDb().select().from(users).where(eq(users.email, email)).limit(1);
      dummyHash ??= bcrypt.hashSync('fechou-dummy', 10);
      const ok = await checkPassword(password, row?.passwordHash ?? dummyHash);
      if (!row || !ok) throw new HttpError(401, 'E-mail ou senha incorretos');
      setSessionCookie(res, row.id);
      return { user: { id: row.id, name: row.name, email: row.email, role: row.role } };
    },
  },
  {
    method: 'POST',
    path: '/auth/logout',
    auth: 'public',
    async handler({ res }) {
      clearSessionCookie(res);
      return { ok: true };
    },
  },
  {
    method: 'GET',
    path: '/auth/me',
    auth: 'public',
    // Sem sessão responde 200 com user: null (evita erro 401 no console da tela de login).
    async handler({ req }) {
      return { user: await getSessionUser(req) };
    },
  },
];
