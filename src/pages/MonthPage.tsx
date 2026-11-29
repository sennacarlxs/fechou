import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, SlidersHorizontal } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useApiMutation, useMonth, usePaymentMethods, useUsers } from '../lib/queries';
import { formatBRL, sumMoney } from '../lib/format';
import { invoiceMonth, monthLabelLong } from '../../shared/months';
import { MonthPicker } from '../components/MonthPicker';
import { Summary } from '../components/Summary';
import { InvoiceDates } from '../components/InvoiceDates';
import { Insights } from '../components/Insights';
import { TransactionGroups } from '../components/TransactionGroups';
import { ExportButtons } from '../components/ExportButtons';
import { ErrorNote, matchesSearch, Modal, SearchInput, Segmented } from '../components/ui';
import type { TransactionDTO } from '../../shared/types';

type Status = 'all' | 'open' | 'paid';

export function MonthPage() {
  const { user } = useAuth();
  const [month, setMonth] = useState(invoiceMonth());
  const [person, setPerson] = useState('me');
  const [origin, setOrigin] = useState('all');
  const [status, setStatus] = useState<Status>('all');
  const [resetOpen, setResetOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [search, setSearch] = useState('');

  const users = useUsers(true);
  const origins = usePaymentMethods();
  const { data, isLoading, error } = useMonth(month, person);
  const reimburse = useApiMutation((v: { userId: string }) =>
    api('/reimburse', { method: 'POST', body: { userId: v.userId, month, reimbursed: true } }),
  );

  const members = (users.data ?? []).filter((u) => u.role === 'member');
  const personOptions = [
    { value: 'me', label: 'Eu' },
    ...members.map((m) => ({ value: m.id, label: m.name })),
    { value: 'all', label: 'Todos' },
  ];
  const originOptions = [{ value: 'all', label: 'Todas' }, ...(origins.data ?? []).map((o) => ({ value: o.id, label: o.name }))];
  const hasManyOrigins = (origins.data?.length ?? 0) > 1;

  // Filtros de origem e situação são feitos na tela; o filtro de pessoa vem do servidor.
  // Origens de terceiros (ex.: empréstimo de outra pessoa) só aparecem quando você filtra por elas.
  const visible = useMemo<TransactionDTO[]>(
    () =>
      (data?.transactions ?? []).filter(
        (t) =>
          (origin === 'all' ? !t.paymentMethodThirdParty : t.paymentMethodId === origin) &&
          (status === 'all' || (status === 'paid') === t.paid) &&
          matchesSearch(`${t.description} ${t.categoryName} ${t.userName}`, search),
      ),
    [data, origin, status, search],
  );
  const hiddenThirdParty = origin === 'all' ? (data?.transactions ?? []).filter((t) => t.paymentMethodThirdParty).length : 0;
  const total = sumMoney(visible.map((t) => t.amount));
  const paid = sumMoney(visible.filter((t) => t.paid).map((t) => t.amount));

  const activeFilters = [
    person !== 'me' ? { label: personOptions.find((p) => p.value === person)?.label ?? '' } : null,
    origin !== 'all' ? { label: originOptions.find((o) => o.value === origin)?.label ?? '' } : null,
    status !== 'all' ? { label: status === 'paid' ? 'Pagas' : 'Pendentes' } : null,
  ].filter((f): f is { label: string } => Boolean(f));

  const filterLabel = [
    personOptions.find((p) => p.value === person)?.label ?? 'Todos',
    hasManyOrigins && origin !== 'all' ? originOptions.find((o) => o.value === origin)?.label : null,
    status !== 'all' ? (status === 'paid' ? 'Pagas' : 'Pendentes') : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <>
      <div className="space-y-2">
        <MonthPicker month={month} onChange={setMonth} />
        <InvoiceDates month={month} />
      </div>

      <SearchInput value={search} onChange={setSearch} placeholder="Buscar nas cobranças do mês" />

      <div className="flex flex-wrap items-center gap-2">
        <button className="btn-ghost" onClick={() => setFiltersOpen(true)}>
          <SlidersHorizontal size={16} /> Filtros
          {activeFilters.length > 0 && (
            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-xs font-semibold text-on-primary">
              {activeFilters.length}
            </span>
          )}
        </button>
        {activeFilters.map((f) => (
          <span key={f.label} className="chip !bg-accent/15 !text-accent">{f.label}</span>
        ))}
        {activeFilters.length > 0 && (
          <button
            className="text-sm text-muted underline-offset-2 hover:text-ink hover:underline"
            onClick={() => {
              setPerson('me');
              setOrigin('all');
              setStatus('all');
            }}
          >
            Limpar
          </button>
        )}
        <Link to="/nova" className="btn ml-auto">
          <Plus size={16} /> Nova despesa
        </Link>
      </div>

      <ErrorNote error={error} />
      {isLoading && <p className="py-8 text-center text-muted">Carregando…</p>}

      {data && (
        <>
          <Summary total={total} paid={paid} pending={Math.round((total - paid) * 100) / 100} />
          {hiddenThirdParty > 0 && (
            <p className="px-1 text-sm text-muted">
              {hiddenThirdParty} {hiddenThirdParty === 1 ? 'lançamento de terceiros está' : 'lançamentos de terceiros estão'} fora das suas contas. Para ver, use Filtros → Origem.
            </p>
          )}
          <Insights month={month} />

          {person !== 'me' && data.owed && data.owed.byUser.length > 0 && (
            <div className="space-y-2">
              {data.owed.byUser.map((o) => (
                <div key={o.userId} className="card flex items-center justify-between gap-3 border-warn/40 p-4">
                  <div>
                    <p className="text-sm text-warn">{o.name} deve este mês</p>
                    <p className="text-2xl font-semibold tracking-tight">{formatBRL(o.amount)}</p>
                  </div>
                  <button className="btn" disabled={reimburse.isPending} onClick={() => reimburse.mutate({ userId: o.userId })}>
                    Marcar como devolvido
                  </button>
                </div>
              ))}
              <ErrorNote error={reimburse.error} />
            </div>
          )}
          {data.owed && data.owed.byUser.length === 0 && (data.transactions.some((t) => t.userRole === 'member')) && (
            <p className="card px-4 py-3 text-sm text-ok">Tudo que foi comprado por outras pessoas neste mês já foi devolvido.</p>
          )}

          <TransactionGroups
            transactions={visible}
            isOwner
            currentUserId={user!.id}
            showOrigin={hasManyOrigins}
            emptyText={data.transactions.length ? 'Nada com essa busca ou filtros.' : `Nenhuma cobrança em ${monthLabelLong(month)}.`}
          />

          <div className="pt-1">
            <ExportButtons
              input={{
                month,
                filterLabel,
                transactions: visible,
                owed: (data.owed?.byUser ?? []).map((o) => ({ name: o.name, amount: o.amount })),
              }}
            />
          </div>

          {data.transactions.length > 0 && (
            <section className="card border-danger/30 p-4" aria-label="Refazer o mês">
              <h2 className="font-semibold">Refazer este mês do zero</h2>
              <p className="mt-1 text-sm text-muted">
                Apaga todas as cobranças de {monthLabelLong(month)} para você cadastrar de novo. Útil quando algo foi lançado errado.
              </p>
              <button className="btn-danger mt-3" onClick={() => setResetOpen(true)}>
                Refazer {monthLabelLong(month)}…
              </button>
            </section>
          )}

          {resetOpen && (
            <ResetMonthDialog
              month={month}
              personId={person === 'all' ? undefined : person === 'me' ? user!.id : person}
              personLabel={personOptions.find((p) => p.value === person)?.label ?? 'Todos'}
              transactions={data.transactions}
              onClose={() => setResetOpen(false)}
            />
          )}
        </>
      )}
      {filtersOpen && (
        <Modal title="Filtros" onClose={() => setFiltersOpen(false)}>
          <div className="space-y-4">
            <div>
              <p className="label">Pessoa</p>
              <Segmented label="Pessoa" value={person} options={personOptions} onChange={setPerson} />
            </div>
            {hasManyOrigins && (
              <div>
                <p className="label">Origem</p>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Origem">
                  {originOptions.map((o) => (
                    <button
                      key={o.value}
                      role="radio"
                      aria-checked={origin === o.value}
                      onClick={() => setOrigin(o.value)}
                      className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                        origin === o.value ? 'border-accent/40 bg-accent/15 text-accent' : 'border-line text-muted hover:text-ink'
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div>
              <p className="label">Situação</p>
              <Segmented
                label="Situação"
                value={status}
                onChange={setStatus}
                options={[
                  { value: 'all', label: 'Todas' },
                  { value: 'open', label: 'Pendentes' },
                  { value: 'paid', label: 'Pagas' },
                ]}
              />
            </div>
            <button className="btn w-full" onClick={() => setFiltersOpen(false)}>Ver resultado</button>
          </div>
        </Modal>
      )}
    </>
  );
}

function ResetMonthDialog({
  month,
  personId,
  personLabel,
  transactions,
  onClose,
}: {
  month: string;
  personId?: string;
  personLabel: string;
  transactions: TransactionDTO[];
  onClose: () => void;
}) {
  const [typed, setTyped] = useState('');
  const plans = new Set(transactions.map((t) => t.installmentPlanId).filter(Boolean)).size;
  const reset = useApiMutation((v: void) => {
    void v;
    return api('/month/reset', { method: 'POST', body: { month, userId: personId } });
  });

  return (
    <Modal title={`Refazer ${monthLabelLong(month)}?`} onClose={onClose}>
      <div className="space-y-4">
        <div className="rounded-xl bg-raised p-3 text-sm">
          <p>
            Serão apagados <strong>{transactions.length} lançamentos</strong> ({personLabel === 'Todos' ? 'de todas as pessoas' : `de ${personLabel}`}).
          </p>
          {plans > 0 && (
            <p className="mt-2 text-warn">
              {plans} deles {plans === 1 ? 'é uma parcela: o parcelamento inteiro será apagado' : 'são parcelas: os parcelamentos inteiros serão apagados'}, inclusive as parcelas de outros meses.
            </p>
          )}
          <p className="mt-2 text-muted">As assinaturas continuam cadastradas (veja Ajustes → Assinaturas). Isto não pode ser desfeito.</p>
        </div>
        <div>
          <label className="label" htmlFor="confirm">Para confirmar, digite APAGAR</label>
          <input id="confirm" className="input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
        </div>
        <ErrorNote error={reset.error} />
        <div className="flex gap-2">
          <button className="btn-ghost flex-1" onClick={onClose}>Cancelar</button>
          <button
            className="btn-danger flex-1"
            disabled={typed.trim().toUpperCase() !== 'APAGAR' || reset.isPending}
            onClick={() => reset.mutate(undefined, { onSuccess: onClose })}
          >
            {reset.isPending ? 'Apagando…' : 'Apagar tudo'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
