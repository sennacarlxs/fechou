import { asc, eq } from 'drizzle-orm';
import { getDb } from '../db';
import { categories, paymentMethods, recurringItems } from '../schema';
import { HttpError, parse, type Route } from '../http';
import { num } from '../queries';
import { createRecurringItem } from '../generate';
import { createRecurringSchema, patchRecurringSchema } from '../../../shared/schemas';
import { currentMonth } from '../../../shared/months';
import type { RecurringDTO } from '../../../shared/types';

export async function listRecurring(): Promise<RecurringDTO[]> {
  const rows = await getDb()
    .select({
      id: recurringItems.id,
      userId: recurringItems.userId,
      description: recurringItems.description,
      amount: recurringItems.amount,
      startMonth: recurringItems.startMonth,
      endMonth: recurringItems.endMonth,
      variable: recurringItems.variable,
      categoryId: recurringItems.categoryId,
      categoryName: categories.name,
      paymentMethodId: recurringItems.paymentMethodId,
      paymentMethodName: paymentMethods.name,
    })
    .from(recurringItems)
    .innerJoin(categories, eq(recurringItems.categoryId, categories.id))
    .innerJoin(paymentMethods, eq(recurringItems.paymentMethodId, paymentMethods.id))
    .orderBy(asc(recurringItems.description));
  return rows.map((r) => ({ ...r, amount: num(r.amount) }));
}

// Recorrentes são só do dono: member não vê nada daqui.
export const recurringRoutes: Route[] = [
  {
    method: 'GET',
    path: '/recurring-items',
    auth: 'owner',
    async handler() {
      return { items: await listRecurring() };
    },
  },
  {
    method: 'POST',
    path: '/recurring-items',
    auth: 'owner',
    async handler({ user, body }) {
      const input = parse(createRecurringSchema, body);
      const id = await createRecurringItem(
        getDb(),
        {
          userId: user.id,
          description: input.description,
          amount: input.amount,
          startMonth: input.startMonth,
          endMonth: input.endMonth ?? null,
          variable: input.variable ?? false,
          categoryId: input.categoryId,
          paymentMethodId: input.paymentMethodId,
        },
        currentMonth(),
      );
      return { id };
    },
  },
  {
    // Encerrar (endMonth) ou ajustar valor/descrição das próximas cobranças.
    method: 'PATCH',
    path: '/recurring-items/:id',
    auth: 'owner',
    async handler({ params, body }) {
      const patch = parse(patchRecurringSchema, body);
      const set: Partial<typeof recurringItems.$inferInsert> = {};
      if (patch.endMonth !== undefined) set.endMonth = patch.endMonth;
      if (patch.amount !== undefined) set.amount = patch.amount.toFixed(2);
      if (patch.description !== undefined) set.description = patch.description;
      const updated = await getDb()
        .update(recurringItems)
        .set(set)
        .where(eq(recurringItems.id, params.id))
        .returning({ id: recurringItems.id });
      if (!updated[0]) throw new HttpError(404, 'Assinatura não encontrada');
      return { ok: true };
    },
  },
  {
    // Remove o item; cobranças já geradas permanecem (recurring_item_id vira null).
    method: 'DELETE',
    path: '/recurring-items/:id',
    auth: 'owner',
    async handler({ params }) {
      const deleted = await getDb()
        .delete(recurringItems)
        .where(eq(recurringItems.id, params.id))
        .returning({ id: recurringItems.id });
      if (!deleted[0]) throw new HttpError(404, 'Assinatura não encontrada');
      return { ok: true };
    },
  },
];
