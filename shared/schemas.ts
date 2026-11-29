import { z } from 'zod';

export const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])-01$/, 'Mês inválido');

export const moneySchema = z
  .number({ invalid_type_error: 'Valor inválido' })
  .positive('O valor deve ser maior que zero')
  .max(9_999_999, 'Valor muito alto')
  .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, 'Use no máximo 2 casas decimais')
  .transform((n) => Math.round(n * 100) / 100);

const text = (max = 200) => z.string().trim().min(1, 'Campo obrigatório').max(max);
const id = z.string().uuid('Identificador inválido');

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('E-mail inválido'),
  password: z.string().min(1, 'Informe a senha').max(200),
});

export const createTransactionSchema = z.object({
  description: text(),
  amount: moneySchema,
  referenceMonth: monthSchema,
  categoryId: id,
  paymentMethodId: id,
  userId: id.optional(),
});

export const patchTransactionSchema = z
  .object({
    paid: z.boolean(),
    reimbursed: z.boolean(),
    estimated: z.boolean(),
    description: text(),
    amount: moneySchema,
    categoryId: id,
    paymentMethodId: id,
    referenceMonth: monthSchema,
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nada para atualizar');

export const patchPlanSchema = z
  .object({
    description: text(),
    installmentAmount: moneySchema,
    categoryId: id,
    paymentMethodId: id,
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nada para atualizar');

export const advancePlanSchema = z.object({
  /** Quantas parcelas futuras serão adiantadas (as últimas do parcelamento). */
  count: z.number().int().min(1, 'Informe quantas parcelas'),
  /** Quanto você paga agora por elas (pode ter desconto). */
  totalAmount: moneySchema,
  /** Mês em que o pagamento entra na lista. */
  referenceMonth: monthSchema,
});

export const resetMonthSchema = z.object({
  month: monthSchema,
  /** Se informado, só apaga o que é dessa pessoa. */
  userId: id.optional(),
});

export const createPlanSchema = z
  .object({
    description: text(),
    installmentAmount: moneySchema,
    totalInstallments: z.number().int().min(2, 'Mínimo de 2 parcelas').max(120),
    currentInstallment: z.number().int().min(1),
    /** Mês em que a parcela atual cai (padrão: mês corrente). */
    referenceMonth: monthSchema.optional(),
    categoryId: id,
    paymentMethodId: id,
    userId: id.optional(),
  })
  .refine((v) => v.currentInstallment <= v.totalInstallments, {
    message: 'A parcela atual não pode ser maior que o total',
    path: ['currentInstallment'],
  });

export const createRecurringSchema = z
  .object({
    description: text(),
    amount: moneySchema,
    startMonth: monthSchema,
    endMonth: monthSchema.nullable().optional(),
    variable: z.boolean().optional(),
    categoryId: id,
    paymentMethodId: id,
  })
  .refine((v) => !v.endMonth || v.endMonth >= v.startMonth, {
    message: 'O fim deve ser igual ou posterior ao início',
    path: ['endMonth'],
  });

export const patchRecurringSchema = z
  .object({ endMonth: monthSchema.nullable(), amount: moneySchema, description: text() })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nada para atualizar');

export const reimburseSchema = z.object({
  userId: id,
  month: monthSchema,
  reimbursed: z.boolean().default(true),
});

export const nameSchema = z.object({ name: text(80) });
export const patchNameSchema = z
  .object({ name: text(80), thirdParty: z.boolean() })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nada para atualizar');

// Vazio vira "não informado": e-mail e senha são opcionais (pessoa só de controle, sem acesso).
const optionalText = <T extends z.ZodTypeAny>(inner: T) =>
  z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? undefined : v), inner.optional());

export const createUserSchema = z
  .object({
    name: text(80),
    email: optionalText(z.string().trim().toLowerCase().email('E-mail inválido')),
    password: optionalText(z.string().min(8, 'A senha precisa de ao menos 8 caracteres').max(200)),
    role: z.enum(['owner', 'member']).default('member'),
  })
  .refine((v) => Boolean(v.email) === Boolean(v.password), {
    message: 'Para dar acesso, informe e-mail e senha. Para só controlar, deixe os dois em branco.',
    path: ['email'],
  })
  .refine((v) => v.role !== 'owner' || Boolean(v.email), { message: 'O dono precisa de e-mail e senha.', path: ['role'] });

export const updateUserSchema = z
  .object({
    name: text(80),
    email: z.string().trim().toLowerCase().email('E-mail inválido'),
    password: z.string().min(8, 'A senha precisa de ao menos 8 caracteres').max(200),
    role: z.enum(['owner', 'member']),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nada para atualizar');

export type LoginInput = z.infer<typeof loginSchema>;
export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;
export type CreatePlanInput = z.infer<typeof createPlanSchema>;
export type CreateRecurringInput = z.infer<typeof createRecurringSchema>;

export const moneyEntrySchema = z.object({
  description: text(),
  amount: moneySchema,
  referenceMonth: monthSchema,
});

export const patchMoneyEntrySchema = z
  .object({ description: text(), amount: moneySchema })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nada para atualizar');

export const copyMoneySchema = z.object({ month: monthSchema });

export const cardInvoiceSchema = z.object({ month: monthSchema, amount: moneySchema });
