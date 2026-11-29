import { CalendarClock } from 'lucide-react';
import { currentMonth, monthDiff } from '../../shared/months';

// Fatura do cartão: fecha dia 4 e vence dia 11 do próprio mês de referência.
export const CLOSING_DAY = 4;
export const DUE_DAY = 11;

const two = (n: number) => String(n).padStart(2, '0');

/** Hoje (dia do mês) no fuso de São Paulo. */
function todayDay(): number {
  const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', day: '2-digit' }).format(new Date());
  return Number(d);
}

export function InvoiceDates({ month }: { month: string }) {
  const mm = two(Number(month.slice(5, 7)));
  const diff = monthDiff(currentMonth(), month);
  const today = todayDay();

  let status = '';
  if (diff === 0) {
    const left = DUE_DAY - today;
    if (left > 1) status = `Vence em ${left} dias`;
    else if (left === 1) status = 'Vence amanhã';
    else if (left === 0) status = 'Vence hoje';
    else status = 'Fatura vencida';
  } else if (diff > 0) status = 'Fatura futura';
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
