import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useApiMutation, useCategories, usePaymentMethods, useUsers } from '../lib/queries';
import { apiToMonthInput, monthInputToApi, parseMoney } from '../lib/format';
import { invoiceMonth } from '../../shared/months';
import { PageTitle, Segmented } from '../components/ui';
import type { NamedDTO } from '../../shared/types';

type Mode = 'avulsa' | 'parcelada' | 'recorrente';

const HINTS: Record<Mode, string> = {
  avulsa: 'Uma compra única, em um mês.',
  parcelada: 'Compra parcelada ou empréstimo: o app cria todas as parcelas de uma vez. Para empréstimo, escolha a origem "Empréstimo".',
  recorrente: 'Assinaturas e contas fixas (internet, plano de saúde, luz): entram todo mês até você encerrar.',
};

export function NewExpensePage() {
  const { user } = useAuth();
  const owner = user!.role === 'owner';
  const categories = useCategories();
  const origins = usePaymentMethods();
  const users = useUsers(owner);

  const [mode, setMode] = useState<Mode>('avulsa');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [originId, setOriginId] = useState('');
  const [person, setPerson] = useState(user!.id);
  const [month, setMonth] = useState(apiToMonthInput(invoiceMonth()));
  const [total, setTotal] = useState('2');
  const [current, setCurrent] = useState('1');
  const [endMonth, setEndMonth] = useState('');
  const [variable, setVariable] = useState(false);
  const [newOrigin, setNewOrigin] = useState('');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const catId = categoryId || categories.data?.[0]?.id || '';
  const payId = originId || origins.data?.[0]?.id || '';

  const addOrigin = useApiMutation(
    (name: string) => api<{ item: NamedDTO }>('/payment-methods', { method: 'POST', body: { name } }),
    ['payment-methods'],
  );
  const save = useApiMutation(async () => {
    const value = parseMoney(amount);
    if (!description.trim()) throw new Error('Informe a descrição');
    if (Number.isNaN(value) || value <= 0) throw new Error('Informe um valor válido, ex.: 59,90');
    if (!catId || !payId) throw new Error('Cadastre uma categoria e uma origem em Ajustes primeiro');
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
        body: { ...base, amount: value, startMonth: monthInputToApi(month), endMonth: endMonth ? monthInputToApi(endMonth) : null, variable },
      });
    }
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    save.mutate(undefined, {
      onSuccess: () => {
        setMessage({ ok: true, text: mode === 'parcelada' ? `Parcelamento salvo: ${total} parcelas criadas.` : 'Despesa salva.' });
        setDescription('');
        setAmount('');
      },
      onError: (err) => setMessage({ ok: false, text: errorMessage(err) }),
    });
  }

  function createOrigin() {
    const name = newOrigin.trim();
    if (!name) return;
    addOrigin.mutate(name, {
      onSuccess: (res) => {
        setOriginId((res as { item: NamedDTO }).item.id);
        setNewOrigin('');
      },
    });
  }

  const modes: { value: Mode; label: string }[] = [
    { value: 'avulsa', label: 'Avulsa' },
    { value: 'parcelada', label: 'Parcelada' },
    ...(owner ? [{ value: 'recorrente' as const, label: 'Recorrente' }] : []),
  ];

  return (
    <form onSubmit={submit} className="mx-auto max-w-lg space-y-4">
      <PageTitle>Nova despesa</PageTitle>
      <Segmented label="Tipo de despesa" value={mode} options={modes} onChange={setMode} />
      <p className="px-1 text-sm text-muted">{HINTS[mode]}</p>

      <div className="card space-y-4 p-4">
        <div>
          <label className="label" htmlFor="desc">Descrição</label>
          <input id="desc" className="input" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} placeholder="Ex.: Mercado" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="amount">{mode === 'parcelada' ? 'Valor da parcela (R$)' : 'Valor (R$)'}</label>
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
          <div className="space-y-3">
            <label className="flex cursor-pointer items-start gap-2.5 text-sm">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-white" checked={variable} onChange={(e) => setVariable(e.target.checked)} />
              <span>
                O valor muda todo mês (ex.: luz)
                <span className="block text-muted">Informe uma média. Todo mês a conta aparece como "valor estimado" até você corrigir.</span>
              </span>
            </label>
            <details className="text-sm">
              <summary className="cursor-pointer text-muted">Tem data para terminar?</summary>
              <input id="end" aria-label="Termina em" className="input mt-2" type="month" value={endMonth} onChange={(e) => setEndMonth(e.target.value)} />
            </details>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="cat">Categoria</label>
            <select id="cat" className="input" value={catId} onChange={(e) => setCategoryId(e.target.value)}>
              {categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="origin">Origem</label>
            <select id="origin" className="input" value={payId} onChange={(e) => setOriginId(e.target.value)}>
              {origins.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
        </div>

        {owner && (
          <details className="text-sm">
            <summary className="cursor-pointer text-muted">Não achou a origem? Criar nova (ex.: Empréstimo, Boleto)</summary>
            <div className="mt-2 flex gap-2">
              <input
                id="new-origin"
                aria-label="Nome da nova origem"
                className="input"
                value={newOrigin}
                onChange={(e) => setNewOrigin(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), createOrigin())}
                placeholder="Nome da origem"
              />
              <button type="button" className="btn-ghost shrink-0" onClick={createOrigin} disabled={addOrigin.isPending || !newOrigin.trim()}>
                Criar
              </button>
            </div>
            {addOrigin.error && <p role="alert" className="mt-2 text-sm text-danger">{errorMessage(addOrigin.error)}</p>}
          </details>
        )}

        {mode !== 'recorrente' && (!owner || (users.data?.length ?? 0) > 1) && (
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
        <p
          role="status"
          className={`rounded-xl border px-3 py-2.5 text-sm ${message.ok ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger'}`}
        >
          {message.text}{' '}
          {message.ok && (
            <Link to={user!.role === 'owner' ? '/mes' : '/minha-home'} className="underline">
              Ver no mês
            </Link>
          )}
        </p>
      )}
      <button className="btn w-full py-3" disabled={save.isPending}>{save.isPending ? 'Salvando…' : 'Salvar despesa'}</button>
    </form>
  );
}
