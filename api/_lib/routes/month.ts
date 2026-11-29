import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { getDb } from '../db';
import { installmentPlans, transactions, users } from '../schema';
import { HttpError, parse, type Route } from '../http';
import { cents, scopeUserId, selectTransactions, toTransactionDTO, num } from '../queries';
import { monthSchema, reimburseSchema, resetMonthSchema } from '../../../shared/schemas';
import { invoiceMonth } from '../../../shared/months';
import type { MonthResponse } from '../../../shared/types';

export async function getMonth(userId: string | undefined, month: string, isOwner: boolean): Promise<MonthResponse> {
  const rows = await selectTransactions()
    .where(and(eq(transactions.referenceMonth, month), userId ? eq(transactions.userId, userId) : undefined))
    .orderBy(asc(sql`lower(categories.name)`), asc(transactions.description), asc(transactions.createdAt));
  const list = rows.map(toTransactionDTO);

  let total = 0;
  let paid = 0;
  for (const t of list) {
    total += cents(t.amount);
    if (t.paid) paid += cents(t.amount);
  }

  let owed: MonthResponse['owed'] = null;
  if (isOwner) {
    const owedRows = await getDb()
      .select({
        userId: users.id,
        name: users.name,
        amount: sql<string>`coalesce(sum(${transactions.amount}), 0)`,
      })
      .from(transactions)
      .innerJoin(users, eq(transactions.userId, users.id))
      .where(and(eq(transactions.referenceMonth, month), eq(users.role, 'member'), eq(transactions.reimbursed, false)))
      .groupBy(users.id, users.name);
    const byUser = owedRows.map((r) => ({ userId: r.userId, name: r.name, amount: num(r.amount) }));
    owed = { total: Math.round(byUser.reduce((s, r) => s + r.amount * 100, 0)) / 100, byUser };
  }

  return {
    month,
    transactions: list,
    totals: { total: total / 100, paid: paid / 100, pending: (total - paid) / 100 },
    owed,
  };
}

export const monthRoutes: Route[] = [
  {
    method: 'GET',
    path: '/month',
    auth: 'any',
    async handler({ user, query }) {
      const month = parse(monthSchema, query.get('month') ?? invoiceMonth());
      const userId = scopeUserId(user, query.get('userId'));
      return getMonth(userId, month, user.role === 'owner');
    },
  },
  {
    // Marca (ou desmarca) como devolvido tudo que um membro deve em um mês. Só o dono.
    method: 'POST',
    path: '/reimburse',
    auth: 'owner',
    async handler({ body }) {
      const { userId, month, reimbursed } = parse(reimburseSchema, body);
      const [target] = await getDb().select({ role: users.role }).from(users).where(eq(users.id, userId)).limit(1);
      if (!target || target.role !== 'member') throw new HttpError(400, 'Só compras de membros podem ser devolvidas');
      const updated = await getDb()
        .update(transactions)
        .set({ reimbursed })
        .where(and(eq(transactions.userId, userId), eq(transactions.referenceMonth, month)))
        .returning({ id: transactions.id });
      return { updated: updated.length };
    },
  },
  {
    // "Refazer o mês do zero": apaga tudo que cai no mês. Parcelas levam o parcelamento inteiro junto
    // (todas as outras parcelas dele); avulsas e recorrentes do mês são removidas. Só o dono.
    method: 'POST',
    path: '/month/reset',
    auth: 'owner',
    async handler({ body }) {
      const { month, userId } = parse(resetMonthSchema, body);
      const db = getDb();
      const scope = and(eq(transactions.referenceMonth, month), userId ? eq(transactions.userId, userId) : undefined);
      const rows = await db
        .select({ id: transactions.id, planId: transactions.installmentPlanId })
        .from(transactions)
        .where(scope);
      if (rows.length === 0) return { deletedTransactions: 0, deletedPlans: 0 };
      const planIds = [...new Set(rows.map((r) => r.planId).filter((x): x is string => !!x))];
      const queries = [];
      if (planIds.length) queries.push(db.delete(installmentPlans).where(inArray(installmentPlans.id, planIds)));
      queries.push(db.delete(transactions).where(scope));
      await db.batch(queries as [(typeof queries)[number], ...(typeof queries)[number][]]);
      return { deletedTransactions: rows.length, deletedPlans: planIds.length };
    },
  },
];
