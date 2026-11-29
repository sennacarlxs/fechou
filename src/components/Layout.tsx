import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { useIsFetching, useIsMutating } from '@tanstack/react-query';
import { BarChart3, CalendarDays, Check, Home, Layers, LogOut, Moon, PlusCircle, Settings, Sun, Wallet } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/theme';
import { useCategories, usePaymentMethods, useUsers } from '../lib/queries';

export function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { dark, toggle } = useTheme();
  const owner = user?.role === 'owner';
  const busy = useIsFetching() + useIsMutating() > 0;
  // Pré-carrega as listas usadas nos formulários, para os campos abrirem na hora.
  useCategories();
  usePaymentMethods();
  useUsers(owner);

  const items = owner
    ? [
        { to: '/mes', label: 'Mês', icon: CalendarDays },
        { to: '/salario', label: 'Salário', icon: Wallet },
        { to: '/projecao', label: 'Projeção', icon: BarChart3 },
        { to: '/nova', label: 'Nova', icon: PlusCircle },
        { to: '/parcelamentos', label: 'Parcelas', icon: Layers },
        { to: '/admin', label: 'Ajustes', icon: Settings },
      ]
    : [
        { to: '/minha-home', label: 'Início', icon: Home },
        { to: '/nova', label: 'Nova', icon: PlusCircle },
        { to: '/parcelamentos', label: 'Parcelas', icon: Layers },
      ];

  const top = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
      isActive ? 'bg-accent/15 text-accent' : 'text-muted hover:text-ink'
    }`;
  const bottom = ({ isActive }: { isActive: boolean }) =>
    `flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition ${isActive ? 'text-accent' : 'text-faint'}`;

  return (
    <div className="min-h-screen pb-24 md:pb-10">
      <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-5 py-4">
          <span className="flex items-center gap-2.5 text-xl font-bold tracking-tight">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-accent text-on-primary" aria-hidden>
              <Check size={20} strokeWidth={3.2} />
            </span>
            Fechou
          </span>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Principal">
            {items.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} className={top}>
                <Icon size={16} /> {label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <span className="mr-1 hidden rounded-full border border-line px-3 py-1 text-sm text-muted sm:inline">{user?.name}</span>
            <button className="icon-btn" onClick={toggle} aria-label={dark ? 'Usar tema claro' : 'Usar tema escuro'}>
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button className="icon-btn" onClick={logout} aria-label="Sair">
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </header>

      <div
        className={`pointer-events-none fixed inset-x-0 top-0 z-40 h-0.5 overflow-hidden transition-opacity ${busy ? 'opacity-100' : 'opacity-0'}`}
        role="progressbar"
        aria-label="Carregando"
        aria-hidden={!busy}
      >
        <div className="h-full w-1/3 bg-accent" style={{ animation: 'busy-bar 1s ease-in-out infinite' }} />
      </div>

      <main className="mx-auto max-w-4xl space-y-6 px-5 py-7">{children}</main>

      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <div className="mx-auto flex max-w-md">
          {items.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={bottom}>
              <Icon size={21} />
              {label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
