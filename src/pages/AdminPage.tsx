import { useState, type FormEvent } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useApiMutation, useCategories, usePaymentMethods, useRecurring, useUsers } from '../lib/queries';
import { formatBRL } from '../lib/format';
import { addMonths, currentMonth, monthLabelShort } from '../../shared/months';
import type { NamedDTO } from '../../shared/types';

type Tab = 'categorias' | 'cartoes' | 'usuarios' | 'assinaturas';

export function AdminPage() {
  const [tab, setTab] = useState<Tab>('categorias');
  const tabs: [Tab, string][] = [
    ['categorias', 'Categorias'],
    ['cartoes', 'Cartões'],
    ['usuarios', 'Usuários'],
    ['assinaturas', 'Assinaturas'],
  ];
  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold">Administração</h1>
      <div className="flex gap-1 overflow-x-auto rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800/70">
        {tabs.map(([v, l]) => (
          <button key={v} onClick={() => setTab(v)} className={`flex-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium ${tab === v ? 'bg-white shadow-sm dark:bg-slate-700' : 'text-slate-600 dark:text-slate-300'}`}>
            {l}
          </button>
        ))}
      </div>
      {tab === 'categorias' && <NameCrud base="/categories" queryKey="categories" useList={useCategories} label="categoria" />}
      {tab === 'cartoes' && <NameCrud base="/payment-methods" queryKey="payment-methods" useList={usePaymentMethods} label="cartão" />}
      {tab === 'usuarios' && <UsersAdmin />}
      {tab === 'assinaturas' && <RecurringAdmin />}
    </div>
  );
}

function ErrorLine({ error }: { error: unknown }) {
  return error ? <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{errorMessage(error)}</p> : null;
}

function NameCrud({ base, queryKey, useList, label }: { base: string; queryKey: string; useList: () => { data?: NamedDTO[] }; label: string }) {
  const { data } = useList();
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const create = useApiMutation((n: string) => api(base, { method: 'POST', body: { name: n } }), [queryKey]);
  const rename = useApiMutation((v: { id: string; name: string }) => api(`${base}/${v.id}`, { method: 'PATCH', body: { name: v.name } }), [queryKey]);
  const remove = useApiMutation((id: string) => api(`${base}/${id}`, { method: 'DELETE' }), [queryKey]);

  function add(e: FormEvent) {
    e.preventDefault();
    create.mutate(name, { onSuccess: () => setName('') });
  }

  return (
    <div className="space-y-3">
      <form onSubmit={add} className="flex gap-2">
        <input className="input" placeholder={`Nova ${label}`} value={name} onChange={(e) => setName(e.target.value)} required />
        <button className="btn shrink-0" disabled={create.isPending}>Adicionar</button>
      </form>
      <ErrorLine error={create.error ?? rename.error ?? remove.error} />
      <ul className="card divide-y divide-slate-100 !p-0 dark:divide-slate-800">
        {data?.map((i) => (
          <li key={i.id} className="flex items-center gap-2 px-4 py-2.5">
            {editing?.id === i.id ? (
              <form
                className="flex flex-1 gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  rename.mutate({ id: i.id, name: editing.name }, { onSuccess: () => setEditing(null) });
                }}
              >
                <input className="input !py-1.5" autoFocus value={editing.name} onChange={(e) => setEditing({ id: i.id, name: e.target.value })} />
                <button className="btn !py-1.5">Salvar</button>
                <button type="button" className="btn-ghost" onClick={() => setEditing(null)}>Cancelar</button>
              </form>
            ) : (
              <>
                <span className="flex-1">{i.name}</span>
                <button className="text-slate-400 hover:text-slate-700" aria-label="Renomear" onClick={() => setEditing({ id: i.id, name: i.name })}><Pencil size={16} /></button>
                <button className="text-slate-400 hover:text-red-600" aria-label="Excluir" onClick={() => confirm(`Excluir "${i.name}"?`) && remove.mutate(i.id)}><Trash2 size={16} /></button>
              </>
            )}
          </li>
        ))}
        {data?.length === 0 && <li className="px-4 py-3 text-slate-500">Nada cadastrado ainda.</li>}
      </ul>
    </div>
  );
}

function UsersAdmin() {
  const { user: me } = useAuth();
  const { data } = useUsers(true);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'member' as 'member' | 'owner' });
  const create = useApiMutation((v: typeof form) => api('/users', { method: 'POST', body: v }), ['users']);
  const update = useApiMutation((v: { id: string; body: Record<string, string> }) => api(`/users/${v.id}`, { method: 'PATCH', body: v.body }), ['users']);
  const remove = useApiMutation((id: string) => api(`/users/${id}`, { method: 'DELETE' }), ['users']);

  return (
    <div className="space-y-3">
      <form
        className="card grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate(form, { onSuccess: () => setForm({ name: '', email: '', password: '', role: 'member' }) });
        }}
      >
        <input className="input" placeholder="Nome" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <input className="input" type="email" placeholder="E-mail" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <input className="input" type="password" placeholder="Senha (mín. 8 caracteres)" required minLength={8} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <select className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as 'member' | 'owner' })}>
          <option value="member">Membro</option>
          <option value="owner">Dono</option>
        </select>
        <button className="btn sm:col-span-2" disabled={create.isPending}>Criar usuário</button>
      </form>
      <ErrorLine error={create.error ?? update.error ?? remove.error} />
      <ul className="card divide-y divide-slate-100 !p-0 dark:divide-slate-800">
        {data?.map((u) => (
          <li key={u.id} className="flex flex-wrap items-center gap-2 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{u.name} <span className="badge">{u.role === 'owner' ? 'dono' : 'membro'}</span></p>
              <p className="truncate text-sm text-slate-500">{u.email}</p>
            </div>
            <button
              className="btn-ghost"
              onClick={() => {
                const password = prompt(`Nova senha para ${u.name} (mín. 8 caracteres):`);
                if (password) update.mutate({ id: u.id, body: { password } });
              }}
            >
              Redefinir senha
            </button>
            {u.id !== me!.id && (
              <button className="text-slate-400 hover:text-red-600" aria-label="Excluir" onClick={() => confirm(`Excluir ${u.name}?`) && remove.mutate(u.id)}><Trash2 size={16} /></button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function RecurringAdmin() {
  const { data } = useRecurring();
  const end = useApiMutation((id: string) => api(`/recurring-items/${id}`, { method: 'PATCH', body: { endMonth: addMonths(currentMonth(), -1) } }));
  const remove = useApiMutation((id: string) => api(`/recurring-items/${id}`, { method: 'DELETE' }));
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-500">Para criar uma assinatura nova, use <strong>Nova despesa → Recorrente</strong>. As cobranças são geradas todo dia 1.</p>
      <ErrorLine error={end.error ?? remove.error} />
      <ul className="card divide-y divide-slate-100 !p-0 dark:divide-slate-800">
        {data?.map((r) => {
          const active = !r.endMonth || r.endMonth >= currentMonth();
          return (
            <li key={r.id} className="flex flex-wrap items-center gap-2 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{r.description} <span className="badge">{r.categoryName}</span></p>
                <p className="text-sm text-slate-500">
                  {formatBRL(r.amount)}/mês · desde {monthLabelShort(r.startMonth)}
                  {r.endMonth ? ` · até ${monthLabelShort(r.endMonth)}` : ''}
                </p>
              </div>
              {active && (
                <button className="btn-ghost" onClick={() => confirm(`Encerrar "${r.description}" a partir deste mês?`) && end.mutate(r.id)}>
                  Encerrar
                </button>
              )}
              <button className="text-slate-400 hover:text-red-600" aria-label="Remover" onClick={() => confirm(`Remover "${r.description}"? As cobranças já geradas continuam.`) && remove.mutate(r.id)}><Trash2 size={16} /></button>
            </li>
          );
        })}
        {data?.length === 0 && <li className="px-4 py-3 text-slate-500">Nenhuma assinatura cadastrada.</li>}
      </ul>
    </div>
  );
}
