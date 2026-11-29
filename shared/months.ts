// Meses são sempre strings 'YYYY-MM-01'.

export const APP_TIMEZONE = 'America/Sao_Paulo';

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  const idx = y * 12 + (m - 1) + n;
  const ny = Math.floor(idx / 12);
  const nm = (idx % 12) + 1;
  return `${ny}-${String(nm).padStart(2, '0')}-01`;
}

/** Quantos meses de `a` até `b` (b - a). */
export function monthDiff(a: string, b: string): number {
  const [ya, ma] = a.split('-').map(Number);
  const [yb, mb] = b.split('-').map(Number);
  return (yb - ya) * 12 + (mb - ma);
}

export function currentMonth(now: Date = new Date(), tz: string = APP_TIMEZONE): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit' }).formatToParts(now);
  const y = parts.find((p) => p.type === 'year')!.value;
  const m = parts.find((p) => p.type === 'month')!.value;
  return `${y}-${m}-01`;
}

/** Fatura do cartão: fecha dia 4 e vence dia 11 do mesmo mês da fatura. */
export const CLOSING_DAY = 4;
export const DUE_DAY = 11;

/** Ano, mês e dia de hoje no fuso do app. */
export function todayParts(now: Date = new Date(), tz: string = APP_TIMEZONE): { y: number; m: number; d: number } {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  return { y: get('year'), m: get('month'), d: get('day') };
}

/**
 * Mês da fatura aberta (a que recebe as compras de hoje). Como a fatura fecha no dia 4,
 * do dia 4 em diante a fatura aberta já é a do mês seguinte (como no Nubank).
 */
export function invoiceMonth(now: Date = new Date(), tz: string = APP_TIMEZONE): string {
  const { y, m, d } = todayParts(now, tz);
  const base = `${y}-${String(m).padStart(2, '0')}-01`;
  return d >= CLOSING_DAY ? addMonths(base, 1) : base;
}

const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MONTHS_LONG = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** "nov/2026" */
export function monthLabelShort(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return `${MONTHS_SHORT[m - 1]}/${y}`;
}

/** "novembro de 2026" */
export function monthLabelLong(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return `${MONTHS_LONG[m - 1]} de ${y}`;
}
