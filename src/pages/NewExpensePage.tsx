import { useState, type FormEvent } from 'react';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useApiMutation, useCategories, usePaymentMethods, useUsers } from '../lib/queries';
import { apiToMonthInput, monthInputToApi, parseMoney } from '../lib/format';
import { currentMonth } from '../../shared/months';

type Mode = 'avulsa' | 'parcelada' | 'recorrente';

export function NewExpensePage() {
  const { user } = useAuth();
  const owner = user!.role === 'owner';
  const categories = useCategories();
  const cards = usePaymentMethods();
  const users = useUsers(owner);

  const [mode, setMode] = useState<Mode>('avulsa');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [cardId, setCardId] = useState('');
  const [person, setPerson] = useState(user!.id);
  const [month, setMonth] = useState(apiToMonthInput(currentMonth()));
  const [total, setTotal] = useState('2');
  const [current, setCurrent] = useState('1');
  const [endMonth, setEndMonth] = useState('');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const save = useApiMutation(async () => {
    const value = parseMoney(amount);
    if (!description.trim()) throw new Error('Informe a descrição');
    if (Number.isNaN(value) || value <= 0) throw new Error('Informe um valor válido, ex.: 59,90');
    const catId = categoryId || categories.data?.[0]?.id;
    const payId = cardId || cards.data?.[0]?.id;
    if (!catId || !payId) throw new Error('Cadastre uma categoria e um cartão na tela Admin primeiro');
    const base = { description: description.trim(), categoryId: catId, paymentMethodId: payId };
    const userId = owner ? person : undefined;
    if (mode === 'avulsa') {
      await api('/transactions', { method: 'POST', body: { ...base, amount: value, referenceMonth: monthInputToApi(month), userId } });
    } else if (mode === 'parcelada') {
      await api('/installment-plans', {
        method: 'POST',
        body: {
          ...base,
          installmentAmount: value,
          totalInstallments: Number(total),
          currentInstallment: Number(current),
          referenceMonth: monthInputToApi(month),
          userId,
        },
      });
    } else {
      await api('/recurring-items', {
        method: 'POST',
        body: { ...base, amount: value, startMonth: monthInputToApi(month), endMonth: endMonth ? monthInputToApi(endMonth) : null },
      });
    }
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    save.mutate(undefined, {
      onSuccess: () => {
        setMessage({ ok: true, text: 'Despesa salva!' });
        setDescription('');
        setAmount('');
      },
      onError: (err) => setMessage({ ok: false, text: errorMessage(err) }),
    });
  }

  const modes: { value: Mode; label: string }[] = [
    { value: 'avulsa', label: 'Avulsa' },
    { value: 'parcelada', label: 'Parcelada' },
    ...(owner ? [{ value: 'recorrente' as const, label: 'Recorrente' }] : []),
  ];

  return (
    <form onSubmit={submit} className="mx-auto max-w-lg space-y-4">
      <h1 className="text-lg font-bold">Nova despesa</h1>
      <div className="flex gap-1 rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800/70">
        {modes.map((m) => (
          <button
            type="button"
            key={m.value}
            onClick={() => setMode(m.value)}
            className={`flex-1 rounded-lg px-3 py-1.5 text-sm font-medium ${mode === m.value ? 'bg-white shadow-sm dark:bg-slate-700' : 'text-slate-600 dark:text-slate-300'}`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="card space-y-4">
        <div>
          <label className="label" htmlFor="desc">Descrição</label>
          <input id="desc" className="input" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} placeholder="Ex.: Mercado" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="amount">{mode === 'parcelada' ? 'Valor da parcela' : 'Valor'} (R$)</label>
            <input id="amount" className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" />
          </div>
          <div>
            <label className="label" htmlFor="month">
              {mode === 'recorrente' ? 'Começa em' : mode === 'parcelada' ? 'Mês da parcela atual' : 'Mês'}
            </label>
            <input id="month" className="input" type="month" value={month} onChange={(e) => setMonth(e.target.value)} required />
          </div>
        </div>

        {mode === 'parcelada' && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="total">Nº de parcelas</label>
              <input id="total" className="input" type="number" min={2} max={120} value={total} onChange={(e) => setTotal(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="current">Parcela atual</label>
              <input id="current" className="input" type="number" min={1} max={Number(total) || undefined} value={current} onChange={(e) => setCurrent(e.target.value)} />
            </div>
          </div>
        )}
        {mode === 'recorrente' && (
          <div>
            <label className="label" htmlFor="end">Termina em (opcional)</label>
            <input id="end" className="input" type="month" value={endMonth} onChange={(e) => setEndMonth(e.target.value)} />
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="cat">Categoria</label>
            <select id="cat" className="input" value={categoryId || categories.data?.[0]?.id || ''} onChange={(e) => setCategoryId(e.target.value)}>
              {categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="card">Cartão</label>
            <select id="card" className="input" value={cardId || cards.data?.[0]?.id || ''} onChange={(e) => setCardId(e.target.value)}>
              {cards.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
        </div>

        {mode !== 'recorrente' && (
          <div>
            <label className="label" htmlFor="person">De quem é a compra</label>
            {owner ? (
              <select id="person" className="input" value={person} onChange={(e) => setPerson(e.target.value)}>
                <option value={user!.id}>Eu</option>
                {users.data?.filter((u) => u.id !== user!.id).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            ) : (
              <input id="person" className="input" value={user!.name} disabled />
            )}
          </div>
        )}
      </div>

      {message && (
        <p role="status" className={`rounded-xl p-3 text-sm ${message.ok ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300'}`}>
          {message.text}
        </p>
      )}
      <button className="btn w-full" disabled={save.isPending}>{save.isPending ? 'Salvando…' : 'Salvar despesa'}</button>
    </form>
  );
}
