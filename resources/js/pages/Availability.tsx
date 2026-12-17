import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CalendarOff, Loader2, Plus, Trash2 } from 'lucide-react'
import { get, put } from '../lib/api'
import { timezones } from '../lib/format'

type Interval = { start: string; end: string }
type Override = { date: string; is_unavailable: boolean; start: string | null; end: string | null }

// Display Monday first; keys follow PHP/JS (0 = Sunday).
const days: [number, string][] = [[1, 'Monday'], [2, 'Tuesday'], [3, 'Wednesday'], [4, 'Thursday'], [5, 'Friday'], [6, 'Saturday'], [0, 'Sunday']]

const input = 'rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100'

export default function Availability() {
  const [weekly, setWeekly] = useState<Record<number, Interval[]>>({})
  const [overrides, setOverrides] = useState<Override[]>([])
  const [tz, setTz] = useState('UTC')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [newOv, setNewOv] = useState<Override>({ date: '', is_unavailable: true, start: '09:00', end: '17:00' })
  const zones = useMemo(() => timezones(), [])

  useEffect(() => {
    get('/api/availability').then((r) => {
      setWeekly(r.weekly)
      setOverrides(r.overrides)
      setTz(r.timezone)
      setLoading(false)
    })
  }, [])

  const setDay = (d: number, list: Interval[]) => setWeekly({ ...weekly, [d]: list })
  const update = (d: number, i: number, k: keyof Interval, v: string) =>
    setDay(d, (weekly[d] ?? []).map((x, idx) => (idx === i ? { ...x, [k]: v } : x)))

  const toggleDay = (d: number) => setDay(d, (weekly[d]?.length ?? 0) > 0 ? [] : [{ start: '09:00', end: '17:00' }])
  const addInterval = (d: number) => {
    const list = weekly[d] ?? []
    const last = list[list.length - 1]
    setDay(d, [...list, { start: last ? last.end : '09:00', end: last && last.end < '20:00' ? '20:00' : '17:00' }])
  }

  const addOverride = () => {
    if (!newOv.date) return
    setOverrides([...overrides.filter((o) => o.date !== newOv.date), newOv].sort((a, b) => a.date.localeCompare(b.date)))
    setNewOv({ date: '', is_unavailable: true, start: '09:00', end: '17:00' })
  }

  const save = async () => {
    setBusy(true)
    setMsg(null)
    try {
      const r = await put('/api/availability', { timezone: tz, weekly, overrides })
      setWeekly(r.weekly)
      setOverrides(r.overrides)
      setMsg({ ok: true, text: 'Availability saved.' })
    } catch (err: any) {
      setMsg({ ok: false, text: err.message })
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <div className="skeleton mx-auto h-64 max-w-3xl" />

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <Link to="/event-types" className="mb-2 inline-flex items-center gap-1 text-sm font-semibold text-brand-600"><ArrowLeft size={14} /> Event types</Link>
        <h1 className="text-2xl font-extrabold tracking-tight">Availability</h1>
        <p className="text-sm text-ink-soft">Set the hours people can book you. Applies to all your event types.</p>
      </div>

      <section className="card space-y-4 p-6">
        <div>
          <label className="mb-1.5 block text-sm font-semibold">Your time zone</label>
          <select className={`${input} w-full max-w-sm`} value={tz} onChange={(e) => setTz(e.target.value)}>
            {!zones.includes(tz) && <option value={tz}>{tz}</option>}
            {zones.map((z) => <option key={z} value={z}>{z}</option>)}
          </select>
        </div>

        <div className="divide-y divide-slate-100">
          {days.map(([d, name]) => {
            const list = weekly[d] ?? []
            return (
              <div key={d} className="flex flex-wrap items-start gap-4 py-3">
                <label className="flex w-36 items-center gap-2 pt-2 text-sm font-bold">
                  <input type="checkbox" className="accent-brand-600" checked={list.length > 0} onChange={() => toggleDay(d)} /> {name}
                </label>
                <div className="flex-1 space-y-2">
                  {list.length === 0 && <p className="pt-2 text-sm text-ink-mute">Unavailable</p>}
                  {list.map((iv, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input type="time" className={input} value={iv.start} onChange={(e) => update(d, i, 'start', e.target.value)} />
                      <span className="text-ink-mute">–</span>
                      <input type="time" className={input} value={iv.end} onChange={(e) => update(d, i, 'end', e.target.value)} />
                      <button className="rounded-lg p-2 text-ink-soft hover:bg-brand-50 hover:text-brand-700" onClick={() => setDay(d, list.filter((_, idx) => idx !== i))} aria-label="Remove"><Trash2 size={15} /></button>
                    </div>
                  ))}
                </div>
                {list.length > 0 && <button className="rounded-lg p-2 text-brand-600 hover:bg-brand-50" onClick={() => addInterval(d)} aria-label="Add hours"><Plus size={16} /></button>}
              </div>
            )
          })}
        </div>
      </section>

      <section className="card space-y-4 p-6">
        <div>
          <h2 className="text-lg font-bold">Date-specific hours</h2>
          <p className="text-sm text-ink-soft">Mark a day off (holiday) or set different hours for one date.</p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div><label className="mb-1 block text-xs font-semibold">Date</label>
            <input type="date" className={input} value={newOv.date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setNewOv({ ...newOv, date: e.target.value })} /></div>
          <select className={input} value={newOv.is_unavailable ? 'off' : 'custom'} onChange={(e) => setNewOv({ ...newOv, is_unavailable: e.target.value === 'off' })}>
            <option value="off">Unavailable all day</option>
            <option value="custom">Custom hours</option>
          </select>
          {!newOv.is_unavailable && (
            <>
              <input type="time" className={input} value={newOv.start ?? ''} onChange={(e) => setNewOv({ ...newOv, start: e.target.value })} />
              <input type="time" className={input} value={newOv.end ?? ''} onChange={(e) => setNewOv({ ...newOv, end: e.target.value })} />
            </>
          )}
          <button className="btn-ghost" onClick={addOverride} disabled={!newOv.date}><Plus size={16} /> Add</button>
        </div>

        {overrides.length > 0 && (
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-100">
            {overrides.map((o) => (
              <div key={o.date} className="flex items-center gap-3 p-3 text-sm">
                <CalendarOff size={16} className="text-brand-600" />
                <span className="font-bold">{o.date}</span>
                <span className="flex-1 text-ink-soft">{o.is_unavailable ? 'Unavailable' : `${o.start} – ${o.end}`}</span>
                <button className="rounded-lg p-1.5 text-ink-soft hover:bg-brand-50 hover:text-brand-700" onClick={() => setOverrides(overrides.filter((x) => x.date !== o.date))} aria-label="Remove"><Trash2 size={15} /></button>
              </div>
            ))}
          </div>
        )}
      </section>

      {msg && <p className={`rounded-xl px-3 py-2 text-sm font-semibold ${msg.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-brand-50 text-brand-700'}`}>{msg.text}</p>}
      <button className="btn-primary" onClick={save} disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : 'Save availability'}</button>
    </div>
  )
}
