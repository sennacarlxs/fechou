import { useState } from 'react';
import { useAuth } from '../lib/auth';
import { useMonth, usePlans } from '../lib/queries';
import { currentMonth } from '../../shared/months';
import { errorMessage } from '../lib/api';
import { MonthPicker } from '../components/MonthPicker';
import { Summary } from '../components/Summary';
import { TransactionGroups } from '../components/TransactionGroups';
import { PlanCard } from './PlansPage';

// Tudo aqui é filtrado no servidor para o próprio usuário.
export function MemberHomePage() {
  const { user } = useAuth();
  const [month, setMonth] = useState(currentMonth());
  const { data, isLoading, error } = useMonth(month, 'me');
  const plans = usePlans('me');

  return (
    <div className="space-y-4">
      <MonthPicker month={month} onChange={setMonth} />
      {error && <p className="card text-red-600">{errorMessage(error)}</p>}
      {isLoading && <p className="text-center text-slate-500">Carregando…</p>}
      {data && (
        <>
          <Summary {...data.totals} />
          <section>
            <h2 className="mb-2 font-semibold">Parcelas ativas</h2>
            {plans.data?.length ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {plans.data.map((p) => (
                  <PlanCard key={p.id} plan={p} showOwner={false} />
                ))}
              </div>
            ) : (
              <p className="card text-slate-500">Nenhum parcelamento ativo.</p>
            )}
          </section>
          <section>
            <h2 className="mb-2 font-semibold">Minhas compras do mês</h2>
            <TransactionGroups transactions={data.transactions} isOwner={false} currentUserId={user!.id} />
          </section>
        </>
      )}
    </div>
  );
}
