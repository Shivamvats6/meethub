import { FormEvent, useCallback, useEffect, useState } from 'react'
import { Loader2, Plus, Trash2 } from 'lucide-react'
import { del, get, post, put } from '../lib/api'
import { Field, Notice, fmtDate, input } from './ui'

type Plan = {
  id: number; name: string; description: string | null; currency: string
  price_monthly: string | null; price_yearly: string | null; price_lifetime: string | null
  max_users: number | null; max_event_types: number | null; features: string | null
  is_active: boolean; is_popular: boolean; sort: number; workspaces?: number
}
type Order = { id: number; workspace: string | null; slug: string | null; plan: string | null; period: string; amount: number; currency: string; gateway: string; status: string; paid_at: string | null; created_at: string | null }

const blank: Plan = { id: 0, name: '', description: '', currency: 'INR', price_monthly: '', price_yearly: '', price_lifetime: '', max_users: null, max_event_types: null, features: '', is_active: true, is_popular: false, sort: 0 }
const num = (v: string) => (v === '' ? null : Number(v))

function PlanForm({ plan, onDone, onCancel }: { plan: Plan; onDone: () => void; onCancel: () => void }) {
  const [p, setP] = useState<Plan>(plan)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const set = (patch: Partial<Plan>) => setP({ ...p, ...patch })

  async function save(e: FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(null)
    const body = {
      ...p, price_monthly: num(String(p.price_monthly ?? '')), price_yearly: num(String(p.price_yearly ?? '')), price_lifetime: num(String(p.price_lifetime ?? '')),
      max_users: p.max_users || null, max_event_types: p.max_event_types || null,
    }
    try { p.id ? await put(`/api/plans/${p.id}`, body) : await post('/api/plans', body); onDone() }
    catch (x: any) { setMsg({ ok: false, text: x.message }) } finally { setBusy(false) }
  }

  return (
    <form onSubmit={save} className="panel space-y-4 p-5 sm:p-6">
      <h2 className="text-lg font-extrabold">{p.id ? `Edit ${plan.name}` : 'New plan'}</h2>
      <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
        <Field label="Plan name"><input required className={input} placeholder="Starter" value={p.name} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label="Currency"><input required maxLength={3} className={`${input} uppercase`} value={p.currency} onChange={(e) => set({ currency: e.target.value })} /></Field>
      </div>
      <Field label="Short description"><input className={input} placeholder="For freelancers and small teams" value={p.description ?? ''} onChange={(e) => set({ description: e.target.value })} /></Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Monthly price" hint="Empty = not offered"><input type="number" min={0} step="0.01" className={input} value={p.price_monthly ?? ''} onChange={(e) => set({ price_monthly: e.target.value })} /></Field>
        <Field label="Yearly price" hint="Empty = not offered"><input type="number" min={0} step="0.01" className={input} value={p.price_yearly ?? ''} onChange={(e) => set({ price_yearly: e.target.value })} /></Field>
        <Field label="One-time (lifetime) price" hint="Never expires"><input type="number" min={0} step="0.01" className={input} value={p.price_lifetime ?? ''} onChange={(e) => set({ price_lifetime: e.target.value })} /></Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Max team members" hint="Empty = unlimited"><input type="number" min={1} className={input} value={p.max_users ?? ''} onChange={(e) => set({ max_users: e.target.value ? Number(e.target.value) : null })} /></Field>
        <Field label="Max event types" hint="Empty = unlimited"><input type="number" min={1} className={input} value={p.max_event_types ?? ''} onChange={(e) => set({ max_event_types: e.target.value ? Number(e.target.value) : null })} /></Field>
        <Field label="Sort order" hint="Smaller shows first"><input type="number" min={0} className={input} value={p.sort} onChange={(e) => set({ sort: Number(e.target.value) })} /></Field>
      </div>
      <Field label="Features shown on the plan card" hint="One per line"><textarea rows={4} className={input} value={p.features ?? ''} onChange={(e) => set({ features: e.target.value })} /></Field>
      <div className="flex flex-wrap gap-5 text-sm font-semibold">
        <label className="flex items-center gap-2"><input type="checkbox" checked={p.is_active} onChange={(e) => set({ is_active: e.target.checked })} /> On sale</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={p.is_popular} onChange={(e) => set({ is_popular: e.target.checked })} /> Highlight as "Most popular"</label>
      </div>
      <Notice n={msg} />
      <div className="flex gap-2"><button className="btn-primary" disabled={busy}>{busy && <Loader2 size={15} className="animate-spin" />} Save plan</button><button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button></div>
    </form>
  )
}

const price = (p: Plan) => [['month', p.price_monthly], ['year', p.price_yearly], ['once', p.price_lifetime]].filter(([, v]) => v).map(([k, v]) => `${p.currency} ${Number(v)}/${k}`).join(' · ')

export default function Plans() {
  const [plans, setPlans] = useState<Plan[] | null>(null)
  const [orders, setOrders] = useState<Order[]>([])
  const [edit, setEdit] = useState<Plan | null>(null)
  const load = useCallback(() => {
    get<{ plans: Plan[] }>('/api/plans').then((r) => setPlans(r.plans))
    get<{ orders: Order[] }>('/api/billing/orders').then((r) => setOrders(r.orders)).catch(() => {})
  }, [])
  useEffect(load, [load])

  async function remove(p: Plan) {
    if (!confirm(`Remove "${p.name}"? Plans already used by a workspace are only switched off.`)) return
    await del(`/api/plans/${p.id}`); load()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-[11px] font-extrabold uppercase tracking-[.16em] text-[#a8871f]">Business</p><h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Plans & orders</h1><p className="text-sm text-ink-soft">What customers can buy. Online billing starts as soon as a payment gateway is saved in Platform settings and one plan is on sale.</p></div>
        {!edit && <button className="btn-primary" onClick={() => setEdit({ ...blank })}><Plus size={16} /> New plan</button>}
      </div>

      {edit && <PlanForm plan={edit} onDone={() => { setEdit(null); load() }} onCancel={() => setEdit(null)} />}

      {!plans ? <div className="skeleton h-40" /> : plans.length === 0 ? (
        <p className="panel p-8 text-center text-sm text-ink-soft">No plans yet. Create your first plan to open online sign-ups.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {plans.map((p) => (
            <div key={p.id} className="panel flex flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <b className="text-lg">{p.name}</b>
                <span className={`chip ${p.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>{p.is_active ? 'On sale' : 'Off'}</span>
              </div>
              <p className="mt-1 text-sm text-ink-soft">{p.description}</p>
              <p className="mt-3 text-sm font-bold">{price(p)}</p>
              <p className="mt-1 text-xs text-ink-soft">{p.max_users ?? '∞'} users · {p.max_event_types ?? '∞'} event types · {p.workspaces ?? 0} workspace(s)</p>
              <div className="mt-4 flex gap-2"><button className="btn-ghost" onClick={() => setEdit(p)}>Edit</button><button className="btn-ghost text-red-600" onClick={() => remove(p)}><Trash2 size={15} /></button></div>
            </div>
          ))}
        </div>
      )}

      <section className="panel p-5">
        <h2 className="font-extrabold">Online orders</h2>
        {orders.length === 0 ? <p className="mt-3 text-sm text-ink-soft">No orders yet.</p> : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead><tr className="text-xs uppercase tracking-wide text-ink-mute"><th className="py-2">Workspace</th><th>Plan</th><th>Period</th><th>Amount</th><th>Gateway</th><th>Status</th><th>Date</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((o) => (
                  <tr key={o.id}><td className="py-2 font-semibold">{o.workspace ?? '-'}</td><td>{o.plan ?? '-'}</td><td className="capitalize">{o.period}</td><td>{o.currency} {o.amount}</td><td className="capitalize">{o.gateway}</td>
                    <td><span className={`chip ${o.status === 'paid' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>{o.status}</span></td><td>{fmtDate((o.paid_at ?? o.created_at ?? '').slice(0, 10) || null)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
