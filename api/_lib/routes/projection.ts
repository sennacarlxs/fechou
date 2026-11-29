import { and, eq, gte, lte, sql, isNotNull } from 'drizzle-orm';
import { getDb } from '../db';
import { installmentPlans, recurringItems, transactions, users } from '../schema';
import type { Route } from '../http';
import { cents } from '../queries';
import { addMonths, invoiceMonth } from '../../../shared/months';
import type { KindTotals, ProjectionMonth } from '../../../shared/types';

const empty = (): KindTotals => ({ parcela: 0, recorrente: 0, avulso: 0 });

/**
 * Projeção de `count` meses a partir de `start` (inclusive).
 * Parcelas e avulsos vêm das cobranças reais; recorrentes dos meses ainda não gerados
 * pelo cron entram como projeção a partir de recurring_items.
 */
export async function getProjection(start: string, count = 12): Promise<ProjectionMonth[]> {
  const db = getDb();
  const end = addMonths(start, count - 1);
  const months = Array.from({ length: count }, (_, i) => addMonths(start, i));

  // valores em centavos por mês / tipo / "meu" vs "outros"
  const acc = new Map<string, { mine: KindTotals; others: KindTotals }>(
    months.map((m) => [m, { mine: empty(), others: empty() }]),
  );

  const real = await db
    .select({
      month: sql<string>`to_char(${transactions.referenceMonth}, 'YYYY-MM-DD')`,
      kind: transactions.kind,
      role: users.role,
      total: sql<string>`sum(${transactions.amount})`,
    })
    .from(transactions)
    .innerJoin(users, eq(transactions.userId, users.id))
    .where(and(gte(transactions.referenceMonth, start), lte(transactions.referenceMonth, end)))
    .groupBy(transactions.referenceMonth, transactions.kind, users.role);
  for (const r of real) {
    const slot = acc.get(r.month);
    if (slot) (r.role === 'owner' ? slot.mine : slot.others)[r.kind] += cents(r.total);
  }

  // recorrentes ainda não geradas
  const items = await db
    .select({
      id: recurringItems.id,
      amount: recurringItems.amount,
      startMonth: recurringItems.startMonth,
      endMonth: recurringItems.endMonth,
      role: users.role,
    })
    .from(recurringItems)
    .innerJoin(users, eq(recurringItems.userId, users.id));
  const generated = await db
    .select({
      itemId: transactions.recurringItemId,
      month: sql<string>`to_char(${transactions.referenceMonth}, 'YYYY-MM-DD')`,
    })
    .from(transactions)
    .where(
      and(isNotNull(transactions.recurringItemId), gte(transactions.referenceMonth, start), lte(transactions.referenceMonth, end)),
    );
  const done = new Set(generated.map((g) => `${g.itemId}|${g.month}`));
  for (const item of items) {
    for (const m of months) {
      // o mês inicial é o corrente: ele só tem cobranças reais (geradas ao criar ou pelo cron)
      if (m <= start || m < item.startMonth || (item.endMonth && m > item.endMonth)) continue;
      if (done.has(`${item.id}|${m}`)) continue;
      const slot = acc.get(m)!;
      (item.role === 'owner' ? slot.mine : slot.others).recorrente += cents(item.amount);
    }
  }

  // parcelamentos que terminam em cada mês
  const endings = await db
    .select({
      id: installmentPlans.id,
      description: installmentPlans.description,
      userName: users.name,
      userRole: users.role,
      lastMonth: sql<string>`to_char(max(${transactions.referenceMonth}), 'YYYY-MM-DD')`,
    })
    .from(installmentPlans)
    .innerJoin(users, eq(installmentPlans.userId, users.id))
    .innerJoin(transactions, eq(transactions.installmentPlanId, installmentPlans.id))
    .groupBy(installmentPlans.id, installmentPlans.description, users.name, users.role);

  return months.map((month) => {
    const { mine, others } = acc.get(month)!;
    const toReais = (k: KindTotals): KindTotals => ({
      parcela: k.parcela / 100,
      recorrente: k.recorrente / 100,
      avulso: k.avulso / 100,
    });
    const total = (mine.parcela + mine.recorrente + mine.avulso + others.parcela + others.recorrente + others.avulso) / 100;
    return {
      month,
      mine: toReais(mine),
      others: toReais(others),
      total,
      endingPlans: endings
        .filter((e) => e.lastMonth === month)
        .map((e) => ({ id: e.id, description: e.description, userName: e.userName, userRole: e.userRole })),
    };
  });
}

export const projectionRoutes: Route[] = [
  {
    method: 'GET',
    path: '/projection',
    auth: 'owner',
    async handler() {
      return { months: await getProjection(invoiceMonth(), 12) };
    },
  },
];
