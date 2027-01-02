import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Loader2, Plus } from 'lucide-react'
import ScheduleModal from '../components/ScheduleModal'
import MiniCalendar from '../components/MiniCalendar'
import MobileCalendar from '../components/MobileCalendar'
import MeetingModal from '../components/MeetingModal'
import ProviderIcon from '../components/ProviderIcon'
import { useApp } from '../context/AppContext'
import { get } from '../lib/api'
import { cellKey, dateKey, hourFraction, initials, timeLabel } from '../lib/format'

type Ev = { id: number; host_id: number; host_name: string | null; title: string; invitee_name: string; event: string | null; color: string; provider: string; status: string; starts_at: string; ends_at: string }
type Host = { id: number; name: string; job_title: string | null }
type View = 'Day' | 'Week' | 'Month'

const START = 7
const END = 20
const HOUR_PX = 60
const hours = Array.from({ length: END - START }, (_, i) => START + i)
const fmtHour = (h: number) => `${((h + 11) % 12) + 1} ${h < 12 ? 'AM' : 'PM'}`
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const startOfWeek = (d: Date) => addDays(d, -d.getDay())
function useIsPhone() {
  const q = '(max-width: 767px)'
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches)
  useEffect(() => { const mq = window.matchMedia(q); const f = () => setM(mq.matches); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f) }, [])
  return m
}
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export default function CalendarPage() {
  const { user } = useApp()
  const tz = user?.timezone || 'UTC'
  const phone = useIsPhone()
  const [pickedView, setView] = useState<View>('Day')
  const view: View = phone ? 'Month' : pickedView // phones load the whole month so day dots are available
  const [date, setDate] = useState(() => new Date())
  const [events, setEvents] = useState<Ev[]>([])
  const [hosts, setHosts] = useState<Host[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [scheduling, setScheduling] = useState(false)
  const [openId, setOpenId] = useState<number | null>(null)
  const [reload, setReload] = useState(0)
  const [nowTick, setNowTick] = useState(() => new Date())

  useEffect(() => { const t = setInterval(() => setNowTick(new Date()), 60000); return () => clearInterval(t) }, [])

  // The visible range (calendar cells) → fetch window padded by a day on each side for timezone differences.
  const range = useMemo(() => {
    let a: Date, b: Date
    if (view === 'Day') { a = date; b = addDays(date, 1) }
    else if (view === 'Week') { a = startOfWeek(date); b = addDays(a, 7) }
    else { a = startOfWeek(new Date(date.getFullYear(), date.getMonth(), 1)); b = addDays(a, 42) }
    return { a, b }
  }, [view, date])

  useEffect(() => {
    setLoading(true)
    const from = addDays(range.a, -1).toISOString()
    const to = addDays(range.b, 1).toISOString()
    get<{ events: Ev[]; hosts: Host[] }>(`/api/calendar?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`)
      .then((r) => { setEvents(r.events); setHosts(r.hosts); setError('') })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [range, reload])

  const byDay = useMemo(() => {
    const m: Record<string, Ev[]> = {}
    events.forEach((e) => { (m[dateKey(e.starts_at, tz)] ??= []).push(e) })
    return m
  }, [events, tz])

  const todayKey = dateKey(nowTick, tz)
  const nowHour = hourFraction(nowTick, tz)

  const step = (dir: number) => setDate(view === 'Day' ? addDays(date, dir) : view === 'Week' ? addDays(date, 7 * dir) : new Date(date.getFullYear(), date.getMonth() + dir, 1))

  const title = view === 'Month'
    ? date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    : view === 'Week'
      ? `${startOfWeek(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${addDays(startOfWeek(date), 6).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
      : date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })

  const block = (e: Ev) => {
    const s = hourFraction(e.starts_at, tz)
    const dur = Math.max(0.4, (new Date(e.ends_at).getTime() - new Date(e.starts_at).getTime()) / 3600000)
    const top = (Math.max(s, START) - START) * HOUR_PX + 2
    return { top, height: Math.max(26, dur * HOUR_PX - 4), outside: s >= END || s + dur <= START }
  }

  const EventBlock = ({ e, showHost }: { e: Ev; showHost?: boolean }) => {
    const b = block(e)
    if (b.outside) return null
    return (
      <button type="button" onClick={() => setOpenId(e.id)} className={`absolute inset-x-1 overflow-hidden rounded-lg border-l-4 bg-white p-1.5 text-left shadow-card transition hover:z-20 hover:shadow-lg hover:ring-2 hover:ring-brand-200 ${e.status === 'no_show' ? 'opacity-60' : ''}`}
        style={{ top: b.top, height: b.height, borderColor: e.color }} title={`${e.title}\n${timeLabel(e.starts_at, tz)} – ${timeLabel(e.ends_at, tz)}${showHost && e.host_name ? `\nHost: ${e.host_name}` : ''}`}>
        <p className="flex items-center gap-1 truncate text-xs font-bold"><ProviderIcon provider={e.provider} size={12} /> <span className="truncate">{e.title}</span></p>
        <p className="text-[11px] text-ink-soft tabular">{timeLabel(e.starts_at, tz)} – {timeLabel(e.ends_at, tz)}</p>
      </button>
    )
  }

  const timeColumn = (
    <div>
      {hours.map((h) => <div key={h} className="pr-2 pt-1 text-right text-xs text-ink-mute tabular" style={{ height: HOUR_PX }}>{fmtHour(h)}</div>)}
    </div>
  )
  const gridLines = hours.map((h) => <div key={h} className="border-b border-slate-100/80" style={{ height: HOUR_PX }} />)
  const nowLine = (
    <div className="pointer-events-none absolute inset-x-0 z-10 flex items-center" style={{ top: (Math.min(Math.max(nowHour, START), END) - START) * HOUR_PX }}>
      <span className="h-2.5 w-2.5 rounded-full bg-brand-600" /><span className="h-px flex-1 bg-brand-600" />
    </div>
  )

  // Monthly sidebar numbers come from what is loaded for the visible month.
  const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
  const monthEvents = events.filter((e) => dateKey(e.starts_at, tz).startsWith(monthKey))
  const busiest = Object.entries(byDay).filter(([k]) => k.startsWith(monthKey)).sort((a, b) => b[1].length - a[1].length)[0]

  const dayCols = hosts.length ? hosts : [{ id: 0, name: user?.name ?? '', job_title: null }]

  if (phone) {
    return (
      <>
        <MobileCalendar date={date} setDate={setDate} byDay={byDay} tz={tz} todayKey={todayKey} now={nowTick} loading={loading} error={error} multiHost={hosts.length > 1} onAdd={() => setScheduling(true)} onOpen={setOpenId} />
        {openId !== null && <MeetingModal id={openId} tz={tz} onClose={() => setOpenId(null)} onChanged={() => setReload((n) => n + 1)} />}
        {scheduling && <ScheduleModal initialDate={date} onClose={() => setScheduling(false)} onCreated={() => { setScheduling(false); setReload((n) => n + 1) }} />}
      </>
    )
  }

  return (
    <div className="mx-auto grid max-w-[1400px] gap-5 xl:grid-cols-[1fr_320px]">
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
          <div>
            <h1 className="text-xl font-extrabold">Calendar</h1>
            <p className="text-sm text-ink-soft">{title}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1">
              <button className="btn-ghost !px-2.5" onClick={() => step(-1)} aria-label="Previous"><ChevronLeft size={16} /></button>
              <button className="btn-ghost" onClick={() => setDate(new Date())}>Today</button>
              <button className="btn-ghost !px-2.5" onClick={() => step(1)} aria-label="Next"><ChevronRight size={16} /></button>
            </div>
            <div className="flex rounded-xl bg-slate-100 p-1 text-sm font-semibold">
              {(['Day', 'Week', 'Month'] as const).map((v) => (
                <button key={v} onClick={() => setView(v)} className={`rounded-lg px-3 py-1 ${view === v ? 'bg-brand-600 text-white shadow-brand' : 'text-ink-soft'}`}>{v}</button>
              ))}
            </div>
            <button className="btn-primary" onClick={() => setScheduling(true)}><Plus size={16} /> Add New</button>
          </div>
        </div>

        {error && <p className="p-5 text-sm text-brand-700">{error}</p>}
        {loading && <div className="flex justify-center p-3 text-ink-soft"><Loader2 className="animate-spin" size={18} /></div>}

        {view === 'Day' && (
          <div className="overflow-x-auto">
            <div style={{ minWidth: 120 + dayCols.length * 180 }}>
              <div className="grid border-b border-slate-100" style={{ gridTemplateColumns: `64px repeat(${dayCols.length}, 1fr)` }}>
                <div />
                {dayCols.map((m) => (
                  <div key={m.id} className="flex items-center gap-2 border-l border-slate-100 p-3">
                    <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">{initials(m.name)}</div>
                    <div className="min-w-0 leading-tight">
                      <p className="truncate text-sm font-bold">{m.name}</p>
                      <p className="truncate text-xs text-ink-soft">{m.job_title ?? ''}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="relative grid" style={{ gridTemplateColumns: `64px repeat(${dayCols.length}, 1fr)`, height: hours.length * HOUR_PX }}>
                {timeColumn}
                {dayCols.map((m) => (
                  <div key={m.id} className="relative border-l border-slate-100">
                    {gridLines}
                    {(byDay[cellKey(date)] ?? []).filter((e) => hosts.length === 0 || e.host_id === m.id).map((e) => <EventBlock key={e.id} e={e} />)}
                    {cellKey(date) === todayKey && nowLine}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {view === 'Week' && (
          <div className="overflow-x-auto">
            <div className="min-w-[860px]">
              <div className="grid border-b border-slate-100" style={{ gridTemplateColumns: '64px repeat(7, 1fr)' }}>
                <div />
                {Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(date), i)).map((d) => (
                  <button key={d.toISOString()} onClick={() => { setDate(d); setView('Day') }} className="border-l border-slate-100 p-3 text-left hover:bg-slate-50">
                    <p className="text-xs font-semibold text-ink-soft">{DOW[d.getDay()]}</p>
                    <p className={`text-lg font-extrabold ${cellKey(d) === todayKey ? 'text-brand-600' : ''}`}>{d.getDate()}</p>
                  </button>
                ))}
              </div>
              <div className="relative grid" style={{ gridTemplateColumns: '64px repeat(7, 1fr)', height: hours.length * HOUR_PX }}>
                {timeColumn}
                {Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(date), i)).map((d) => (
                  <div key={d.toISOString()} className="relative border-l border-slate-100">
                    {gridLines}
                    {(byDay[cellKey(d)] ?? []).map((e) => <EventBlock key={e.id} e={e} showHost />)}
                    {cellKey(d) === todayKey && nowLine}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {view === 'Month' && (
          <div className="overflow-x-auto">
            <div className="min-w-[700px]">
              <div className="grid grid-cols-7 border-b border-slate-100 text-center text-xs font-semibold text-ink-soft">
                {DOW.map((d) => <div key={d} className="p-2">{d}</div>)}
              </div>
              <div className="grid grid-cols-7">
                {Array.from({ length: 42 }, (_, i) => addDays(range.a, i)).map((d) => {
                  const list = byDay[cellKey(d)] ?? []
                  const inMonth = d.getMonth() === date.getMonth()
                  return (
                    <div key={d.toISOString()} role="button" tabIndex={0} onClick={() => { setDate(d); setView('Day') }} onKeyDown={(k) => { if (k.key === 'Enter') { setDate(d); setView('Day') } }}
                      className={`min-h-[104px] cursor-pointer border-b border-l border-slate-100 p-1.5 text-left align-top hover:bg-slate-50 ${inMonth ? '' : 'bg-slate-50/60 text-ink-mute'}`}>
                      <span className={`mb-1 inline-grid h-6 w-6 place-items-center rounded-full text-xs font-bold ${cellKey(d) === todayKey ? 'bg-brand-600 text-white' : ''}`}>{d.getDate()}</span>
                      <div className="space-y-1">
                        {list.slice(0, 3).map((e) => (
                          <button type="button" key={e.id} onClick={(ev) => { ev.stopPropagation(); setOpenId(e.id) }} className="block w-full truncate rounded border-l-2 bg-white px-1 py-0.5 text-left text-[11px] font-semibold shadow-sm hover:bg-brand-50" style={{ borderColor: e.color }}>
                            {timeLabel(e.starts_at, tz).replace(' ', '').toLowerCase()} {e.invitee_name}
                          </button>
                        ))}
                        {list.length > 3 && <p className="text-[11px] font-semibold text-brand-600">+{list.length - 3} more</p>}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}
      </section>

      <aside className="card h-fit p-5">
        <h2 className="mb-3 text-lg font-bold">Jump to date</h2>
        <MiniCalendar value={date} onChange={(d) => setDate(d)} initialMonth={date} />
        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 text-center">
          <div><p className="text-xs text-ink-mute">This month</p><p className="text-lg font-extrabold">{monthEvents.length}</p></div>
          <div><p className="text-xs text-ink-mute">No-shows</p><p className="text-lg font-extrabold">{monthEvents.filter((e) => e.status === 'no_show').length}</p></div>
          <div><p className="text-xs text-ink-mute">Busiest day</p><p className="text-lg font-extrabold">{busiest ? Number(busiest[0].slice(8)) : '–'}</p></div>
        </div>
        {view === 'Month' && <p className="mt-3 text-xs text-ink-mute">Month numbers use the bookings loaded for the visible grid.</p>}
      </aside>
      {scheduling && <ScheduleModal initialDate={date} onClose={() => setScheduling(false)} onCreated={() => { setScheduling(false); setReload((n) => n + 1) }} />}
      {openId !== null && <MeetingModal id={openId} tz={tz} onClose={() => setOpenId(null)} onChanged={() => setReload((n) => n + 1)} />}
    </div>
  )
}
