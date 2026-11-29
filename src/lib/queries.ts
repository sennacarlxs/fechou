import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import type {
  MonthResponse,
  MoneyResponse,
  NamedDTO,
  PlanDTO,
  ProjectionResponse,
  RecurringDTO,
  UserDTO,
} from '../../shared/types';

export const useMonth = (month: string, userId: string) =>
  useQuery({
    queryKey: ['month', month, userId],
    queryFn: () => api<MonthResponse>(`/month?month=${month}&userId=${userId}`),
  });

export const useCardInvoice = (month: string) =>
  useQuery({ queryKey: ['card-invoice', month], queryFn: () => api<{ amount: number | null }>(`/card-invoice?month=${month}`) });

export const useMoney = (month: string) =>
  useQuery({ queryKey: ['money', month], queryFn: () => api<MoneyResponse>(`/money?month=${month}`) });

export const usePlans = (userId = 'all') =>
  useQuery({
    queryKey: ['plans', userId],
    queryFn: () => api<{ plans: PlanDTO[] }>(`/installment-plans?userId=${userId}`).then((r) => r.plans),
  });

export const useProjection = () =>
  useQuery({ queryKey: ['projection'], queryFn: () => api<ProjectionResponse>('/projection') });

export const useCategories = () =>
  useQuery({ staleTime: 5 * 60_000, queryKey: ['categories'], queryFn: () => api<{ items: NamedDTO[] }>('/categories').then((r) => r.items) });

export const usePaymentMethods = () =>
  useQuery({
    staleTime: 5 * 60_000,
    queryKey: ['payment-methods'],
    queryFn: () => api<{ items: NamedDTO[] }>('/payment-methods').then((r) => r.items),
  });

export const useUsers = (enabled: boolean) =>
  useQuery({
    queryKey: ['users'],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: () => api<{ users: UserDTO[] }>('/users').then((r) => r.users),
  });

export const useRecurring = () =>
  useQuery({
    queryKey: ['recurring'],
    queryFn: () => api<{ items: RecurringDTO[] }>('/recurring-items').then((r) => r.items),
  });

/** Mutação que invalida os dados financeiros depois de salvar. */
export function useApiMutation<TVars>(fn: (v: TVars) => Promise<unknown>, extraKeys: string[] = []) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      for (const key of ['month', 'plans', 'projection', 'recurring', 'money', ...extraKeys]) {
        qc.invalidateQueries({ queryKey: [key] });
      }
    },
  });
}
