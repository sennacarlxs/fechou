import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, XAxis, YAxis } from 'recharts';
import { useProjection } from '../lib/queries';
import { ErrorNote, PageTitle, Segmented } from '../components/ui';
import { formatBRL } from '../lib/format';
import { monthLabelShort } from '../../shared/months';
import type { KindTotals } from '../../shared/types';

type Scope = 'me' | 'all';

const SERIES = [
  { key: 'parcela', name: 'Parcelas', color: '#8c96ff' },
  { key: 'recorrente', name: 'Fixas', color: '#5cc8f2' },
  { key: 'avulso', name: 'Avulsas', color: '#f7be50' },
] as const;

const sum = (k: KindTotals) => k.parcela + k.recorrente + k.avulso;
const add = (a: KindTotals, b: KindTotals): KindTotals => ({
  parcela: a.parcela + b.parcela,
  recorrente: a.recorrente + b.recorrente,
  avulso: a.avulso + b.avulso,
});

export function ProjectionPage() {
  const { data, isLoading, error } = useProjection();
  const [scope, setScope] = useState<Scope>('me');

  const rows = useMemo(
    () =>
      (data?.months ?? []).map((m) => {
        const kinds = scope === 'me' ? m.mine : add(m.mine, m.others);
        return {
          month: m.month,
          label: monthLabelShort(m.month).split('/')[0],
          full: monthLabelShort(m.month),
          ...kinds,
          total: Math.round(sum(kinds) * 100) / 100,
          ending: m.endingPlans.filter((p) => scope === 'all' || p.userRole === 'owner'),
        };
      }),
    [data, scope],
  );

  if (error) return <ErrorNote error={error} />;
  if (isLoading || !data) return <p className="py-8 text-center text-muted">Carregando…</p>;

  const average = rows.length ? rows.reduce((s, r) => s + r.total, 0) / rows.length : 0;
  const max = Math.max(...rows.map((r) => r.total), 1);
  const heaviest = rows.reduce((a, b) => (b.total > a.total ? b : a), rows[0]);
  const lightest = rows.reduce((a, b) => (b.total < a.total ? b : a), rows[0]);

  return (
    <>
      <PageTitle>Projeção</PageTitle>
      <Segmented
        label="Quem entra na projeção"
        value={scope}
        onChange={setScope}
        options={[
          { value: 'me', label: 'Só eu' },
          { value: 'all', label: 'Todos' },
        ]}
      />

      <section className="card p-5" aria-label="Resumo dos próximos 12 meses">
        <p className="text-sm text-muted">Média por mês, nos próximos 12 meses</p>
        <p className="mt-1 text-3xl font-semibold tracking-tight">{formatBRL(average)}</p>
        <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-muted">Mês mais pesado</p>
            <p className="mt-0.5 font-semibold">
              {heaviest.full} <span className="font-normal text-muted">· {formatBRL(heaviest.total)}</span>
            </p>
          </div>
          <div className="text-right">
            <p className="text-muted">Mês mais leve</p>
            <p className="mt-0.5 font-semibold">
              {lightest.full} <span className="font-normal text-muted">· {formatBRL(lightest.total)}</span>
            </p>
          </div>
        </div>
      </section>

      <section className="card p-4" aria-label="Gráfico dos próximos meses">
        <div className="h-64" role="img" aria-label="Gastos previstos por mês">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#8b8b9422" vertical={false} />
              <XAxis dataKey="label" fontSize={11} interval={0} tickLine={false} axisLine={false} stroke="#8b8b94" />
              <YAxis hide />
              <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
              {SERIES.map((s, i) => (
                <Bar
                  key={s.key}
                  dataKey={s.key}
                  name={s.name}
                  stackId="a"
                  fill={s.color}
                  radius={i === SERIES.length - 1 ? [4, 4, 0, 0] : 0}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-1 text-xs text-muted">Fixas dos meses futuros vêm das contas recorrentes ativas.</p>
      </section>

      <section className="card divide-y divide-line overflow-hidden" aria-label="Mês a mês">
        {rows.map((r, i) => (
          <div key={r.month} className="px-4 py-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-medium">
                {r.full}
                {i === 0 && <span className="ml-2 rounded-full bg-accent/15 px-2 py-0.5 text-xs font-medium text-accent">fatura aberta</span>}
              </span>
              <span className="font-semibold tabular-nums">{formatBRL(r.total)}</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-raised" aria-hidden>
              <div className="h-full rounded-full bg-accent/70" style={{ width: `${Math.max(2, (r.total / max) * 100)}%` }} />
            </div>
            {r.ending.length > 0 && (
              <p className="mt-2 text-sm text-ok">
                Termina: <span className="text-muted">{r.ending.map((p) => p.description).join(', ')}</span>
              </p>
            )}
          </div>
        ))}
      </section>
    </>
  );
}
