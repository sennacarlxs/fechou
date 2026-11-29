import { useMemo } from 'react';
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, XAxis, YAxis } from 'recharts';
import { useMonth, useUsers } from '../lib/queries';
import { formatBRL } from '../lib/format';
import { Collapsible } from './ui';

// Uma cor para cada pessoa (sempre a mesma para o mesmo nome).
const COLORS = ['#8c96ff', '#50dca5', '#f7be50', '#ff787d', '#5cc8f2', '#c58cff', '#ff9f6b', '#7ee081'];
function colorFor(name: string, names: string[]): string {
  return COLORS[[...names].sort((x, y) => x.localeCompare(y)).indexOf(name) % COLORS.length];
}

/** Quanto cada pessoa gastou no cartão de crédito no mês (Débito/Pix e empréstimos ficam de fora). */
export function PersonChart({ month, bare }: { month: string; bare?: boolean }) {
  const all = useMonth(month, 'all');
  const users = useUsers(true);

  const rows = useMemo(() => {
    const totals = new Map<string, number>();
    for (const u of users.data ?? []) totals.set(u.name, 0);
    for (const t of all.data?.transactions ?? []) {
      if (!/cart/i.test(t.paymentMethodName)) continue;
      totals.set(t.userName, (totals.get(t.userName) ?? 0) + Math.round(t.amount * 100));
    }
    return [...totals.entries()]
      .map(([name, cents]) => ({ name, total: cents / 100 }))
      .sort((a, b) => b.total - a.total);
  }, [all.data, users.data]);

  const sum = rows.reduce((s, r) => s + Math.round(r.total * 100), 0) / 100;

  return (
    <Collapsible title="Gasto no cartão por pessoa" bare={bare} defaultOpen hint={<span className="font-semibold">{formatBRL(sum)}</span>}>
      {all.isLoading ? (
        <p className="py-4 text-center text-sm text-muted">Carregando…</p>
      ) : rows.every((r) => r.total === 0) ? (
        <p className="py-4 text-center text-sm text-muted">Nenhum gasto neste mês.</p>
      ) : (
        <div style={{ height: rows.length * 46 + 8 }} role="img" aria-label="Gráfico de gastos por pessoa">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 84, bottom: 0, left: 0 }} barCategoryGap={10}>
              <XAxis type="number" hide domain={[0, 'dataMax']} />
              <YAxis type="category" dataKey="name" width={74} axisLine={false} tickLine={false} tick={{ fill: 'rgb(var(--ink))', fontSize: 13 }} />
              <Bar dataKey="total" radius={[0, 8, 8, 0]} minPointSize={3}>
                {rows.map((r) => (
                  <Cell key={r.name} fill={colorFor(r.name, rows.map((x) => x.name))} />
                ))}
                <LabelList dataKey="total" position="right" formatter={(v: number) => formatBRL(v)} style={{ fill: 'rgb(var(--ink))', fontSize: 13, fontWeight: 600 }} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Collapsible>
  );
}
