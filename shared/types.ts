export type Role = 'owner' | 'member';
export type Kind = 'avulso' | 'parcela' | 'recorrente';

export interface UserDTO {
  id: string;
  name: string;
  /** Vazio quando a pessoa é só de controle (sem acesso ao app). */
  email: string | null;
  role: Role;
}

export interface NamedDTO {
  id: string;
  name: string;
  /** Só para origens: é de terceiros? */
  thirdParty?: boolean;
}

export interface TransactionDTO {
  id: string;
  userId: string;
  userName: string;
  userRole: Role;
  description: string;
  amount: number;
  referenceMonth: string;
  kind: Kind;
  installmentPlanId: string | null;
  installmentNumber: number | null;
  totalInstallments: number | null;
  recurringItemId: string | null;
  categoryId: string;
  categoryName: string;
  paymentMethodId: string;
  paymentMethodName: string;
  /** Origem de terceiros: fica de fora das contas do dono, salvo se filtrada. */
  paymentMethodThirdParty: boolean;
  paid: boolean;
  reimbursed: boolean;
  /** Valor ainda estimado (conta que muda todo mês, como a luz). */
  estimated: boolean;
}

export interface MonthResponse {
  month: string;
  transactions: TransactionDTO[];
  totals: { total: number; paid: number; pending: number };
  /** Só para o dono: quanto os membros devem neste mês (reimbursed = false). */
  owed: { total: number; byUser: { userId: string; name: string; amount: number }[] } | null;
}

export interface PlanDTO {
  id: string;
  userId: string;
  userName: string;
  description: string;
  installmentAmount: number;
  totalInstallments: number;
  firstMonth: string;
  lastMonth: string;
  categoryId: string;
  categoryName: string;
  paymentMethodId: string;
  paymentMethodName: string;
  /** Parcela do mês corrente (0 = ainda não começou). */
  currentInstallment: number;
  /** Quanto falta pagar no total (parcelas ainda não marcadas como pagas). */
  remaining: number;
  /** Quantas parcelas ainda faltam pagar. */
  remainingCount: number;
}

export interface RecurringDTO {
  id: string;
  userId: string;
  description: string;
  amount: number;
  startMonth: string;
  endMonth: string | null;
  categoryId: string;
  categoryName: string;
  paymentMethodId: string;
  paymentMethodName: string;
  variable: boolean;
}

export interface KindTotals {
  parcela: number;
  recorrente: number;
  avulso: number;
}

export interface ProjectionMonth {
  month: string;
  mine: KindTotals;
  others: KindTotals;
  total: number;
  endingPlans: { id: string; description: string; userName: string; userRole: Role }[];
}

export interface ProjectionResponse {
  months: ProjectionMonth[];
}

export interface MoneyEntryDTO {
  id: string;
  description: string;
  amount: number;
}

export interface MoneyResponse {
  month: string;
  incomes: MoneyEntryDTO[];
  investments: MoneyEntryDTO[];
  /** Gastos do dono no mês (todas as origens: cartão, Pix, débito...). */
  spent: number;
  spentByOrigin: { name: string; total: number }[];
  totals: { income: number; invested: number; spent: number; left: number };
}
