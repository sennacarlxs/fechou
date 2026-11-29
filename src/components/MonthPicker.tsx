import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addMonths, invoiceMonth, monthLabelLong } from '../../shared/months';

export function MonthPicker({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  const now = invoiceMonth();
  const long = monthLabelLong(month);
  const label = long.charAt(0).toUpperCase() + long.slice(1);
  return (
    <div className="flex items-center justify-between gap-2">
      <button className="icon-btn border border-line" onClick={() => onChange(addMonths(month, -1))} aria-label="Mês anterior">
        <ChevronLeft size={20} />
      </button>
      <div className="text-center">
        <h1 className="text-xl font-semibold tracking-tight">{label}</h1>
        {month !== now && (
          <button className="text-xs text-muted underline-offset-2 hover:text-ink hover:underline" onClick={() => onChange(now)}>
            Voltar para a fatura aberta
          </button>
        )}
      </div>
      <button className="icon-btn border border-line" onClick={() => onChange(addMonths(month, 1))} aria-label="Próximo mês">
        <ChevronRight size={20} />
      </button>
    </div>
  );
}
