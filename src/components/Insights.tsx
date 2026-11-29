import { useState } from 'react';
import { CardCompare } from './CardCompare';
import { LeftoverCard } from './LeftoverCard';
import { PersonChart } from './PersonChart';

const TABS = [
  { id: 'left', label: 'Saldo' },
  { id: 'people', label: 'Pessoas' },
  { id: 'card', label: 'Cartão' },
] as const;

/** Os três resumos extras num só cartão, com abas: só um aparece por vez. */
export function Insights({ month }: { month: string }) {
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('left');
  return (
    <section className="card p-4" aria-label="Resumos">
      <div className="mb-4 flex gap-1 rounded-xl bg-raised p-1" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`flex-1 rounded-lg px-2 py-2 text-sm font-medium transition ${
              tab === t.id ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'people' && <PersonChart month={month} bare />}
      {tab === 'left' && <LeftoverCard month={month} bare />}
      {tab === 'card' && <CardCompare month={month} bare />}
    </section>
  );
}
