import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addMonths, monthLabelLong } from '../../shared/months';

export function MonthPicker({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <button className="btn-ghost !p-2" onClick={() => onChange(addMonths(month, -1))} aria-label="Mês anterior">
        <ChevronLeft size={20} />
      </button>
      <h1 className="text-lg font-bold capitalize">{monthLabelLong(month)}</h1>
      <button className="btn-ghost !p-2" onClick={() => onChange(addMonths(month, 1))} aria-label="Próximo mês">
        <ChevronRight size={20} />
      </button>
    </div>
  );
}
