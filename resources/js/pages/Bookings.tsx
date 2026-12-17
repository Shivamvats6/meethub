import { useEffect, useState } from 'react'
import ProviderIcon from '../components/ProviderIcon'
import { AlertTriangle, ExternalLink, UserX, X } from 'lucide-react'
import { get, post } from '../lib/api'
import { browserTz, locationLabels, longDate, timeLabel } from '../lib/format'
import { useApp } from '../context/AppContext'

type Booking = {
  id: number
  invitee_name: string
  invitee_email: string
  notes: string | null
  starts_at: string
  ends_at: string
  status: string
  meeting_provider: string
  meeting_url: string | null
  meeting_error: string | null
  event_type: string | null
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

      {loading && <div className="skeleton h-24" />}
      {!loading && items.length === 0 && <div className="card p-10 text-center text-sm text-ink-soft">No {filter} bookings.</div>}

      <div className="stagger grid gap-5 lg:grid-cols-2">
        {items.map((b) => {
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
                    <p className="truncate text-xs text-ink-soft">{b.invitee_email}</p>
                  </div>
                  {b.status === 'no_show' && <span className="chip bg-brand-50 text-brand-700">No-show</span>}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="chip bg-slate-100 text-ink-soft">{b.event_type}</span>
                  {b.reschedule_count > 0 && <span className="chip bg-slate-100 text-ink-soft">Rescheduled</span>}
                  {user?.role === 'admin' && b.host_name && <span className="chip bg-slate-100 text-ink-soft">Host: {b.host_name}</span>}
                </div>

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
    </div>
  )
}
