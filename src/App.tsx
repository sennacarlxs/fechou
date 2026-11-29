import { useEffect } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './lib/auth';
import type { Role } from '../shared/types';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { MonthPage } from './pages/MonthPage';
import { ProjectionPage } from './pages/ProjectionPage';
import { NewExpensePage } from './pages/NewExpensePage';
import { PlansPage } from './pages/PlansPage';
import { MemberHomePage } from './pages/MemberHomePage';
import { MoneyPage } from './pages/MoneyPage';
import { AdminPage } from './pages/AdminPage';

function RequireAuth() {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-8 text-center text-muted">Carregando…</div>;
  if (!user) return <Navigate to="/login" replace />;
  return (
    <Layout>
      <Outlet />
    </Layout>
  );
}

// Guard só de UX: a segurança real está na API.
function RequireRole({ role }: { role: Role }) {
  const { user } = useAuth();
  if (user?.role !== role) return <Navigate to="/" replace />;
  return <Outlet />;
}

function HomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={user?.role === 'owner' ? '/mes' : '/minha-home'} replace />;
}

const TITLES: Record<string, string> = {
  '/login': 'Entrar',
  '/mes': 'Mês',
  '/salario': 'Salário',
  '/projecao': 'Projeção',
  '/nova': 'Nova despesa',
  '/parcelamentos': 'Parcelas',
  '/admin': 'Ajustes',
  '/minha-home': 'Início',
};

// Título da aba do navegador: "Fechou - Salário".
function useDocumentTitle() {
  const { pathname } = useLocation();
  useEffect(() => {
    const page = TITLES[pathname.replace(/\/+$/, '') || '/'];
    document.title = page ? `Fechou - ${page}` : 'Fechou';
  }, [pathname]);
}

export function App() {
  useDocumentTitle();
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route index element={<HomeRedirect />} />
        <Route element={<RequireRole role="owner" />}>
          <Route path="mes" element={<MonthPage />} />
          <Route path="projecao" element={<ProjectionPage />} />
          <Route path="salario" element={<MoneyPage />} />
          <Route path="admin" element={<AdminPage />} />
        </Route>
        <Route element={<RequireRole role="member" />}>
          <Route path="minha-home" element={<MemberHomePage />} />
        </Route>
        <Route path="nova" element={<NewExpensePage />} />
        <Route path="parcelamentos" element={<PlansPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
