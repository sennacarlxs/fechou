import { eq } from 'drizzle-orm';
import { getDb } from '../db';
import { transactions } from '../schema';
import { HttpError, parse, type Route } from '../http';
import { resolveTargetUser, selectTransactions, toTransactionDTO } from '../queries';
import { createTransactionSchema, patchTransactionSchema } from '../../../shared/schemas';

async function loadOne(id: string) {
  const [row] = await selectTransactions().where(eq(transactions.id, id)).limit(1);
  return row ? toTransactionDTO(row) : null;
}

export const transactionRoutes: Route[] = [
  {
    method: 'POST',
    path: '/transactions',
    auth: 'any',
    async handler({ user, body }) {
      const input = parse(createTransactionSchema, body);
      const userId = await resolveTargetUser(user, input.userId);
      const [row] = await getDb()
        .insert(transactions)
        .values({
          userId,
          description: input.description,
          amount: input.amount.toFixed(2),
          referenceMonth: input.referenceMonth,
          kind: 'avulso',
          categoryId: input.categoryId,
          paymentMethodId: input.paymentMethodId,
        })
        .returning({ id: transactions.id });
      return { transaction: await loadOne(row.id) };
    },
  },
  {
    method: 'PATCH',
    path: '/transactions/:id',
    auth: 'any',
    async handler({ user, params, body }) {
      const patch = parse(patchTransactionSchema, body);
      const existing = await loadOne(params.id).catch(() => {
        throw new HttpError(404, 'Cobrança não encontrada');
      });
      // Member nunca descobre se o id existe quando não é dele.
      if (!existing || (user.role === 'member' && existing.userId !== user.id)) {
        throw new HttpError(404, 'Cobrança não encontrada');
      }
      if (user.role === 'member') {
        const keys = Object.keys(patch);
        if (keys.some((k) => k !== 'paid')) throw new HttpError(403, 'Você só pode marcar como paga');
      }
      if (patch.reimbursed !== undefined && existing.userRole !== 'member') {
        throw new HttpError(400, 'Devolução só faz sentido para compras de membros');
      }
      if (patch.referenceMonth !== undefined && existing.kind === 'parcela') {
        throw new HttpError(400, 'Parcelas não mudam de mês. Exclua e recadastre o parcelamento.');
      }
      const set: Partial<typeof transactions.$inferInsert> = {};
      if (patch.referenceMonth !== undefined) set.referenceMonth = patch.referenceMonth;
      if (patch.paid !== undefined) set.paid = patch.paid;
      if (patch.reimbursed !== undefined) set.reimbursed = patch.reimbursed;
      if (patch.description !== undefined) set.description = patch.description;
      if (patch.amount !== undefined) {
        set.amount = patch.amount.toFixed(2);
        // informar um valor diferente confirma a conta: deixa de ser estimativa
        if (Math.round(Number(existing.amount) * 100) !== Math.round(patch.amount * 100)) set.estimated = false;
      }
      if (patch.estimated !== undefined) set.estimated = patch.estimated;
      if (patch.categoryId !== undefined) set.categoryId = patch.categoryId;
      if (patch.paymentMethodId !== undefined) set.paymentMethodId = patch.paymentMethodId;
      await getDb().update(transactions).set(set).where(eq(transactions.id, params.id));
      return { transaction: await loadOne(params.id) };
    },
  },
  {
    method: 'DELETE',
    path: '/transactions/:id',
    auth: 'owner',
    async handler({ params }) {
      const deleted = await getDb()
        .delete(transactions)
        .where(eq(transactions.id, params.id))
        .returning({ id: transactions.id });
      if (!deleted[0]) throw new HttpError(404, 'Cobrança não encontrada');
      return { ok: true };
    },
  },
];

