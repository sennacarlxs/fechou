import { formatBRL } from '../lib/format';

export function Summary({ total, paid, pending, caption }: { total: number; paid: number; pending: number; caption?: string }) {
  const pct = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0;
  return (
    <section className="card border-accent/25 bg-gradient-to-br from-accent/10 via-surface to-surface p-4" aria-label="Resumo do mês">
      <p className="text-sm text-muted">{caption ?? 'Total do mês'}</p>
      <p className="mt-0.5 text-3xl font-semibold tracking-tight">{formatBRL(total)}</p>
      <div
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-raised"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Quanto já foi pago"
      >
        <div className="h-full rounded-full bg-ok transition-all" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 flex justify-between text-sm">
        <span className="text-muted">
          Pago <span className="font-semibold text-ok">{formatBRL(paid)}</span>
        </span>
        <span className="text-muted">
          Falta <span className="font-semibold text-ink">{formatBRL(pending)}</span>
        </span>
      </p>
    </section>
  );
}
