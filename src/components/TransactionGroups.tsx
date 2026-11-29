import { useMemo, useState } from 'react';
import { Check, Pencil, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApiMutation } from '../lib/queries';
import { formatBRL, sumMoney } from '../lib/format';
import { ErrorNote } from './ui';
import { DeleteTransactionDialog, EditTransactionModal } from './TransactionModals';
import type { MonthResponse, TransactionDTO } from '../../shared/types';

interface Props {
  transactions: TransactionDTO[];
  /** Dono: pode editar, excluir e marcar devolução. */
  isOwner: boolean;
  currentUserId: string;
  /** Mostra a origem (cartão, empréstimo…) em cada linha. */
  showOrigin?: boolean;
  emptyText?: string;
}

// Cores suaves e combinando entre si, uma por categoria (sempre a mesma para o mesmo nome).
const CATEGORY_COLORS = ['#8c96ff', '#50dca5', '#f7be50', '#ff787d', '#5cc8f2', '#c58cff', '#ff9f6b', '#7ee081'];
function categoryColor(name: string): string {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return CATEGORY_COLORS[h % CATEGORY_COLORS.length];
}

export function TransactionGroups({ transactions, isOwner, currentUserId, showOrigin = false, emptyText }: Props) {
  const [editing, setEditing] = useState<TransactionDTO | null>(null);
  const [deleting, setDeleting] = useState<TransactionDTO | null>(null);
  const qc = useQueryClient();
  // Marcar como pago/devolvido aparece na hora na tela; se o servidor recusar, volta ao que era.
  const toggle = useMutation({
    mutationFn: (v: { id: string; body: Record<string, boolean> }) => api(`/transactions/${v.id}`, { method: 'PATCH', body: v.body }),
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: ['month'] });
      const snapshot = qc.getQueriesData<MonthResponse>({ queryKey: ['month'] });
      qc.setQueriesData<MonthResponse>({ queryKey: ['month'] }, (old) => {
        if (!old) return old;
        const list = old.transactions.map((t) => (t.id === v.id ? { ...t, ...v.body } : t));
        const cents = (x: number) => Math.round(x * 100);
        const total = list.reduce((s, t) => s + cents(t.amount), 0);
        const paid = list.filter((t) => t.paid).reduce((s, t) => s + cents(t.amount), 0);
        return { ...old, transactions: list, totals: { total: total / 100, paid: paid / 100, pending: (total - paid) / 100 } };
      });
      return { snapshot };
    },
    onError: (_e, _v, ctx) => ctx?.snapshot.forEach(([key, data]) => qc.setQueryData(key, data)),
    onSettled: () => {
      for (const key of ['month', 'plans', 'projection', 'money']) qc.invalidateQueries({ queryKey: [key] });
    },
  });

  // A origem principal do mês (a mais usada) não precisa de etiqueta; só as diferentes (ex.: Empréstimo).
  const mainOrigin = useMemo(() => {
    const count = new Map<string, number>();
    for (const t of transactions) count.set(t.paymentMethodId, (count.get(t.paymentMethodId) ?? 0) + 1);
    return [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  }, [transactions]);

  const groups = useMemo(() => {
    const map = new Map<string, TransactionDTO[]>();
    for (const t of transactions) map.set(t.categoryName, [...(map.get(t.categoryName) ?? []), t]);
    return [...map.entries()].map(([name, items]) => ({ name, items, total: sumMoney(items.map((i) => i.amount)) }));
  }, [transactions]);

  if (transactions.length === 0) {
    return (
      <div className="card px-4 py-10 text-center">
        <p className="font-medium">{emptyText ?? 'Nenhuma cobrança aqui.'}</p>
        <p className="mt-1 text-sm text-muted">Use "Nova despesa" para adicionar.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <ErrorNote error={toggle.error} />
      {groups.map((g) => (
        <section key={g.name} aria-label={g.name}>
          <header className="mb-1.5 flex items-baseline justify-between px-1">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: categoryColor(g.name) }} aria-hidden />
              {g.name}
            </h3>
            <span className="text-sm text-muted">{formatBRL(g.total)}</span>
          </header>
          <ul className="card divide-y divide-line overflow-hidden">
            {g.items.map((t) => (
              <li key={t.id} className="flex items-center gap-3 px-3 py-3 sm:px-4">
                <button
                  role="checkbox"
                  aria-checked={t.paid}
                  aria-label={`${t.paid ? 'Desmarcar' : 'Marcar'} ${t.description} como pago`}
                  onClick={() => toggle.mutate({ id: t.id, body: { paid: !t.paid } })}
                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 transition ${
                    t.paid ? 'border-ok bg-ok text-bg' : 'border-faint text-transparent hover:border-ink'
                  }`}
                >
                  <Check size={15} strokeWidth={3.5} />
                </button>

                <div className="min-w-0 flex-1">
                  <p className={`truncate text-[15px] font-medium ${t.paid ? 'text-faint line-through' : ''}`}>{t.description}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    {t.kind === 'parcela' && (
                      <span className="chip font-medium text-ink">
                        {t.installmentNumber}/{t.totalInstallments}
                      </span>
                    )}
                    {t.kind === 'recorrente' && <span className="chip">mensal</span>}
                    {t.estimated && <span className="chip !bg-warn/15 !text-warn">valor estimado</span>}
                    {showOrigin && t.paymentMethodId !== mainOrigin && <span className="chip">{t.paymentMethodName}</span>}
                    {isOwner && t.userId !== currentUserId && <span className="chip !bg-warn/15 !text-warn">{t.userName}</span>}
                    {isOwner && t.userRole === 'member' && (
                      <button
                        className={`chip transition hover:opacity-80 ${t.reimbursed ? '!bg-ok/15 !text-ok' : '!bg-warn/15 !text-warn'}`}
                        onClick={() => toggle.mutate({ id: t.id, body: { reimbursed: !t.reimbursed } })}
                      >
                        {t.reimbursed ? 'devolvido' : 'a receber'}
                      </button>
                    )}
                  </div>
                </div>

                <p className={`shrink-0 text-[15px] font-semibold ${t.paid ? 'text-muted' : ''}`}>{formatBRL(t.amount)}</p>

                {isOwner && (
                  <div className="flex shrink-0">
                    <button className="icon-btn !h-8 !w-8" aria-label={`Editar ${t.description}`} onClick={() => setEditing(t)}>
                      <Pencil size={15} />
                    </button>
                    <button className="icon-btn !h-8 !w-8 hover:!text-danger" aria-label={`Excluir ${t.description}`} onClick={() => setDeleting(t)}>
                      <Trash2 size={15} />
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {editing && <EditTransactionModal tx={editing} onClose={() => setEditing(null)} />}
      {deleting && <DeleteTransactionDialog tx={deleting} onClose={() => setDeleting(null)} />}
    </div>
  );
}
