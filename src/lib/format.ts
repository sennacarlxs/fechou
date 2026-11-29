const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export const formatBRL = (n: number) => brl.format(n);

/** Aceita "1.234,56", "12,5", "12.50" e "R$ 10". Retorna NaN se inválido. */
export function parseMoney(input: string): number {
  let s = input.replace(/[R$\s]/g, '');
  if (!s) return NaN;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  return /^\d+(\.\d+)?$/.test(s) ? Math.round(parseFloat(s) * 100) / 100 : NaN;
}

/** 'YYYY-MM' (input type=month) → 'YYYY-MM-01' */
export const monthInputToApi = (v: string) => `${v}-01`;
export const apiToMonthInput = (m: string) => m.slice(0, 7);

/** Soma em centavos (evita erro de ponto flutuante) e devolve em reais. */
export const sumMoney = (values: number[]) => values.reduce((s, v) => s + Math.round(v * 100), 0) / 100;
