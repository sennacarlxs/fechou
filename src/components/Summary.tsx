import { formatBRL } from '../lib/format';

export function Summary({ total, paid, pending }: { total: number; paid: number; pending: number }) {
  const pct = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0;
  return (
    <div className="card">
      <p className="text-sm text-slate-500">Total do mês</p>
      <p className="text-3xl font-bold tabular-nums">{formatBRL(total)}</p>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
        <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
        <div>
          <p className="text-slate-500">Já pago</p>
          <p className="font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">{formatBRL(paid)}</p>
        </div>
        <div className="text-right">
          <p className="text-slate-500">Falta pagar</p>
          <p className="font-semibold tabular-nums">{formatBRL(pending)}</p>
        </div>
      </div>
    </div>
  );
}
