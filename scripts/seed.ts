// Uso: npm run seed            (cria usuários, categorias, cartão e dados de nov/2026)
//      npm run seed -- --reset (apaga cobranças/parcelamentos/recorrentes antes e recria)
import './env';
import { eq, sql } from 'drizzle-orm';
import { getDb } from '../api/_lib/db';
import { categories, installmentPlans, paymentMethods, recurringItems, transactions, users } from '../api/_lib/schema';
import { hashPassword } from '../api/_lib/auth';
import { createInstallmentPlan, createRecurringItem } from '../api/_lib/generate';
import { getProjection } from '../api/_lib/routes/projection';
import { addMonths } from '../shared/months';
import { required } from './env';
import {
  EXPECTED_DEC_CENTS,
  EXPECTED_NOV_CENTS,
  SEED_AVULSOS,
  SEED_CATEGORIES,
  SEED_MONTH,
  SEED_PLANS,
  SEED_RECURRING,
} from './seed-data';

const brl = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

async function ensureUser(name: string, email: string, password: string, role: 'owner' | 'member') {
  const db = getDb();
  const [existing] = await db.select().from(users).where(eq(users.email, email.toLowerCase())).limit(1);
  if (existing) return existing.id;
  const [row] = await db
    .insert(users)
    .values({ name, email: email.toLowerCase(), role, passwordHash: await hashPassword(password) })
    .returning({ id: users.id });
  console.log(`  + usuário ${email} (${role})`);
  return row.id;
}

async function main() {
  const db = getDb();
  required('DATABASE_URL');
  const ownerId = await ensureUser(process.env.ADMIN_NAME || 'Eu', required('ADMIN_EMAIL'), required('ADMIN_PASSWORD'), 'owner');
  await ensureUser(process.env.BROTHER_NAME || 'Meu irmão', required('BROTHER_EMAIL'), required('BROTHER_TEMP_PASSWORD'), 'member');

  if (process.argv.includes('--reset')) {
    await db.delete(transactions);
    await db.delete(installmentPlans);
    await db.delete(recurringItems);
    console.log('  ↺ dados anteriores removidos');
  }
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(transactions);
  if (n > 0) {
    console.log(`Já existem ${n} cobranças; seed de dados ignorado (use --reset para recriar).`);
    return;
  }

  await db.insert(categories).values(SEED_CATEGORIES.map((name) => ({ name }))).onConflictDoNothing();
  const cats = new Map((await db.select().from(categories)).map((c) => [c.name, c.id]));
  let [card] = await db.select().from(paymentMethods).limit(1);
  if (!card) [card] = await db.insert(paymentMethods).values({ name: 'Cartão de crédito' }).returning();

  for (const [description, amount, current, total, cat] of SEED_PLANS) {
    await createInstallmentPlan(
      db,
      {
        userId: ownerId,
        description,
        installmentAmount: amount,
        totalInstallments: total,
        currentInstallment: current,
        referenceMonth: SEED_MONTH, // "2/3" em nov/2026 → first_month = out/2026
        categoryId: cats.get(cat)!,
        paymentMethodId: card.id,
      },
      SEED_MONTH,
    );
  }
  for (const [description, amount, cat] of SEED_RECURRING) {
    await createRecurringItem(
      db,
      { userId: ownerId, description, amount, startMonth: SEED_MONTH, endMonth: null, categoryId: cats.get(cat)!, paymentMethodId: card.id },
      SEED_MONTH,
    );
  }
  await db.insert(transactions).values(
    SEED_AVULSOS.map(([description, amount, cat]) => ({
      userId: ownerId,
      description,
      amount: amount.toFixed(2),
      referenceMonth: SEED_MONTH,
      kind: 'avulso' as const,
      categoryId: cats.get(cat)!,
      paymentMethodId: card.id,
    })),
  );

  // Conferência
  const [nov] = await db
    .select({ total: sql<string>`sum(${transactions.amount})` })
    .from(transactions)
    .where(eq(transactions.referenceMonth, SEED_MONTH));
  const novCents = Math.round(Number(nov.total) * 100);
  const proj = await getProjection(SEED_MONTH, 2);
  const decCents = Math.round(proj[1].total * 100);
  console.log(`  nov/2026: ${brl(novCents)} (esperado ${brl(EXPECTED_NOV_CENTS)})`);
  console.log(`  dez/2026: ${brl(decCents)} (esperado ${brl(EXPECTED_DEC_CENTS)}) [${addMonths(SEED_MONTH, 1)}]`);
  if (novCents !== EXPECTED_NOV_CENTS || decCents !== EXPECTED_DEC_CENTS) {
    console.error('✖ Totais não conferem com o esperado.');
    process.exit(1);
  }
  console.log('✔ Seed concluído e totais conferem.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
