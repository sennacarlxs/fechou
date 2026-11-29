import { useMemo } from 'react';
import { Trash2 } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useApiMutation } from '../lib/queries';
import { formatBRL } from '../lib/format';
import type { TransactionDTO } from '../../shared/types';

interface Props {
  transactions: TransactionDTO[];
  /** Dono: mostra quem comprou, botão de devolvido e de excluir. */
  isOwner: boolean;
  currentUserId: string;
}

export function TransactionGroups({ transactions, isOwner, currentUserId }: Props) {
  const toggle = useApiMutation((v: { id: string; body: Record<string, boolean> }) =>
    api(`/transactions/${v.id}`, { method: 'PATCH', body: v.body }),
  );
  const remove = useApiMutation((id: string) => api(`/transactions/${id}`, { method: 'DELETE' }));

  const groups = useMemo(() => {
    const map = new Map<string, TransactionDTO[]>();
    for (const t of transactions) map.set(t.categoryName, [...(map.get(t.categoryName) ?? []), t]);
    return [...map.entries()].map(([name, items]) => ({
      name,
      items,
      total: items.reduce((s, t) => s + Math.round(t.amount * 100), 0) / 100,
    }));
  }, [transactions]);

  if (transactions.length === 0) {
    return <p className="card text-center text-slate-500">Nenhuma cobrança neste mês.</p>;
  }

  return (
    <div className="space-y-3">
      {(toggle.error || remove.error) && (
        <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {errorMessage(toggle.error ?? remove.error)}
        </p>
      )}
      {groups.map((g) => (
        <section key={g.name} className="card !p-0 overflow-hidden">
          <header className="flex items-center justify-between bg-slate-50 px-4 py-2 text-sm font-semibold dark:bg-slate-800/60">
            <span>{g.name}</span>
            <span className="tabular-nums">{formatBRL(g.total)}</span>
          </header>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {g.items.map((t) => (
              <li key={t.id} className="flex items-center gap-3 px-4 py-3">
                <input
                  type="checkbox"
                  className="h-5 w-5 shrink-0 accent-emerald-600"
                  checked={t.paid}
                  disabled={toggle.isPending}
                  onChange={(e) => toggle.mutate({ id: t.id, body: { paid: e.target.checked } })}
                  aria-label={`Marcar ${t.description} como paga`}
                />
                <div className="min-w-0 flex-1">
                  <p className={`truncate font-medium ${t.paid ? 'text-slate-400 line-through' : ''}`}>{t.description}</p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                    {t.kind === 'parcela' && (
                      <span className="badge">
                        {t.installmentNumber}/{t.totalInstallments}
                      </span>
                    )}
                    {t.kind === 'recorrente' && <span className="badge">recorrente</span>}
                    {isOwner && t.userId !== currentUserId && <span className="badge !bg-amber-100 !text-amber-800">{t.userName}</span>}
                    {isOwner && t.userRole === 'member' && (
                      <button
                        className={`badge ${t.reimbursed ? '!bg-emerald-100 !text-emerald-800' : ''}`}
                        onClick={() => toggle.mutate({ id: t.id, body: { reimbursed: !t.reimbursed } })}
                        disabled={toggle.isPending}
                      >
                        {t.reimbursed ? 'devolvido ✓' : 'não devolvido'}
                      </button>
                    )}
                  </div>
                </div>
                <span className="shrink-0 font-semibold tabular-nums">{formatBRL(t.amount)}</span>
                {isOwner && t.kind !== 'parcela' && (
                  <button
                    className="shrink-0 text-slate-400 hover:text-red-600"
                    aria-label={`Excluir ${t.description}`}
                    onClick={() => confirm(`Excluir "${t.description}"?`) && remove.mutate(t.id)}
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
