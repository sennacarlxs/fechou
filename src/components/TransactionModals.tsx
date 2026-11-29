import { useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import { useApiMutation, useCategories, usePaymentMethods } from '../lib/queries';
import { apiToMonthInput, monthInputToApi, parseMoney } from '../lib/format';
import { ErrorNote, Modal } from './ui';
import type { PlanDTO, TransactionDTO } from '../../shared/types';

function toInput(n: number) {
  return n.toFixed(2).replace('.', ',');
}

export function EditTransactionModal({ tx, onClose }: { tx: TransactionDTO; onClose: () => void }) {
  const categories = useCategories();
  const origins = usePaymentMethods();
  const [description, setDescription] = useState(tx.description);
  const [amount, setAmount] = useState(toInput(tx.amount));
  const [month, setMonth] = useState(apiToMonthInput(tx.referenceMonth));
  const [categoryId, setCategoryId] = useState(tx.categoryId);
  const [originId, setOriginId] = useState(tx.paymentMethodId);
  const [localError, setLocalError] = useState('');
  const isParcela = tx.kind === 'parcela';

  const save = useApiMutation((body: Record<string, unknown>) => api(`/transactions/${tx.id}`, { method: 'PATCH', body }));

  function submit(e: FormEvent) {
    e.preventDefault();
    const value = parseMoney(amount);
    if (!description.trim()) return setLocalError('Informe a descrição');
    if (Number.isNaN(value) || value <= 0) return setLocalError('Informe um valor válido, ex.: 59,90');
    setLocalError('');
    const body: Record<string, unknown> = { description: description.trim(), amount: value, categoryId, paymentMethodId: originId };
    if (!isParcela && monthInputToApi(month) !== tx.referenceMonth) body.referenceMonth = monthInputToApi(month);
    save.mutate(body, { onSuccess: onClose });
  }

  return (
    <Modal title="Editar lançamento" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="e-desc">Descrição</label>
          <input id="e-desc" className="input" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="e-amount">Valor (R$)</label>
            <input id="e-amount" className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="e-month">Mês</label>
            <input id="e-month" className="input" type="month" value={month} disabled={isParcela} onChange={(e) => setMonth(e.target.value)} />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="e-cat">Categoria</label>
            <select id="e-cat" className="input" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              {categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="e-origin">Origem</label>
            <select id="e-origin" className="input" value={originId} onChange={(e) => setOriginId(e.target.value)}>
              {origins.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
        </div>
        {isParcela && (
          <p className="rounded-xl bg-raised px-3 py-2.5 text-sm text-muted">
            Isto altera só a parcela {tx.installmentNumber}/{tx.totalInstallments}. Para mudar o parcelamento inteiro, use a tela Parcelas.
          </p>
        )}
        {localError && <ErrorNote error={new Error(localError)} />}
        <ErrorNote error={save.error} />
        <div className="flex gap-2">
          <button type="button" className="btn-ghost flex-1" onClick={onClose}>Cancelar</button>
          <button className="btn flex-1" disabled={save.isPending}>{save.isPending ? 'Salvando…' : 'Salvar alterações'}</button>
        </div>
      </form>
    </Modal>
  );
}

export function DeleteTransactionDialog({ tx, onClose }: { tx: TransactionDTO; onClose: () => void }) {
  const delOne = useApiMutation(() => api(`/transactions/${tx.id}`, { method: 'DELETE' }));
  const delPlan = useApiMutation(() => api(`/installment-plans/${tx.installmentPlanId}`, { method: 'DELETE' }));
  const busy = delOne.isPending || delPlan.isPending;

  return (
    <Modal title={`Excluir "${tx.description}"?`} onClose={onClose}>
      <div className="space-y-3">
        {tx.kind === 'parcela' ? (
          <>
            <p className="text-sm text-muted">Esta é a parcela {tx.installmentNumber}/{tx.totalInstallments}. O que você quer excluir?</p>
            <button className="btn-ghost w-full" disabled={busy} onClick={() => delOne.mutate(undefined, { onSuccess: onClose })}>
              Só esta parcela
            </button>
            <button className="btn-danger w-full" disabled={busy} onClick={() => delPlan.mutate(undefined, { onSuccess: onClose })}>
              O parcelamento inteiro ({tx.totalInstallments} parcelas)
            </button>
          </>
        ) : (
          <>
            <p className="text-sm text-muted">
              {tx.kind === 'recorrente'
                ? 'Só a cobrança deste mês será excluída. Para parar de cobrar nos próximos meses, use "Encerrar" em Ajustes → Assinaturas.'
                : 'Esta ação não pode ser desfeita.'}
            </p>
            <button className="btn-danger w-full" disabled={busy} onClick={() => delOne.mutate(undefined, { onSuccess: onClose })}>
              Excluir
            </button>
          </>
        )}
        <ErrorNote error={delOne.error ?? delPlan.error} />
        <button className="btn-ghost w-full" onClick={onClose}>Cancelar</button>
      </div>
    </Modal>
  );
}

export function EditPlanModal({ plan, onClose }: { plan: PlanDTO; onClose: () => void }) {
  const categories = useCategories();
  const origins = usePaymentMethods();
  const [description, setDescription] = useState(plan.description);
  const [amount, setAmount] = useState(toInput(plan.installmentAmount));
  const [categoryId, setCategoryId] = useState(plan.categoryId);
  const [originId, setOriginId] = useState(plan.paymentMethodId);
  const [localError, setLocalError] = useState('');
  const save = useApiMutation((body: Record<string, unknown>) => api(`/installment-plans/${plan.id}`, { method: 'PATCH', body }));

  function submit(e: FormEvent) {
    e.preventDefault();
    const value = parseMoney(amount);
    if (!description.trim()) return setLocalError('Informe a descrição');
    if (Number.isNaN(value) || value <= 0) return setLocalError('Informe um valor válido, ex.: 116,60');
    setLocalError('');
    save.mutate({ description: description.trim(), installmentAmount: value, categoryId, paymentMethodId: originId }, { onSuccess: onClose });
  }

  return (
    <Modal title="Editar parcelamento" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="p-desc">Descrição</label>
          <input id="p-desc" className="input" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} />
        </div>
        <div>
          <label className="label" htmlFor="p-amount">Valor da parcela (R$)</label>
          <input id="p-amount" className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <p className="mt-1.5 text-xs text-faint">O novo valor vale para as parcelas que ainda não foram marcadas como pagas.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="p-cat">Categoria</label>
            <select id="p-cat" className="input" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              {categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="p-origin">Origem</label>
            <select id="p-origin" className="input" value={originId} onChange={(e) => setOriginId(e.target.value)}>
              {origins.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
        </div>
        {localError && <ErrorNote error={new Error(localError)} />}
        <ErrorNote error={save.error} />
        <div className="flex gap-2">
          <button type="button" className="btn-ghost flex-1" onClick={onClose}>Cancelar</button>
          <button className="btn flex-1" disabled={save.isPending}>{save.isPending ? 'Salvando…' : 'Salvar alterações'}</button>
        </div>
      </form>
    </Modal>
  );
}
