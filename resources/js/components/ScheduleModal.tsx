import { FormEvent, useEffect, useState } from 'react'
import GuestsInput from './GuestsInput'
import { Link } from 'react-router-dom'
import { Loader2, X } from 'lucide-react'
import ProviderIcon from './ProviderIcon'
import { useApp } from '../context/AppContext'
import { get, post } from '../lib/api'
import { cellKey, locationLabels, timeLabel } from '../lib/format'

type ET = { id: number; name: string; duration_minutes: number; locations: string[]; is_active: boolean }

const input = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100'

/** Schedule a meeting yourself (e.g. after clicking a date on the dashboard). Same rules and emails as public booking. */
export default function ScheduleModal({ initialDate, onClose, onCreated }: { initialDate: Date; onClose: () => void; onCreated: () => void }) {
  const { user } = useApp()
  const tz = user?.timezone || 'UTC'
  const [types, setTypes] = useState<ET[] | null>(null)
  const [typeId, setTypeId] = useState('')
  const [date, setDate] = useState(cellKey(initialDate))
  const [slots, setSlots] = useState<string[] | null>(null)
  const [start, setStart] = useState('')
  const [location, setLocation] = useState('')
  const [f, setF] = useState({ name: '', email: '', phone: '', company: '', website: '', notes: '' })
  const [guests, setGuests] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    get<{ event_types: ET[] }>('/api/event-types').then((r) => {
      const act = r.event_types.filter((e) => e.is_active)
      setTypes(act)
      if (act[0]) { setTypeId(String(act[0].id)); setLocation(act[0].locations[0] ?? '') }
    }).catch(() => setTypes([]))
  }, [])

  useEffect(() => {
    if (!typeId || !date) return
    setSlots(null); setStart('')
    get<{ slots: string[] }>(`/api/event-types/${typeId}/slots?from=${date}&to=${date}&timezone=${encodeURIComponent(tz)}`)
      .then((r) => setSlots(r.slots ?? [])).catch((e) => { setSlots([]); setError(e.message) })
  }, [typeId, date, tz])

  const type = types?.find((t) => String(t.id) === typeId)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      await post('/api/bookings', { event_type_id: Number(typeId), start, name: f.name, email: f.email, phone: f.phone || null, company: f.company || null, website: f.website || null, location, notes: f.notes || null, guests })
      onCreated()
    } catch (err: any) { setError(err.message) } finally { setBusy(false) }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4" onClick={onClose}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="max-h-[94vh] w-full max-w-lg space-y-3 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between"><h2 className="text-lg font-extrabold">Schedule a meeting</h2><button type="button" onClick={onClose} aria-label="Close"><X size={20} /></button></div>

        {types === null ? <div className="grid place-items-center p-10 text-ink-soft"><Loader2 className="animate-spin" /></div>
          : types.length === 0 ? <p className="rounded-xl bg-slate-50 p-4 text-sm">You need an active event type first. <Link to="/event-types" className="font-semibold text-brand-600" onClick={onClose}>Create one</Link></p> : (<>
            {error && <p className="rounded-xl bg-brand-50 p-3 text-sm text-brand-700">{error}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-semibold">Event type
                <select className={`${input} mt-1`} value={typeId} onChange={(e) => { setTypeId(e.target.value); const t = types.find((x) => String(x.id) === e.target.value); setLocation(t?.locations[0] ?? '') }}>
                  {types.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.duration_minutes} min)</option>)}
                </select></label>
              <label className="text-sm font-semibold">Date<input type="date" className={`${input} mt-1`} value={date} onChange={(e) => setDate(e.target.value)} required /></label>
            </div>

            <div>
              <p className="mb-1 text-sm font-semibold">Time <span className="font-normal text-ink-mute">({tz})</span></p>
              {slots === null ? <p className="text-sm text-ink-soft"><Loader2 size={14} className="mr-1 inline animate-spin" /> Checking availability…</p>
                : slots.length === 0 ? <p className="rounded-xl bg-slate-50 p-3 text-sm text-ink-soft">No free times on this date. Try another day, or check Availability.</p>
                : <div className="grid max-h-40 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
                    {slots.map((s) => (
                      <button type="button" key={s} onClick={() => setStart(s)} className={`rounded-lg border px-2 py-1.5 text-sm font-semibold tabular ${start === s ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-200 hover:border-brand-300'}`}>{timeLabel(s, tz)}</button>
                    ))}
                  </div>}
            </div>

            {type && type.locations.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {type.locations.map((l) => (
                  <button type="button" key={l} onClick={() => setLocation(l)} className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm font-semibold ${location === l ? 'border-brand-600 bg-brand-50' : 'border-slate-200'}`}><ProviderIcon provider={l} size={18} /> {locationLabels[l] ?? l}</button>
                ))}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-semibold">Guest name<input required className={`${input} mt-1`} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
              <label className="text-sm font-semibold">Guest email<input required type="email" className={`${input} mt-1`} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
              <label className="text-sm font-semibold">Phone (optional)<input className={`${input} mt-1`} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
              <label className="text-sm font-semibold">Company (optional)<input className={`${input} mt-1`} value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} /></label>
              <label className="text-sm font-semibold sm:col-span-2">Website (optional)<input className={`${input} mt-1`} placeholder="https://" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} /></label>
              <div className="sm:col-span-2"><p className="mb-1 text-sm font-semibold">Guests <span className="font-normal text-ink-mute">(optional, view-only)</span></p><GuestsInput value={guests} onChange={setGuests} ownEmail={f.email} /></div>
              <label className="text-sm font-semibold sm:col-span-2">Notes<textarea rows={2} className={`${input} mt-1`} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></label>
            </div>
            <p className="text-xs text-ink-soft">The guest gets the usual confirmation email with the meeting link.</p>
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={busy || !start}>{busy ? 'Scheduling…' : 'Schedule meeting'}</button></div>
          </>)}
      </form>
    </div>
  )
}
