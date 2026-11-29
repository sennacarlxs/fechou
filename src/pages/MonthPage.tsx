import { useState } from 'react';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useApiMutation, useMonth, useUsers } from '../lib/queries';
import { formatBRL } from '../lib/format';
import { currentMonth } from '../../shared/months';
import { MonthPicker } from '../components/MonthPicker';
import { Summary } from '../components/Summary';
import { TransactionGroups } from '../components/TransactionGroups';

export function MonthPage() {
  const { user } = useAuth();
  const [month, setMonth] = useState(currentMonth());
  const [person, setPerson] = useState('all');
  const users = useUsers(true);
  const { data, isLoading, error } = useMonth(month, person);
  const reimburse = useApiMutation((v: { userId: string }) =>
    api('/reimburse', { method: 'POST', body: { userId: v.userId, month, reimbursed: true } }),
  );

  const members = (users.data ?? []).filter((u) => u.role === 'member');
  const filters = [
    { value: 'all', label: 'Todos' },
    { value: 'me', label: 'Eu' },
    ...members.map((m) => ({ value: m.id, label: m.name })),
  ];

  return (
    <div className="space-y-4">
      <MonthPicker month={month} onChange={setMonth} />

      <div className="flex gap-1 overflow-x-auto rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800/70" role="tablist">
        {filters.map((f) => (
          <button
            key={f.value}
            role="tab"
            aria-selected={person === f.value}
            onClick={() => setPerson(f.value)}
            className={`flex-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              person === f.value ? 'bg-white shadow-sm dark:bg-slate-700' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && <p className="card text-red-600">{errorMessage(error)}</p>}
      {isLoading && <p className="text-center text-slate-500">Carregando…</p>}

      {data && (
        <>
          <Summary {...data.totals} />

          {data.owed && data.owed.byUser.length > 0 ? (
            data.owed.byUser.map((o) => (
              <div key={o.userId} className="card flex items-center justify-between gap-3 border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-950/40">
                <div>
                  <p className="text-sm text-amber-800 dark:text-amber-300">{o.name} deve este mês</p>
                  <p className="text-2xl font-bold tabular-nums">{formatBRL(o.amount)}</p>
                </div>
                <button className="btn" disabled={reimburse.isPending} onClick={() => reimburse.mutate({ userId: o.userId })}>
                  Marcar como devolvido
                </button>
              </div>
            ))
          ) : (
            data.owed && <div className="card text-sm text-slate-500">Nada pendente de devolução neste mês. 🎉</div>
          )}
          {reimburse.error && <p className="text-sm text-red-600">{errorMessage(reimburse.error)}</p>}

          <TransactionGroups transactions={data.transactions} isOwner currentUserId={user!.id} />
        </>
      )}
    </div>
  );
}
