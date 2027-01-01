import { FormEvent, useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CalendarPlus, ExternalLink, Loader2, LogIn, Plus, Search, Send } from 'lucide-react'
import { del, get, post, put } from '../lib/api'
import { kindLabel } from './Activity'
import { Field, Notice, StateChip, TzSelect, daysText, detectZone, fmtDate, input, money } from './ui'

type Row = {
  id: number; slug: string; name: string; status: string; state: string; valid_until: string | null; days_left: number | null
  contact_name: string | null; contact_email: string | null; contact_phone: string | null; notes?: string | null
  db_name?: string; db_managed?: boolean; provisioned_at?: string | null
  plan?: string | null; is_trial?: boolean; billing_period?: string | null
}

const filters = [['', 'All'], ['active', 'Active'], ['expiring', 'Expiring'], ['expired', 'Expired'], ['suspended', 'Suspended']]

export function TenantList() {
  const [rows, setRows] = useState<Row[] | null>(null)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')

  useEffect(() => {
    const t = setTimeout(() => {
      get<{ tenants: Row[] }>(`/api/tenants?q=${encodeURIComponent(q)}&status=${status}`).then((r) => setRows(r.tenants)).catch(() => setRows([]))
    }, 200)
    return () => clearTimeout(t)
  }, [q, status])

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-[11px] font-extrabold uppercase tracking-[.16em] text-[#a8871f]">Business</p><h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Customers</h1><p className="text-sm text-ink-soft">Every customer gets their own workspace and database.</p></div>
        <Link to="/tenants/new" className="btn-primary"><Plus size={16} /> Add customer</Link>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1"><Search size={16} className="absolute left-3.5 top-3 text-ink-mute" />
          <input className={`${input} pl-10`} placeholder="Search name, address or email" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
          {filters.map(([k, l]) => (
            <button key={k} onClick={() => setStatus(k)} className={`shrink-0 rounded-full px-3.5 py-2 text-sm font-bold ${status === k ? 'bg-ink text-white' : 'bg-white text-ink-soft shadow-card'}`}>{l}</button>
          ))}
        </div>
      </div>

      {!rows ? <div className="skeleton h-48" /> : rows.length === 0 ? (
        <div className="panel p-10 text-center text-ink-soft">No customers found.</div>
      ) : (
        <div className="stagger grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((t) => (
            <Link key={t.id} to={`/tenants/${t.id}`} className="lift panel block p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0"><b className="block truncate text-lg">{t.name}</b><span className="text-xs font-semibold text-ink-soft">/{t.slug}</span></div>
                <StateChip state={t.state} />
              </div>
              {(t.plan || t.is_trial) && <p className="mt-2 flex flex-wrap gap-1.5 text-xs font-bold">{t.plan && <span className="chip bg-brand-50 text-brand-700">{t.plan}{t.billing_period ? ` · ${t.billing_period}` : ''}</span>}{t.is_trial && <span className="chip bg-amber-100 text-amber-800">Trial</span>}</p>}
              <p className="mt-3 truncate text-sm text-ink-soft">{t.contact_name || t.contact_email || 'No contact'}</p>
              <p className="mt-2 text-sm font-semibold">{fmtDate(t.valid_until)} <span className={`font-medium ${t.days_left !== null && t.days_left < 0 ? 'text-brand-600' : 'text-ink-soft'}`}>{daysText(t.days_left)}</span></p>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}


export function TenantNew() {
  const nav = useNavigate()
  const [f, setF] = useState<Record<string, string>>({ name: '', slug: '', admin_name: '', admin_email: '', admin_password: '', months: '1', timezone: detectZone(), contact_name: '', contact_email: '', contact_phone: '', notes: '', db_name: '', db_host: '', db_port: '', db_username: '', db_password: '' })
  const [manual, setManual] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [done, setDone] = useState<{ url: string; id: number; email: string; password: string } | null>(null)
  const set = (k: string, v: string) => setF((o) => ({ ...o, [k]: v }))

  const genPw = () => set('admin_password', Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 55]).join(''))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setErr('')
    try {
      const body: Record<string, unknown> = { ...f, months: Number(f.months) || 0 }
      if (!manual) for (const k of ['db_name', 'db_host', 'db_port', 'db_username', 'db_password']) delete body[k]
      else if (!f.db_port) delete body.db_port
      for (const k of Object.keys(body)) if (body[k] === '') delete body[k]
      const r = await post<{ tenant: Row; url: string }>('/api/tenants', body)
      setDone({ url: r.url, id: r.tenant.id, email: f.admin_email, password: f.admin_password })
    } catch (x: any) { setErr(x.message) } finally { setBusy(false) }
  }

  if (done) {
    return (
      <div className="panel mx-auto max-w-xl space-y-4 p-7">
        <h1 className="text-xl font-extrabold">Customer created</h1>
        <p className="text-sm text-ink-soft">Share these login details with the customer. The password is not shown again.</p>
        <div className="space-y-1 rounded-2xl bg-slate-50 p-4 font-mono text-sm"><div>URL: {done.url}</div><div>Email: {done.email}</div><div>Password: {done.password}</div></div>
        <div className="flex gap-3"><button className="btn-primary" onClick={() => nav(`/tenants/${done.id}`)}>Open customer</button>
          <button className="btn-ghost" onClick={() => navigator.clipboard?.writeText(`URL: ${done.url}\nEmail: ${done.email}\nPassword: ${done.password}`)}>Copy details</button></div>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl space-y-6">
      <Link to="/tenants" className="inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-brand-700"><ArrowLeft size={15} /> Customers</Link>
      <h1 className="text-2xl font-extrabold tracking-tight">Add customer</h1>

      <section className="panel space-y-4 p-5 sm:p-7">
        <h2 className="font-extrabold">Workspace</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Business name"><input required className={input} value={f.name} onChange={(e) => set('name', e.target.value)} /></Field>
          <Field label="Address (URL name)" hint="Leave empty to generate from the name. Letters, numbers, dashes."><input className={input} placeholder="acme" value={f.slug} onChange={(e) => set('slug', e.target.value.toLowerCase())} /></Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Timezone" hint="Everyone in this workspace uses it by default. You can change it later."><TzSelect value={f.timezone} onChange={(v) => set('timezone', v)} /></Field>
          <Field label="Months paid now" hint="Sets the end date from today. 0 = no end date."><input type="number" min={0} max={60} className={input} value={f.months} onChange={(e) => set('months', e.target.value)} /></Field>
        </div>
      </section>

      <section className="panel space-y-4 p-5 sm:p-7">
        <h2 className="font-extrabold">First admin login</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name"><input required className={input} value={f.admin_name} onChange={(e) => set('admin_name', e.target.value)} /></Field>
          <Field label="Email"><input required type="email" className={input} value={f.admin_email} onChange={(e) => set('admin_email', e.target.value)} /></Field>
        </div>
        <Field label="Password (min 8)"><div className="flex gap-2"><input required minLength={8} className={`${input} font-mono`} value={f.admin_password} onChange={(e) => set('admin_password', e.target.value)} /><button type="button" className="btn-ghost shrink-0" onClick={genPw}>Generate</button></div></Field>
      </section>

      <section className="panel space-y-4 p-5 sm:p-7">
        <h2 className="font-extrabold">Contact (for your records)</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Name"><input className={input} value={f.contact_name} onChange={(e) => set('contact_name', e.target.value)} /></Field>
          <Field label="Email"><input type="email" className={input} value={f.contact_email} onChange={(e) => set('contact_email', e.target.value)} /></Field>
          <Field label="Phone"><input className={input} value={f.contact_phone} onChange={(e) => set('contact_phone', e.target.value)} /></Field>
        </div>
        <Field label="Notes"><textarea rows={2} className={input} value={f.notes} onChange={(e) => set('notes', e.target.value)} /></Field>
      </section>

      <section className="panel space-y-4 p-5 sm:p-7">
        <label className="flex cursor-pointer items-start gap-3 text-sm"><input type="checkbox" className="mt-1" checked={manual} onChange={(e) => setManual(e.target.checked)} />
          <span><b>Use an existing empty database</b><span className="block text-ink-soft">Only if this server cannot create databases automatically. Create an empty database first, then enter its details.</span></span></label>
        {manual && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Database name"><input required className={input} value={f.db_name} onChange={(e) => set('db_name', e.target.value)} /></Field>
            <Field label="Host (empty = same server)"><input className={input} value={f.db_host} onChange={(e) => set('db_host', e.target.value)} /></Field>
            <Field label="Username"><input className={input} value={f.db_username} onChange={(e) => set('db_username', e.target.value)} /></Field>
            <Field label="Password"><input type="password" className={input} autoComplete="new-password" value={f.db_password} onChange={(e) => set('db_password', e.target.value)} /></Field>
          </div>
        )}
      </section>

      <Notice n={err ? { ok: false, text: err } : null} />
      <button className="btn-primary" disabled={busy}>{busy ? <><Loader2 size={16} className="animate-spin" /> Creating workspace…</> : 'Create customer'}</button>
    </form>
  )
}

type Detail = {
  tenant: Row; url: string
  usage: { timezone: string; users: number; event_types: number; bookings: number; bookings_30d: number; contacts: number } | null
  orders?: { id: number; plan: string | null; period: string; amount: number; discount: number; currency: string; gateway: string; status: string; at: string | null }[]
  activity?: { id: number; action: string; detail: string | null; admin: string | null; at: string }[]
  reminders?: { kind: string; email: string | null; sent: boolean | number; created_at: string }[]
  plans?: { id: number; name: string }[]
  payments: { id: number; amount: number; currency: string; paid_on: string; method: string | null; reference: string | null; months_added: number; valid_until_after: string | null; note: string | null }[]
}

export function TenantDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const [d, setD] = useState<Detail | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pay, setPay] = useState({ amount: '', currency: 'INR', paid_on: new Date().toISOString().slice(0, 10), months: '1', method: 'Bank transfer', reference: '', note: '' })
  const [edit, setEdit] = useState<Row | null>(null)
  const [newPw, setNewPw] = useState('')
  const [confirm, setConfirm] = useState('')
  const [tz, setTz] = useState('UTC')
  const [applyTz, setApplyTz] = useState(true)
  const [planId, setPlanId] = useState('')
  const [planPeriod, setPlanPeriod] = useState('')
  const [days, setDays] = useState('7')

  const load = useCallback(() => get<Detail>(`/api/tenants/${id}`).then((r) => { setD(r); setEdit(r.tenant); if (r.usage?.timezone) setTz(r.usage.timezone) }), [id])
  useEffect(() => { load().catch(() => nav('/tenants')) }, [load, nav])

  const run = async (fn: () => Promise<any>, ok: string) => {
    setMsg(null)
    try { await fn(); setMsg({ ok: true, text: ok }); await load() } catch (x: any) { setMsg({ ok: false, text: x.message }) }
  }

  if (!d || !edit) return <div className="skeleton h-64" />
  const t = d.tenant

  const impersonate = async () => {
    try { const r = await post<{ url: string }>(`/api/tenants/${t.id}/impersonate`); window.open(r.url, '_blank', 'noopener') }
    catch (x: any) { setMsg({ ok: false, text: x.message }) }
  }

  return (
    <div className="space-y-6">
      <Link to="/tenants" className="inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-brand-700"><ArrowLeft size={15} /> Customers</Link>

      <div className="panel flex flex-wrap items-center justify-between gap-4 p-5 sm:p-7">
        <div className="min-w-0"><div className="flex items-center gap-3"><h1 className="truncate text-2xl font-extrabold">{t.name}</h1><StateChip state={t.state} /></div>
          <a href={d.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:underline">{d.url} <ExternalLink size={13} /></a>
          <p className="mt-1 text-sm text-ink-soft">Valid until <b>{fmtDate(t.valid_until)}</b> {daysText(t.days_left)}</p></div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-ghost" onClick={impersonate}><LogIn size={16} /> Open as admin</button>
          {t.status === 'suspended'
            ? <button className="btn-primary" onClick={() => run(() => post(`/api/tenants/${t.id}/status`, { status: 'active' }), 'Workspace activated.')}>Activate</button>
            : <button className="btn-ghost" onClick={() => confirm_('Suspend this workspace? Nobody can log in or book until you activate it again.') && run(() => post(`/api/tenants/${t.id}/status`, { status: 'suspended' }), 'Workspace suspended.')}>Suspend</button>}
        </div>
      </div>

      <Notice n={msg} />

      <section className="panel space-y-5 p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-extrabold">Plan & subscription</h2>
          <div className="flex flex-wrap gap-1.5">{t.plan ? <span className="chip bg-brand-50 text-brand-700">{t.plan}{t.billing_period ? ` · ${t.billing_period}` : ''}</span> : <span className="chip bg-slate-100 text-slate-600">No plan</span>}{t.is_trial && <span className="chip bg-amber-100 text-amber-800">Free trial</span>}</div>
        </div>
        <div className="grid gap-5 lg:grid-cols-3">
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (planId) run(() => post(`/api/tenants/${t.id}/plan`, { plan_id: Number(planId), period: planPeriod || undefined, is_trial: false }), 'Plan changed.') }}>
            <Field label="Move to plan"><select className={input} value={planId} onChange={(e) => setPlanId(e.target.value)}><option value="">Choose a plan</option>{(d.plans ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
            <Field label="Billing period"><select className={input} value={planPeriod} onChange={(e) => setPlanPeriod(e.target.value)}><option value="">Keep current</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option><option value="lifetime">One-time (lifetime)</option></select></Field>
            <button className="btn-ghost" disabled={!planId}>Change plan</button>
          </form>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(() => post(`/api/tenants/${t.id}/extend`, { days: Number(days) }), `Added ${days} days.`) }}>
            <Field label="Give extra days" hint="Extends a trial or reopens an expired workspace. No payment recorded."><input type="number" min={1} max={365} className={input} value={days} onChange={(e) => setDays(e.target.value)} /></Field>
            <button className="btn-ghost"><CalendarPlus size={15} /> Add days</button>
          </form>
          <div className="space-y-3">
            <p className="text-sm font-semibold">Renewal email</p>
            <p className="text-xs text-ink-soft">Emails the contact a friendly reminder with a renew button. Automatic ones go out 7, 3 and 1 days before the end, and 1 and 7 days after.</p>
            <button className="btn-ghost" onClick={() => run(() => post(`/api/tenants/${t.id}/remind`), 'Reminder sent.')}><Send size={15} /> Send reminder now</button>
            {d.reminders && d.reminders.length > 0 && <ul className="space-y-1 text-xs text-ink-soft">{d.reminders.map((r, i) => <li key={i}>{r.sent ? '✓' : '✗'} {kindLabel[r.kind] ?? r.kind} · {r.email}</li>)}</ul>}
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="panel space-y-4 p-5 sm:p-7">
          <h2 className="font-extrabold">Record a payment</h2>
          <p className="text-sm text-ink-soft">Extends the end date and activates the workspace.</p>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(() => post(`/api/tenants/${t.id}/payments`, { ...pay, amount: Number(pay.amount), months: Number(pay.months) }), 'Payment recorded.').then(() => setPay({ ...pay, amount: '', reference: '', note: '' })) }}>
            <div className="grid grid-cols-[1fr_90px] gap-3">
              <Field label="Amount"><input required type="number" step="0.01" min="0" className={input} value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} /></Field>
              <Field label="Currency"><input required maxLength={3} className={`${input} uppercase`} value={pay.currency} onChange={(e) => setPay({ ...pay, currency: e.target.value })} /></Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Paid on"><input required type="date" className={input} value={pay.paid_on} onChange={(e) => setPay({ ...pay, paid_on: e.target.value })} /></Field>
              <Field label="Months added"><input required type="number" min={1} max={60} className={input} value={pay.months} onChange={(e) => setPay({ ...pay, months: e.target.value })} /></Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Method"><input className={input} value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })} /></Field>
              <Field label="Reference"><input className={input} value={pay.reference} onChange={(e) => setPay({ ...pay, reference: e.target.value })} /></Field>
            </div>
            <button className="btn-primary">Save payment</button>
          </form>
        </section>

        <section className="panel space-y-4 p-5 sm:p-7">
          <h2 className="font-extrabold">Usage</h2>
          {d.usage ? (
            <dl className="grid grid-cols-2 gap-3 text-sm">
              {([['Users', d.usage.users], ['Event types', d.usage.event_types], ['Bookings', d.usage.bookings], ['Bookings (30d)', d.usage.bookings_30d], ['Contacts', d.usage.contacts]] as const).map(([l, n]) => (
                <div key={l} className="rounded-2xl bg-slate-50 p-3"><dt className="text-xs font-bold uppercase text-ink-mute">{l}</dt><dd className="text-2xl font-extrabold">{n}</dd></div>
              ))}
            </dl>
          ) : <p className="text-sm text-brand-700">Could not read this workspace's database.</p>}
          <p className="text-xs text-ink-soft">Database: <code>{t.db_name}</code> {t.db_managed ? '(created automatically)' : '(your own database)'}</p>
        </section>
      </div>

      <section className="panel space-y-4 p-5 sm:p-7">
        <h2 className="font-extrabold">Timezone</h2>
        <p className="text-sm text-ink-soft">One timezone for this customer's whole workspace: default for new team members, and for everyone already in it if you tick the box.</p>
        <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); run(() => post(`/api/tenants/${t.id}/timezone`, { timezone: tz, apply_to_users: applyTz }), 'Timezone saved.') }}>
          <div className="min-w-[240px] flex-1"><Field label="Workspace timezone"><TzSelect value={tz} onChange={setTz} /></Field></div>
          <button className="btn-primary">Save timezone</button>
        </form>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={applyTz} onChange={(e) => setApplyTz(e.target.checked)} /> Also set this timezone for all existing users</label>
      </section>

      <section className="panel p-5 sm:p-7">
        <h2 className="font-extrabold">Payment history</h2>
        {d.payments.length === 0 ? <p className="mt-3 text-sm text-ink-soft">No payments yet.</p> : (
          <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[520px] text-left text-sm">
            <thead className="text-xs uppercase text-ink-mute"><tr><th className="py-2">Date</th><th>Amount</th><th>Months</th><th>Valid until</th><th>Method / ref</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{d.payments.map((p) => (
              <tr key={p.id}><td className="py-2.5">{fmtDate(p.paid_on)}</td><td className="font-semibold">{money(p.amount, p.currency)}</td><td>+{p.months_added}</td><td>{fmtDate(p.valid_until_after)}</td><td className="text-ink-soft">{[p.method, p.reference].filter(Boolean).join(' · ')}</td></tr>
            ))}</tbody></table></div>
        )}
      </section>

      {d.orders && d.orders.length > 0 && (
        <section className="panel p-5 sm:p-7">
          <h2 className="font-extrabold">Online orders</h2>
          <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[520px] text-left text-sm">
            <thead className="text-xs uppercase text-ink-mute"><tr><th className="py-2">Plan</th><th>Period</th><th>Amount</th><th>Gateway</th><th>Status</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{d.orders.map((o) => (
              <tr key={o.id}><td className="py-2.5 font-semibold">{o.plan ?? '-'}</td><td className="capitalize">{o.period}</td><td>{money(o.amount, o.currency)}{o.discount > 0 && <span className="ml-1 text-xs text-emerald-700">(-{money(o.discount, o.currency)})</span>}</td><td className="capitalize">{o.gateway}</td>
                <td><span className={`chip ${o.status === 'paid' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>{o.status}</span></td></tr>
            ))}</tbody></table></div>
        </section>
      )}

      {d.activity && d.activity.length > 0 && (
        <section className="panel p-5 sm:p-7">
          <h2 className="font-extrabold">Activity on this customer</h2>
          <ul className="mt-3 divide-y divide-slate-100 text-sm">{d.activity.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-x-3 py-2.5"><span><b>{a.action.replace('.', ' ')}</b>{a.detail && <span className="text-ink-soft"> · {a.detail}</span>}</span><span className="text-xs text-ink-mute">{a.admin} · {a.at}</span></li>
          ))}</ul>
        </section>
      )}

      <form className="panel space-y-4 p-5 sm:p-7" onSubmit={(e) => { e.preventDefault(); run(() => put(`/api/tenants/${t.id}`, edit), 'Saved.') }}>
        <h2 className="font-extrabold">Details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Business name"><input required className={input} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
          <Field label="End date (manual override)"><input type="date" className={input} value={edit.valid_until ?? ''} onChange={(e) => setEdit({ ...edit, valid_until: e.target.value || null })} /></Field>
          <Field label="Contact name"><input className={input} value={edit.contact_name ?? ''} onChange={(e) => setEdit({ ...edit, contact_name: e.target.value })} /></Field>
          <Field label="Contact email"><input type="email" className={input} value={edit.contact_email ?? ''} onChange={(e) => setEdit({ ...edit, contact_email: e.target.value })} /></Field>
          <Field label="Contact phone"><input className={input} value={edit.contact_phone ?? ''} onChange={(e) => setEdit({ ...edit, contact_phone: e.target.value })} /></Field>
        </div>
        <Field label="Notes"><textarea rows={2} className={input} value={edit.notes ?? ''} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} /></Field>
        <button className="btn-primary">Save details</button>
      </form>

      <section className="panel space-y-5 p-5 sm:p-7">
        <h2 className="font-extrabold">Support tools</h2>
        <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); run(() => post(`/api/tenants/${t.id}/reset-admin`, { password: newPw }), 'Admin password reset.').then(() => setNewPw('')) }}>
          <div className="min-w-[220px] flex-1"><Field label="Reset admin password (min 8)"><input required minLength={8} className={`${input} font-mono`} value={newPw} onChange={(e) => setNewPw(e.target.value)} /></Field></div>
          <button className="btn-ghost">Reset</button>
        </form>
        <button className="btn-ghost" onClick={() => run(async () => { const r = await post<{ output: string }>(`/api/tenants/${t.id}/migrate`); return r }, 'Database is up to date.')}>Run database updates</button>
      </section>

      <section className="space-y-3 rounded-3xl border border-brand-200 bg-brand-50/50 p-5 sm:p-7">
        <h2 className="font-extrabold text-brand-700">Delete customer</h2>
        <p className="text-sm text-ink-soft">Permanently removes the workspace{t.db_managed ? ' and its database' : ' record (your own database is left untouched)'}. The workspace must be suspended or expired first.</p>
        <div className="flex flex-wrap gap-3"><input className={`${input} max-w-xs`} placeholder={`Type "${t.slug}" to confirm`} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          <button className="btn-primary" disabled={confirm !== t.slug} onClick={() => run(() => del(`/api/tenants/${t.id}`).then(() => nav('/tenants')), 'Deleted.')}>Delete forever</button></div>
      </section>
    </div>
  )
}

const confirm_ = (m: string) => window.confirm(m)
