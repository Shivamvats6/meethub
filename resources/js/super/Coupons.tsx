import { FormEvent, useCallback, useEffect, useState } from 'react'
import { Loader2, Pencil, Plus, Ticket, Trash2 } from 'lucide-react'
import { del, get, post, put } from '../lib/api'
import { Field, Notice, fmtDate, input } from './ui'

type Coupon = {
  id: number; code: string; description: string | null; type: 'percent' | 'fixed'; value: number; currency: string | null
  max_uses: number | null; used_count: number; expires_at: string | null; plan_id: number | null; plan?: string | null; is_active: boolean
}
type PlanLite = { id: number; name: string }
const blank = { id: 0, code: '', description: '', type: 'percent' as const, value: 10, currency: 'INR', max_uses: null, used_count: 0, expires_at: null, plan_id: null, is_active: true } as Coupon

const label = (c: Coupon) => (c.type === 'percent' ? `${c.value}% off` : `${c.currency} ${c.value} off`)
const status = (c: Coupon) => {
  if (!c.is_active) return ['Off', 'bg-slate-100 text-slate-600']
  if (c.expires_at && new Date(c.expires_at + 'T23:59:59') < new Date()) return ['Expired', 'bg-brand-50 text-brand-700']
  if (c.max_uses !== null && c.used_count >= c.max_uses) return ['Used up', 'bg-amber-100 text-amber-800']
  return ['Live', 'bg-emerald-100 text-emerald-800']
}

function Form({ c, plans, onDone, onCancel }: { c: Coupon; plans: PlanLite[]; onDone: () => void; onCancel: () => void }) {
  const [f, setF] = useState<Coupon>(c)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const set = (p: Partial<Coupon>) => setF({ ...f, ...p })
  const save = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg(null)
    const body = { ...f, value: Number(f.value), max_uses: f.max_uses ? Number(f.max_uses) : null, expires_at: f.expires_at || null, plan_id: f.plan_id || null, currency: f.type === 'fixed' ? f.currency : null }
    try { f.id ? await put(`/api/coupons/${f.id}`, body) : await post('/api/coupons', body); onDone() } catch (x: any) { setMsg({ ok: false, text: x.message }) } finally { setBusy(false) }
  }
  return (
    <form onSubmit={save} className="panel space-y-4 p-5 sm:p-7">
      <h2 className="text-lg font-extrabold">{f.id ? `Edit ${c.code}` : 'New coupon'}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Code" hint={f.id ? 'A code cannot be changed after it is created.' : 'Letters and numbers, e.g. LAUNCH20'}><input required disabled={!!f.id} className={`${input} font-mono uppercase`} value={f.code} onChange={(e) => set({ code: e.target.value.toUpperCase() })} /></Field>
        <Field label="Note for yourself"><input className={input} placeholder="Diwali offer" value={f.description ?? ''} onChange={(e) => set({ description: e.target.value })} /></Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Discount type"><select className={input} value={f.type} onChange={(e) => set({ type: e.target.value as any })}><option value="percent">Percent (%)</option><option value="fixed">Fixed amount</option></select></Field>
        <Field label={f.type === 'percent' ? 'Percent off' : 'Amount off'}><input required type="number" min={0.01} max={f.type === 'percent' ? 100 : undefined} step="0.01" className={input} value={f.value} onChange={(e) => set({ value: e.target.value as any })} /></Field>
        {f.type === 'fixed' && <Field label="Currency"><input required maxLength={3} className={`${input} uppercase`} value={f.currency ?? ''} onChange={(e) => set({ currency: e.target.value })} /></Field>}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Max uses" hint="Empty = unlimited"><input type="number" min={1} className={input} value={f.max_uses ?? ''} onChange={(e) => set({ max_uses: e.target.value ? Number(e.target.value) : null })} /></Field>
        <Field label="Expires on" hint="Empty = never"><input type="date" className={input} value={f.expires_at ?? ''} onChange={(e) => set({ expires_at: e.target.value || null })} /></Field>
        <Field label="Works on"><select className={input} value={f.plan_id ?? ''} onChange={(e) => set({ plan_id: e.target.value ? Number(e.target.value) : null })}><option value="">Every plan</option>{plans.map((p) => <option key={p.id} value={p.id}>{p.name} only</option>)}</select></Field>
      </div>
      <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={f.is_active} onChange={(e) => set({ is_active: e.target.checked })} /> Active</label>
      <Notice n={msg} />
      <div className="flex gap-2"><button className="btn-primary" disabled={busy}>{busy && <Loader2 size={15} className="animate-spin" />} Save coupon</button><button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button></div>
    </form>
  )
}

export default function Coupons() {
  const [rows, setRows] = useState<Coupon[] | null>(null)
  const [plans, setPlans] = useState<PlanLite[]>([])
  const [edit, setEdit] = useState<Coupon | null>(null)
  const load = useCallback(() => {
    get<{ coupons: Coupon[] }>('/api/coupons').then((r) => setRows(r.coupons))
    get<{ plans: PlanLite[] }>('/api/plans').then((r) => setPlans(r.plans)).catch(() => {})
  }, [])
  useEffect(load, [load])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-[11px] font-extrabold uppercase tracking-[.16em] text-[#a8871f]">Business</p><h1 className="text-2xl font-extrabold sm:text-3xl">Coupons</h1><p className="text-sm text-ink-soft">Customers type a code on the payment screen. A 100% coupon opens the plan without any payment.</p></div>
        {!edit && <button className="btn-primary" onClick={() => setEdit({ ...blank })}><Plus size={16} /> New coupon</button>}
      </div>
      {edit && <Form c={edit} plans={plans} onDone={() => { setEdit(null); load() }} onCancel={() => setEdit(null)} />}
      {!rows ? <div className="skeleton h-40" /> : rows.length === 0 ? (
        <div className="panel grid place-items-center gap-2 p-10 text-center text-ink-soft"><Ticket size={28} className="text-[#a8871f]" />No coupons yet. Create one for a launch offer or a festival sale.</div>
      ) : (
        <div className="stagger grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((c) => { const [t, cls] = status(c); return (
            <div key={c.id} className="panel flex flex-col p-5">
              <div className="flex items-start justify-between gap-2"><span className="rounded-xl border border-dashed border-[#d4af37] bg-[#fffbeb] px-3 py-1.5 font-mono text-base font-extrabold tracking-wider text-[#8a6d12]">{c.code}</span><span className={`chip ${cls}`}>{t}</span></div>
              <p className="mt-3 text-2xl font-extrabold">{label(c)}</p>
              {c.description && <p className="text-sm text-ink-soft">{c.description}</p>}
              <p className="mt-2 text-xs text-ink-soft">{c.plan ?? 'Every plan'} · {c.used_count}{c.max_uses ? ` / ${c.max_uses}` : ''} used · {c.expires_at ? `until ${fmtDate(c.expires_at)}` : 'no expiry'}</p>
              <div className="mt-4 flex gap-2"><button className="btn-ghost" onClick={() => setEdit(c)}><Pencil size={14} /> Edit</button><button className="btn-ghost text-red-600" onClick={async () => { if (confirm(`Remove ${c.code}? A coupon that was already used is only switched off.`)) { await del(`/api/coupons/${c.id}`); load() } }}><Trash2 size={15} /></button></div>
            </div>
          ) })}
        </div>
      )}
    </div>
  )
}
