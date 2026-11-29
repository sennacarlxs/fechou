import {
  pgTable,
  pgEnum,
  uuid,
  text,
  numeric,
  date,
  integer,
  boolean,
  timestamp,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const roleEnum = pgEnum('role', ['owner', 'member']);
export const kindEnum = pgEnum('transaction_kind', ['avulso', 'parcela', 'recorrente']);

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  // Pessoas só para controle (sem acesso ao app) não têm e-mail nem senha.
  email: text('email').unique(),
  passwordHash: text('password_hash'),
  role: roleEnum('role').notNull(),
});

export const categories = pgTable('categories', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull().unique(),
});

// Cartões pertencem ao dono; o membro usa sempre os cartões do dono.
export const paymentMethods = pgTable('payment_methods', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  // origem de terceiros (ex.: empréstimo de outra pessoa): fica fora das minhas contas por padrão
  thirdParty: boolean('third_party').notNull().default(false),
});

export const installmentPlans = pgTable('installment_plans', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id),
  description: text('description').notNull(),
  installmentAmount: numeric('installment_amount', { precision: 12, scale: 2 }).notNull(),
  totalInstallments: integer('total_installments').notNull(),
  firstMonth: date('first_month', { mode: 'string' }).notNull(),
  categoryId: uuid('category_id').notNull().references(() => categories.id),
  paymentMethodId: uuid('payment_method_id').notNull().references(() => paymentMethods.id),
});

export const recurringItems = pgTable('recurring_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id),
  description: text('description').notNull(),
  amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
  startMonth: date('start_month', { mode: 'string' }).notNull(),
  endMonth: date('end_month', { mode: 'string' }),
  categoryId: uuid('category_id').notNull().references(() => categories.id),
  paymentMethodId: uuid('payment_method_id').notNull().references(() => paymentMethods.id),
  // valor muda todo mês (ex.: luz): as cobranças nascem como "estimadas"
  variable: boolean('variable').notNull().default(false),
});

export const transactions = pgTable(
  'transactions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    // user_id = quem fez a compra
    userId: uuid('user_id').notNull().references(() => users.id),
    description: text('description').notNull(),
    amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
    referenceMonth: date('reference_month', { mode: 'string' }).notNull(),
    kind: kindEnum('kind').notNull(),
    installmentPlanId: uuid('installment_plan_id').references(() => installmentPlans.id, {
      onDelete: 'cascade',
    }),
    installmentNumber: integer('installment_number'),
    recurringItemId: uuid('recurring_item_id').references(() => recurringItems.id, {
      onDelete: 'set null',
    }),
    categoryId: uuid('category_id').notNull().references(() => categories.id),
    paymentMethodId: uuid('payment_method_id').notNull().references(() => paymentMethods.id),
    // cobrança quitada na fatura
    paid: boolean('paid').notNull().default(false),
    // irmão já devolveu o valor ao dono (só faz sentido para compras do membro)
    reimbursed: boolean('reimbursed').notNull().default(false),
    // valor ainda é uma estimativa (conta variável); vira false quando o valor real é informado
    estimated: boolean('estimated').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('transactions_user_month_idx').on(t.userId, t.referenceMonth),
    // idempotência do cron e das parcelas
    uniqueIndex('transactions_recurring_month_uq')
      .on(t.recurringItemId, t.referenceMonth)
      .where(sql`${t.recurringItemId} is not null`),
    uniqueIndex('transactions_plan_number_uq')
      .on(t.installmentPlanId, t.installmentNumber)
      .where(sql`${t.installmentPlanId} is not null`),
  ],
);

// Entradas de dinheiro do mês (salário, extras). Só o dono usa.
export const incomeEntries = pgTable(
  'income_entries',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull().references(() => users.id),
    description: text('description').notNull(),
    amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
    referenceMonth: date('reference_month', { mode: 'string' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('income_user_month_idx').on(t.userId, t.referenceMonth)],
);

// Valor da fatura como aparece no app do banco, para comparar com o total lançado no Fechou.
export const cardInvoices = pgTable(
  'card_invoices',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull().references(() => users.id),
    referenceMonth: date('reference_month', { mode: 'string' }).notNull(),
    amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('card_invoices_user_month_uq').on(t.userId, t.referenceMonth)],
);

// Valores investidos no mês.
export const investments = pgTable(
  'investments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull().references(() => users.id),
    description: text('description').notNull(),
    amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
    referenceMonth: date('reference_month', { mode: 'string' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('investments_user_month_idx').on(t.userId, t.referenceMonth)],
);
