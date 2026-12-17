import { useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowDownRight, ArrowUpRight, Loader2 } from 'lucide-react'
import { get } from '../lib/api'
import { locationLabels } from '../lib/format'
import { useApp } from '../context/AppContext'

type Row = { label: string; value: number }
type Data = {
  days: number
  from: string
  to: string
  summary: { total: number; completed: number; upcoming: number; cancelled: number; no_show: number; cancel_rate: number; completion_rate: number; hours_booked?: number }
  change: { total: number | null; completed: number | null }
  series: { date: string; count: number }[]
  busiest: { weekday: string | null; hour: number | null; by_weekday?: number[]; by_hour?: number[] }
  by_event_type: Row[]; by_host: Row[]; by_provider: Row[]; by_source: Row[]
  leads: { total: number; qualified: number; booked: number; per_form: { form: string; total: number; qualified: number; booked: number }[] } | null
  contacts: { total: number; new: number; by_status: Record<string, number> }
}

const COLORS = ['#DC2626', '#F87171', '#FCA5A5', '#991B1B', '#475569', '#94A3B8', '#FECACA', '#7F1D1D']
const hourLabel = (h: number | null) => (h === null ? '–' : `${((h + 11) % 12) + 1} ${h < 12 ? 'AM' : 'PM'}`)

function Kpi({ label, value, delta }: { label: string; value: string | number; delta?: number | null }) {
  return (
    <div className="card p-5">
      <p className="text-sm font-semibold text-ink-soft">{label}</p>
      <p className="text-3xl font-extrabold tabular">{value}</p>
      {delta !== undefined && delta !== null && (
        <p className={`flex items-center gap-1 text-xs font-semibold ${delta >= 0 ? 'text-emerald-600' : 'text-brand-600'}`}>
          {delta >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}{delta >= 0 ? '+' : ''}{delta}% <span className="font-medium text-ink-mute">vs previous period</span>
        </p>
      )}
    </div>
  )
}

function Bars({ rows, empty = 'No data in this period.' }: { rows: Row[]; empty?: string }) {
  if (!rows.length) return <p className="py-8 text-center text-sm text-ink-soft">{empty}</p>
  const max = Math.max(...rows.map((r) => r.value))
  return (
    <div className="space-y-2.5">
      {rows.slice(0, 8).map((r) => (
        <div key={r.label}>
          <div className="mb-1 flex justify-between text-sm"><span className="truncate font-semibold">{r.label}</span><span className="tabular text-ink-soft">{r.value}</span></div>
          <div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-brand-600" style={{ width: `${(r.value / max) * 100}%` }} /></div>
        </div>
      ))}
    </div>
  )
}

export default function Analytics() {
  const { user } = useApp()
  const [days, setDays] = useState(30)
  const [d, setD] = useState<Data | null>(null)
  const [error, setError] = useState('')

  useEffect(() => { setD(null); get<Data>(`/api/analytics?days=${days}`).then(setD).catch((e) => setError(e.message)) }, [days])

  if (error) return <div className="card p-6 text-sm text-brand-700">{error}</div>

  return (
    <div className="mx-auto max-w-[1400px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Analytics</h1>
          <p className="text-sm text-ink-soft">{user?.role === 'admin' ? 'Whole team' : 'Your meetings'}{d ? ` · ${d.from} → ${d.to}` : ''}</p>
        </div>
        <div className="flex rounded-xl bg-slate-100 p-1 text-sm font-semibold">
          {[7, 30, 90, 365].map((n) => (
            <button key={n} onClick={() => setDays(n)} className={`rounded-lg px-3 py-1 ${days === n ? 'bg-brand-600 text-white shadow-brand' : 'text-ink-soft'}`}>{n === 365 ? '1 year' : `${n} days`}</button>
          ))}
        </div>
      </div>

      {!d ? <div className="grid place-items-center p-20 text-ink-soft"><Loader2 className="animate-spin" /></div> : (<>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi label="Total bookings" value={d.summary.total} delta={d.change.total} />
          <Kpi label="Completed" value={d.summary.completed} delta={d.change.completed} />
          <Kpi label="Cancellation rate" value={`${d.summary.cancel_rate}%`} />
          <Kpi label="No-shows" value={d.summary.no_show} />
        </div>

        <section className="card p-5">
          <h2 className="mb-3 text-lg font-bold">Bookings over time</h2>
          <div className="h-64">
            <ResponsiveContainer>
              <LineChart data={d.series} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="date" tickFormatter={(v: string) => v.slice(5)} tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} minTickGap={24} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v) => [v, 'Bookings']} />
                <Line type="monotone" dataKey="count" stroke="#DC2626" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <div className="grid gap-5 lg:grid-cols-2">
          <section className="card p-5"><h2 className="mb-3 text-lg font-bold">By event type</h2><Bars rows={d.by_event_type} /></section>
          {user?.role === 'admin'
            ? <section className="card p-5"><h2 className="mb-3 text-lg font-bold">By team member</h2><Bars rows={d.by_host} /></section>
            : <section className="card p-5"><h2 className="mb-3 text-lg font-bold">Traffic source</h2><Bars rows={d.by_source} /></section>}
          <section className="card p-5">
            <h2 className="mb-3 text-lg font-bold">Meeting platforms</h2>
            {d.by_provider.length === 0 ? <p className="py-8 text-center text-sm text-ink-soft">No data in this period.</p> : (
              <div className="flex items-center gap-4">
                <div className="h-44 w-44 shrink-0">
                  <ResponsiveContainer><PieChart>
                    <Pie data={d.by_provider} dataKey="value" nameKey="label" innerRadius={42} outerRadius={70} paddingAngle={2}>
                      {d.by_provider.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={(v, n) => [v, locationLabels[String(n)] ?? n]} />
                  </PieChart></ResponsiveContainer>
                </div>
                <ul className="space-y-1.5 text-sm">
                  {d.by_provider.map((r, i) => (
                    <li key={r.label} className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm" style={{ background: COLORS[i % COLORS.length] }} />{locationLabels[r.label] ?? r.label}<span className="text-ink-soft tabular">{r.value}</span></li>
                  ))}
                </ul>
              </div>
            )}
          </section>
          <section className="card p-5">
            <h2 className="mb-1 text-lg font-bold">Busiest times</h2>
            <p className="mb-3 text-sm text-ink-soft">Most meetings land on <b>{d.busiest.weekday ?? '–'}</b>, around <b>{hourLabel(d.busiest.hour)}</b>.</p>
            {d.busiest.by_weekday && (
              <div className="h-40">
                <ResponsiveContainer>
                  <BarChart data={['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((n, i) => ({ n, v: d.busiest.by_weekday![i] ?? 0 }))} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                    <XAxis dataKey="n" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(v) => [v, 'Meetings']} />
                    <Bar dataKey="v" fill="#DC2626" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <section className="card p-5">
            <h2 className="mb-3 text-lg font-bold">Contacts</h2>
            <div className="mb-3 grid grid-cols-2 gap-3 text-center">
              <div className="rounded-xl bg-slate-50 p-3"><p className="text-2xl font-extrabold">{d.contacts.total}</p><p className="text-xs text-ink-soft">Total</p></div>
              <div className="rounded-xl bg-slate-50 p-3"><p className="text-2xl font-extrabold">{d.contacts.new}</p><p className="text-xs text-ink-soft">New in period</p></div>
            </div>
            <Bars rows={Object.entries(d.contacts.by_status).map(([label, value]) => ({ label, value: Number(value) }))} empty="No contacts yet." />
          </section>
          {d.leads && (
            <section className="card p-5">
              <h2 className="mb-3 text-lg font-bold">Lead funnel</h2>
              <Bars rows={[{ label: 'Form submissions', value: d.leads.total }, { label: 'Qualified', value: d.leads.qualified }, { label: 'Booked a meeting', value: d.leads.booked }]} empty="No leads yet." />
              {d.leads.per_form.length > 0 && (
                <table className="mt-4 w-full text-left text-sm"><thead className="text-xs uppercase text-ink-mute"><tr><th className="py-1">Form</th><th className="text-right">Leads</th><th className="text-right">Qualified</th><th className="text-right">Booked</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">{d.leads.per_form.map((f) => (
                    <tr key={f.form}><td className="py-1.5 font-semibold">{f.form}</td><td className="text-right tabular">{f.total}</td><td className="text-right tabular">{f.qualified}</td><td className="text-right tabular">{f.booked}</td></tr>
                  ))}</tbody></table>
              )}
            </section>
          )}
        </div>
      </>)}
    </div>
  )
}
