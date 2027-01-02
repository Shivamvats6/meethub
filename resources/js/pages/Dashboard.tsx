import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, CalendarCheck, CalendarDays, Loader2, PencilLine, Percent, Plus,
  UserPlus, Users, XCircle, FileSignature, FileText,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { get } from '../lib/api'
import { cellKey, dateKey, initials, longDate, shortDate, timeAgo, timeLabel } from '../lib/format'
import { providers } from '../lib/data'
import ProviderIcon from '../components/ProviderIcon'
import MiniCalendar from '../components/MiniCalendar'
import MeetingModal from '../components/MeetingModal'
import ScheduleModal from '../components/ScheduleModal'

type Stat = { label: string; value: string; delta: number | null; good_when: 'up' | 'down'; spark: number[] }
type Data = {
  range: string
  range_label: string
  stats: Stat[]
  chart: { label: string; sub: string; n: number }[]
  chart_total: number
  chart_prev_total: number
  today: { id: number; starts_at: string; ends_at: string; invitee_name: string; event: string | null; duration: number | null; provider: string; host: string | null }[]
  activity: { title: string; sub: string; at: string; kind: string }[]
  connected: string[]
}

const statIcons = [CalendarCheck, Users, XCircle, Percent]
const activityIcons: Record<string, typeof CalendarCheck> = {
  booking: CalendarCheck, resched: PencilLine, cancel: XCircle, lead: UserPlus, contract: FileSignature, invoice: FileText,
}
const integrationTiles = [
  { key: 'google_calendar', match: ['google'] },
  { key: 'google_meet', match: ['google'] },
  { key: 'zoom', match: ['zoom'] },
  { key: 'teams', match: ['microsoft'] },
  { key: 'outlook', match: ['microsoft'] },
  { key: 'webex', match: ['webex'] },
]

function StatCard({ s, i }: { s: Stat; i: number }) {
  const Icon = statIcons[i] ?? CalendarCheck
  const data = s.spark.map((v, k) => ({ k, v }))
  const up = (s.delta ?? 0) >= 0
  const good = s.delta === null || s.delta === 0 ? true : (s.good_when === 'up') === up
  return (
    <div className="card flex flex-col items-start gap-2.5 p-4 sm:flex-row sm:items-center sm:gap-4 sm:p-5">
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 sm:h-14 sm:w-14 sm:rounded-2xl">
        <Icon size={22} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold text-ink-soft sm:text-sm">{s.label}</p>
        <p className="text-2xl font-extrabold tabular sm:text-3xl">{s.value}</p>
        <p className={`flex items-center gap-1 text-xs font-semibold ${good ? 'text-emerald-600' : 'text-brand-600'}`}>
          {s.delta === null ? <span>–</span> : <>{up ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}{up ? '+' : ''}{s.delta}%</>}
          <span className="whitespace-nowrap font-medium text-ink-mute"><span className="hidden sm:inline">vs. previous 7d</span><span className="sm:hidden">vs prev</span></span>
        </p>
      </div>
      <div className="hidden h-12 w-20 min-[1800px]:block">
        <ResponsiveContainer>
          <AreaChart data={data}>
            <defs>
              <linearGradient id={`sp${i}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#DC2626" stopOpacity={0.25} />
                <stop offset="100%" stopColor="#DC2626" stopOpacity={0} />
              </linearGradient>
            </defs>
            <Area type="monotone" dataKey="v" stroke="#DC2626" strokeWidth={2} fill={`url(#sp${i})`} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

type CalEv = { id: number; host_name: string | null; invitee_name: string; event: string | null; color: string; provider: string; starts_at: string; ends_at: string }

function ChartTip({ active, payload }: any) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  return (
    <div className="rounded-xl bg-slate-900 px-3 py-2 text-white shadow-xl">
      <p className="text-xs font-semibold text-slate-300">{p.sub}</p>
      <p className="text-base font-extrabold">{p.n} <span className="text-xs font-medium text-slate-300">booking{p.n === 1 ? '' : 's'}</span></p>
    </div>
  )
}

const greeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

export default function Dashboard() {
  const { user } = useApp()
  const tz = user?.timezone || 'UTC'
  const [range, setRange] = useState<'week' | 'month' | 'year'>('week')
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [hover, setHover] = useState<number | null>(null)
  const [selected, setSelected] = useState(() => new Date())
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const [monthEvents, setMonthEvents] = useState<CalEv[]>([])
  const [scheduling, setScheduling] = useState(false)
  const [openId, setOpenId] = useState<number | null>(null)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    get<Data>(`/api/dashboard?range=${range}`).then(setData).catch((e) => setError(e.message))
  }, [range, reload])

  useEffect(() => {
    const from = new Date(month.getFullYear(), month.getMonth(), 0).toISOString()
    const to = new Date(month.getFullYear(), month.getMonth() + 1, 2).toISOString()
    get<{ events: CalEv[] }>(`/api/calendar?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`).then((r) => setMonthEvents(r.events)).catch(() => {})
  }, [month, reload])

  const marks = useMemo(() => {
    const m: Record<string, number> = {}
    monthEvents.forEach((e) => { const k = dateKey(e.starts_at, tz); m[k] = (m[k] ?? 0) + 1 })
    return m
  }, [monthEvents, tz])
  const dayEvents = monthEvents.filter((e) => dateKey(e.starts_at, tz) === cellKey(selected))

  if (error) return <div className="card p-6 text-sm text-brand-700">{error}</div>
  if (!data) return <div className="grid place-items-center p-20 text-ink-soft"><Loader2 className="animate-spin" /></div>

  const peak = Math.max(0, ...data.chart.map((d) => d.n))
  const best = data.chart.find((d) => d.n === peak)
  const avg = data.chart.length ? (data.chart_total / data.chart.length).toFixed(1) : '0'
  const delta = data.chart_prev_total > 0 ? Math.round(((data.chart_total - data.chart_prev_total) / data.chart_prev_total) * 100) : null
  const now = new Date()

  return (
    <div className="mx-auto max-w-[1400px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{greeting()}, {user?.name.split(' ')[0]} 👋</h1>
          <p className="text-sm text-ink-soft">Here's what's happening with your scheduling.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="btn-ghost hidden cursor-default sm:inline-flex"><CalendarDays size={16} /> {data.range_label}</div>
          <Link to="/event-types" className="btn-primary"><Plus size={16} /> Create Event Type</Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {data.stats.map((s, i) => <StatCard key={s.label} s={s} i={i} />)}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <section className="card relative flex flex-col overflow-hidden p-6">
          <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-brand-100/60 blur-3xl" />
          <div className="relative mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold">Booking Overview</h2>
              <p className="text-sm text-ink-soft">Meetings booked {range === 'year' ? 'per month' : 'per day'} · {data.range_label}</p>
            </div>
            <div className="flex rounded-xl bg-slate-100 p-1 text-sm font-semibold">
              {(['week', 'month', 'year'] as const).map((r) => (
                <button key={r} onClick={() => setRange(r)}
                  className={`rounded-lg px-3.5 py-1 capitalize transition ${range === r ? 'bg-white text-brand-700 shadow-card' : 'text-ink-soft hover:text-ink'}`}>
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="relative mb-4 flex flex-wrap items-end gap-x-8 gap-y-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-mute">Total bookings</p>
              <div className="flex items-baseline gap-2.5">
                <span className="text-4xl font-extrabold tabular tracking-tight">{data.chart_total}</span>
                {delta !== null && (
                  <span className={`chip ${delta >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-brand-50 text-brand-700'}`}>
                    {delta >= 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{delta >= 0 ? '+' : ''}{delta}%
                  </span>
                )}
              </div>
              <p className="text-xs text-ink-mute">vs {data.chart_prev_total} in the previous {range}</p>
            </div>
            <div className="h-10 w-px bg-slate-200" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-mute">Average / {range === 'year' ? 'month' : 'day'}</p>
              <p className="text-2xl font-extrabold tabular">{avg}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-mute">Busiest</p>
              <p className="text-2xl font-extrabold">{peak > 0 ? best?.sub : '–'}{peak > 0 && <span className="ml-1.5 text-sm font-semibold text-ink-soft">{peak}</span>}</p>
            </div>
          </div>

          <div className="relative min-h-[240px] flex-1">
            {data.chart_total === 0 && (
              <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center">
                <p className="rounded-full bg-white/90 px-4 py-1.5 text-sm font-semibold text-ink-soft shadow-card">No bookings in this period yet</p>
              </div>
            )}
            <ResponsiveContainer>
              <BarChart data={data.chart} margin={{ top: 22, right: 4, left: -26, bottom: 0 }} barCategoryGap={range === 'month' ? '18%' : '28%'} onMouseLeave={() => setHover(null)}>
                <defs>
                  <linearGradient id="barHi" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" style={{ stopColor: 'rgb(var(--brand-500))' }} />
                    <stop offset="100%" style={{ stopColor: 'rgb(var(--brand-700))' }} />
                  </linearGradient>
                  <linearGradient id="barLo" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" style={{ stopColor: 'rgb(var(--brand-200))' }} />
                    <stop offset="100%" style={{ stopColor: 'rgb(var(--brand-100))' }} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} strokeDasharray="4 6" stroke="#E2E8F0" />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748B', fontWeight: 600 }} interval={range === 'month' ? 2 : 0} dy={6} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#94A3B8' }} />
                <Tooltip cursor={{ fill: 'rgba(148,163,184,.10)', radius: 10 }} content={<ChartTip />} />
                <Bar dataKey="n" radius={[10, 10, 4, 4]} maxBarSize={44} minPointSize={3}
                  onMouseEnter={(_: any, i: number) => setHover(i)}
                  label={range === 'month' ? undefined : { position: 'top', fontSize: 12, fontWeight: 800, fill: '#0F172A', formatter: (v: number) => (v > 0 ? v : '') }}>
                  {data.chart.map((d, i) => (
                    <Cell key={i} fill={hover === i || (hover === null && d.n > 0 && d.n === peak) ? 'url(#barHi)' : 'url(#barLo)'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card p-5">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold">Calendar</h2>
              <p className="text-sm text-ink-soft">Click a date to see meetings or schedule one.</p>
            </div>
            <button className="btn-primary !px-3 !py-2 text-xs" onClick={() => setScheduling(true)}><Plus size={14} /> New</button>
          </div>
          <MiniCalendar value={selected} onChange={setSelected} initialMonth={selected} onMonthChange={setMonth} marks={marks} />
          <div className="mt-4 border-t border-slate-100 pt-4">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-bold">{longDate(selected, tz)}</p>
              <span className="text-xs font-semibold text-ink-mute">{dayEvents.length} meeting{dayEvents.length === 1 ? '' : 's'}</span>
            </div>
            {dayEvents.length === 0 ? (
              <button onClick={() => setScheduling(true)} className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-brand-200 bg-brand-50/50 py-4 text-sm font-semibold text-brand-700 transition hover:bg-brand-50">
                <Plus size={16} /> Nothing booked. Schedule a meeting
              </button>
            ) : (
              <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
                {dayEvents.map((e) => (
                  <button type="button" key={e.id} onClick={() => setOpenId(e.id)} className="flex w-full items-center gap-3 rounded-xl border-l-4 bg-white p-2.5 text-left shadow-card transition hover:bg-brand-50/40 hover:shadow-lg" style={{ borderColor: e.color }}>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">{e.event ?? 'Meeting'} · {e.invitee_name}</p>
                      <p className="text-xs text-ink-soft tabular">{timeLabel(e.starts_at, tz)} – {timeLabel(e.ends_at, tz)}{e.host_name && user?.role === 'admin' ? ` · ${e.host_name}` : ''}</p>
                    </div>
                    <ProviderIcon provider={e.provider} size={22} />
                  </button>
                ))}
                <button onClick={() => setScheduling(true)} className="w-full rounded-xl py-2 text-xs font-semibold text-brand-600 hover:bg-brand-50">+ Add another meeting</button>
              </div>
            )}
          </div>
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <section className="card p-5">
          <div className="mb-3 flex items-start justify-between">
            <div>
              <h2 className="text-lg font-bold">Today's Meetings</h2>
              <p className="text-sm text-ink-soft">{shortDate(now, tz)}</p>
            </div>
            <Link to="/calendar" className="flex shrink-0 items-center gap-1 whitespace-nowrap text-sm font-semibold text-brand-600 hover:text-brand-700">
              View Calendar <ArrowRight size={14} />
            </Link>
          </div>
          {data.today.length === 0 && <p className="py-6 text-center text-sm text-ink-soft">Nothing scheduled.</p>}
          <div className="divide-y divide-slate-100">
            {data.today.map((s) => {
              const past = new Date(s.ends_at) < now
              return (
                <button type="button" key={s.id} onClick={() => setOpenId(s.id)} className="flex w-full items-center gap-3 rounded-xl px-1 py-3 text-left transition hover:bg-slate-50">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-100 text-sm font-bold text-brand-700">{initials(s.invitee_name)}</div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-ink-soft tabular">{timeLabel(s.starts_at, tz)} – {timeLabel(s.ends_at, tz)}</p>
                    <p className="truncate text-sm font-bold">{s.event ?? 'Meeting'} with {s.invitee_name}</p>
                    <p className="flex items-center gap-1.5 text-xs text-ink-soft"><ProviderIcon provider={s.provider} size={14} /> {providers[s.provider]?.label ?? s.provider}{s.duration ? ` · ${s.duration} min` : ''}</p>
                  </div>
                  <span className={`chip ${past ? 'bg-slate-100 text-slate-600' : 'bg-brand-50 text-brand-700'}`}>{past ? 'Done' : 'Upcoming'}</span>
                </button>
              )
            })}
          </div>
        </section>

        <section className="card p-5">
          <div className="mb-3 flex items-start justify-between">
            <div>
              <h2 className="text-lg font-bold">Recent Activity</h2>
              <p className="text-sm text-ink-soft">Latest updates from your scheduling.</p>
            </div>
            <Link to="/bookings" className="flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700">View All <ArrowRight size={14} /></Link>
          </div>
          {data.activity.length === 0 && <p className="py-6 text-center text-sm text-ink-soft">No activity yet.</p>}
          <div className="divide-y divide-slate-100">
            {data.activity.map((a, i) => {
              const Icon = activityIcons[a.kind] ?? CalendarCheck
              return (
                <div key={i} className="flex items-start gap-3 py-3">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600"><Icon size={18} /></div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold">{a.title}</p>
                    <p className="truncate text-xs text-ink-soft">{a.sub}</p>
                  </div>
                  <span className="shrink-0 text-xs text-ink-mute">{timeAgo(a.at)}</span>
                </div>
              )
            })}
          </div>
        </section>

        <section className="card p-5 lg:col-span-2 xl:col-span-1">
          <div className="mb-3 flex items-start justify-between">
            <div>
              <h2 className="text-lg font-bold">Integrations</h2>
              <p className="text-sm text-ink-soft">Connect your favorite tools.</p>
            </div>
            <Link to="/integrations" className="flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700">Manage <ArrowRight size={14} /></Link>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {integrationTiles.map((it) => {
              const on = it.match.some((m) => data.connected.includes(m))
              return (
                <div key={it.key} className={`flex flex-col items-center gap-2 rounded-xl border bg-white px-2 py-4 text-center shadow-card ${on ? 'border-emerald-200' : 'border-slate-100 opacity-70'}`}>
                  <ProviderIcon provider={it.key} size={40} />
                  <span className="text-xs font-semibold leading-tight">{providers[it.key].label}</span>
                  <span className={`text-[10px] font-bold uppercase ${on ? 'text-emerald-600' : 'text-ink-mute'}`}>{on ? 'Connected' : 'Not connected'}</span>
                </div>
              )
            })}
          </div>
        </section>
      </div>
      {scheduling && <ScheduleModal initialDate={selected} onClose={() => setScheduling(false)} onCreated={() => { setScheduling(false); setReload((n) => n + 1) }} />}
      {openId !== null && <MeetingModal id={openId} tz={tz} onClose={() => setOpenId(null)} onChanged={() => setReload((n) => n + 1)} />}
    </div>
  )
}
