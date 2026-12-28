import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { get, put } from '../lib/api'
import { timezones } from '../lib/format'
import { OverridesEditor, Override, Weekly, WeeklyEditor } from '../components/AvailabilityEditor'

const input = 'rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100'

export default function Availability() {
  const [weekly, setWeekly] = useState<Weekly>({})
  const [overrides, setOverrides] = useState<Override[]>([])
  const [tz, setTz] = useState('UTC')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const zones = useMemo(() => timezones(), [])

  useEffect(() => {
    get('/api/availability').then((r) => {
      setWeekly(r.weekly)
      setOverrides(r.overrides)
      setTz(r.timezone)
      setLoading(false)
    })
  }, [])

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
        <p className="text-sm text-ink-soft">Your default hours. Every event type uses them unless you give that event its own hours (Event Types → edit → Availability).</p>
      </div>

      <section className="card space-y-4 p-6">
        <div>
          <label className="mb-1.5 block text-sm font-semibold">Your time zone</label>
          <select className={`${input} w-full max-w-sm`} value={tz} onChange={(e) => setTz(e.target.value)}>
            {!zones.includes(tz) && <option value={tz}>{tz}</option>}
            {zones.map((z) => <option key={z} value={z}>{z}</option>)}
          </select>
        </div>
        <WeeklyEditor value={weekly} onChange={setWeekly} />
      </section>

      <section className="card space-y-4 p-6">
        <div>
          <h2 className="text-lg font-bold">Date-specific hours</h2>
          <p className="text-sm text-ink-soft">Mark a day off (holiday) or set different hours for one date.</p>
        </div>
        <OverridesEditor value={overrides} onChange={setOverrides} />
      </section>

      {msg && <p className={`rounded-xl px-3 py-2 text-sm font-semibold ${msg.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-brand-50 text-brand-700'}`}>{msg.text}</p>}
      <button className="btn-primary" onClick={save} disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : 'Save availability'}</button>
    </div>
  )
}
