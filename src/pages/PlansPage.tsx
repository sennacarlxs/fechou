import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { FastForward, Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useApiMutation, usePaymentMethods, usePlans, useUsers } from '../lib/queries';
import { apiToMonthInput, formatBRL, monthInputToApi, parseMoney, sumMoney } from '../lib/format';
import { invoiceMonth, monthLabelShort } from '../../shared/months';
import { ErrorNote, matchesSearch, Modal, PageTitle, SearchInput, Segmented } from '../components/ui';
import { EditPlanModal } from '../components/TransactionModals';
import type { PlanDTO } from '../../shared/types';

export function PlanCard({
  plan,
  showOwner,
  showOrigin,
  onEdit,
  onDelete,
  onAdvance,
}: {
  plan: PlanDTO;
  showOwner: boolean;
  showOrigin?: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
  onAdvance?: () => void;
}) {
  const pct = Math.round((plan.currentInstallment / plan.totalInstallments) * 100);
  return (
    <article className="card p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate font-semibold">{plan.description}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <span className="chip">{plan.categoryName}</span>
            {showOrigin && <span className="chip">{plan.paymentMethodName}</span>}
            {showOwner && <span className="chip !bg-warn/15 !text-warn">{plan.userName}</span>}
          </div>
        </div>
        <div className="flex shrink-0 items-center">
          {onAdvance && (
            <button className="icon-btn !h-8 !w-8" onClick={onAdvance} aria-label={`Adiantar parcelas de ${plan.description}`} title="Adiantar parcelas">
              <FastForward size={15} />
            </button>
          )}
          {onEdit && (
            <button className="icon-btn !h-8 !w-8" onClick={onEdit} aria-label={`Editar ${plan.description}`}>
              <Pencil size={15} />
            </button>
          )}
          {onDelete && (
            <button className="icon-btn !h-8 !w-8 hover:!text-danger" onClick={onDelete} aria-label={`Excluir ${plan.description}`}>
              <Trash2 size={15} />
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 flex items-baseline justify-between">
        <p className="text-2xl font-semibold tracking-tight">
          {plan.currentInstallment}
          <span className="text-base font-normal text-muted"> de {plan.totalInstallments} parcelas</span>
        </p>
        <p className="text-sm text-muted">{formatBRL(plan.installmentAmount)}/mês</p>
      </div>
      <div
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-raised"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${plan.description}: ${plan.currentInstallment} de ${plan.totalInstallments}`}
      >
        <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-3 flex items-baseline justify-between text-sm">
        <span className="text-muted">Termina em {monthLabelShort(plan.lastMonth)}</span>
        <span>
          Falta <strong className="font-semibold">{formatBRL(plan.remaining)}</strong>
        </span>
      </div>
    </article>
  );
}

export function PlansPage() {
  const { user } = useAuth();
  const owner = user?.role === 'owner';
  const { data, isLoading, error } = usePlans('all');
  const origins = usePaymentMethods();
  const users = useUsers(owner);
  const [origin, setOrigin] = useState('all');
  const [person, setPerson] = useState('me');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<PlanDTO | null>(null);
  const [deleting, setDeleting] = useState<PlanDTO | null>(null);
  const [advancing, setAdvancing] = useState<PlanDTO | null>(null);
  const remove = useApiMutation((id: string) => api(`/installment-plans/${id}`, { method: 'DELETE' }));

  const hasManyOrigins = (origins.data?.length ?? 0) > 1;
  const personOptions = [
    { value: 'me', label: 'Eu' },
    { value: 'all', label: 'Todos' },
    ...(users.data ?? []).filter((u) => u.id !== user?.id).map((u) => ({ value: u.id, label: u.name })),
  ];
  const list = (data ?? []).filter(
    (p) =>
      (origin === 'all' || p.paymentMethodId === origin) &&
      (!owner || person === 'all' || p.userId === (person === 'me' ? user!.id : person)) &&
      matchesSearch(`${p.description} ${p.categoryName} ${p.userName}`, search),
  );
  const total = sumMoney(list.map((p) => p.remaining));

  return (
    <>
      <PageTitle
        aside={
          <Link to="/nova" className="btn">
            <Plus size={16} /> Novo
          </Link>
        }
      >
        Parcelamentos
      </PageTitle>
      <ErrorNote error={error} />
      {isLoading && <p className="py-8 text-center text-muted">Carregando…</p>}

      <SearchInput value={search} onChange={setSearch} placeholder="Buscar parcelamento" />

      {owner && personOptions.length > 2 && <Segmented label="Pessoa" value={person} onChange={setPerson} options={personOptions} />}

      {hasManyOrigins && (
        <Segmented
          label="Origem"
          value={origin}
          onChange={setOrigin}
          options={[{ value: 'all', label: 'Todas' }, ...(origins.data ?? []).map((o) => ({ value: o.id, label: o.name }))]}
        />
      )}

      {data && (
        <>
          <section className="card p-5">
            <p className="text-sm text-muted">Falta pagar no total · {list.length} {list.length === 1 ? 'plano ativo' : 'planos ativos'}</p>
            <p className="mt-1 text-4xl font-semibold tracking-tight">{formatBRL(total)}</p>
          </section>

          {list.length === 0 && (
            <div className="card px-4 py-10 text-center">
              <p className="font-medium">{search.trim() ? 'Nenhum parcelamento com essa busca.' : 'Nenhum parcelamento ativo.'}</p>
              <p className="mt-1 text-sm text-muted">Compras parceladas e empréstimos aparecem aqui.</p>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            {list.map((p) => (
              <PlanCard
                key={p.id}
                plan={p}
                showOwner={owner && p.userId !== user!.id}
                showOrigin={hasManyOrigins}
                onEdit={owner ? () => setEditing(p) : undefined}
                onDelete={owner ? () => setDeleting(p) : undefined}
                onAdvance={owner && futureCount(p) > 0 ? () => setAdvancing(p) : undefined}
              />
            ))}
          </div>
        </>
      )}

      {advancing && <AdvanceModal plan={advancing} onClose={() => setAdvancing(null)} />}
      {editing && <EditPlanModal plan={editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <Modal title={`Excluir "${deleting.description}"?`} onClose={() => setDeleting(null)}>
          <div className="space-y-3">
            <p className="text-sm text-muted">
              Todas as {deleting.totalInstallments} parcelas (inclusive as dos meses anteriores) serão apagadas. Isto não pode ser desfeito.
            </p>
            <ErrorNote error={remove.error} />
            <div className="flex gap-2">
              <button className="btn-ghost flex-1" onClick={() => setDeleting(null)}>Cancelar</button>
              <button className="btn-danger flex-1" disabled={remove.isPending} onClick={() => remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}>
                {remove.isPending ? 'Excluindo…' : 'Excluir parcelamento'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

/** Parcelas que ainda não chegaram (depois do mês atual). */
function futureCount(p: PlanDTO): number {
  return p.currentInstallment > 0 ? p.totalInstallments - p.currentInstallment : p.totalInstallments - 1;
}

function AdvanceModal({ plan, onClose }: { plan: PlanDTO; onClose: () => void }) {
  const max = futureCount(plan);
  const [count, setCount] = useState('1');
  const [amount, setAmount] = useState('');
  const [month, setMonth] = useState(apiToMonthInput(invoiceMonth()));
  const [localError, setLocalError] = useState('');
  const n = Math.min(Math.max(parseInt(count, 10) || 0, 0), max);
  const full = Math.round(n * plan.installmentAmount * 100) / 100;
  const save = useApiMutation((body: Record<string, unknown>) =>
    api(`/installment-plans/${plan.id}/advance`, { method: 'POST', body }),
  );

  function submit(e: FormEvent) {
    e.preventDefault();
    const value = amount.trim() ? parseMoney(amount) : full;
    if (n < 1) return setLocalError('Informe quantas parcelas.');
    if (Number.isNaN(value) || value <= 0) return setLocalError('Informe um valor válido, ex.: 450,00');
    setLocalError('');
    save.mutate({ count: n, totalAmount: value, referenceMonth: monthInputToApi(month) }, { onSuccess: onClose });
  }

  return (
    <Modal title={`Adiantar "${plan.description}"`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-muted">
          Faltam {max} parcelas futuras. As últimas que você adiantar saem do parcelamento e viram um pagamento só, no mês que você escolher.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="adv-count">Quantas parcelas</label>
            <input id="adv-count" className="input" type="number" min={1} max={max} value={count} onChange={(e) => setCount(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="adv-month">Pagar em</label>
            <input id="adv-month" className="input" type="month" value={month} onChange={(e) => setMonth(e.target.value)} required />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="adv-amount">Valor que você vai pagar (R$)</label>
          <input
            id="adv-amount"
            className="input"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder={full > 0 ? full.toFixed(2).replace('.', ',') : '0,00'}
          />
          <p className="mt-1.5 text-xs text-faint">Deixe em branco para o valor cheio ({formatBRL(full)}). Se teve desconto, informe o valor final.</p>
        </div>
        {(localError || save.error) && (
          <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-sm text-danger">
            {localError || (save.error as Error).message}
          </p>
        )}
        <div className="flex gap-2">
          <button type="button" className="btn-ghost flex-1" onClick={onClose}>Cancelar</button>
          <button className="btn flex-1" disabled={save.isPending}>{save.isPending ? 'Salvando…' : 'Adiantar'}</button>
        </div>
      </form>
    </Modal>
  );
}
