import { withBase } from '../lib/sp'
import { FormEvent, useCallback, useEffect, useState } from 'react'
import { Download, Loader2, Plus, Search, Trash2, X } from 'lucide-react'
import { del, get, post, put } from '../lib/api'
import { useApp } from '../context/AppContext'
import { initials, locationLabels, money, shortDate, timeAgo, timeLabel } from '../lib/format'
import ProviderIcon from '../components/ProviderIcon'

type Contact = {
  id: number; name: string; email: string; phone: string | null; company: string | null; status: string
  tags: string[]; notes: string | null; source: string; bookings_count: number; last_activity_at: string | null; created_at: string
}
type Detail = {
  contact: Contact
  bookings: { id: number; event: string | null; host: string | null; status: string; provider: string; starts_at: string }[]
  contracts?: { id: number; number: string; title: string; status: string }[]
  invoices?: { id: number; number: string; status: string; total: number; currency: string }[]
  leads: { id: number; form: string | null; outcome_label: string | null; qualified: boolean; created_at: string; answers: any }[]
}

const input = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100'
const statusStyle: Record<string, string> = {
  new: 'bg-slate-100 text-slate-700', contacted: 'bg-sky-50 text-sky-700', qualified: 'bg-amber-50 text-amber-700',
  customer: 'bg-emerald-50 text-emerald-700', lost: 'bg-brand-50 text-brand-700',
}
const blank = { name: '', email: '', phone: '', company: '', status: 'new', tags: '' as string, notes: '' }

export default function Contacts() {
  const { user } = useApp()
  const tz = user?.timezone || 'UTC'
  const [list, setList] = useState<Contact[]>([])
  const [statuses, setStatuses] = useState<string[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const [detail, setDetail] = useState<Detail | null>(null)
  const [form, setForm] = useState<typeof blank | null>(null)
  const [editId, setEditId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    const r = await get<{ contacts: Contact[]; statuses: string[]; counts: Record<string, number> }>(`/api/contacts?q=${encodeURIComponent(q)}&status=${status}`)
    setList(r.contacts); setStatuses(r.statuses); setCounts(r.counts); setLoading(false)
  }, [q, status])

  useEffect(() => {
    const t = setTimeout(() => { load().catch(() => setLoading(false)) }, 250)
    return () => clearTimeout(t)
  }, [load])

  const open = async (id: number) => { setError(''); setDetail(await get<Detail>(`/api/contacts/${id}`)) }

  const edit = (c: Contact) => {
    setEditId(c.id); setError('')
    setForm({ name: c.name, email: c.email, phone: c.phone ?? '', company: c.company ?? '', status: c.status, tags: c.tags.join(', '), notes: c.notes ?? '' })
  }

  const save = async (e: FormEvent) => {
    e.preventDefault(); if (!form) return
    setSaving(true); setError('')
    const body = { ...form, tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean), phone: form.phone || null, company: form.company || null, notes: form.notes || null }
    try {
      if (editId) await put(`/api/contacts/${editId}`, body); else await post('/api/contacts', body)
      setForm(null); setEditId(null)
      await load()
      if (editId && detail) await open(editId)
    } catch (err: any) { setError(err.message) } finally { setSaving(false) }
  }

  const remove = async (c: Contact) => {
    if (!confirm(`Delete ${c.name}? Their bookings stay, only the contact record is removed.`)) return
    try { await del(`/api/contacts/${c.id}`); setDetail(null); await load() } catch (err: any) { setError(err.message) }
  }

  const total = Object.values(counts).reduce((a, b) => a + b, 0)

  return (
    <div className="mx-auto max-w-[1400px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Contacts</h1>
          <p className="text-sm text-ink-soft">Everyone who booked a meeting or filled a form, in one place.</p>
        </div>
        <div className="flex gap-2">
          <a href={withBase('/api/contacts/export')} className="btn-ghost"><Download size={16} /> Export CSV</a>
          <button className="btn-primary" onClick={() => { setEditId(null); setForm({ ...blank }); setError('') }}><Plus size={16} /> Add contact</button>
        </div>
      </div>

      <div className="card space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-mute" />
            <input className={`${input} pl-9`} placeholder="Search name, email or company" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {['', ...statuses].map((s) => (
              <button key={s || 'all'} onClick={() => setStatus(s)}
                className={`chip capitalize ${status === s ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
                {s || 'All'} {s ? counts[s] ?? 0 : total}
              </button>
            ))}
          </div>
        </div>

        {loading ? <div className="grid place-items-center p-12 text-ink-soft"><Loader2 className="animate-spin" /></div>
          : list.length === 0 ? <p className="p-10 text-center text-sm text-ink-soft">No contacts yet. They appear automatically after the first booking.</p>
          : (
            <div className="overflow-x-auto">
              <table className="m-cards w-full text-left text-sm md:min-w-[760px]">
                <thead className="text-xs uppercase text-ink-mute"><tr>
                  <th className="p-2">Contact</th><th className="p-2">Company</th><th className="p-2">Status</th><th className="p-2">Tags</th><th className="p-2 text-right">Meetings</th><th className="p-2">Last activity</th>
                </tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {list.map((c) => (
                    <tr key={c.id} onClick={() => open(c.id)} className="cursor-pointer hover:bg-slate-50">
                      <td className="p-2">
                        <div className="flex items-center gap-3">
                          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">{initials(c.name)}</div>
                          <div className="min-w-0"><p className="truncate font-bold">{c.name}</p><p className="truncate text-xs text-ink-soft">{c.email}</p></div>
                        </div>
                      </td>
                      <td className="p-2 text-ink-soft" data-label="Company">{c.company ?? '–'}</td>
                      <td className="p-2"><span className={`chip capitalize ${statusStyle[c.status] ?? ''}`}>{c.status}</span></td>
                      <td className="p-2"><div className="flex flex-wrap gap-1">{c.tags.slice(0, 3).map((t) => <span key={t} className="chip bg-slate-100 text-slate-600">{t}</span>)}</div></td>
                      <td className="p-2 text-right tabular" data-label="Meetings">{c.bookings_count}</td>
                      <td className="p-2 text-xs text-ink-soft" data-label="Active">{c.last_activity_at ? timeAgo(c.last_activity_at) : '–'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </div>

      {/* Detail drawer */}
      {detail && !form && (
        <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/40" onClick={() => setDetail(null)}>
          <div className="h-full w-full max-w-md overflow-y-auto bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="grid h-12 w-12 place-items-center rounded-full bg-brand-100 font-bold text-brand-700">{initials(detail.contact.name)}</div>
                <div><h2 className="text-lg font-extrabold">{detail.contact.name}</h2><p className="text-sm text-ink-soft">{detail.contact.email}</p></div>
              </div>
              <button onClick={() => setDetail(null)} aria-label="Close"><X size={20} /></button>
            </div>
            <div className="mb-4 flex flex-wrap gap-2">
              <span className={`chip capitalize ${statusStyle[detail.contact.status]}`}>{detail.contact.status}</span>
              {detail.contact.tags.map((t) => <span key={t} className="chip bg-slate-100 text-slate-600">{t}</span>)}
            </div>
            <dl className="mb-4 grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-xs text-ink-mute">Phone</dt><dd>{detail.contact.phone ?? '–'}</dd></div>
              <div><dt className="text-xs text-ink-mute">Company</dt><dd>{detail.contact.company ?? '–'}</dd></div>
              <div><dt className="text-xs text-ink-mute">Source</dt><dd className="capitalize">{detail.contact.source}</dd></div>
              <div><dt className="text-xs text-ink-mute">Added</dt><dd>{shortDate(detail.contact.created_at, tz)}</dd></div>
            </dl>
            {detail.contact.notes && <p className="mb-4 whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm">{detail.contact.notes}</p>}

            <h3 className="mb-2 text-sm font-bold">Meetings ({detail.bookings.length})</h3>
            <div className="mb-4 space-y-2">
              {detail.bookings.length === 0 && <p className="text-sm text-ink-soft">None yet.</p>}
              {detail.bookings.map((b) => (
                <div key={b.id} className="flex items-center gap-3 rounded-xl border border-slate-100 p-3 text-sm">
                  <ProviderIcon provider={b.provider} size={22} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{b.event ?? 'Meeting'}{b.host ? ` · ${b.host}` : ''}</p>
                    <p className="text-xs text-ink-soft">{shortDate(b.starts_at, tz)}, {timeLabel(b.starts_at, tz)} · {locationLabels[b.provider] ?? b.provider}</p>
                  </div>
                  <span className={`chip capitalize ${b.status === 'confirmed' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{b.status.replace('_', ' ')}</span>
                </div>
              ))}
            </div>

            {((detail.contracts?.length ?? 0) > 0 || (detail.invoices?.length ?? 0) > 0) && (<>
              <h3 className="mb-2 text-sm font-bold">Contracts &amp; invoices</h3>
              <div className="mb-4 space-y-1.5">
                {detail.contracts?.map((c) => <a key={`c${c.id}`} href={withBase('/contracts')} className="flex justify-between rounded-xl border border-slate-100 px-3 py-2 text-sm hover:bg-slate-50"><span className="truncate font-semibold">{c.title}</span><span className="chip bg-slate-100 capitalize text-slate-700">{c.status}</span></a>)}
                {detail.invoices?.map((i) => <a key={`i${i.id}`} href={withBase('/invoices')} className="flex justify-between rounded-xl border border-slate-100 px-3 py-2 text-sm hover:bg-slate-50"><span className="font-semibold">{i.number} · {money(i.total, i.currency)}</span><span className="chip bg-slate-100 capitalize text-slate-700">{i.status}</span></a>)}
              </div>
            </>)}

            {detail.leads.length > 0 && (<>
              <h3 className="mb-2 text-sm font-bold">Form submissions</h3>
              <div className="mb-4 space-y-2">
                {detail.leads.map((l) => (
                  <div key={l.id} className="rounded-xl border border-slate-100 p-3 text-sm">
                    <p className="font-semibold">{l.form ?? 'Form'} <span className="font-normal text-ink-soft">→ {l.outcome_label ?? '–'}</span></p>
                    <p className="text-xs text-ink-soft">{shortDate(l.created_at, tz)} · {l.qualified ? 'Qualified' : 'Not a fit'}</p>
                  </div>
                ))}
              </div>
            </>)}

            <div className="flex gap-2 border-t border-slate-100 pt-4">
              <button className="btn-primary flex-1" onClick={() => edit(detail.contact)}>Edit</button>
              {user?.role === 'admin' && <button className="btn-ghost text-brand-700" onClick={() => remove(detail.contact)}><Trash2 size={16} /> Delete</button>}
            </div>
          </div>
        </div>
      )}

      {/* Create / edit modal */}
      {form && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4" onClick={() => setForm(null)}>
          <form onSubmit={save} onClick={(e) => e.stopPropagation()} className="max-h-[92vh] w-full max-w-lg space-y-3 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between"><h2 className="text-lg font-extrabold">{editId ? 'Edit contact' : 'Add contact'}</h2><button type="button" onClick={() => setForm(null)}><X size={20} /></button></div>
            {error && <p className="rounded-xl bg-brand-50 p-3 text-sm text-brand-700">{error}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-semibold">Name<input required className={`${input} mt-1`} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
              <label className="text-sm font-semibold">Email<input required type="email" className={`${input} mt-1`} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
              <label className="text-sm font-semibold">Phone<input className={`${input} mt-1`} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
              <label className="text-sm font-semibold">Company<input className={`${input} mt-1`} value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} /></label>
              <label className="text-sm font-semibold">Status
                <select className={`${input} mt-1 capitalize`} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
                </select></label>
              <label className="text-sm font-semibold">Tags (comma separated)<input className={`${input} mt-1`} value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="vip, newsletter" /></label>
            </div>
            <label className="block text-sm font-semibold">Notes<textarea rows={4} className={`${input} mt-1`} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setForm(null)}>Cancel</button><button className="btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button></div>
          </form>
        </div>
      )}
    </div>
  )
}
