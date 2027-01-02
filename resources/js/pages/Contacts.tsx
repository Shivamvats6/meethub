import { withBase } from '../lib/sp'
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import { Building2, CalendarDays, Download, Globe, Loader2, Mail, Phone, Plus, Tag, Trash2, Upload, User, Users, X } from 'lucide-react'
import { del, get, post, put } from '../lib/api'
import { useApp } from '../context/AppContext'
import { initials, locationLabels, money, shortDate, timeAgo, timeLabel } from '../lib/format'
import ProviderIcon from '../components/ProviderIcon'
import ViewToggle from '../components/ViewToggle'
import ImportModal, { ImportField, ImportResult } from '../components/ImportModal'
import { useViewMode } from '../lib/useViewMode'
import { DateRangeFilter, FilterBar, FilterSelect, SearchBox } from '../components/Filters'
import { DateRange, emptyRange, inRange } from '../lib/dateRange'

type Contact = {
  id: number; name: string; email: string; phone: string | null; company: string | null; website?: string | null; status: string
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
const importFields: ImportField[] = [
  { key: 'name', label: 'Name', aliases: ['full name', 'contact', 'lead name', 'customer'] },
  { key: 'email', label: 'Email', required: true, aliases: ['email address', 'e-mail', 'mail', 'email id'] },
  { key: 'phone', label: 'Phone', aliases: ['mobile', 'phone number', 'contact number', 'whatsapp'] },
  { key: 'company', label: 'Company', aliases: ['organisation', 'organization', 'business', 'firm'] },
  { key: 'website', label: 'Website', aliases: ['web', 'url', 'site', 'website url', 'web site'] },
  { key: 'status', label: 'Status', aliases: ['stage', 'lead status'] },
  { key: 'tags', label: 'Tags', aliases: ['labels', 'tag'] },
  { key: 'notes', label: 'Notes', aliases: ['note', 'remarks', 'comments', 'comment'] },
]
const sampleCsv = 'Name,Email,Phone,Company,Status,Tags,Notes\nAsha Verma,asha@example.com,+91 98765 43210,Verma Traders,new,"vip; newsletter",Met at expo\nRahul Mehta,rahul@example.com,,Mehta & Co,qualified,referral,\n'

const blank = { name: '', email: '', phone: '', company: '', website: '', status: 'new', tags: '' as string, notes: '' }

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
  const [view, setView] = useViewMode('contacts')
  const [fSource, setFSource] = useState('')
  const [fTag, setFTag] = useState('')
  const [fCompany, setFCompany] = useState('')
  const [fMeet, setFMeet] = useState('')
  const [dateBy, setDateBy] = useState<'created_at' | 'last_activity_at'>('created_at')
  const [range, setRange] = useState<DateRange>(emptyRange)
  const [sort, setSort] = useState('')
  const [picked, setPicked] = useState<Set<number>>(new Set())
  const [importing, setImporting] = useState(false)
  const [bulkMsg, setBulkMsg] = useState('')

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
    setForm({ name: c.name, email: c.email, phone: c.phone ?? '', company: c.company ?? '', website: c.website ?? '', status: c.status, tags: c.tags.join(', '), notes: c.notes ?? '' })
  }

  const save = async (e: FormEvent) => {
    e.preventDefault(); if (!form) return
    setSaving(true); setError('')
    const body = { ...form, tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean), phone: form.phone || null, company: form.company || null, website: form.website || null, notes: form.notes || null }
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

  const sources = useMemo(() => Array.from(new Set(list.map((c) => c.source))).map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) })), [list])
  const tags = useMemo(() => Array.from(new Set(list.flatMap((c) => c.tags))).sort().map((v) => ({ value: v, label: v })), [list])
  const companies = useMemo(() => Array.from(new Set(list.map((c) => c.company).filter(Boolean) as string[])).sort().map((v) => ({ value: v, label: v })), [list])

  const shown = useMemo(() => {
    const out = list.filter((c) => {
      if (fSource && c.source !== fSource) return false
      if (fTag && !c.tags.includes(fTag)) return false
      if (fCompany && c.company !== fCompany) return false
      if (fMeet === 'yes' && c.bookings_count === 0) return false
      if (fMeet === 'no' && c.bookings_count > 0) return false
      if (range.preset !== 'all') {
        const v = dateBy === 'created_at' ? c.created_at : c.last_activity_at
        if (!v || !inRange(v, range, tz)) return false
      }
      return true
    })
    const by: Record<string, (a: Contact, b: Contact) => number> = {
      newest: (a, b) => b.created_at.localeCompare(a.created_at), oldest: (a, b) => a.created_at.localeCompare(b.created_at),
      name: (a, b) => a.name.localeCompare(b.name), meetings: (a, b) => b.bookings_count - a.bookings_count,
    }
    return sort ? [...out].sort(by[sort]) : out
  }, [list, fSource, fTag, fCompany, fMeet, range, dateBy, sort, tz])

  const activeCount = [fSource, fTag, fCompany, fMeet, sort, status].filter(Boolean).length + (range.preset !== 'all' ? 1 : 0)
  const clearFilters = () => { setFSource(''); setFTag(''); setFCompany(''); setFMeet(''); setSort(''); setStatus(''); setRange(emptyRange) }
  const allPicked = shown.length > 0 && shown.every((c) => picked.has(c.id))
  const togglePick = (id: number) => setPicked((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n })

  const bulk = async (action: 'status' | 'tag' | 'delete', value?: string) => {
    if (action === 'delete' && !confirm(`Delete ${picked.size} contact${picked.size > 1 ? 's' : ''}? Their bookings stay.`)) return
    try {
      const r = await post<{ affected: number }>('/api/contacts/bulk', { ids: [...picked], action, value })
      setBulkMsg(`${r.affected} contact${r.affected === 1 ? '' : 's'} updated.`); setPicked(new Set()); await load()
      setTimeout(() => setBulkMsg(''), 4000)
    } catch (err: any) { setBulkMsg(err.message) }
  }

  const doImport = async (rows: Record<string, string>[], o: { mode: 'skip' | 'update'; extra: Record<string, string> }) => {
    const r = await post<ImportResult>('/api/contacts/import', { rows, mode: o.mode, status: o.extra.status || 'new', tag: o.extra.tag || null })
    await load()
    return r
  }

  const stat = [
    ['Total contacts', total, 'text-ink', Users], ['Customers', counts.customer ?? 0, 'text-emerald-600', User],
    ['Qualified', counts.qualified ?? 0, 'text-amber-600', Tag], ['New leads', counts.new ?? 0, 'text-sky-600', CalendarDays],
  ] as const

  return (
    <div className="mx-auto max-w-[1400px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Contacts</h1>
          <p className="text-sm text-ink-soft">Everyone who booked a meeting or filled a form, in one place.</p>
        </div>
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={() => setImporting(true)}><Upload size={16} /> Import CSV</button>
          <a href={withBase('/api/contacts/export')} className="btn-ghost"><Download size={16} /> Export CSV</a>
          <button className="btn-primary" onClick={() => { setEditId(null); setForm({ ...blank }); setError('') }}><Plus size={16} /> Add contact</button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stat.map(([l, v, c, Icon]) => (
          <div key={l} className="card flex items-center gap-3 !p-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-50"><Icon size={18} className={c} /></span>
            <div><p className={`text-2xl font-extrabold leading-none tabular ${c}`}>{v}</p><p className="mt-1 text-xs font-semibold text-ink-soft">{l}</p></div>
          </div>
        ))}
      </div>

      <FilterBar
        search={<SearchBox value={q} onChange={setQ} placeholder="Search name, email, phone or company..." />}
        right={<ViewToggle value={view} onChange={setView} />}
        activeCount={activeCount} onClear={clearFilters} shown={shown.length} total={list.length} noun="contact"
      >
        <FilterSelect icon={<Users size={15} />} label="Status" value={status} onChange={setStatus} options={statuses.map((s) => ({ value: s, label: `${s[0].toUpperCase()}${s.slice(1)} (${counts[s] ?? 0})` }))} />
        <FilterSelect icon={<Tag size={15} />} label="Tag" value={fTag} onChange={setFTag} options={tags} />
        <FilterSelect icon={<Building2 size={15} />} label="Company" value={fCompany} onChange={setFCompany} options={companies} />
        <FilterSelect label="Source" value={fSource} onChange={setFSource} options={sources} />
        <FilterSelect icon={<CalendarDays size={15} />} label="Meetings" value={fMeet} onChange={setFMeet} options={[{ value: 'yes', label: 'Has meetings' }, { value: 'no', label: 'No meetings yet' }]} />
        <FilterSelect label="Date by" value={dateBy === 'created_at' ? '' : dateBy} onChange={(v) => setDateBy((v || 'created_at') as any)} allLabel="Date added" options={[{ value: 'last_activity_at', label: 'Last activity' }]} />
        <DateRangeFilter value={range} onChange={setRange} presets={['all', 'today', 'this_week', 'this_month', 'last_7', 'last_30', 'custom']} />
        <FilterSelect label="Sort" value={sort} onChange={setSort} allLabel="Recent activity" options={[{ value: 'newest', label: 'Newest first' }, { value: 'oldest', label: 'Oldest first' }, { value: 'name', label: 'Name A–Z' }, { value: 'meetings', label: 'Most meetings' }]} />
      </FilterBar>

      {(picked.size > 0 || bulkMsg) && (
        <div className="sticky top-2 z-20 flex flex-wrap items-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-sm text-white shadow-xl">
          {picked.size > 0 ? <b>{picked.size} selected</b> : <span>{bulkMsg}</span>}
          {picked.size > 0 && (<>
            <select className="rounded-lg bg-white/10 px-2 py-1.5 font-semibold" value="" onChange={(e) => e.target.value && bulk('status', e.target.value)}>
              <option value="">Set status…</option>{statuses.map((s) => <option key={s} value={s} className="text-ink">{s}</option>)}
            </select>
            <button className="rounded-lg bg-white/10 px-3 py-1.5 font-semibold hover:bg-white/20" onClick={() => { const t = prompt('Tag to add to the selected contacts'); if (t?.trim()) bulk('tag', t.trim()) }}>Add tag</button>
            {user?.role === 'admin' && <button className="rounded-lg bg-brand-600 px-3 py-1.5 font-semibold hover:bg-brand-500" onClick={() => bulk('delete')}>Delete</button>}
            <button className="ml-auto text-white/70 hover:text-white" onClick={() => setPicked(new Set())}>Clear</button>
            {bulkMsg && <span className="w-full text-xs text-white/70">{bulkMsg}</span>}
          </>)}
        </div>
      )}

      {loading ? <div className="grid place-items-center p-12 text-ink-soft"><Loader2 className="animate-spin" /></div>
        : list.length === 0 ? (
          <div className="card p-10 text-center">
            <p className="font-bold">No contacts yet</p>
            <p className="mx-auto mb-4 max-w-md text-sm text-ink-soft">They appear automatically after the first booking or form. Already have a list? Import it from a CSV.</p>
            <button className="btn-primary" onClick={() => setImporting(true)}><Upload size={16} /> Import CSV</button>
          </div>
        ) : shown.length === 0 ? (
          <div className="card p-10 text-center"><p className="font-bold">No contacts match these filters</p><button className="btn-ghost mt-3" onClick={() => { setQ(''); clearFilters() }}>Clear filters</button></div>
        ) : view === 'grid' ? (
          <div className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {shown.map((c) => (
              <article key={c.id} onClick={() => open(c.id)} className={`card lift relative cursor-pointer !p-5 ${picked.has(c.id) ? 'ring-2 ring-brand-500' : ''}`}>
                <input type="checkbox" aria-label={`Select ${c.name}`} checked={picked.has(c.id)} onClick={(e) => e.stopPropagation()} onChange={() => togglePick(c.id)} className="absolute right-4 top-4 h-4 w-4 accent-brand-600" />
                <div className="flex items-center gap-3 pr-6">
                  <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-sm font-bold text-white">{initials(c.name)}</div>
                  <div className="min-w-0"><p className="truncate font-extrabold">{c.name}</p><p className="truncate text-xs text-ink-soft">{c.company ?? 'No company'}</p></div>
                </div>
                <div className="mt-3 space-y-1 text-sm text-ink-soft">
                  <p className="flex items-center gap-2 truncate"><Mail size={14} className="shrink-0 text-ink-mute" /> {c.email}</p>
                  {c.phone && <p className="flex items-center gap-2"><Phone size={14} className="shrink-0 text-ink-mute" /> {c.phone}</p>}
                  {c.website && <p className="flex items-center gap-2 truncate"><Globe size={14} className="shrink-0 text-ink-mute" /> {c.website}</p>}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className={`chip capitalize ${statusStyle[c.status] ?? ''}`}>{c.status}</span>
                  {c.tags.slice(0, 2).map((t) => <span key={t} className="chip bg-slate-100 text-slate-600">{t}</span>)}
                  {c.tags.length > 2 && <span className="text-xs text-ink-mute">+{c.tags.length - 2}</span>}
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-ink-soft">
                  <span>{c.bookings_count} meeting{c.bookings_count === 1 ? '' : 's'}</span>
                  <span>{c.last_activity_at ? `Active ${timeAgo(c.last_activity_at)}` : `Added ${shortDate(c.created_at, tz)}`}</span>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="card overflow-x-auto !p-0">
            <table className="m-cards w-full text-left text-sm md:min-w-[820px]">
              <thead className="bg-slate-50/70 text-xs uppercase text-ink-mute"><tr>
                <th className="w-10 p-3"><input type="checkbox" aria-label="Select all" checked={allPicked} onChange={() => setPicked(allPicked ? new Set() : new Set(shown.map((c) => c.id)))} className="accent-brand-600" /></th>
                <th className="p-3">Contact</th><th className="p-3">Company</th><th className="p-3">Status</th><th className="p-3">Tags</th><th className="p-3 text-right">Meetings</th><th className="p-3">Added</th><th className="p-3">Last activity</th>
              </tr></thead>
              <tbody className="divide-y divide-slate-100">
                {shown.map((c) => (
                  <tr key={c.id} onClick={() => open(c.id)} className={`cursor-pointer hover:bg-slate-50 ${picked.has(c.id) ? 'bg-brand-50/40' : ''}`}>
                    <td className="p-3" onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label={`Select ${c.name}`} checked={picked.has(c.id)} onChange={() => togglePick(c.id)} className="accent-brand-600" /></td>
                    <td className="p-3">
                      <div className="flex items-center gap-3">
                        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">{initials(c.name)}</div>
                        <div className="min-w-0"><p className="truncate font-bold">{c.name}</p><p className="truncate text-xs text-ink-soft">{c.email}{c.phone ? ` · ${c.phone}` : ''}</p></div>
                      </div>
                    </td>
                    <td className="p-3 text-ink-soft" data-label="Company">{c.company ?? '–'}</td>
                    <td className="p-3"><span className={`chip capitalize ${statusStyle[c.status] ?? ''}`}>{c.status}</span></td>
                    <td className="p-3"><div className="flex flex-wrap gap-1">{c.tags.slice(0, 3).map((t) => <span key={t} className="chip bg-slate-100 text-slate-600">{t}</span>)}</div></td>
                    <td className="p-3 text-right tabular" data-label="Meetings">{c.bookings_count}</td>
                    <td className="p-3 text-xs text-ink-soft" data-label="Added">{shortDate(c.created_at, tz)}</td>
                    <td className="p-3 text-xs text-ink-soft" data-label="Active">{c.last_activity_at ? timeAgo(c.last_activity_at) : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

      {importing && (
        <ImportModal title="Import contacts" noun="contacts" fields={importFields} sample={sampleCsv} sampleName="contacts-sample.csv" onClose={() => setImporting(false)} onImport={doImport}
          extraDefaults={{ status: 'new', tag: '' }}
          renderExtra={(x, set) => (<>
            <p className="mb-1.5 text-sm font-bold">For new contacts</p>
            <label className="mb-2 block text-xs font-semibold text-ink-soft">Default status (when the file has none)
              <select className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm capitalize text-ink" value={x.status} onChange={(e) => set('status', e.target.value)}>{statuses.map((s) => <option key={s}>{s}</option>)}</select></label>
            <label className="block text-xs font-semibold text-ink-soft">Add a tag to everyone imported
              <input className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-ink" placeholder="e.g. expo-2026" value={x.tag} onChange={(e) => set('tag', e.target.value)} /></label>
          </>)} />
      )}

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
              <div className="col-span-2"><dt className="text-xs text-ink-mute">Website</dt><dd className="break-all">{detail.contact.website ?? '–'}</dd></div>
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
              <label className="text-sm font-semibold sm:col-span-2">Website<input className={`${input} mt-1`} placeholder="https://" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} /></label>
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
