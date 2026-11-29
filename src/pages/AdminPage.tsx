import { useState, type FormEvent } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useApiMutation, useCategories, usePaymentMethods, useRecurring, useUsers } from '../lib/queries';
import { formatBRL, parseMoney } from '../lib/format';
import { addMonths, invoiceMonth, monthLabelShort } from '../../shared/months';
import { ErrorNote, Modal, PageTitle, Segmented } from '../components/ui';
import type { NamedDTO, RecurringDTO } from '../../shared/types';

type Tab = 'categorias' | 'origens' | 'usuarios' | 'assinaturas';

export function AdminPage() {
  const [tab, setTab] = useState<Tab>('assinaturas');
  return (
    <>
      <PageTitle>Ajustes</PageTitle>
      <Segmented
        label="Seção"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'assinaturas', label: 'Assinaturas' },
          { value: 'categorias', label: 'Categorias' },
          { value: 'origens', label: 'Origens' },
          { value: 'usuarios', label: 'Pessoas' },
        ]}
      />
      {tab === 'categorias' && (
        <NameCrud base="/categories" queryKey="categories" useList={useCategories} noun="categoria" help="Agrupam as despesas na lista do mês." />
      )}
      {tab === 'origens' && (
        <NameCrud
          base="/payment-methods"
          queryKey="payment-methods"
          useList={usePaymentMethods}
          noun="origem"
          help={'De onde sai o pagamento: cartões, débito/Pix, empréstimo… Marque "de terceiros" nas origens que não são suas (ex.: empréstimo de outra pessoa): elas ficam fora das suas contas, a não ser que você filtre por elas.'}
          thirdPartyToggle
        />
      )}
      {tab === 'usuarios' && <UsersAdmin />}
      {tab === 'assinaturas' && <RecurringAdmin />}
    </>
  );
}

function NameCrud({
  base,
  queryKey,
  useList,
  noun,
  help,
  thirdPartyToggle,
}: {
  base: string;
  queryKey: string;
  useList: () => { data?: NamedDTO[] };
  noun: string;
  help: string;
  /** Mostra a opção "é de terceiros" em cada item (origens). */
  thirdPartyToggle?: boolean;
}) {
  const { data } = useList();
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const create = useApiMutation((n: string) => api(base, { method: 'POST', body: { name: n } }), [queryKey]);
  const setThird = useApiMutation((v: { id: string; thirdParty: boolean }) => api(`${base}/${v.id}`, { method: 'PATCH', body: { thirdParty: v.thirdParty } }), [queryKey]);
  const rename = useApiMutation((v: { id: string; name: string }) => api(`${base}/${v.id}`, { method: 'PATCH', body: { name: v.name } }), [queryKey]);
  const remove = useApiMutation((id: string) => api(`${base}/${id}`, { method: 'DELETE' }), [queryKey]);

  function add(e: FormEvent) {
    e.preventDefault();
    create.mutate(name, { onSuccess: () => setName('') });
  }

  return (
    <div className="space-y-3">
      <p className="px-1 text-sm text-muted">{help}</p>
      <form onSubmit={add} className="flex gap-2">
        <input className="input" placeholder={`Nova ${noun}`} aria-label={`Nome da nova ${noun}`} value={name} onChange={(e) => setName(e.target.value)} required />
        <button className="btn shrink-0" disabled={create.isPending}>Adicionar</button>
      </form>
      <ErrorNote error={create.error ?? rename.error ?? remove.error ?? setThird.error} />
      <ul className="card divide-y divide-line overflow-hidden">
        {data?.map((i) => (
          <li key={i.id} className="flex items-center gap-2 px-4 py-3">
            {editing?.id === i.id ? (
              <form
                className="flex flex-1 gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  rename.mutate({ id: i.id, name: editing.name }, { onSuccess: () => setEditing(null) });
                }}
              >
                <input className="input !py-2" autoFocus value={editing.name} onChange={(e) => setEditing({ id: i.id, name: e.target.value })} aria-label="Novo nome" />
                <button className="btn !py-2">Salvar</button>
                <button type="button" className="btn-ghost !py-2" onClick={() => setEditing(null)}>Cancelar</button>
              </form>
            ) : (
              <>
                <span className="flex-1">
                  {i.name}
                  {thirdPartyToggle && (
                    <label className="mt-0.5 flex cursor-pointer items-center gap-1.5 text-xs text-muted">
                      <input
                        type="checkbox"
                        className="h-3.5 w-3.5 accent-white"
                        checked={Boolean(i.thirdParty)}
                        disabled={setThird.isPending}
                        onChange={(e) => setThird.mutate({ id: i.id, thirdParty: e.target.checked })}
                      />
                      É de terceiros (fora das minhas contas)
                    </label>
                  )}
                </span>
                <button className="icon-btn" aria-label={`Renomear ${i.name}`} onClick={() => setEditing({ id: i.id, name: i.name })}><Pencil size={16} /></button>
                <button className="icon-btn hover:!text-danger" aria-label={`Excluir ${i.name}`} onClick={() => confirm(`Excluir "${i.name}"? Só é possível se nenhum lançamento usar.`) && remove.mutate(i.id)}><Trash2 size={16} /></button>
              </>
            )}
          </li>
        ))}
        {data?.length === 0 && <li className="px-4 py-6 text-center text-muted">Nada cadastrado ainda.</li>}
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
      <p className="px-1 text-sm text-muted">
        Pessoas que usam o seu cartão. Com e-mail e senha, a pessoa entra no app e vê só as próprias compras. Sem e-mail e senha, ela fica só para o seu controle, sem acesso.
      </p>
      <form
        className="card grid gap-3 p-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate(form, { onSuccess: () => setForm({ name: '', email: '', password: '', role: 'member' }) });
        }}
      >
        <input className="input sm:col-span-2" placeholder="Nome" aria-label="Nome" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <input className="input" type="email" placeholder="E-mail (opcional)" aria-label="E-mail" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <input className="input" type="password" placeholder="Senha, mín. 8 (opcional)" aria-label="Senha" minLength={8} required={Boolean(form.email)} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <button className="btn sm:col-span-2" disabled={create.isPending}>{form.email ? 'Adicionar com acesso' : 'Adicionar só para controle'}</button>
      </form>
      <ErrorNote error={create.error ?? update.error ?? remove.error} />
      <ul className="card divide-y divide-line overflow-hidden">
        {data?.map((u) => (
          <li key={u.id} className="flex flex-wrap items-center gap-2 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="font-medium">
                {u.name} <span className="chip ml-1">{u.role === 'owner' ? 'dono' : u.email ? 'com acesso' : 'só controle'}</span>
              </p>
              <p className="truncate text-sm text-muted">{u.email ?? 'Sem acesso ao app'}</p>
            </div>
            {u.email ? (
              <button
                className="btn-ghost !py-2"
                onClick={() => {
                  const password = prompt(`Nova senha para ${u.name} (mín. 8 caracteres):`);
                  if (password) update.mutate({ id: u.id, body: { password } });
                }}
              >
                Redefinir senha
              </button>
            ) : (
              <button
                className="btn-ghost !py-2"
                onClick={() => {
                  const email = prompt(`E-mail de ${u.name} para dar acesso:`);
                  if (!email) return;
                  const password = prompt(`Senha para ${u.name} (mín. 8 caracteres):`);
                  if (password) update.mutate({ id: u.id, body: { email, password } });
                }}
              >
                Dar acesso
              </button>
            )}
            {u.id !== me!.id && (
              <button className="icon-btn hover:!text-danger" aria-label={`Excluir ${u.name}`} onClick={() => confirm(`Excluir ${u.name}? Só é possível se não tiver lançamentos.`) && remove.mutate(u.id)}><Trash2 size={16} /></button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function RecurringAdmin() {
  const { data } = useRecurring();
  const [editing, setEditing] = useState<RecurringDTO | null>(null);
  const end = useApiMutation((id: string) => api(`/recurring-items/${id}`, { method: 'PATCH', body: { endMonth: addMonths(invoiceMonth(), -1) } }));
  const remove = useApiMutation((id: string) => api(`/recurring-items/${id}`, { method: 'DELETE' }));

  return (
    <div className="space-y-3">
      <p className="px-1 text-sm text-muted">
        Cobranças fixas de todo mês. Para criar uma, use <strong className="text-ink">Nova despesa → Recorrente</strong>. As cobranças dos meses seguintes são geradas no dia 1.
      </p>
      <ErrorNote error={end.error ?? remove.error} />
      <ul className="card divide-y divide-line overflow-hidden">
        {data?.map((r) => {
          const active = !r.endMonth || r.endMonth >= invoiceMonth();
          return (
            <li key={r.id} className={`flex flex-wrap items-center gap-2 px-4 py-3 ${active ? '' : 'opacity-60'}`}>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{r.description} <span className="chip ml-1">{r.categoryName}</span></p>
                <p className="text-sm text-muted">
                  {r.variable ? 'média de ' : ''}{formatBRL(r.amount)}/mês · desde {monthLabelShort(r.startMonth)}
                  {r.endMonth ? ` · ${active ? 'até' : 'encerrada em'} ${monthLabelShort(r.endMonth)}` : ''}
                </p>
              </div>
              <button className="icon-btn" aria-label={`Editar ${r.description}`} onClick={() => setEditing(r)}><Pencil size={16} /></button>
              {active && (
                <button className="btn-ghost !py-2" onClick={() => confirm(`Encerrar "${r.description}" a partir deste mês?`) && end.mutate(r.id)}>
                  Encerrar
                </button>
              )}
              <button className="icon-btn hover:!text-danger" aria-label={`Remover ${r.description}`} onClick={() => confirm(`Remover "${r.description}"? As cobranças já geradas continuam.`) && remove.mutate(r.id)}><Trash2 size={16} /></button>
            </li>
          );
        })}
        {data?.length === 0 && <li className="px-4 py-10 text-center text-muted">Nenhuma assinatura cadastrada.</li>}
      </ul>
      {editing && <EditRecurringModal item={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function EditRecurringModal({ item, onClose }: { item: RecurringDTO; onClose: () => void }) {
  const [description, setDescription] = useState(item.description);
  const [amount, setAmount] = useState(item.amount.toFixed(2).replace('.', ','));
  const [error, setError] = useState<Error | null>(null);
  const save = useApiMutation((body: Record<string, unknown>) => api(`/recurring-items/${item.id}`, { method: 'PATCH', body }));

  function submit(e: FormEvent) {
    e.preventDefault();
    const value = parseMoney(amount);
    if (!description.trim()) return setError(new Error('Informe a descrição'));
    if (Number.isNaN(value) || value <= 0) return setError(new Error('Informe um valor válido, ex.: 53,90'));
    setError(null);
    save.mutate({ description: description.trim(), amount: value }, { onSuccess: onClose });
  }

  return (
    <Modal title="Editar assinatura" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="r-desc">Descrição</label>
          <input id="r-desc" className="input" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="r-amount">Valor mensal (R$)</label>
          <input id="r-amount" className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <p className="mt-1.5 text-xs text-faint">Vale para as próximas cobranças. As já geradas ficam como estão; edite-as no mês se precisar.</p>
        </div>
        <ErrorNote error={error ?? save.error} />
        <div className="flex gap-2">
          <button type="button" className="btn-ghost flex-1" onClick={onClose}>Cancelar</button>
          <button className="btn flex-1" disabled={save.isPending}>{save.isPending ? 'Salvando…' : 'Salvar'}</button>
        </div>
      </form>
    </Modal>
  );
}
