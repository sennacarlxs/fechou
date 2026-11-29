import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useApiMutation, usePaymentMethods, usePlans } from '../lib/queries';
import { formatBRL, sumMoney } from '../lib/format';
import { monthLabelShort } from '../../shared/months';
import { ErrorNote, Modal, PageTitle, Segmented } from '../components/ui';
import { EditPlanModal } from '../components/TransactionModals';
import type { PlanDTO } from '../../shared/types';

export function PlanCard({
  plan,
  showOwner,
  showOrigin,
  onEdit,
  onDelete,
}: {
  plan: PlanDTO;
  showOwner: boolean;
  showOrigin?: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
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
        <div className="h-full rounded-full bg-ink" style={{ width: `${pct}%` }} />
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
  const [origin, setOrigin] = useState('all');
  const [editing, setEditing] = useState<PlanDTO | null>(null);
  const [deleting, setDeleting] = useState<PlanDTO | null>(null);
  const remove = useApiMutation((id: string) => api(`/installment-plans/${id}`, { method: 'DELETE' }));

  const hasManyOrigins = (origins.data?.length ?? 0) > 1;
  const list = (data ?? []).filter((p) => origin === 'all' || p.paymentMethodId === origin);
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
              <p className="font-medium">Nenhum parcelamento ativo.</p>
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
              />
            ))}
          </div>
        </>
      )}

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
