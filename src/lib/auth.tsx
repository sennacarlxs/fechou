import { createContext, useContext, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from './api';
import type { UserDTO } from '../../shared/types';

interface AuthState {
  user: UserDTO | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      try {
        return (await api<{ user: UserDTO | null }>('/auth/me')).user ?? null;
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    staleTime: 5 * 60_000,
    retry: false,
  });

  // Não usar qc.clear(): ele desconecta o observador da query ['me'] e a tela não percebe o login/logout.
  const resetDataExceptMe = () => qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' });

  const login = async (email: string, password: string) => {
    const res = await api<{ user: UserDTO }>('/auth/login', { method: 'POST', body: { email, password } });
    resetDataExceptMe();
    qc.setQueryData(['me'], res.user);
  };
  const logout = async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
    resetDataExceptMe();
    qc.setQueryData(['me'], null);
  };

  return <AuthContext.Provider value={{ user: data ?? null, loading: isLoading, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth fora do AuthProvider');
  return ctx;
}
