import { useEffect, useMemo, useState } from 'react'
import ProviderIcon from '../components/ProviderIcon'
import { AlertTriangle, CalendarDays, CalendarRange, ExternalLink, Plus, Trash2, User, UserPlus, UserX, Users, Video, X } from 'lucide-react'
import { api, get, post } from '../lib/api'
import { browserTz, locationLabels, timeLabel } from '../lib/format'
import { useApp } from '../context/AppContext'
import ViewToggle from '../components/ViewToggle'
import { useViewMode } from '../lib/useViewMode'
import { DateRangeFilter, FilterBar, FilterSelect, SearchBox } from '../components/Filters'
import { emptyRange, inRange, DateRange, RangePreset } from '../lib/dateRange'

type Booking = {
  id: number
  invitee_name: string
  invitee_email: string
  invitee_phone?: string | null
  invitee_company?: string | null
  invitee_website?: string | null
  notes: string | null
  starts_at: string
  ends_at: string
  status: string
  meeting_provider: string
  meeting_url: string | null
  meeting_error: string | null
  event_type: string | null
  event_type_id: number | null
  host_id: number | null
  guests: string[] | null
  event_color: string | null
  host_name: string | null
  reschedule_count: number
  answers: { id: string; label: string; value: string | string[] }[]
}

const tabs = [['upcoming', 'Upcoming'], ['past', 'Past'], ['cancelled', 'Cancelled']] as const

export default function Bookings() {
  const { user } = useApp()
  const [filter, setFilter] = useState<(typeof tabs)[number][0]>('upcoming')
  const [items, setItems] = useState<Booking[]>([])
  const [loading, setLoading] = useState(true)
  const tz = user?.timezone || browserTz()
  const [view, setView] = useViewMode('bookings')
  const [q, setQ] = useState('')
  const [fEvent, setFEvent] = useState('')
  const [fHost, setFHost] = useState('')
  const [fApp, setFApp] = useState('')
  const [fStatus, setFStatus] = useState('')
  const [range, setRange] = useState<DateRange>(emptyRange)
  const [sort, setSort] = useState('')
  const [guestFor, setGuestFor] = useState<number | null>(null)
  const [guestText, setGuestText] = useState('')
  const [guestErr, setGuestErr] = useState('')
  const isAdmin = user?.role === 'admin'
  const presets: RangePreset[] = filter === 'upcoming'
    ? ['all', 'today', 'tomorrow', 'this_week', 'next_7', 'this_month', 'next_month', 'custom']
    : ['all', 'today', 'last_7', 'last_30', 'this_month', 'custom']

  const load = async (f = filter) => {
    setLoading(true)
    try {
      const r = await get<{ bookings: Booking[] }>(`/api/bookings?filter=${f}`)
      setItems(r.bookings)
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { load(filter) }, [filter]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setRange(emptyRange) }, [filter])

  const events = useMemo(() => {
    const m = new Map<number, string>()
    items.forEach((b) => b.event_type_id && b.event_type && m.set(b.event_type_id, b.event_type))
    return [...m].map(([value, label]) => ({ value: String(value), label }))
  }, [items])
  const hosts = useMemo(() => {
    const m = new Map<number, string>()
    items.forEach((b) => b.host_id && b.host_name && m.set(b.host_id, b.host_name))
    return [...m].map(([value, label]) => ({ value: String(value), label }))
  }, [items])
  const apps = useMemo(() => Array.from(new Set(items.map((b) => b.meeting_provider))).map((v) => ({ value: v, label: locationLabels[v] ?? v })), [items])

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const list = items.filter((b) => {
      if (needle && !`${b.invitee_name} ${b.invitee_email} ${b.invitee_phone ?? ''} ${b.invitee_company ?? ''} ${b.event_type ?? ''} ${(b.guests ?? []).join(' ')}`.toLowerCase().includes(needle)) return false
      if (fEvent && String(b.event_type_id) !== fEvent) return false
      if (fHost && String(b.host_id) !== fHost) return false
      if (fApp && b.meeting_provider !== fApp) return false
      if (fStatus === 'rescheduled' && !b.reschedule_count) return false
      if (fStatus === 'guests' && !(b.guests?.length)) return false
      if (fStatus === 'no_show' && b.status !== 'no_show') return false
      if (!inRange(b.starts_at, range, tz)) return false
      return true
    })
    if (sort === 'name') return [...list].sort((a, b) => a.invitee_name.localeCompare(b.invitee_name))
    const desc = sort === 'latest' || (!sort && filter !== 'upcoming')
    const asc = sort === 'oldest'
    return [...list].sort((a, b) => (desc && !asc ? -1 : 1) * (new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime()))
  }, [items, q, fEvent, fHost, fApp, fStatus, range, sort, filter, tz])

  const activeCount = [fEvent, fHost, fApp, fStatus, sort].filter(Boolean).length + (range.preset !== 'all' ? 1 : 0)
  const clearFilters = () => { setFEvent(''); setFHost(''); setFApp(''); setFStatus(''); setSort(''); setRange(emptyRange) }

  const addGuest = async (b: Booking) => {
    const email = guestText.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { setGuestErr('Enter a valid email'); return }
    try {
      await post(`/api/bookings/${b.id}/guests`, { email })
      setGuestFor(null); setGuestText(''); setGuestErr('')
      await load()
    } catch (e: any) { setGuestErr(e.message) }
  }
  const removeGuest = async (b: Booking, email: string) => {
    if (!confirm(`Remove ${email} from this meeting?`)) return
    await api('DELETE', `/api/bookings/${b.id}/guests`, { email })
    await load()
  }

  const noShow = async (b: Booking) => {
    if (!confirm(`Mark ${b.invitee_name} as a no-show? Active no-show emails will be sent.`)) return
    try {
      await post(`/api/bookings/${b.id}/no-show`)
      await load()
    } catch (e: any) {
      alert(e.message)
    }
  }

  const cancel = async (b: Booking) => {
    if (!confirm(`Cancel the meeting with ${b.invitee_name}? They will be notified by email.`)) return
    await post(`/api/bookings/${b.id}/cancel`)
    await load()
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Bookings</h1>
        <p className="text-sm text-ink-soft">Times shown in {tz}{user?.role === 'admin' ? ' · you see every team member\'s bookings' : ''}.</p>
      </div>

      <div className="flex w-full rounded-xl bg-slate-100 p-1 text-sm font-semibold sm:w-fit [&>button]:flex-1 sm:[&>button]:flex-none">
        {tabs.map(([k, t]) => (
          <button key={k} onClick={() => setFilter(k)} className={`rounded-lg px-4 py-1.5 ${filter === k ? 'bg-brand-600 text-white shadow-brand' : 'text-ink-soft'}`}>{t}</button>
        ))}
      </div>

      {!loading && items.length > 0 && (
        <FilterBar
          search={<SearchBox value={q} onChange={setQ} placeholder="Search name, email or event..." />}
          right={<ViewToggle value={view} onChange={setView} />}
          activeCount={activeCount} onClear={clearFilters} shown={filtered.length} total={items.length} noun="booking"
        >
          <DateRangeFilter value={range} onChange={setRange} presets={presets} />
          <FilterSelect icon={<CalendarRange size={15} />} label="Event" value={fEvent} onChange={setFEvent} options={events} />
          {isAdmin && <FilterSelect icon={<User size={15} />} label="Person" value={fHost} onChange={setFHost} options={hosts} />}
          <FilterSelect icon={<Video size={15} />} label="Meeting app" value={fApp} onChange={setFApp} options={apps} />
          <FilterSelect icon={<CalendarDays size={15} />} label="Show" value={fStatus} onChange={setFStatus} options={[{ value: 'guests', label: 'With guests' }, { value: 'rescheduled', label: 'Rescheduled' }, { value: 'no_show', label: 'No-shows' }]} />
          <FilterSelect label="Sort" value={sort} onChange={setSort} allLabel={filter === 'upcoming' ? 'Soonest first' : 'Latest first'} options={[{ value: filter === 'upcoming' ? 'latest' : 'oldest', label: filter === 'upcoming' ? 'Latest first' : 'Oldest first' }, { value: 'name', label: 'Name A–Z' }]} />
        </FilterBar>
      )}

      {loading && <div className="skeleton h-24" />}
      {!loading && items.length === 0 && <div className="card p-10 text-center text-sm text-ink-soft">No {filter} bookings.</div>}
      {!loading && items.length > 0 && filtered.length === 0 && <div className="card p-10 text-center"><p className="font-bold">No bookings match these filters</p><button className="btn-ghost mt-3" onClick={() => { setQ(''); clearFilters() }}>Clear filters</button></div>}

      {view === 'grid' ? (
      <div className="stagger grid gap-5 lg:grid-cols-2">
        {filtered.map((b) => {
          const d = new Date(b.starts_at)
          const color = b.event_color ?? '#DC2626'
          return (
            <article key={b.id} className="lift group relative flex flex-col overflow-hidden rounded-3xl border border-white/70 bg-white shadow-card">
              <div className="h-1.5" style={{ background: `linear-gradient(90deg, ${color}, ${color}99)` }} />
              <div className="flex flex-1 flex-col gap-4 p-5">
                <div className="flex items-start gap-4">
                  {/* date tile */}
                  <div className="grid w-16 shrink-0 place-items-center rounded-2xl py-2 text-center" style={{ background: `${color}14`, color }}>
                    <span className="text-[11px] font-extrabold uppercase tracking-wide">{d.toLocaleDateString('en-US', { month: 'short', timeZone: tz })}</span>
                    <span className="text-2xl font-extrabold leading-none">{d.toLocaleDateString('en-US', { day: 'numeric', timeZone: tz })}</span>
                    <span className="text-[11px] font-semibold opacity-80">{d.toLocaleDateString('en-US', { weekday: 'short', timeZone: tz })}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-extrabold tabular">{timeLabel(b.starts_at, tz)} – {timeLabel(b.ends_at, tz)}</p>
                    <p className="truncate text-sm font-semibold">{b.invitee_name}</p>
                    <p className="truncate text-xs text-ink-soft">{[b.invitee_email, b.invitee_phone, b.invitee_company].filter(Boolean).join(' · ')}</p>
                  </div>
                  {b.status === 'no_show' && <span className="chip bg-brand-50 text-brand-700">No-show</span>}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="chip bg-slate-100 text-ink-soft">{b.event_type}</span>
                  {b.reschedule_count > 0 && <span className="chip bg-slate-100 text-ink-soft">Rescheduled</span>}
                  {isAdmin && b.host_name && <span className="chip bg-slate-100 text-ink-soft">Host: {b.host_name}</span>}
                </div>

                {(b.guests?.length || b.status === 'confirmed') && filter !== 'cancelled' && (
                  <div className="rounded-xl bg-slate-50 px-3 py-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Users size={14} className="text-ink-mute" />
                      {(b.guests ?? []).map((g) => (
                        <span key={g} className="inline-flex max-w-full items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold shadow-sm ring-1 ring-slate-200">
                          <span className="truncate">{g}</span>
                          {b.status === 'confirmed' && filter === 'upcoming' && <button onClick={() => removeGuest(b, g)} aria-label={`Remove ${g}`} className="rounded-full p-0.5 text-ink-mute hover:bg-brand-50 hover:text-brand-700"><X size={11} /></button>}
                        </span>
                      ))}
                      {!(b.guests?.length) && <span className="text-xs text-ink-mute">No guests</span>}
                      {b.status === 'confirmed' && filter === 'upcoming' && guestFor !== b.id && (
                        <button onClick={() => { setGuestFor(b.id); setGuestText(''); setGuestErr('') }} className="inline-flex items-center gap-1 rounded-full border border-brand-200 px-2.5 py-1 text-xs font-bold text-brand-600 hover:bg-brand-50"><UserPlus size={12} /> Add guest</button>
                      )}
                    </div>
                    {guestFor === b.id && (
                      <div className="mt-2">
                        <div className="flex gap-2">
                          <input autoFocus type="email" value={guestText} onChange={(e) => { setGuestText(e.target.value); setGuestErr('') }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addGuest(b) } }} placeholder="guest@email.com" className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-brand-400" />
                          <button onClick={() => addGuest(b)} className="btn-primary !px-3 !py-1.5 text-sm"><Plus size={14} /> Add</button>
                          <button onClick={() => setGuestFor(null)} className="btn-ghost !px-2.5 !py-1.5" aria-label="Cancel"><X size={14} /></button>
                        </div>
                        {guestErr && <p className="mt-1 text-xs font-semibold text-brand-700">{guestErr}</p>}
                        <p className="mt-1 text-[11px] text-ink-mute">Guests get the meeting details by email. They can view it but not change or reschedule.</p>
                      </div>
                    )}
                  </div>
                )}

                {b.notes && <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-ink-soft">“{b.notes}”</p>}
                {b.answers?.length > 0 && (
                  <ul className="space-y-0.5 rounded-xl bg-slate-50 px-3 py-2 text-xs text-ink-soft">
                    {b.answers.map((a) => <li key={a.id}><span className="font-semibold text-ink">{a.label}:</span> {Array.isArray(a.value) ? a.value.join(', ') : a.value}</li>)}
                  </ul>
                )}
                {b.meeting_error && (
                  <p className="flex items-start gap-1.5 rounded-xl bg-brand-50 px-3 py-2 text-xs font-semibold text-brand-700"><AlertTriangle size={14} className="mt-0.5 shrink-0" /> {b.meeting_error}</p>
                )}

                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                  <span className="flex min-w-0 items-center gap-2 text-sm font-semibold"><ProviderIcon provider={b.meeting_provider} size={18} /> <span className="truncate">{locationLabels[b.meeting_provider] ?? b.meeting_provider}</span></span>
                  <div className="flex items-center gap-2">
                    {b.meeting_url && /^https?:\/\//.test(b.meeting_url)
                      ? <a href={b.meeting_url} target="_blank" rel="noreferrer" className="btn-primary !px-3.5 !py-2 text-sm">Join <ExternalLink size={14} /></a>
                      : b.meeting_url && <span className="text-xs text-ink-soft">{b.meeting_url}</span>}
                    {b.status === 'confirmed' && filter === 'past' && (
                      <button className="btn-ghost !px-3 !py-2" onClick={() => noShow(b)}><UserX size={15} /> No-show</button>
                    )}
                    {b.status === 'confirmed' && filter === 'upcoming' && (
                      <button className="btn-ghost !px-3 !py-2" onClick={() => cancel(b)}><X size={15} /> Cancel</button>
                    )}
                  </div>
                </div>
              </div>
            </article>
          )
        })}
      </div>
      ) : (
      <div className="card divide-y divide-slate-100 overflow-hidden !p-0">
        {filtered.map((b) => (
            <div key={b.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4 transition hover:bg-slate-50/70">
              <div className="grid w-14 shrink-0 place-items-center rounded-xl py-1.5 text-center" style={{ background: `${b.event_color ?? '#DC2626'}14`, color: b.event_color ?? '#DC2626' }}>
                <span className="text-[10px] font-extrabold uppercase">{new Date(b.starts_at).toLocaleDateString('en-US', { month: 'short', timeZone: tz })}</span>
                <span className="text-xl font-extrabold leading-none">{new Date(b.starts_at).toLocaleDateString('en-US', { day: 'numeric', timeZone: tz })}</span>
              </div>
              <div className="min-w-0 flex-1 basis-52">
                <p className="text-sm font-extrabold tabular">{new Date(b.starts_at).toLocaleDateString('en-US', { weekday: 'short', timeZone: tz })} · {timeLabel(b.starts_at, tz)} – {timeLabel(b.ends_at, tz)}</p>
                <p className="truncate text-sm font-semibold">{b.invitee_name} <span className="font-normal text-ink-soft">· {b.invitee_email}</span></p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-ink-soft">
                  <span>{b.event_type}</span>
                  {isAdmin && b.host_name && <span className="inline-flex items-center gap-1"><User size={11} /> {b.host_name}</span>}
                  {!!b.guests?.length && <span className="inline-flex items-center gap-1"><Users size={11} /> {b.guests.length} guest{b.guests.length > 1 ? 's' : ''}</span>}
                  {b.reschedule_count > 0 && <span>Rescheduled</span>}
                  {b.status === 'no_show' && <span className="font-bold text-brand-700">No-show</span>}
                </p>
              </div>
              <span className="flex items-center gap-2 text-sm font-semibold"><ProviderIcon provider={b.meeting_provider} size={18} /><span className="hidden sm:inline">{locationLabels[b.meeting_provider] ?? b.meeting_provider}</span></span>
              <div className="flex items-center gap-2">
                {b.meeting_url && /^https?:\/\//.test(b.meeting_url) && <a href={b.meeting_url} target="_blank" rel="noreferrer" className="btn-primary !px-3.5 !py-2 text-sm">Join <ExternalLink size={14} /></a>}
                {b.status === 'confirmed' && filter === 'past' && <button className="btn-ghost !px-3 !py-2" onClick={() => noShow(b)}><UserX size={15} /> No-show</button>}
                {b.status === 'confirmed' && filter === 'upcoming' && <button className="btn-ghost !px-3 !py-2" onClick={() => cancel(b)}><X size={15} /> Cancel</button>}
              </div>
            </div>
        ))}
      </div>
      )}
    </div>
  )
}
