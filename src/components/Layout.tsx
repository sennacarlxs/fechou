import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { BarChart3, CalendarDays, Home, Layers, LogOut, Moon, PlusCircle, Settings, Sun } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/theme';

export function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { dark, toggle } = useTheme();
  const owner = user?.role === 'owner';

  const items = owner
    ? [
        { to: '/mes', label: 'Mês', icon: CalendarDays },
        { to: '/projecao', label: 'Projeção', icon: BarChart3 },
        { to: '/nova', label: 'Nova', icon: PlusCircle },
        { to: '/parcelamentos', label: 'Parcelas', icon: Layers },
        { to: '/admin', label: 'Admin', icon: Settings },
      ]
    : [
        { to: '/minha-home', label: 'Início', icon: Home },
        { to: '/nova', label: 'Nova', icon: PlusCircle },
        { to: '/parcelamentos', label: 'Parcelas', icon: Layers },
      ];

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-xs font-medium md:flex-row md:gap-2 md:text-sm ${
      isActive
        ? 'text-emerald-700 dark:text-emerald-400 md:bg-emerald-50 md:dark:bg-emerald-950'
        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100'
    }`;

  return (
    <div className="min-h-screen pb-24 md:pb-8">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/85 backdrop-blur dark:border-slate-800 dark:bg-slate-950/85">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2 font-bold tracking-tight">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-600 text-white">✓</span>
            Fechou
          </div>
          <nav className="hidden items-center gap-1 md:flex">
            {items.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} className={linkClass}>
                <Icon size={18} /> {label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-1">
            <span className="mr-1 hidden text-sm text-slate-500 sm:inline">{user?.name}</span>
            <button className="btn-ghost !p-2" onClick={toggle} aria-label="Alternar tema">
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button className="btn-ghost !p-2" onClick={logout} aria-label="Sair">
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-5">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-slate-800 dark:bg-slate-950/95 md:hidden">
        <div className="mx-auto flex max-w-md justify-around py-1.5">
          {items.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={linkClass}>
              <Icon size={22} /> {label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
