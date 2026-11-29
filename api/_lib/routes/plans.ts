import { and, eq, sql } from 'drizzle-orm';
import { getDb } from '../db';
import { categories, installmentPlans, paymentMethods, transactions, users } from '../schema';
import { HttpError, parse, type Route } from '../http';
import { num, resolveTargetUser, scopeUserId } from '../queries';
import { createInstallmentPlan } from '../generate';
import { createPlanSchema } from '../../../shared/schemas';
import { currentMonth, monthDiff } from '../../../shared/months';
import type { PlanDTO } from '../../../shared/types';

export async function listPlans(userId: string | undefined, today: string): Promise<PlanDTO[]> {
  const rows = await getDb()
    .select({
      id: installmentPlans.id,
      userId: installmentPlans.userId,
      userName: users.name,
      description: installmentPlans.description,
      installmentAmount: installmentPlans.installmentAmount,
      totalInstallments: installmentPlans.totalInstallments,
      firstMonth: sql<string>`to_char(${installmentPlans.firstMonth}, 'YYYY-MM-DD')`,
      lastMonth: sql<string>`to_char(max(${transactions.referenceMonth}), 'YYYY-MM-DD')`,
      categoryName: categories.name,
      paymentMethodName: paymentMethods.name,
      remaining: sql<string>`coalesce(sum(case when ${transactions.paid} = false then ${transactions.amount} else 0 end), 0)`,
      remainingCount: sql<number>`count(*) filter (where ${transactions.paid} = false)::int`,
    })
    .from(installmentPlans)
    .innerJoin(users, eq(installmentPlans.userId, users.id))
    .innerJoin(categories, eq(installmentPlans.categoryId, categories.id))
    .innerJoin(paymentMethods, eq(installmentPlans.paymentMethodId, paymentMethods.id))
    .leftJoin(transactions, eq(transactions.installmentPlanId, installmentPlans.id))
    .where(userId ? eq(installmentPlans.userId, userId) : undefined)
    .groupBy(installmentPlans.id, users.name, categories.name, paymentMethods.name);

  return rows
    .map((r) => {
      const idx = monthDiff(r.firstMonth, today) + 1;
      return {
        ...r,
        installmentAmount: num(r.installmentAmount),
        remaining: num(r.remaining),
        remainingCount: Number(r.remainingCount),
        currentInstallment: Math.min(Math.max(idx, 0), r.totalInstallments),
      };
    })
    .sort((a, b) => a.lastMonth.localeCompare(b.lastMonth) || a.description.localeCompare(b.description));
}

export const planRoutes: Route[] = [
  {
    // Planos ativos (ainda com parcelas a partir do mês corrente). member vê só os dele.
    method: 'GET',
    path: '/installment-plans',
    auth: 'any',
    async handler({ user, query }) {
      const today = currentMonth();
      const userId = scopeUserId(user, query.get('userId'));
      const all = await listPlans(userId, today);
      return { plans: all.filter((p) => p.lastMonth >= today) };
    },
  },
  {
    method: 'POST',
    path: '/installment-plans',
    auth: 'any',
    async handler({ user, body }) {
      const input = parse(createPlanSchema, body);
      const today = currentMonth();
      const userId = await resolveTargetUser(user, input.userId);
      const id = await createInstallmentPlan(
        getDb(),
        {
          userId,
          description: input.description,
          installmentAmount: input.installmentAmount,
          totalInstallments: input.totalInstallments,
          currentInstallment: input.currentInstallment,
          referenceMonth: input.referenceMonth ?? today,
          categoryId: input.categoryId,
          paymentMethodId: input.paymentMethodId,
        },
        today,
      );
      return { id };
    },
  },
  {
    method: 'DELETE',
    path: '/installment-plans/:id',
    auth: 'owner',
    async handler({ params }) {
      // as parcelas saem junto (ON DELETE CASCADE)
      const deleted = await getDb()
        .delete(installmentPlans)
        .where(and(eq(installmentPlans.id, params.id)))
        .returning({ id: installmentPlans.id });
      if (!deleted[0]) throw new HttpError(404, 'Parcelamento não encontrado');
      return { ok: true };
    },
  },
];
