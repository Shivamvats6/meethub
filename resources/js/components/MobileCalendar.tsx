import { useState } from 'react'
import { CalendarPlus, ChevronDown, ChevronLeft, ChevronRight, Loader2, Sun } from 'lucide-react'
import ProviderIcon from './ProviderIcon'
import { cellKey, timeLabel } from '../lib/format'

export type MEv = { id: number; host_id: number; host_name: string | null; title: string; invitee_name: string; event: string | null; color: string; provider: string; status: string; starts_at: string; ends_at: string }

const DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const startOfWeek = (d: Date) => addDays(d, -d.getDay())

type Props = {
  date: Date
  setDate: (d: Date) => void
  byDay: Record<string, MEv[]>
  tz: string
  todayKey: string
  now: Date
  loading: boolean
  error: string
  multiHost: boolean
  onAdd: () => void
  onOpen?: (id: number) => void
}

/** Phone layout: pick a day on top (week strip or full month), see that day's meetings right below. */
export default function MobileCalendar({ date, setDate, byDay, tz, todayKey, now, loading, error, multiHost, onAdd, onOpen }: Props) {
  const [open, setOpen] = useState(false)
  const selKey = cellKey(date)
  const isToday = selKey === todayKey

  const monthStart = new Date(date.getFullYear(), date.getMonth(), 1)
  const days = open
    ? Array.from({ length: 42 }, (_, i) => addDays(startOfWeek(monthStart), i))
    : Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(date), i))
  // rows of 7 so the month never shows a fully empty trailing week
  const rows: Date[][] = []
  for (let i = 0; i < days.length; i += 7) rows.push(days.slice(i, i + 7))
  const shown = open ? rows.filter((r) => r.some((d) => d.getMonth() === date.getMonth())) : rows

  const go = (dir: number) => {
    if (open) {
      const last = new Date(date.getFullYear(), date.getMonth() + dir + 1, 0).getDate()
      setDate(new Date(date.getFullYear(), date.getMonth() + dir, Math.min(date.getDate(), last)))
    } else setDate(addDays(date, 7 * dir))
  }

  const list = [...(byDay[selKey] ?? [])].sort((a, b) => +new Date(a.starts_at) - +new Date(b.starts_at))
  const t = now.getTime()
  const nextId = isToday ? list.find((e) => +new Date(e.starts_at) > t)?.id : undefined

  const heading = date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  const dayTitle = isToday ? 'Today' : date.toLocaleDateString('en-US', { weekday: 'long' })
  const daySub = date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })

  return (
    <div className="space-y-4 pb-20">
      {/* Date picker: week strip, expands to a full month */}
      <section className="card overflow-hidden">
        <div className="flex items-center justify-between gap-2 px-4 pt-4">
          <button type="button" onClick={() => setOpen(!open)} className="flex items-center gap-1.5 text-left" aria-expanded={open}>
            <h1 className="whitespace-nowrap text-[17px] font-extrabold leading-tight">{heading}</h1>
            <ChevronDown size={18} className={`text-brand-600 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
          <div className="flex items-center gap-1">
            <button type="button" className="btn-ghost !h-9 !px-2.5" onClick={() => go(-1)} aria-label="Previous"><ChevronLeft size={16} /></button>
            <button type="button" className="btn-ghost !h-9 !px-3 text-sm" onClick={() => { setDate(new Date()) }}>Today</button>
            <button type="button" className="btn-ghost !h-9 !px-2.5" onClick={() => go(1)} aria-label="Next"><ChevronRight size={16} /></button>
          </div>
        </div>

        <div className="px-2 pb-3 pt-3">
          <div className="grid grid-cols-7 pb-1 text-center text-[11px] font-bold uppercase tracking-wide text-ink-mute">
            {DOW.map((d, i) => <span key={i}>{d}</span>)}
          </div>
          {shown.map((row, ri) => (
            <div key={ri} className="grid grid-cols-7">
              {row.map((d) => {
                const k = cellKey(d)
                const n = (byDay[k] ?? []).length
                const sel = k === selKey
                const out = open && d.getMonth() !== date.getMonth()
                return (
                  <button key={k} type="button" onClick={() => { setDate(d); if (open) setOpen(false) }}
                    className="flex flex-col items-center gap-0.5 py-1" aria-label={d.toDateString()} aria-pressed={sel}>
                    <span className={`grid h-10 w-10 place-items-center rounded-full text-[15px] font-bold transition ${sel ? 'bg-brand-600 text-white shadow-brand' : k === todayKey ? 'text-brand-600 ring-2 ring-brand-200' : out ? 'text-slate-300' : ''}`}>{d.getDate()}</span>
                    <span className="flex h-1.5 gap-0.5">
                      {n > 0 && Array.from({ length: Math.min(n, 3) }, (_, i) => <i key={i} className={`h-1.5 w-1.5 rounded-full ${sel ? 'bg-brand-600' : 'bg-brand-300'}`} />)}
                    </span>
                  </button>
                )
              })}
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setOpen(!open)} className="flex w-full justify-center border-t border-slate-100 py-1.5 text-xs font-semibold text-ink-mute" aria-label={open ? 'Collapse calendar' : 'Expand calendar'}>
          <span className="h-1 w-10 rounded-full bg-slate-200" />
        </button>
      </section>

      {/* Meetings of the selected day, right under the picker */}
      <section>
        <div className="mb-2 flex items-end justify-between px-1">
          <div>
            <h2 className="text-xl font-extrabold leading-tight">{dayTitle}</h2>
            <p className="text-sm text-ink-soft">{daySub}</p>
          </div>
          <span className="chip bg-brand-50 text-brand-700">{loading ? <Loader2 size={13} className="animate-spin" /> : `${list.length} ${list.length === 1 ? 'meeting' : 'meetings'}`}</span>
        </div>
        {error && <p className="px-1 text-sm text-brand-700">{error}</p>}

        {!loading && list.length === 0 && (
          <div className="card flex flex-col items-center gap-2 px-6 py-10 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600"><Sun size={26} /></span>
            <p className="font-bold">Nothing scheduled</p>
            <p className="text-sm text-ink-soft">This day is free. Add a meeting or pick another date above.</p>
            <button type="button" className="btn-primary mt-2" onClick={onAdd}><CalendarPlus size={16} /> Add meeting</button>
          </div>
        )}

        <ol className="space-y-2.5">
          {list.map((e) => {
            const s = +new Date(e.starts_at), en = +new Date(e.ends_at)
            const live = isToday && s <= t && t < en
            const past = isToday ? en <= t : selKey < todayKey
            const bad = e.status === 'no_show' || e.status === 'cancelled'
            return (
              <li key={e.id} role="button" tabIndex={0} onClick={() => onOpen?.(e.id)} onKeyDown={(k) => { if (k.key === 'Enter') onOpen?.(e.id) }} className={`flex cursor-pointer gap-3 rounded-2xl border bg-white p-3 text-left shadow-card active:scale-[.99] ${live ? 'border-brand-300 ring-2 ring-brand-100' : 'border-slate-100'} ${past || bad ? 'opacity-70' : ''}`}>
                <div className="w-[74px] shrink-0 whitespace-nowrap text-right leading-tight">
                  <p className="text-[14px] font-extrabold tabular">{timeLabel(e.starts_at, tz)}</p>
                  <p className="mt-0.5 text-xs text-ink-mute tabular">{timeLabel(e.ends_at, tz)}</p>
                </div>
                <span className="w-1 shrink-0 rounded-full" style={{ background: e.color }} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate font-bold">{e.title}</p>
                    <ProviderIcon provider={e.provider} size={18} />
                  </div>
                  <p className="truncate text-sm text-ink-soft">{e.invitee_name}{multiHost && e.host_name ? ` · with ${e.host_name}` : ''}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {live && <span className="chip bg-brand-600 text-white">● Now</span>}
                    {!live && e.id === nextId && <span className="chip bg-amber-100 text-amber-800">Up next</span>}
                    {e.status === 'no_show' && <span className="chip bg-brand-50 text-brand-700">No-show</span>}
                    {e.status === 'cancelled' && <span className="chip bg-slate-100 text-slate-600">Cancelled</span>}
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      </section>
    </div>
  )
}
