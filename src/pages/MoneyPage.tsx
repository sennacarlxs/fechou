import { useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { useApiMutation, useMoney } from '../lib/queries';
import { formatBRL, parseMoney } from '../lib/format';
import { currentMonth } from '../../shared/months';
import { ErrorNote, PageTitle } from '../components/ui';
import { MonthPicker } from '../components/MonthPicker';
import type { MoneyEntryDTO } from '../../shared/types';

function EntrySection({
  title,
  hint,
  placeholder,
  path,
  month,
  items,
  total,
}: {
  title: string;
  hint: string;
  placeholder: string;
  path: string;
  month: string;
  items: MoneyEntryDTO[];
  total: number;
}) {
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [formError, setFormError] = useState('');
  const add = useApiMutation((body: { description: string; amount: number; referenceMonth: string }) =>
    api(path, { method: 'POST', body }),
  );
  const remove = useApiMutation((id: string) => api(`${path}/${id}`, { method: 'DELETE' }));

  function submit(e: FormEvent) {
    e.preventDefault();
    const value = parseMoney(amount);
    if (!description.trim()) return setFormError('Informe a descrição.');
    if (!Number.isFinite(value) || value <= 0) return setFormError('Informe um valor válido, como 5.000,00.');
    setFormError('');
    add.mutate(
      { description: description.trim(), amount: value, referenceMonth: month },
      {
        onSuccess: () => {
          setDescription('');
          setAmount('');
        },
      },
    );
  }

  return (
    <section className="card p-4" aria-label={title}>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-semibold">{title}</h2>
        <span className="font-semibold">{formatBRL(total)}</span>
      </div>
      <p className="mt-0.5 text-sm text-muted">{hint}</p>

      {items.length > 0 && (
        <ul className="mt-3 divide-y divide-line">
          {items.map((it) => (
            <li key={it.id} className="flex items-center justify-between gap-2 py-2.5">
              <span className="min-w-0 truncate">{it.description}</span>
              <span className="flex shrink-0 items-center gap-1">
                <span className="font-medium">{formatBRL(it.amount)}</span>
                <button
                  className="icon-btn !h-8 !w-8 hover:!text-danger"
                  onClick={() => remove.mutate(it.id)}
                  aria-label={`Excluir ${it.description}`}
                >
                  <Trash2 size={15} />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={submit} className="mt-3 flex flex-wrap gap-2">
        <input
          className="input min-w-0 flex-[2_1_10rem]"
          placeholder={placeholder}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          aria-label={`Descrição (${title})`}
        />
        <input
          className="input min-w-0 flex-[1_1_7rem]"
          placeholder="0,00"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          aria-label={`Valor (${title})`}
        />
        <button className="btn" type="submit" disabled={add.isPending}>
          <Plus size={16} /> Adicionar
        </button>
      </form>
      {formError && <p className="mt-2 text-sm text-danger">{formError}</p>}
      <div className="mt-2 space-y-2">
        <ErrorNote error={add.error ?? remove.error} />
      </div>
    </section>
  );
}

export function MoneyPage() {
  const [month, setMonth] = useState(currentMonth());
  const { data, error, isLoading } = useMoney(month);
  const copy = useApiMutation(() => api('/money/copy-previous', { method: 'POST', body: { month } }));

  const empty = data && data.incomes.length === 0 && data.investments.length === 0;
  const left = data?.totals.left ?? 0;

  return (
    <div className="space-y-5">
      <PageTitle>Salário e investimentos</PageTitle>
      <MonthPicker month={month} onChange={setMonth} />
      <ErrorNote error={error} />
      {isLoading && <p className="text-muted">Carregando…</p>}

      {data && (
        <>
          <section className="card p-5" aria-label="Sobra do mês">
            <p className="text-sm text-muted">Sobra do mês</p>
            <p className={`mt-1 text-4xl font-semibold tracking-tight ${left < 0 ? 'text-danger' : ''}`}>{formatBRL(left)}</p>
            <p className="mt-1 text-sm text-muted">Entrou, menos o que você gastou e o que investiu.</p>
            <dl className="mt-4 grid grid-cols-3 gap-3">
              <div>
                <dt className="text-sm text-muted">Entrou</dt>
                <dd className="mt-0.5 font-semibold text-ok">{formatBRL(data.totals.income)}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted">Gastou</dt>
                <dd className="mt-0.5 font-semibold">{formatBRL(data.totals.spent)}</dd>
              </div>
              <div className="text-right">
                <dt className="text-sm text-muted">Investiu</dt>
                <dd className="mt-0.5 font-semibold">{formatBRL(data.totals.invested)}</dd>
              </div>
            </dl>
          </section>

          {empty && (
            <button className="btn-ghost w-full" onClick={() => copy.mutate()} disabled={copy.isPending}>
              Repetir salário e investimentos do mês anterior
            </button>
          )}
          <ErrorNote error={copy.error} />

          <EntrySection
            title="Salário e outras entradas"
            hint="Salário, extras, freelas, o que cair na sua conta."
            placeholder="Ex.: Salário"
            path="/income"
            month={month}
            items={data.incomes}
            total={data.totals.income}
          />
          <EntrySection
            title="Investimentos"
            hint="O que você guardou ou investiu neste mês."
            placeholder="Ex.: Tesouro Selic"
            path="/investments"
            month={month}
            items={data.investments}
            total={data.totals.invested}
          />

          <section className="card p-4" aria-label="Gastos por origem">
            <h2 className="font-semibold">Gastos por origem</h2>
            <p className="mt-0.5 text-sm text-muted">Seus gastos do mês: cartão, Pix, débito e outros.</p>
            {data.spentByOrigin.length === 0 ? (
              <p className="mt-3 text-sm text-muted">Nenhum gasto neste mês.</p>
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {data.spentByOrigin.map((o) => (
                  <li key={o.name} className="flex items-center justify-between py-2.5">
                    <span>{o.name}</span>
                    <span className="font-medium">{formatBRL(o.total)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
