import { asc, eq, sql } from 'drizzle-orm';
import { getDb } from '../db';
import { categories, paymentMethods, users } from '../schema';
import { HttpError, parse, type Route } from '../http';
import { hashPassword } from '../auth';
import { createUserSchema, nameSchema, patchNameSchema, updateUserSchema } from '../../../shared/schemas';

/** CRUD simples para tabelas com (id, name). Leitura: qualquer usuário logado; escrita: só o dono. */
function nameCrud(base: string, table: typeof categories | typeof paymentMethods, label: string): Route[] {
  return [
    {
      method: 'GET',
      path: base,
      auth: 'any',
      async handler() {
        const items = await getDb().select().from(table).orderBy(asc(sql`lower(${table.name})`));
        return { items };
      },
    },
    {
      method: 'POST',
      path: base,
      auth: 'owner',
      async handler({ body }) {
        const { name } = parse(nameSchema, body);
        const [item] = await getDb().insert(table).values({ name }).returning();
        return { item };
      },
    },
    {
      method: 'PATCH',
      path: `${base}/:id`,
      auth: 'owner',
      async handler({ params, body }) {
        const patch = parse(patchNameSchema, body);
        const set: { name?: string; thirdParty?: boolean } = {};
        if (patch.name !== undefined) set.name = patch.name;
        if (patch.thirdParty !== undefined && table === paymentMethods) set.thirdParty = patch.thirdParty;
        if (Object.keys(set).length === 0) throw new HttpError(400, 'Nada para atualizar');
        const [item] = await getDb().update(table).set(set).where(eq(table.id, params.id)).returning();
        if (!item) throw new HttpError(404, `${label} não encontrado(a)`);
        return { item };
      },
    },
    {
      method: 'DELETE',
      path: `${base}/:id`,
      auth: 'owner',
      async handler({ params }) {
        // FK restrict: se estiver em uso, o Postgres recusa (23503 → 409)
        const deleted = await getDb().delete(table).where(eq(table.id, params.id)).returning({ id: table.id });
        if (!deleted[0]) throw new HttpError(404, `${label} não encontrado(a)`);
        return { ok: true };
      },
    },
  ];
}

const publicUser = { id: users.id, name: users.name, email: users.email, role: users.role };

async function ownerCount(): Promise<number> {
  const [r] = await getDb().select({ n: sql<number>`count(*)::int` }).from(users).where(eq(users.role, 'owner'));
  return r.n;
}

export const adminRoutes: Route[] = [
  ...nameCrud('/categories', categories, 'Categoria'),
  ...nameCrud('/payment-methods', paymentMethods, 'Cartão'),
  {
    method: 'GET',
    path: '/users',
    auth: 'owner',
    async handler() {
      return { users: await getDb().select(publicUser).from(users).orderBy(asc(users.name)) };
    },
  },
  {
    method: 'POST',
    path: '/users',
    auth: 'owner',
    async handler({ body }) {
      const input = parse(createUserSchema, body);
      const [user] = await getDb()
        .insert(users)
        .values({
          name: input.name,
          email: input.email ?? null,
          role: input.role,
          passwordHash: input.password ? await hashPassword(input.password) : null,
        })
        .returning(publicUser);
      return { user };
    },
  },
  {
    method: 'PATCH',
    path: '/users/:id',
    auth: 'owner',
    async handler({ user, params, body }) {
      const input = parse(updateUserSchema, body);
      if (params.id === user.id && input.role && input.role !== 'owner' && (await ownerCount()) <= 1) {
        throw new HttpError(400, 'Precisa existir ao menos um dono');
      }
      const [current] = await getDb().select({ passwordHash: users.passwordHash }).from(users).where(eq(users.id, params.id)).limit(1);
      if (!current) throw new HttpError(404, 'Usuário não encontrado');
      // Quem ainda não tem acesso precisa de e-mail e senha juntos; e quem tem acesso não perde a senha.
      if (!current.passwordHash && Boolean(input.email) !== Boolean(input.password)) {
        throw new HttpError(400, 'Para dar acesso, informe e-mail e senha.');
      }
      if (!current.passwordHash && input.role === 'owner' && !input.password) {
        throw new HttpError(400, 'O dono precisa de e-mail e senha.');
      }
      const set: Partial<typeof users.$inferInsert> = {};
      if (input.name !== undefined) set.name = input.name;
      if (input.email !== undefined) set.email = input.email;
      if (input.role !== undefined) set.role = input.role;
      if (input.password !== undefined) set.passwordHash = await hashPassword(input.password);
      const [updated] = await getDb().update(users).set(set).where(eq(users.id, params.id)).returning(publicUser);
      if (!updated) throw new HttpError(404, 'Usuário não encontrado');
      return { user: updated };
    },
  },
  {
    method: 'DELETE',
    path: '/users/:id',
    auth: 'owner',
    async handler({ user, params }) {
      if (params.id === user.id) throw new HttpError(400, 'Você não pode excluir o próprio usuário');
      // FK restrict: usuário com lançamentos não pode ser excluído (409)
      const deleted = await getDb().delete(users).where(eq(users.id, params.id)).returning({ id: users.id });
      if (!deleted[0]) throw new HttpError(404, 'Usuário não encontrado');
      return { ok: true };
    },
  },
];
