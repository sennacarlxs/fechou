import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { BarChart3, CalendarDays, Home, Layers, LogOut, Moon, PlusCircle, Settings, Sun, Wallet } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/theme';

export function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { dark, toggle } = useTheme();
  const owner = user?.role === 'owner';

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
      isActive ? 'bg-raised text-ink' : 'text-muted hover:text-ink'
    }`;
  const bottom = ({ isActive }: { isActive: boolean }) =>
    `flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition ${isActive ? 'text-ink' : 'text-faint'}`;

  return (
    <div className="min-h-screen pb-24 md:pb-10">
      <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <span className="text-lg font-bold tracking-tight">Fechou</span>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Principal">
            {items.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} className={top}>
                <Icon size={16} /> {label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-1">
            <span className="mr-1 hidden text-sm text-muted sm:inline">{user?.name}</span>
            <button className="icon-btn" onClick={toggle} aria-label={dark ? 'Usar tema claro' : 'Usar tema escuro'}>
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button className="icon-btn" onClick={logout} aria-label="Sair">
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-5 px-4 py-6">{children}</main>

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
