import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import { useApiMutation, useCardInvoice, useMonth } from '../lib/queries';
import { formatBRL, parseMoney, sumMoney } from '../lib/format';
import { Collapsible, ErrorNote } from './ui';

/** Compara a fatura do app do banco com o que está lançado no Fechou (só compras no cartão, de todas as pessoas). */
export function CardCompare({ month, bare }: { month: string; bare?: boolean }) {
  const invoice = useCardInvoice(month);
  const all = useMonth(month, 'all');
  const [value, setValue] = useState('');
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const saved = invoice.data?.amount ?? null;

  useEffect(() => {
    setEditing(false);
    setValue('');
    setError('');
  }, [month]);

  const save = useApiMutation((amount: number) => api('/card-invoice', { method: 'POST', body: { month, amount } }), ['card-invoice']);
  const clear = useApiMutation(() => api(`/card-invoice?month=${month}`, { method: 'DELETE' }), ['card-invoice']);

  // Cartão = origens com "cart" no nome (ex.: "Cartão de crédito"); Débito/Pix e empréstimos ficam de fora.
  const cardTx = useMemo(() => (all.data?.transactions ?? []).filter((t) => /cart/i.test(t.paymentMethodName)), [all.data]);
  const inFechou = useMemo(() => sumMoney(cardTx.map((t) => t.amount)), [cardTx]);
  const byOrigin = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of cardTx) m.set(t.paymentMethodName, (m.get(t.paymentMethodName) ?? 0) + Math.round(t.amount * 100));
    return [...m.entries()].map(([name, cents]) => ({ name, total: cents / 100 }));
  }, [cardTx]);

  function submit(e: FormEvent) {
    e.preventDefault();
    const n = parseMoney(value);
    if (!Number.isFinite(n) || n <= 0) return setError('Informe o valor da fatura, ex.: 2.049,82');
    setError('');
    save.mutate(n, { onSuccess: () => setEditing(false) });
  }

  const diff = saved === null ? 0 : Math.round((saved - inFechou) * 100) / 100;
  const showForm = saved === null || editing;
  const hint =
    saved === null ? (
      <span className="text-muted">Informar valor</span>
    ) : diff === 0 ? (
      <span className="font-semibold text-ok">Bateu</span>
    ) : (
      <span className="font-semibold text-warn">Diferença {formatBRL(Math.abs(diff))}</span>
    );

  return (
    <Collapsible title="Conferir com o cartão" bare={bare} hint={hint}>
      {showForm ? (
        <form onSubmit={submit} className="space-y-2">
          <label className="label" htmlFor="card-invoice">Valor da fatura no app do banco (R$)</label>
          <div className="flex gap-2">
            <input
              id="card-invoice"
              className="input"
              inputMode="decimal"
              placeholder="0,00"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              autoFocus={editing}
            />
            <button className="btn shrink-0" disabled={save.isPending}>{save.isPending ? 'Salvando…' : 'Comparar'}</button>
            {editing && (
              <button type="button" className="btn-ghost shrink-0" onClick={() => setEditing(false)}>Cancelar</button>
            )}
          </div>
          {error && <p className="text-sm text-danger">{error}</p>}
        </form>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3">
            <div>
              <dt className="text-sm text-muted">No cartão (banco)</dt>
              <dd className="mt-0.5 text-lg font-semibold">{formatBRL(saved ?? 0)}</dd>
            </div>
            <div className="text-right">
              <dt className="text-sm text-muted">No Fechou (cartão)</dt>
              <dd className="mt-0.5 text-lg font-semibold">{formatBRL(inFechou)}</dd>
            </div>
          </dl>
          <p
            className={`mt-3 rounded-xl px-3 py-2.5 text-sm font-medium ${diff === 0 ? 'bg-ok/10 text-ok' : 'bg-warn/10 text-warn'}`}
            role="status"
          >
            {diff === 0
              ? 'Bateu. O Fechou e o cartão estão iguais.'
              : diff > 0
                ? `Faltam ${formatBRL(diff)} no Fechou. O cartão cobra mais do que está lançado.`
                : `Sobram ${formatBRL(-diff)} no Fechou. Tem mais lançado do que o cartão cobra.`}
          </p>
          <div className="mt-2 flex gap-4 text-sm">
            <button className="text-muted underline-offset-2 hover:text-ink hover:underline" onClick={() => { setValue(String(saved).replace('.', ',')); setEditing(true); }}>
              Alterar valor
            </button>
            <button className="text-muted underline-offset-2 hover:text-ink hover:underline" onClick={() => clear.mutate()} disabled={clear.isPending}>
              Remover
            </button>
          </div>
        </>
      )}
      {byOrigin.length > 0 && (
        <p className="mt-3 text-xs text-muted">
          Somando só cartão: {byOrigin.map((o) => `${o.name} ${formatBRL(o.total)}`).join(' · ')}. Débito/Pix e empréstimos não entram.
        </p>
      )}
      <ErrorNote error={save.error ?? clear.error ?? invoice.error} />
    </Collapsible>
  );
}
