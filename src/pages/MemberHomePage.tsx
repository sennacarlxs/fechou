import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useMonth, usePlans } from '../lib/queries';
import { currentMonth } from '../../shared/months';
import { MonthPicker } from '../components/MonthPicker';
import { Summary } from '../components/Summary';
import { InvoiceDates } from '../components/InvoiceDates';
import { TransactionGroups } from '../components/TransactionGroups';
import { ExportButtons } from '../components/ExportButtons';
import { ErrorNote } from '../components/ui';
import { PlanCard } from './PlansPage';

// Tudo aqui é filtrado no servidor para o próprio usuário.
export function MemberHomePage() {
  const { user } = useAuth();
  const [month, setMonth] = useState(currentMonth());
  const { data, isLoading, error } = useMonth(month, 'me');
  const plans = usePlans('me');

  return (
    <>
      <MonthPicker month={month} onChange={setMonth} />
      <ErrorNote error={error} />
      {isLoading && <p className="py-8 text-center text-muted">Carregando…</p>}
      {data && (
        <>
          <Summary {...data.totals} caption="Minhas compras no mês" />
          <InvoiceDates month={month} />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <ExportButtons input={{ month, filterLabel: user!.name, transactions: data.transactions, owed: [] }} />
            <Link to="/nova" className="btn">
              <Plus size={16} /> Nova compra
            </Link>
          </div>

          <section className="space-y-2">
            <h2 className="px-1 text-sm font-semibold">Parcelas ativas</h2>
            {plans.data?.length ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {plans.data.map((p) => (
                  <PlanCard key={p.id} plan={p} showOwner={false} />
                ))}
              </div>
            ) : (
              <p className="card px-4 py-6 text-center text-muted">Nenhum parcelamento ativo.</p>
            )}
          </section>

          <section className="space-y-2">
            <h2 className="px-1 text-sm font-semibold">Compras do mês</h2>
            <TransactionGroups transactions={data.transactions} isOwner={false} currentUserId={user!.id} />
          </section>
        </>
      )}
    </>
  );
}
