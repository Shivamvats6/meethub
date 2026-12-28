import { useState } from 'react'
import { CalendarOff, Plus, Trash2 } from 'lucide-react'

export type Interval = { start: string; end: string }
export type Override = { date: string; is_unavailable: boolean; start: string | null; end: string | null }
export type Weekly = Record<number, Interval[]>

// Display Monday first; keys follow PHP/JS (0 = Sunday).
export const days: [number, string][] = [[1, 'Monday'], [2, 'Tuesday'], [3, 'Wednesday'], [4, 'Thursday'], [5, 'Friday'], [6, 'Saturday'], [0, 'Sunday']]

const input = 'rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100'

export const defaultWeek = (): Weekly => ({ 0: [], 1: [{ start: '09:00', end: '17:00' }], 2: [{ start: '09:00', end: '17:00' }], 3: [{ start: '09:00', end: '17:00' }], 4: [{ start: '09:00', end: '17:00' }], 5: [{ start: '09:00', end: '17:00' }], 6: [] })

/** Weekly working hours: one row per day, several ranges per day. */
export function WeeklyEditor({ value, onChange }: { value: Weekly; onChange: (w: Weekly) => void }) {
  const setDay = (d: number, list: Interval[]) => onChange({ ...value, [d]: list })
  const update = (d: number, i: number, k: keyof Interval, v: string) =>
    setDay(d, (value[d] ?? []).map((x, idx) => (idx === i ? { ...x, [k]: v } : x)))
  const toggleDay = (d: number) => setDay(d, (value[d]?.length ?? 0) > 0 ? [] : [{ start: '09:00', end: '17:00' }])
  const addInterval = (d: number) => {
    const list = value[d] ?? []
    const last = list[list.length - 1]
    setDay(d, [...list, { start: last ? last.end : '09:00', end: last && last.end < '20:00' ? '20:00' : '17:00' }])
  }

  return (
    <div className="divide-y divide-slate-100">
      {days.map(([d, name]) => {
        const list = value[d] ?? []
        return (
          <div key={d} className="flex flex-wrap items-start gap-x-4 gap-y-1 py-3">
            <label className="flex w-36 items-center gap-2 pt-2 text-sm font-bold">
              <input type="checkbox" className="accent-brand-600" checked={list.length > 0} onChange={() => toggleDay(d)} /> {name}
            </label>
            <div className="min-w-0 flex-1 space-y-2">
              {list.length === 0 && <p className="pt-2 text-sm text-ink-mute">Unavailable</p>}
              {list.map((iv, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input type="time" className={`${input} min-w-0 flex-1 sm:flex-none`} value={iv.start} onChange={(e) => update(d, i, 'start', e.target.value)} />
                  <span className="text-ink-mute">–</span>
                  <input type="time" className={`${input} min-w-0 flex-1 sm:flex-none`} value={iv.end} onChange={(e) => update(d, i, 'end', e.target.value)} />
                  <button type="button" className="rounded-lg p-2 text-ink-soft hover:bg-brand-50 hover:text-brand-700" onClick={() => setDay(d, list.filter((_, idx) => idx !== i))} aria-label="Remove"><Trash2 size={15} /></button>
                </div>
              ))}
            </div>
            {list.length > 0 && <button type="button" className="rounded-lg p-2 text-brand-600 hover:bg-brand-50" onClick={() => addInterval(d)} aria-label="Add hours"><Plus size={16} /></button>}
          </div>
        )
      })}
    </div>
  )
}

/** Holidays and one-off hours for single dates. */
export function OverridesEditor({ value, onChange }: { value: Override[]; onChange: (o: Override[]) => void }) {
  const [newOv, setNewOv] = useState<Override>({ date: '', is_unavailable: true, start: '09:00', end: '17:00' })
  const add = () => {
    if (!newOv.date) return
    onChange([...value.filter((o) => o.date !== newOv.date), newOv].sort((a, b) => a.date.localeCompare(b.date)))
    setNewOv({ date: '', is_unavailable: true, start: '09:00', end: '17:00' })
  }

  return (
    <div className="space-y-4">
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
        <button type="button" className="btn-ghost" onClick={add} disabled={!newOv.date}><Plus size={16} /> Add</button>
      </div>

      {value.length > 0 && (
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-100">
          {value.map((o) => (
            <div key={o.date} className="flex items-center gap-3 p-3 text-sm">
              <CalendarOff size={16} className="text-brand-600" />
              <span className="font-bold">{o.date}</span>
              <span className="flex-1 text-ink-soft">{o.is_unavailable ? 'Unavailable' : `${o.start} – ${o.end}`}</span>
              <button type="button" className="rounded-lg p-1.5 text-ink-soft hover:bg-brand-50 hover:text-brand-700" onClick={() => onChange(value.filter((x) => x.date !== o.date))} aria-label="Remove"><Trash2 size={15} /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
