import { useEffect, useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowDownRight, ArrowUpRight, CalendarRange, Download, FileSignature, Loader2, User, Video, Wallet } from 'lucide-react'
import { get } from '../lib/api'
import { withBase } from '../lib/sp'
import { DateRangeFilter } from '../components/Filters'
import { FilterSelect } from '../components/Filters'
import { DateRange, rangeKeys } from '../lib/dateRange'
import { money } from '../lib/format'
import { locationLabels } from '../lib/format'
import { useApp } from '../context/AppContext'

type Row = { label: string; value: number }
type Data = {
  days: number
  ahead?: number
  from: string
  to: string
  summary: { total: number; completed: number; upcoming: number; cancelled: number; no_show: number; cancel_rate: number; completion_rate: number; hours_booked?: number }
  change: { total: number | null; completed: number | null }
  series: { date: string; count: number }[]
  busiest: { weekday: string | null; hour: number | null; by_weekday?: number[]; by_hour?: number[] }
  by_event_type: Row[]; by_host: Row[]; by_provider: Row[]; by_source: Row[]
  leads: { total: number; qualified: number; booked: number; per_form: { form: string; total: number; qualified: number; booked: number }[] } | null
  contacts: { total: number; new: number; by_status: Record<string, number>; by_source?: Record<string, number> }
  revenue: { currencies: { currency: string; invoiced: number; collected: number; outstanding: number; tax: number; count: number }[]; top_clients: { label: string; value: number; currency: string }[]; by_status: Record<string, number>; contracts_signed: number } | null
  filter_options: { events: { value: string; label: string }[]; hosts: { value: string; label: string }[] }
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

const presets = [['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['365', 'Last year']]

export default function Analytics() {
  const { user } = useApp()
  const tz = user?.timezone || 'UTC'
  const [range, setRange] = useState<DateRange>({ preset: 'all', from: '', to: '' })
  const [days, setDays] = useState(30)
  const [fEvent, setFEvent] = useState('')
  const [fHost, setFHost] = useState('')
  const [fApp, setFApp] = useState('')
  const [tab, setTab] = useState<'overview' | 'revenue' | 'contacts'>('overview')
  const [d, setD] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const admin = user?.role === 'admin'

  const qs = useMemo(() => {
    const p = new URLSearchParams()
    const k = range.preset === 'custom' || ['today', 'this_week', 'this_month', 'last_7', 'last_30'].includes(range.preset) ? rangeKeys(range, tz) : null
    if (k) { p.set('from', k[0]); p.set('to', k[1]) } else p.set('days', String(days))
    if (fEvent) p.set('event_type_id', fEvent)
    if (fHost) p.set('host_id', fHost)
    if (fApp) p.set('provider', fApp)
    return p.toString()
  }, [range, days, fEvent, fHost, fApp, tz])

  useEffect(() => {
    if (range.preset === 'custom' && !(range.from && range.to)) return
    setD(null); get<Data>(`/api/analytics?${qs}`).then(setD).catch((e) => setError(e.message))
  }, [qs]) // eslint-disable-line react-hooks/exhaustive-deps

  const quick = (n: number) => { setRange({ preset: 'all', from: '', to: '' }); setDays(n) }
  const filtered = !!(fEvent || fHost || fApp)

  if (error) return <div className="card p-6 text-sm text-brand-700">{error}</div>

  return (
    <div className="mx-auto max-w-[1400px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Analytics &amp; reports</h1>
          <p className="text-sm text-ink-soft">{admin ? 'Whole team' : 'Your meetings'}{d ? ` · ${d.from} → ${d.to} (${d.days} days${d.ahead ? ` + next ${d.ahead} upcoming` : ''})` : ''}</p>
        </div>
        <a href={withBase(`/api/analytics/export?${qs}`)} className="btn-ghost"><Download size={16} /> Export bookings CSV</a>
      </div>

      <div className="card space-y-3 !p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl bg-slate-100 p-1 text-sm font-semibold">
            {presets.map(([n, l]) => (
              <button key={n} onClick={() => quick(Number(n))} className={`rounded-lg px-3 py-1 ${range.preset === 'all' && days === Number(n) ? 'bg-brand-600 text-white shadow-brand' : 'text-ink-soft'}`}>{l}</button>
            ))}
          </div>
          <DateRangeFilter value={range.preset === 'all' ? { preset: 'all', from: '', to: '' } : range} onChange={(r) => setRange(r.preset === 'all' ? { preset: 'all', from: '', to: '' } : r)} presets={['all', 'today', 'this_week', 'this_month', 'custom']} />
          <FilterSelect icon={<CalendarRange size={15} />} label="Event" value={fEvent} onChange={setFEvent} options={d?.filter_options.events ?? []} />
          {admin && <FilterSelect icon={<User size={15} />} label="Person" value={fHost} onChange={setFHost} options={d?.filter_options.hosts ?? []} />}
          <FilterSelect icon={<Video size={15} />} label="Meeting app" value={fApp} onChange={setFApp} options={Object.entries(locationLabels).map(([value, label]) => ({ value, label }))} />
          {filtered && <button className="text-sm font-bold text-brand-600 hover:underline" onClick={() => { setFEvent(''); setFHost(''); setFApp('') }}>Clear filters</button>}
        </div>
        <div className="flex gap-1 border-t border-slate-100 pt-3 text-sm font-bold">
          {([['overview', 'Bookings'], ...(admin ? [['revenue', 'Revenue & invoices']] : []), ['contacts', 'Contacts & leads']] as [typeof tab, string][]).map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={`rounded-xl px-4 py-2 transition ${tab === k ? 'bg-brand-50 text-brand-700' : 'text-ink-soft hover:bg-slate-50'}`}>{l}</button>
          ))}
        </div>
      </div>

      {!d ? <div className="grid place-items-center p-20 text-ink-soft"><Loader2 className="animate-spin" /></div> : (<>
        {tab === 'overview' && (<>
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

        </>)}

        {tab === 'revenue' && d.revenue && (<>
          {d.revenue.currencies.length === 0 && <div className="card p-10 text-center text-sm text-ink-soft">No invoices were issued in this period.</div>}
          {d.revenue.currencies.map((c) => (
            <div key={c.currency} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Kpi label={`Invoiced (${c.currency})`} value={money(c.invoiced, c.currency)} />
              <Kpi label="Collected in period" value={money(c.collected, c.currency)} />
              <Kpi label="Outstanding" value={money(c.outstanding, c.currency)} />
              <Kpi label="Tax / GST billed" value={money(c.tax, c.currency)} />
            </div>
          ))}
          <div className="grid gap-5 lg:grid-cols-2">
            <section className="card p-5"><h2 className="mb-3 text-lg font-bold">Top clients by invoiced amount</h2>
              <Bars rows={d.revenue.top_clients.map((t) => ({ label: `${t.label} (${t.currency})`, value: t.value }))} empty="No invoices in this period." /></section>
            <section className="card p-5"><h2 className="mb-3 text-lg font-bold">Invoices &amp; contracts</h2>
              <div className="grid grid-cols-2 gap-3 text-center sm:grid-cols-3">
                {Object.entries(d.revenue.by_status).map(([k, v]) => <div key={k} className="rounded-xl bg-slate-50 p-3"><p className="text-2xl font-extrabold tabular">{v}</p><p className="text-xs capitalize text-ink-soft">{k}</p></div>)}
                <div className="rounded-xl bg-emerald-50 p-3"><p className="flex items-center justify-center gap-1 text-2xl font-extrabold tabular text-emerald-700"><FileSignature size={18} />{d.revenue.contracts_signed}</p><p className="text-xs text-emerald-800">Contracts signed</p></div>
              </div>
              <a href={withBase('/api/invoices/export')} className="btn-ghost mt-4 w-full justify-center"><Wallet size={16} /> Download invoice report (CSV)</a>
            </section>
          </div>
        </>)}

        {tab === 'contacts' && (<>
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="card p-5">
            <h2 className="mb-3 text-lg font-bold">Contacts</h2>
            <div className="mb-3 grid grid-cols-2 gap-3 text-center">
              <div className="rounded-xl bg-slate-50 p-3"><p className="text-2xl font-extrabold">{d.contacts.total}</p><p className="text-xs text-ink-soft">Total</p></div>
              <div className="rounded-xl bg-slate-50 p-3"><p className="text-2xl font-extrabold">{d.contacts.new}</p><p className="text-xs text-ink-soft">New in period</p></div>
            </div>
            <Bars rows={Object.entries(d.contacts.by_status).map(([label, value]) => ({ label, value: Number(value) }))} empty="No contacts yet." />
            {d.contacts.by_source && Object.keys(d.contacts.by_source).length > 0 && (<>
              <h3 className="mb-2 mt-5 text-sm font-bold text-ink-soft">By source</h3>
              <Bars rows={Object.entries(d.contacts.by_source).map(([label, value]) => ({ label, value: Number(value) }))} />
            </>)}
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
      </>)}
    </div>
  )
}
