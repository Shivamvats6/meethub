import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { History, Mail } from 'lucide-react'
import { get } from '../lib/api'

type Ev = { id: number; action: string; detail: string | null; admin: string | null; tenant_id: number | null; tenant: string | null; ip: string | null; at: string }
type Rem = { id: number; tenant_id: number; tenant: string | null; kind: string; email: string | null; sent: boolean; at: string }

const actionLabel: Record<string, string> = {
  'customer.update': 'Edited customer', 'customer.active': 'Activated customer', 'customer.suspended': 'Suspended customer', 'customer.delete': 'Deleted customer',
  'payment.add': 'Recorded payment', 'admin.password_reset': 'Reset admin password', impersonate: 'Opened as admin', 'plan.change': 'Changed plan',
  'days.extend': 'Extended days', 'reminder.send': 'Sent reminder', 'coupon.create': 'Created coupon', 'coupon.update': 'Edited coupon', 'coupon.delete': 'Removed coupon',
}
export const kindLabel: Record<string, string> = { d7: '7 days before', d3: '3 days before', d1: '1 day before', x1: '1 day after end', x7: '7 days after end', manual: 'Sent by you' }
const when = (s: string) => new Date(s.replace(' ', 'T') + 'Z').toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export default function Activity() {
  const [tab, setTab] = useState<'log' | 'mail'>('log')
  const [ev, setEv] = useState<Ev[] | null>(null)
  const [rem, setRem] = useState<Rem[] | null>(null)
  useEffect(() => { get<{ events: Ev[] }>('/api/audit').then((r) => setEv(r.events)); get<{ reminders: Rem[] }>('/api/reminders').then((r) => setRem(r.reminders)) }, [])

  return (
    <div className="space-y-6">
      <div><p className="text-[11px] font-extrabold uppercase tracking-[.16em] text-[#a8871f]">Control</p><h1 className="text-2xl font-extrabold sm:text-3xl">Activity</h1><p className="text-sm text-ink-soft">Who did what in this console, and every renewal email that went out.</p></div>
      <div className="flex w-fit rounded-full bg-white p-1 shadow-card">
        {([['log', 'Audit log', History], ['mail', 'Renewal emails', Mail]] as const).map(([k, l, I]) => <button key={k} onClick={() => setTab(k)} className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold ${tab === k ? 'bg-ink text-white' : 'text-ink-soft'}`}><I size={15} />{l}</button>)}
      </div>

      {tab === 'log' && (!ev ? <div className="skeleton h-48" /> : ev.length === 0 ? <div className="panel p-10 text-center text-ink-soft">Nothing recorded yet.</div> : (
        <section className="panel p-2 sm:p-4"><ul className="divide-y divide-slate-100">
          {ev.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-3">
              <div className="min-w-0"><b className="text-sm">{actionLabel[e.action] ?? e.action}</b>{e.tenant && <> · <Link to={`/tenants/${e.tenant_id}`} className="text-sm font-semibold text-brand-600 hover:underline">{e.tenant}</Link></>}
                {e.detail && <p className="truncate text-xs text-ink-soft">{e.detail}</p>}</div>
              <span className="text-right text-xs text-ink-mute">{e.admin}<br />{when(e.at)}</span>
            </li>
          ))}</ul></section>
      ))}

      {tab === 'mail' && (!rem ? <div className="skeleton h-48" /> : rem.length === 0 ? <div className="panel p-10 text-center text-ink-soft">No reminder emails yet. They go out automatically every morning.</div> : (
        <section className="panel p-2 sm:p-4"><ul className="divide-y divide-slate-100">
          {rem.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-3">
              <div className="min-w-0"><Link to={`/tenants/${r.tenant_id}`} className="text-sm font-bold hover:text-brand-700">{r.tenant ?? `#${r.tenant_id}`}</Link><p className="truncate text-xs text-ink-soft">{kindLabel[r.kind] ?? r.kind} · {r.email}</p></div>
              <span className="flex items-center gap-3"><span className={`chip ${r.sent ? 'bg-emerald-100 text-emerald-800' : 'bg-brand-50 text-brand-700'}`}>{r.sent ? 'Sent' : 'Failed'}</span><span className="text-xs text-ink-mute">{when(r.at)}</span></span>
            </li>
          ))}</ul></section>
      ))}
    </div>
  )
}
