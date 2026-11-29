import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useProjection } from '../lib/queries';
import { ErrorNote, PageTitle } from '../components/ui';
import { formatBRL } from '../lib/format';
import { monthLabelShort } from '../../shared/months';

// Mesmo matiz por tipo; o que é de outras pessoas fica mais apagado.
const SERIES = [
  { key: 'mineParcela', name: 'Parcelas (eu)', color: '#f4f4f5', opacity: 1 },
  { key: 'mineRecorrente', name: 'Recorrentes (eu)', color: '#7dd3fc', opacity: 1 },
  { key: 'mineAvulso', name: 'Avulsos (eu)', color: '#fcd34d', opacity: 1 },
  { key: 'othersParcela', name: 'Parcelas (outros)', color: '#f4f4f5', opacity: 0.4 },
  { key: 'othersRecorrente', name: 'Recorrentes (outros)', color: '#7dd3fc', opacity: 0.4 },
  { key: 'othersAvulso', name: 'Avulsos (outros)', color: '#fcd34d', opacity: 0.4 },
] as const;

export function ProjectionPage() {
  const { data, isLoading, error } = useProjection();
  if (error) return <ErrorNote error={error} />;
  if (isLoading || !data) return <p className="py-8 text-center text-muted">Carregando…</p>;

  const rows = data.months.map((m) => ({
    month: m.month,
    label: monthLabelShort(m.month).split('/')[0],
    mineParcela: m.mine.parcela,
    mineRecorrente: m.mine.recorrente,
    mineAvulso: m.mine.avulso,
    othersParcela: m.others.parcela,
    othersRecorrente: m.others.recorrente,
    othersAvulso: m.others.avulso,
    total: m.total,
    ending: m.endingPlans.length,
  }));
  const endings = data.months.filter((m) => m.endingPlans.length > 0);

  return (
    <>
      <PageTitle>Próximos 12 meses</PageTitle>
      <div className="card p-4">
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 8, right: 4, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#8b8b9433" vertical={false} />
              <XAxis
                dataKey="label"
                fontSize={11}
                interval={0}
                tickLine={false}
                tick={({ x, y, payload, index }) => (
                  <text x={x} y={y + 12} textAnchor="middle" fontSize={11} fill={rows[index].ending ? '#ff6b6b' : '#8b8b94'} fontWeight={rows[index].ending ? 700 : 400}>
                    {payload.value}
                  </text>
                )}
              />
              <YAxis fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `${Math.round(v)}`} />
              <Tooltip
                formatter={(v: number, name: string) => [formatBRL(v), name]}
                labelFormatter={(_, p) => {
                  const r = p?.[0]?.payload;
                  return r ? `${monthLabelShort(r.month)} — total ${formatBRL(r.total)}` : '';
                }}
                contentStyle={{ borderRadius: 12, background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', color: 'rgb(var(--ink))' }}
                itemStyle={{ color: 'rgb(var(--ink))' }}
                cursor={{ fill: 'rgb(var(--raised))' }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              {SERIES.map((s) => (
                <Bar key={s.key} dataKey={s.key} name={s.name} stackId="a" fill={s.color} fillOpacity={s.opacity} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-2 text-xs text-muted">
          Meses em <span className="text-danger">vermelho</span>: algum parcelamento termina. Recorrentes de meses futuros são projetadas a partir das assinaturas ativas.
        </p>
      </div>

      <section className="card p-4">
        <h2 className="mb-2 font-semibold">Parcelas que terminam</h2>
        {endings.length === 0 ? (
          <p className="text-sm text-muted">Nenhum parcelamento termina nos próximos 12 meses.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {endings.map((m) => (
              <li key={m.month} className="flex flex-wrap items-baseline gap-x-2">
                <strong className="w-20 shrink-0">{monthLabelShort(m.month)}</strong>
                <span>{m.endingPlans.map((p) => p.description).join(', ')}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card overflow-x-auto p-4">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-muted">
              <th className="py-1 font-medium">Mês</th>
              <th className="py-1 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody>
            {data.months.map((m) => (
              <tr key={m.month} className="border-t border-line">
                <td className="py-1.5">{monthLabelShort(m.month)}</td>
                <td className="py-1.5 text-right font-semibold tabular-nums">{formatBRL(m.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
