import { FormEvent, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Toggle from '../components/Toggle'
import ProviderIcon from '../components/ProviderIcon'
import { CalendarClock, Clock, Copy, ExternalLink, Layers, Loader2, MapPin, Pencil, Plus, Trash2, User, X } from 'lucide-react'
import { del, get, post, put } from '../lib/api'
import { locationLabels } from '../lib/format'
import { Question, QuestionsEditor } from '../components/QuestionFields'
import { useApp } from '../context/AppContext'
import ViewToggle from '../components/ViewToggle'
import { useViewMode } from '../lib/useViewMode'
import { FilterBar, FilterSelect, SearchBox } from '../components/Filters'
import { OverridesEditor, Override, Weekly, WeeklyEditor, defaultWeek } from '../components/AvailabilityEditor'

type CustomAvail = { weekly: Weekly; overrides: Override[] } | null

type EventType = {
  id: number
  name: string
  slug: string
  description: string | null
  duration_minutes: number
  color: string
  locations: string[]
  location_details: { custom_url?: string; phone?: string; address?: string }
  buffer_before: number
  buffer_after: number
  min_notice_minutes: number
  max_days_ahead: number
  slot_interval: number | null
  daily_limit: number | null
  weekly_limit: number | null
  is_active: boolean
  kind: 'one_on_one' | 'round_robin'
  host_ids: number[]
  questions: Question[]
  custom_availability: CustomAvail
  booking_url: string
}

const blank = {
  name: '', slug: '', description: '' as string | null, duration_minutes: 30, color: '#DC2626',
  locations: ['google_meet'] as string[], location_details: {} as EventType['location_details'],
  buffer_before: 0, buffer_after: 0, min_notice_minutes: 240, max_days_ahead: 60,
  slot_interval: null as number | null, daily_limit: null as number | null, weekly_limit: null as number | null, is_active: true,
  kind: 'one_on_one' as 'one_on_one' | 'round_robin', host_ids: [] as number[], questions: [] as Question[], custom_availability: null as CustomAvail,
}

const input =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100'
const label = 'mb-1.5 block text-sm font-semibold'

const noticeOptions: [number, string][] = [
  [0, 'No notice'], [60, '1 hour'], [120, '2 hours'], [240, '4 hours'], [480, '8 hours'],
  [1440, '24 hours'], [2880, '2 days'], [10080, '7 days'],
]

const available = ['google_meet', 'zoom', 'teams', 'webex', 'custom', 'phone', 'in_person']

export default function EventTypes() {
  const [items, setItems] = useState<EventType[]>([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<(typeof blank & { id?: number }) | null>(null)
  const [error, setError] = useState('')
  const { user } = useApp()
  const [members, setMembers] = useState<{ id: number; name: string }[]>([])
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState<number | null>(null)
  const [view, setView] = useViewMode('event-types')
  const [q, setQ] = useState('')
  const [fStatus, setFStatus] = useState('')
  const [fDuration, setFDuration] = useState('')
  const [fApp, setFApp] = useState('')
  const [fKind, setFKind] = useState('')
  const [fPerson, setFPerson] = useState('')
  const [fAvail, setFAvail] = useState('')
  const [sort, setSort] = useState('newest')

  const load = async () => {
    const r = await get<{ event_types: EventType[] }>('/api/event-types')
    setItems(r.event_types)
    setLoading(false)
  }
  useEffect(() => {
    load().catch(() => setLoading(false))
    get<{ members: { id: number; name: string }[] }>('/api/team-members').then((r) => setMembers(r.members)).catch(() => {})
  }, [])

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const list = items.filter((it) => {
      if (needle && !`${it.name} ${it.description ?? ''} ${it.slug}`.toLowerCase().includes(needle)) return false
      if (fStatus && (fStatus === 'active') !== it.is_active) return false
      if (fDuration && it.duration_minutes !== Number(fDuration)) return false
      if (fApp && !it.locations.includes(fApp)) return false
      if (fKind && it.kind !== fKind) return false
      if (fAvail && (fAvail === 'custom') !== !!it.custom_availability) return false
      if (fPerson) {
        const pid = Number(fPerson)
        const mine = pid === user?.id && it.kind !== 'round_robin'
        if (!mine && !it.host_ids.includes(pid)) return false
      }
      return true
    })
    return [...list].sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : sort === 'duration' ? a.duration_minutes - b.duration_minutes : b.id - a.id)
  }, [items, q, fStatus, fDuration, fApp, fKind, fPerson, fAvail, sort, user?.id])

  const durations = useMemo(() => Array.from(new Set(items.map((i) => i.duration_minutes))).sort((a, b) => a - b), [items])
  const activeCount = [fStatus, fDuration, fApp, fKind, fPerson, fAvail].filter(Boolean).length + (sort !== 'newest' ? 1 : 0)
  const clearFilters = () => { setFStatus(''); setFDuration(''); setFApp(''); setFKind(''); setFPerson(''); setFAvail(''); setSort('newest') }

  const useCustomHours = async (on: boolean) => {
    if (!editing) return
    if (!on) { setEditing({ ...editing, custom_availability: null }); return }
    let weekly: Weekly = defaultWeek()
    try { const r = await get('/api/availability'); weekly = r.weekly } catch { /* keep defaults */ }
    setEditing({ ...editing, custom_availability: { weekly, overrides: [] } })
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!editing) return
    setBusy(true)
    setError('')
    const payload = {
      ...editing,
      description: editing.description || null,
      slug: editing.slug || null,
      daily_limit: editing.daily_limit || null,
      weekly_limit: editing.weekly_limit || null,
      slot_interval: editing.slot_interval || null,
    }
    try {
      if (editing.id) await put(`/api/event-types/${editing.id}`, payload)
      else await post('/api/event-types', payload)
      setEditing(null)
      await load()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const toggle = async (it: EventType) => {
    await put(`/api/event-types/${it.id}`, { ...it, is_active: !it.is_active })
    await load()
  }

  const remove = async (it: EventType) => {
    if (!confirm(`Delete "${it.name}"? Its bookings will be deleted too.`)) return
    await del(`/api/event-types/${it.id}`)
    await load()
  }

  const copy = async (it: EventType) => {
    await navigator.clipboard?.writeText(it.booking_url)
    setCopied(it.id)
    setTimeout(() => setCopied(null), 1500)
  }

  const toggleLocation = (value: string) => {
    if (!editing) return
    const has = editing.locations.includes(value)
    setEditing({ ...editing, locations: has ? editing.locations.filter((l) => l !== value) : [...editing.locations, value] })
  }
  const setDetail = (k: keyof EventType['location_details'], v: string) =>
    editing && setEditing({ ...editing, location_details: { ...editing.location_details, [k]: v } })
  const num = (v: string) => (v === '' ? null : Number(v))

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Event Types</h1>
          <p className="text-sm text-ink-soft">Create the meetings people can book with you.</p>
        </div>
        <div className="flex gap-3">
          <Link to="/availability" className="btn-ghost">Manage availability</Link>
          <button className="btn-primary" onClick={() => { setError(''); setEditing({ ...blank }) }}><Plus size={16} /> Create</button>
        </div>
      </div>

      {!loading && items.length > 0 && (
        <FilterBar
          search={<SearchBox value={q} onChange={setQ} placeholder="Search event types..." />}
          right={<ViewToggle value={view} onChange={setView} />}
          activeCount={activeCount} onClear={clearFilters} shown={filtered.length} total={items.length} noun="event type"
        >
          <FilterSelect icon={<Layers size={15} />} label="Status" value={fStatus} onChange={setFStatus} options={[{ value: 'active', label: 'Active' }, { value: 'off', label: 'Hidden / off' }]} />
          <FilterSelect icon={<Clock size={15} />} label="Duration" value={fDuration} onChange={setFDuration} options={durations.map((d) => ({ value: String(d), label: `${d} min` }))} />
          <FilterSelect icon={<MapPin size={15} />} label="Meeting app" value={fApp} onChange={setFApp} options={available.map((a) => ({ value: a, label: locationLabels[a] ?? a }))} />
          <FilterSelect icon={<User size={15} />} label="Person" value={fPerson} onChange={setFPerson} options={members.map((m) => ({ value: String(m.id), label: m.name }))} />
          <FilterSelect label="Type" value={fKind} onChange={setFKind} options={[{ value: 'one_on_one', label: 'One-on-one' }, { value: 'round_robin', label: 'Team round-robin' }]} />
          <FilterSelect icon={<CalendarClock size={15} />} label="Availability" value={fAvail} onChange={setFAvail} options={[{ value: 'default', label: 'Default hours' }, { value: 'custom', label: 'Custom hours' }]} />
          <FilterSelect label="Sort" value={sort === 'newest' ? '' : sort} onChange={(v) => setSort(v || 'newest')} allLabel="Newest first" options={[{ value: 'name', label: 'Name A–Z' }, { value: 'duration', label: 'Shortest first' }]} />
        </FilterBar>
      )}

      {loading && <div className="skeleton h-28" />}
      {!loading && items.length === 0 && (
        <div className="card p-10 text-center">
          <p className="font-bold">No event types yet</p>
          <p className="mb-4 text-sm text-ink-soft">Create your first one, e.g. a 30 minute intro call.</p>
          <button className="btn-primary" onClick={() => setEditing({ ...blank })}><Plus size={16} /> Create event type</button>
        </div>
      )}
      {!loading && items.length > 0 && filtered.length === 0 && (
        <div className="card p-10 text-center"><p className="font-bold">No event types match these filters</p><button className="btn-ghost mt-3" onClick={() => { setQ(''); clearFilters() }}>Clear filters</button></div>
      )}

      {view === 'grid' ? (
      <div className="stagger grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((it) => (
          <article key={it.id} className={`lift group relative flex flex-col overflow-hidden rounded-3xl border border-white/70 bg-white shadow-card ${it.is_active ? '' : 'opacity-70'}`}>
            <div className="h-1.5" style={{ background: `linear-gradient(90deg, ${it.color}, ${it.color}99)` }} />
            <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full opacity-20 blur-2xl transition-opacity duration-500 group-hover:opacity-40" style={{ background: it.color }} />
            <div className="relative flex flex-1 flex-col gap-4 p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-extrabold leading-snug">{it.name}</h2>
                  {it.kind === 'round_robin' && <span className="chip mt-1 bg-brand-50 text-brand-700">Team · round-robin</span>}
                </div>
                <label className="flex shrink-0 cursor-pointer items-center gap-2 text-xs font-bold text-ink-soft">
                  {it.is_active ? 'On' : 'Off'}
                  <Toggle checked={it.is_active} onChange={() => toggle(it)} label={`${it.name} active`} />
                </label>
              </div>

              {it.description && <p className="line-clamp-2 text-sm text-ink-soft">{it.description}</p>}

              <div className="flex flex-wrap items-center gap-2">
                <span className="chip gap-1.5 bg-slate-100 text-ink-soft"><Clock size={13} /> {it.duration_minutes} min</span>
                {it.custom_availability && <span className="chip gap-1.5 bg-brand-50 text-brand-700"><CalendarClock size={13} /> Custom hours</span>}
                {it.locations.map((l) => (
                  <span key={l} className="chip gap-1.5 bg-slate-100 text-ink-soft"><ProviderIcon provider={l} size={14} /> {locationLabels[l] ?? l}</span>
                ))}
              </div>

              <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-4">
                <button className="btn-ghost !px-3 !py-2" onClick={() => copy(it)}><Copy size={15} /> {copied === it.id ? 'Copied' : 'Copy link'}</button>
                <div className="flex items-center gap-0.5">
                  <a className="rounded-xl p-2.5 text-ink-soft hover:bg-slate-100" href={it.booking_url} target="_blank" rel="noreferrer" aria-label="Open"><ExternalLink size={17} /></a>
                  <button className="rounded-xl p-2.5 text-ink-soft hover:bg-slate-100" onClick={() => { setError(''); setEditing({ ...blank, ...it }) }} aria-label="Edit"><Pencil size={17} /></button>
                  <button className="rounded-xl p-2.5 text-ink-soft hover:bg-brand-50 hover:text-brand-700" onClick={() => remove(it)} aria-label="Delete"><Trash2 size={17} /></button>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>
      ) : (
      <div className="card divide-y divide-slate-100 overflow-hidden !p-0">
        {filtered.map((it) => (
          <div key={it.id} className={`flex flex-wrap items-center gap-x-4 gap-y-2 p-4 transition hover:bg-slate-50/70 ${it.is_active ? '' : 'opacity-70'}`}>
            <span className="h-10 w-1.5 shrink-0 rounded-full" style={{ background: it.color }} />
            <div className="min-w-0 flex-1 basis-56">
              <p className="truncate font-extrabold">{it.name}</p>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-soft">
                <span className="inline-flex items-center gap-1"><Clock size={12} /> {it.duration_minutes} min</span>
                {it.kind === 'round_robin' && <span className="font-semibold text-brand-700">Team</span>}
                {it.custom_availability && <span className="inline-flex items-center gap-1 font-semibold text-brand-700"><CalendarClock size={12} /> Custom hours</span>}
                <span className="truncate">/{it.slug}</span>
              </p>
            </div>
            <div className="flex items-center gap-1.5">{it.locations.map((l) => <span key={l} title={locationLabels[l] ?? l}><ProviderIcon provider={l} size={20} /></span>)}</div>
            <label className="flex shrink-0 cursor-pointer items-center gap-2 text-xs font-bold text-ink-soft">
              {it.is_active ? 'On' : 'Off'}<Toggle checked={it.is_active} onChange={() => toggle(it)} label={`${it.name} active`} />
            </label>
            <div className="flex items-center gap-0.5">
              <button className="rounded-xl p-2.5 text-ink-soft hover:bg-slate-100" onClick={() => copy(it)} aria-label="Copy link" title={copied === it.id ? 'Copied' : 'Copy link'}><Copy size={17} /></button>
              <a className="rounded-xl p-2.5 text-ink-soft hover:bg-slate-100" href={it.booking_url} target="_blank" rel="noreferrer" aria-label="Open"><ExternalLink size={17} /></a>
              <button className="rounded-xl p-2.5 text-ink-soft hover:bg-slate-100" onClick={() => { setError(''); setEditing({ ...blank, ...it }) }} aria-label="Edit"><Pencil size={17} /></button>
              <button className="rounded-xl p-2.5 text-ink-soft hover:bg-brand-50 hover:text-brand-700" onClick={() => remove(it)} aria-label="Delete"><Trash2 size={17} /></button>
            </div>
          </div>
        ))}
      </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setEditing(null)} />
          <form onSubmit={save} className="relative flex h-full w-full max-w-xl flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 p-5">
              <h2 className="text-lg font-extrabold">{editing.id ? 'Edit event type' : 'New event type'}</h2>
              <button type="button" onClick={() => setEditing(null)} className="rounded-lg p-1.5 hover:bg-slate-100" aria-label="Close"><X size={18} /></button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              <div><label className={label}>Name</label>
                <input className={input} required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="Strategy Consultation" /></div>
              <div><label className={label}>Description</label>
                <textarea className={input} rows={2} value={editing.description ?? ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></div>

              {user?.role === 'admin' && (
                <div>
                  <label className={label}>Type</label>
                  <select className={input} value={editing.kind} onChange={(e) => setEditing({ ...editing, kind: e.target.value as 'one_on_one' | 'round_robin' })}>
                    <option value="one_on_one">One-on-one (just you)</option>
                    <option value="round_robin">Round-robin team event</option>
                  </select>
                  {editing.kind === 'round_robin' && (
                    <div className="mt-3 rounded-xl border border-slate-200 p-3">
                      <p className="mb-2 text-xs text-ink-soft">Guests see times when at least one selected member is free. Each booking goes to the free member with the fewest upcoming meetings. Daily/weekly limits apply to the whole team.</p>
                      <div className="grid grid-cols-2 gap-2">
                        {members.map((m) => (
                          <label key={m.id} className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
                            <input type="checkbox" className="accent-brand-600" checked={editing.host_ids.includes(m.id)}
                              onChange={(e) => setEditing({ ...editing, host_ids: e.target.checked ? [...editing.host_ids, m.id] : editing.host_ids.filter((x) => x !== m.id) })} /> {m.name}
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div><label className={label}>Duration (minutes)</label>
                  <select className={input} value={editing.duration_minutes} onChange={(e) => setEditing({ ...editing, duration_minutes: Number(e.target.value) })}>
                    {[15, 20, 30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m} min</option>)}
                    {![15, 20, 30, 45, 60, 90, 120].includes(editing.duration_minutes) && <option value={editing.duration_minutes}>{editing.duration_minutes} min</option>}
                  </select></div>
                <div><label className={label}>Color</label>
                  <input type="color" className="h-[42px] w-full cursor-pointer rounded-xl border border-slate-200 bg-white p-1" value={editing.color} onChange={(e) => setEditing({ ...editing, color: e.target.value })} /></div>
              </div>

              <div>
                <label className={label}>Where guests can meet you</label>
                <p className="mb-2 text-xs text-ink-soft">Pick one or more. If you pick several, the guest chooses when booking.</p>
                <div className="grid grid-cols-2 gap-2">
                  {available.map((l) => (
                    <label key={l} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold ${editing.locations.includes(l) ? 'border-brand-600 bg-brand-50' : 'border-slate-200'}`}>
                      <input type="checkbox" className="accent-brand-600" checked={editing.locations.includes(l)} onChange={() => toggleLocation(l)} /> <ProviderIcon provider={l} size={18} /> {locationLabels[l]}
                    </label>
                  ))}
                </div>
                {editing.locations.some((l) => ['google_meet', 'zoom', 'teams', 'webex'].includes(l)) && <p className="mt-2 text-xs text-ink-soft">Google Meet, Zoom, Teams and Webex need that account connected under Integrations (Teams uses Microsoft). Guests only see platforms the host has connected.</p>}
                {editing.locations.includes('custom') && <div className="mt-3"><label className={label}>Meeting link</label>
                  <input className={input} type="url" required placeholder="https://..." value={editing.location_details.custom_url ?? ''} onChange={(e) => setDetail('custom_url', e.target.value)} /></div>}
                {editing.locations.includes('phone') && <div className="mt-3"><label className={label}>Phone number</label>
                  <input className={input} required value={editing.location_details.phone ?? ''} onChange={(e) => setDetail('phone', e.target.value)} /></div>}
                {editing.locations.includes('in_person') && <div className="mt-3"><label className={label}>Address</label>
                  <input className={input} required value={editing.location_details.address ?? ''} onChange={(e) => setDetail('address', e.target.value)} /></div>}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div><label className={label}>Buffer before (min)</label>
                  <input className={input} type="number" min={0} max={240} value={editing.buffer_before} onChange={(e) => setEditing({ ...editing, buffer_before: Number(e.target.value) })} /></div>
                <div><label className={label}>Buffer after (min)</label>
                  <input className={input} type="number" min={0} max={240} value={editing.buffer_after} onChange={(e) => setEditing({ ...editing, buffer_after: Number(e.target.value) })} /></div>
                <div><label className={label}>Minimum notice</label>
                  <select className={input} value={editing.min_notice_minutes} onChange={(e) => setEditing({ ...editing, min_notice_minutes: Number(e.target.value) })}>
                    {noticeOptions.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                    {!noticeOptions.some(([v]) => v === editing.min_notice_minutes) && <option value={editing.min_notice_minutes}>{editing.min_notice_minutes} min</option>}
                  </select></div>
                <div><label className={label}>Bookable up to (days ahead)</label>
                  <input className={input} type="number" min={1} max={365} value={editing.max_days_ahead} onChange={(e) => setEditing({ ...editing, max_days_ahead: Number(e.target.value) })} /></div>
                <div><label className={label}>Max bookings per day</label>
                  <input className={input} type="number" min={1} placeholder="No limit" value={editing.daily_limit ?? ''} onChange={(e) => setEditing({ ...editing, daily_limit: num(e.target.value) })} /></div>
                <div><label className={label}>Max bookings per week</label>
                  <input className={input} type="number" min={1} placeholder="No limit" value={editing.weekly_limit ?? ''} onChange={(e) => setEditing({ ...editing, weekly_limit: num(e.target.value) })} /></div>
                <div><label className={label}>Start times every</label>
                  <select className={input} value={editing.slot_interval ?? ''} onChange={(e) => setEditing({ ...editing, slot_interval: num(e.target.value) })}>
                    <option value="">Same as duration</option>
                    {[5, 10, 15, 20, 30, 60].map((m) => <option key={m} value={m}>{m} min</option>)}
                  </select></div>
                <div><label className={label}>Link name (URL)</label>
                  <input className={input} placeholder="auto" value={editing.slug} onChange={(e) => setEditing({ ...editing, slug: e.target.value.toLowerCase() })} /></div>
              </div>

              <div>
                <label className={label}>Availability</label>
                <p className="mb-2 text-xs text-ink-soft">Which hours can guests book for this event? Your default hours live under Availability.</p>
                <div className="grid grid-cols-2 gap-2">
                  {([[false, 'My default hours', 'Same as every other event'], [true, 'Custom hours', 'Only for this event']] as const).map(([custom, t, sub]) => (
                    <button key={t} type="button" onClick={() => useCustomHours(custom)}
                      className={`rounded-xl border-2 px-3 py-2.5 text-left transition ${!!editing.custom_availability === custom ? 'border-brand-600 bg-brand-50' : 'border-slate-200 hover:border-brand-200'}`}>
                      <span className="block text-sm font-bold">{t}</span><span className="block text-xs text-ink-soft">{sub}</span>
                    </button>
                  ))}
                </div>
                {editing.custom_availability && (
                  <div className="mt-3 space-y-4 rounded-xl border border-slate-200 p-3">
                    <p className="text-xs text-ink-soft">Weekly hours for this event (in your time zone). Meetings you already have still block time.</p>
                    <WeeklyEditor value={editing.custom_availability.weekly} onChange={(w) => setEditing({ ...editing, custom_availability: { ...editing.custom_availability!, weekly: w } })} />
                    <div>
                      <p className="mb-2 text-sm font-bold">Date-specific hours for this event</p>
                      <OverridesEditor value={editing.custom_availability.overrides} onChange={(o) => setEditing({ ...editing, custom_availability: { ...editing.custom_availability!, overrides: o } })} />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className={label}>Questions for your guest</label>
                <p className="mb-2 text-xs text-ink-soft">Name and email are always asked. Add anything else you need to know before the meeting.</p>
                <QuestionsEditor value={editing.questions} onChange={(q) => setEditing({ ...editing, questions: q })} />
              </div>

              {error && <p className="rounded-xl bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-700">{error}</p>}
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-100 p-4">
              <button type="button" className="btn-ghost" onClick={() => setEditing(null)}>Cancel</button>
              <button className="btn-primary" disabled={busy || editing.locations.length === 0}>{busy ? <Loader2 size={16} className="animate-spin" /> : 'Save event type'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
