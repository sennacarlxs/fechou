import { Link } from 'react-router-dom';
import { PiggyBank } from 'lucide-react';
import { api } from '../lib/api';
import { useApiMutation, useMoney } from '../lib/queries';
import { formatBRL } from '../lib/format';
import { Collapsible, ErrorNote } from './ui';

/** Resumo do dinheiro do mês: entrou, gastou, guardou e o que sobrou. Só para o dono. */
export function LeftoverCard({ month, bare }: { month: string; bare?: boolean }) {
  const { data } = useMoney(month);
  const save = useApiMutation((amount: number) =>
    api('/investments', { method: 'POST', body: { description: 'Sobra do mês', amount, referenceMonth: month } }),
  );
  if (!data) return null;
  const { income, spent, invested, left } = data.totals;

  if (income === 0) {
    return (
      <Collapsible title="Saldo do mês" bare={bare} hint={<span className="text-muted">Informe o salário</span>}>
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted">Informe seu salário para ver quanto sobra no mês.</p>
          <Link to="/salario" className="btn-ghost shrink-0">Informar salário</Link>
        </div>
      </Collapsible>
    );
  }

  return (
    <Collapsible
      title="Saldo do mês"
      bare={bare}
      hint={<span className={`font-semibold ${left < 0 ? 'text-danger' : 'text-ok'}`}>{formatBRL(left)}</span>}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-muted">Salário menos seus gastos e o que você já guardou.</p>
        {left > 0 && (
          <button className="btn shrink-0" disabled={save.isPending} onClick={() => save.mutate(left)}>
            <PiggyBank size={16} /> {save.isPending ? 'Guardando…' : 'Guardar'}
          </button>
        )}
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
        <div>
          <dt className="text-muted">Entrou</dt>
          <dd className="mt-0.5 font-semibold">{formatBRL(income)}</dd>
        </div>
        <div>
          <dt className="text-muted">Seus gastos</dt>
          <dd className="mt-0.5 font-semibold">{formatBRL(spent)}</dd>
        </div>
        <div className="text-right">
          <dt className="text-muted">Guardado</dt>
          <dd className="mt-0.5 font-semibold">{formatBRL(invested)}</dd>
        </div>
      </dl>
      <ErrorNote error={save.error} />
    </Collapsible>
  );
}
