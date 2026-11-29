import { CalendarClock } from 'lucide-react';
import { CLOSING_DAY, DUE_DAY, invoiceMonth, monthDiff, todayParts } from '../../shared/months';

const two = (n: number) => String(n).padStart(2, '0');
const DAY_MS = 86_400_000;

/** Dias de hoje até o dia `day` do mês `month` ('YYYY-MM-01'). */
function daysUntil(month: string, day: number): number {
  const t = todayParts();
  const [y, m] = month.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, day) - Date.UTC(t.y, t.m - 1, t.d)) / DAY_MS);
}

const inDays = (n: number) => (n > 1 ? `em ${n} dias` : n === 1 ? 'amanhã' : 'hoje');

export function InvoiceDates({ month }: { month: string }) {
  const mm = two(Number(month.slice(5, 7)));
  const diff = monthDiff(invoiceMonth(), month);

  let status: string;
  if (diff > 0) status = 'Fatura futura';
  else if (diff === 0) status = `Aberta · fecha ${inDays(daysUntil(month, CLOSING_DAY))}`;
  else if (diff === -1 && daysUntil(month, DUE_DAY) >= 0) status = `Fechada · vence ${inDays(daysUntil(month, DUE_DAY))}`;
  else status = 'Fatura anterior';

  return (
    <div className="card flex items-center gap-3 px-4 py-3" aria-label="Datas da fatura">
      <CalendarClock size={20} className="shrink-0 text-muted" aria-hidden />
      <div className="min-w-0 flex-1 text-sm">
        <p>
          Fecha dia <strong>{two(CLOSING_DAY)}/{mm}</strong> · Vence dia <strong>{two(DUE_DAY)}/{mm}</strong>
        </p>
      </div>
      <span className="shrink-0 text-sm text-muted">{status}</span>
    </div>
  );
}
