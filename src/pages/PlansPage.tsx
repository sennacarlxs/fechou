import { Trash2 } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useApiMutation, usePlans } from '../lib/queries';
import { formatBRL } from '../lib/format';
import { monthLabelShort } from '../../shared/months';
import type { PlanDTO } from '../../shared/types';

export function PlanCard({ plan, showOwner, onDelete }: { plan: PlanDTO; showOwner: boolean; onDelete?: () => void }) {
  const pct = Math.round((plan.currentInstallment / plan.totalInstallments) * 100);
  return (
    <div className="card">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-semibold">{plan.description}</p>
          <p className="text-xs text-slate-500">
            {plan.categoryName} · termina em {monthLabelShort(plan.lastMonth)}
            {showOwner && <span className="badge ml-1.5">{plan.userName}</span>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-emerald-100 px-2 py-1 text-sm font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
            {plan.currentInstallment}/{plan.totalInstallments}
          </span>
          {onDelete && (
            <button className="text-slate-400 hover:text-red-600" onClick={onDelete} aria-label={`Excluir ${plan.description}`}>
              <Trash2 size={16} />
            </button>
          )}
        </div>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
        <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-3 flex justify-between text-sm">
        <span className="text-slate-500">{formatBRL(plan.installmentAmount)} / mês</span>
        <span>
          Falta pagar <strong className="tabular-nums">{formatBRL(plan.remaining)}</strong>
        </span>
      </div>
    </div>
  );
}

export function PlansPage() {
  const { user } = useAuth();
  const owner = user?.role === 'owner';
  const { data, isLoading, error } = usePlans('all');
  const remove = useApiMutation((id: string) => api(`/installment-plans/${id}`, { method: 'DELETE' }));
  const total = (data ?? []).reduce((s, p) => s + Math.round(p.remaining * 100), 0) / 100;

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold">Parcelamentos</h1>
      {error && <p className="card text-red-600">{errorMessage(error)}</p>}
      {isLoading && <p className="text-center text-slate-500">Carregando…</p>}
      {data && (
        <>
          <div className="card">
            <p className="text-sm text-slate-500">Falta pagar no total ({data.length} planos ativos)</p>
            <p className="text-3xl font-bold tabular-nums">{formatBRL(total)}</p>
          </div>
          {remove.error && <p className="text-sm text-red-600">{errorMessage(remove.error)}</p>}
          {data.length === 0 && <p className="card text-slate-500">Nenhum parcelamento ativo.</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            {data.map((p) => (
              <PlanCard
                key={p.id}
                plan={p}
                showOwner={owner && p.userId !== user!.id}
                onDelete={owner ? () => confirm(`Excluir "${p.description}" e todas as parcelas?`) && remove.mutate(p.id) : undefined}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
