import { and, desc, eq, sql } from 'drizzle-orm';
import { getDb } from '../db';
import { cardInvoices, incomeEntries, investments, paymentMethods, transactions } from '../schema';
import { HttpError, parse, type Route } from '../http';
import { num } from '../queries';
import { addMonths, invoiceMonth } from '../../../shared/months';
import { cardInvoiceSchema, copyMoneySchema, monthSchema, moneyEntrySchema, patchMoneyEntrySchema } from '../../../shared/schemas';
import type { MoneyEntryDTO, MoneyResponse } from '../../../shared/types';

// Salário e investimentos são pessoais do dono: todas as rotas daqui são 'owner'.
const tables = { income: incomeEntries, investment: investments } as const;

async function listEntries(table: typeof incomeEntries | typeof investments, userId: string, month: string): Promise<MoneyEntryDTO[]> {
  const rows = await getDb()
    .select({ id: table.id, description: table.description, amount: table.amount })
    .from(table)
    .where(and(eq(table.userId, userId), eq(table.referenceMonth, month)))
    .orderBy(desc(table.amount), table.description);
  return rows.map((r) => ({ ...r, amount: num(r.amount) }));
}

export async function getMoney(userId: string, month: string): Promise<MoneyResponse> {
  const [incomes, invs, byOrigin] = await Promise.all([
    listEntries(incomeEntries, userId, month),
    listEntries(investments, userId, month),
    getDb()
      .select({ name: paymentMethods.name, total: sql<string>`sum(${transactions.amount})` })
      .from(transactions)
      .innerJoin(paymentMethods, eq(transactions.paymentMethodId, paymentMethods.id))
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.referenceMonth, month),
          // origens de terceiros (ex.: empréstimo de outra pessoa) não entram nas minhas contas
          eq(paymentMethods.thirdParty, false),
        ),
      )
      .groupBy(paymentMethods.name)
      .orderBy(desc(sql`sum(${transactions.amount})`)),
  ]);
  const cents = (list: { amount: number }[]) => list.reduce((s, r) => s + Math.round(r.amount * 100), 0);
  const income = cents(incomes);
  const invested = cents(invs);
  const spentByOrigin = byOrigin.map((r) => ({ name: r.name, total: num(r.total) }));
  const spent = spentByOrigin.reduce((s, r) => s + Math.round(r.total * 100), 0);
  return {
    month,
    incomes,
    investments: invs,
    spent: spent / 100,
    spentByOrigin,
    totals: { income: income / 100, invested: invested / 100, spent: spent / 100, left: (income - invested - spent) / 100 },
  };
}

const entryRoutes = (kind: keyof typeof tables, path: string, label: string): Route[] => {
  const table = tables[kind];
  return [
    {
      method: 'POST',
      path,
      auth: 'owner',
      async handler({ user, body }) {
        const input = parse(moneyEntrySchema, body);
        const [row] = await getDb()
          .insert(table)
          .values({ userId: user.id, description: input.description, amount: input.amount.toFixed(2), referenceMonth: input.referenceMonth })
          .returning({ id: table.id });
        return { id: row.id };
      },
    },
    {
      method: 'PATCH',
      path: `${path}/:id`,
      auth: 'owner',
      async handler({ user, params, body }) {
        const patch = parse(patchMoneyEntrySchema, body);
        const set: { description?: string; amount?: string } = {};
        if (patch.description !== undefined) set.description = patch.description;
        if (patch.amount !== undefined) set.amount = patch.amount.toFixed(2);
        const updated = await getDb()
          .update(table)
          .set(set)
          .where(and(eq(table.id, params.id), eq(table.userId, user.id)))
          .returning({ id: table.id });
        if (!updated[0]) throw new HttpError(404, `${label} não encontrado`);
        return { ok: true };
      },
    },
    {
      method: 'DELETE',
      path: `${path}/:id`,
      auth: 'owner',
      async handler({ user, params }) {
        const deleted = await getDb()
          .delete(table)
          .where(and(eq(table.id, params.id), eq(table.userId, user.id)))
          .returning({ id: table.id });
        if (!deleted[0]) throw new HttpError(404, `${label} não encontrado`);
        return { ok: true };
      },
    },
  ];
};

export const moneyRoutes: Route[] = [
  {
    method: 'GET',
    path: '/card-invoice',
    auth: 'owner',
    async handler({ user, query }) {
      const month = parse(monthSchema, query.get('month') ?? invoiceMonth());
      const [row] = await getDb()
        .select({ amount: cardInvoices.amount })
        .from(cardInvoices)
        .where(and(eq(cardInvoices.userId, user.id), eq(cardInvoices.referenceMonth, month)))
        .limit(1);
      return { amount: row ? num(row.amount) : null };
    },
  },
  {
    method: 'POST',
    path: '/card-invoice',
    auth: 'owner',
    async handler({ user, body }) {
      const { month, amount } = parse(cardInvoiceSchema, body);
      await getDb()
        .insert(cardInvoices)
        .values({ userId: user.id, referenceMonth: month, amount: amount.toFixed(2) })
        .onConflictDoUpdate({
          target: [cardInvoices.userId, cardInvoices.referenceMonth],
          set: { amount: amount.toFixed(2), updatedAt: sql`now()` },
        });
      return { ok: true };
    },
  },
  {
    method: 'DELETE',
    path: '/card-invoice',
    auth: 'owner',
    async handler({ user, query }) {
      const month = parse(monthSchema, query.get('month') ?? '');
      await getDb().delete(cardInvoices).where(and(eq(cardInvoices.userId, user.id), eq(cardInvoices.referenceMonth, month)));
      return { ok: true };
    },
  },
  {
    method: 'GET',
    path: '/money',
    auth: 'owner',
    async handler({ user, query }) {
      const month = parse(monthSchema, query.get('month') ?? invoiceMonth());
      return getMoney(user.id, month);
    },
  },
  {
    // Traz do mês anterior o que ainda não existe neste mês (salário e investimentos fixos).
    method: 'POST',
    path: '/money/copy-previous',
    auth: 'owner',
    async handler({ user, body }) {
      const { month } = parse(copyMoneySchema, body);
      const prev = addMonths(month, -1);
      const db = getDb();
      let copied = 0;
      for (const table of [incomeEntries, investments]) {
        const existing = await listEntries(table, user.id, month);
        if (existing.length > 0) continue;
        const source = await listEntries(table, user.id, prev);
        if (source.length === 0) continue;
        await db
          .insert(table)
          .values(source.map((r) => ({ userId: user.id, description: r.description, amount: r.amount.toFixed(2), referenceMonth: month })));
        copied += source.length;
      }
      return { copied };
    },
  },
  ...entryRoutes('income', '/income', 'Entrada'),
  ...entryRoutes('investment', '/investments', 'Investimento'),
];
