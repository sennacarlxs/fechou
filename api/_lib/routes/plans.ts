import { and, desc, eq, gt, inArray, sql } from 'drizzle-orm';
import { getDb } from '../db';
import { categories, installmentPlans, paymentMethods, transactions, users } from '../schema';
import { HttpError, parse, type Route } from '../http';
import { num, resolveTargetUser, scopeUserId } from '../queries';
import { createInstallmentPlan } from '../generate';
import { advancePlanSchema, createPlanSchema, patchPlanSchema } from '../../../shared/schemas';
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
      categoryId: installmentPlans.categoryId,
      categoryName: categories.name,
      paymentMethodId: installmentPlans.paymentMethodId,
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
    // Edita o parcelamento todo: descrição, categoria e origem valem para todas as parcelas;
    // o novo valor da parcela vale só para as que ainda não foram pagas.
    method: 'PATCH',
    path: '/installment-plans/:id',
    auth: 'owner',
    async handler({ params, body }) {
      const patch = parse(patchPlanSchema, body);
      const db = getDb();
      const [plan] = await db.select({ id: installmentPlans.id }).from(installmentPlans).where(eq(installmentPlans.id, params.id)).limit(1);
      if (!plan) throw new HttpError(404, 'Parcelamento não encontrado');

      const planSet: Partial<typeof installmentPlans.$inferInsert> = {};
      const txSet: Partial<typeof transactions.$inferInsert> = {};
      if (patch.description !== undefined) (planSet.description = patch.description), (txSet.description = patch.description);
      if (patch.categoryId !== undefined) (planSet.categoryId = patch.categoryId), (txSet.categoryId = patch.categoryId);
      if (patch.paymentMethodId !== undefined) (planSet.paymentMethodId = patch.paymentMethodId), (txSet.paymentMethodId = patch.paymentMethodId);
      if (patch.installmentAmount !== undefined) planSet.installmentAmount = patch.installmentAmount.toFixed(2);

      const queries = [];
      if (Object.keys(planSet).length) queries.push(db.update(installmentPlans).set(planSet).where(eq(installmentPlans.id, params.id)));
      if (Object.keys(txSet).length) queries.push(db.update(transactions).set(txSet).where(eq(transactions.installmentPlanId, params.id)));
      if (patch.installmentAmount !== undefined) {
        queries.push(
          db
            .update(transactions)
            .set({ amount: patch.installmentAmount.toFixed(2) })
            .where(and(eq(transactions.installmentPlanId, params.id), eq(transactions.paid, false))),
        );
      }
      await db.batch(queries as [(typeof queries)[number], ...(typeof queries)[number][]]);
      return { ok: true };
    },
  },
  {
    // Adiantamento: as últimas N parcelas futuras saem do parcelamento e viram um único
    // pagamento no mês escolhido (com o valor que você realmente pagou, ex.: com desconto).
    method: 'POST',
    path: '/installment-plans/:id/advance',
    auth: 'owner',
    async handler({ params, body }) {
      const input = parse(advancePlanSchema, body);
      const db = getDb();
      const [plan] = await db.select().from(installmentPlans).where(eq(installmentPlans.id, params.id)).limit(1);
      if (!plan) throw new HttpError(404, 'Parcelamento não encontrado');
      const all = await db.select({ id: transactions.id }).from(transactions).where(eq(transactions.installmentPlanId, plan.id));
      const future = await db
        .select({ id: transactions.id })
        .from(transactions)
        .where(and(eq(transactions.installmentPlanId, plan.id), gt(transactions.referenceMonth, currentMonth()), eq(transactions.paid, false)))
        .orderBy(desc(transactions.installmentNumber))
        .limit(input.count);
      if (input.count > future.length) {
        throw new HttpError(400, future.length === 0 ? 'Não há parcelas futuras para adiantar.' : `Só dá para adiantar até ${future.length} parcela(s).`);
      }
      if (all.length - input.count < 1) throw new HttpError(400, 'Deixe ao menos uma parcela. Para quitar tudo, exclua o parcelamento.');
      await db.batch([
        db.delete(transactions).where(inArray(transactions.id, future.map((f) => f.id))),
        db.update(installmentPlans).set({ totalInstallments: plan.totalInstallments - input.count }).where(eq(installmentPlans.id, plan.id)),
        db.insert(transactions).values({
          userId: plan.userId,
          description: `Adiantamento: ${plan.description} (${input.count} ${input.count === 1 ? 'parcela' : 'parcelas'})`,
          amount: input.totalAmount.toFixed(2),
          referenceMonth: input.referenceMonth,
          kind: 'avulso',
          categoryId: plan.categoryId,
          paymentMethodId: plan.paymentMethodId,
        }),
      ]);
      return { ok: true };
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
