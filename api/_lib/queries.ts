import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb } from './db';
import { categories, installmentPlans, paymentMethods, transactions, users } from './schema';
import { HttpError } from './http';
import type { SessionUser } from './auth';
import type { TransactionDTO } from '../../shared/types';

export const num = (v: string | number | null | undefined): number => Math.round(Number(v ?? 0) * 100) / 100;
export const cents = (v: string | number): number => Math.round(Number(v) * 100);

export const txFields = {
  id: transactions.id,
  userId: transactions.userId,
  userName: users.name,
  userRole: users.role,
  description: transactions.description,
  amount: transactions.amount,
  referenceMonth: transactions.referenceMonth,
  kind: transactions.kind,
  installmentPlanId: transactions.installmentPlanId,
  installmentNumber: transactions.installmentNumber,
  totalInstallments: installmentPlans.totalInstallments,
  recurringItemId: transactions.recurringItemId,
  categoryId: transactions.categoryId,
  categoryName: categories.name,
  paymentMethodId: transactions.paymentMethodId,
  paymentMethodName: paymentMethods.name,
  paymentMethodThirdParty: paymentMethods.thirdParty,
  paid: transactions.paid,
  reimbursed: transactions.reimbursed,
  estimated: transactions.estimated,
};

/** SELECT de transações já com os joins necessários para o DTO. */
export function selectTransactions() {
  return getDb()
    .select(txFields)
    .from(transactions)
    .innerJoin(users, eq(transactions.userId, users.id))
    .innerJoin(categories, eq(transactions.categoryId, categories.id))
    .innerJoin(paymentMethods, eq(transactions.paymentMethodId, paymentMethods.id))
    .leftJoin(installmentPlans, eq(transactions.installmentPlanId, installmentPlans.id));
}

export function toTransactionDTO(r: Awaited<ReturnType<typeof selectTransactions>>[number]): TransactionDTO {
  return { ...r, amount: num(r.amount) };
}

const uuid = z.string().uuid();

/**
 * Escopo de usuário aplicado no servidor.
 * - member: SEMPRE o próprio id, ignorando qualquer parâmetro.
 * - owner: 'all' (padrão) → sem filtro; 'me' → ele mesmo; uuid → aquele usuário.
 */
export function scopeUserId(user: SessionUser, requested: string | null | undefined): string | undefined {
  if (user.role === 'member') return user.id;
  if (!requested || requested === 'all') return undefined;
  if (requested === 'me') return user.id;
  if (!uuid.safeParse(requested).success) throw new HttpError(400, 'Filtro de pessoa inválido');
  return requested;
}

/** Quem pode ser o dono da compra criada: member só ele mesmo; owner escolhe (padrão: ele). */
export async function resolveTargetUser(user: SessionUser, requested: string | undefined): Promise<string> {
  if (user.role === 'member' || !requested || requested === user.id) return user.id;
  const rows = await getDb().select({ id: users.id }).from(users).where(eq(users.id, requested)).limit(1);
  if (!rows[0]) throw new HttpError(400, 'Usuário não encontrado');
  return rows[0].id;
}
