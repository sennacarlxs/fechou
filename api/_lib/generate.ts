import { randomUUID } from 'node:crypto';
import { and, eq, gte, isNull, lte, or } from 'drizzle-orm';
import type { Db } from './db';
import { installmentPlans, recurringItems, transactions } from './schema';
import { addMonths } from '../../shared/months';

const money = (n: number) => n.toFixed(2);

export interface NewPlan {
  userId: string;
  description: string;
  installmentAmount: number;
  totalInstallments: number;
  currentInstallment: number;
  /** Mês em que a parcela atual cai. */
  referenceMonth: string;
  categoryId: string;
  paymentMethodId: string;
}

/**
 * Cria o plano e gera todas as parcelas de uma vez (atomicamente, via batch).
 * first_month = mês da parcela atual − (parcela atual − 1).
 * Parcelas de meses anteriores a `today` já nascem como pagas.
 */
export async function createInstallmentPlan(db: Db, p: NewPlan, today: string): Promise<string> {
  const id = randomUUID();
  const firstMonth = addMonths(p.referenceMonth, -(p.currentInstallment - 1));
  const rows = Array.from({ length: p.totalInstallments }, (_, i) => {
    const month = addMonths(firstMonth, i);
    return {
      userId: p.userId,
      description: p.description,
      amount: money(p.installmentAmount),
      referenceMonth: month,
      kind: 'parcela' as const,
      installmentPlanId: id,
      installmentNumber: i + 1,
      categoryId: p.categoryId,
      paymentMethodId: p.paymentMethodId,
      paid: month < today,
    };
  });
  await db.batch([
    db.insert(installmentPlans).values({
      id,
      userId: p.userId,
      description: p.description,
      installmentAmount: money(p.installmentAmount),
      totalInstallments: p.totalInstallments,
      firstMonth,
      categoryId: p.categoryId,
      paymentMethodId: p.paymentMethodId,
    }),
    db.insert(transactions).values(rows),
  ]);
  return id;
}

export interface NewRecurring {
  userId: string;
  description: string;
  amount: number;
  startMonth: string;
  endMonth: string | null;
  variable?: boolean;
  categoryId: string;
  paymentMethodId: string;
}

export async function createRecurringItem(db: Db, r: NewRecurring, currentMonth: string): Promise<string> {
  const [row] = await db
    .insert(recurringItems)
    .values({
      userId: r.userId,
      description: r.description,
      amount: money(r.amount),
      startMonth: r.startMonth,
      endMonth: r.endMonth,
      variable: r.variable ?? false,
      categoryId: r.categoryId,
      paymentMethodId: r.paymentMethodId,
    })
    .returning({ id: recurringItems.id });
  await generateRecurring(db, currentMonth, row.id);
  return row.id;
}

/**
 * Gera as cobranças recorrentes de um mês. Idempotente: o índice único
 * (recurring_item_id, reference_month) + ON CONFLICT DO NOTHING impede duplicatas.
 */
export async function generateRecurring(db: Db, month: string, itemId?: string): Promise<number> {
  const items = await db
    .select()
    .from(recurringItems)
    .where(
      and(
        lte(recurringItems.startMonth, month),
        or(isNull(recurringItems.endMonth), gte(recurringItems.endMonth, month)),
        itemId ? eq(recurringItems.id, itemId) : undefined,
      ),
    );
  if (items.length === 0) return 0;
  const inserted = await db
    .insert(transactions)
    .values(
      items.map((i) => ({
        userId: i.userId,
        description: i.description,
        amount: i.amount,
        referenceMonth: month,
        kind: 'recorrente' as const,
        recurringItemId: i.id,
        categoryId: i.categoryId,
        paymentMethodId: i.paymentMethodId,
        estimated: i.variable,
      })),
    )
    .onConflictDoNothing()
    .returning({ id: transactions.id });
  return inserted.length;
}
