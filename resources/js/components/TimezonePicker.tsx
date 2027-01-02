import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronUp, Globe, Search } from 'lucide-react'
import { browserTz, timeLabelH, timezones, tzLongName } from '../lib/format'
import { setHour12, useHour12 } from '../lib/hour12'

const POPULAR = ['Asia/Kolkata', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'Europe/London', 'Europe/Berlin', 'Asia/Dubai', 'Asia/Singapore', 'Australia/Sydney', 'UTC']
const REGION: Record<string, string> = { America: 'Americas', Asia: 'Asia', Europe: 'Europe', Africa: 'Africa', Australia: 'Australia', Pacific: 'Pacific', Atlantic: 'Atlantic', Indian: 'Indian Ocean', Antarctica: 'Antarctica', Arctic: 'Arctic' }

type Row = { id: string; name: string; city: string; region: string; time: string }

/** Calendly-style time zone chooser: searchable, grouped by region, live local time per zone, am/pm or 24h. */
export default function TimezonePicker({ value, onChange }: { value: string; onChange: (tz: string) => void }) {
  const h12 = useHour12()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [now, setNow] = useState(() => new Date())
  const box = useRef<HTMLDivElement>(null)
  const search = useRef<HTMLInputElement>(null)

  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t) }, [])
  useEffect(() => {
    if (!open) return
    setNow(new Date())
    setTimeout(() => search.current?.focus(), 0)
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', away)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc) }
  }, [open])

  const all = useMemo(() => {
    const ids = timezones()
    return ids.includes(value) ? ids : [value, ...ids]
  }, [value])

  const rows = useMemo<Row[]>(() => {
    if (!open) return []
    return all.map((id) => ({
      id,
      name: tzLongName(id, now),
      city: id.split('/').pop()!.replace(/_/g, ' '),
      region: id.includes('/') ? (REGION[id.split('/')[0]] ?? 'Other') : 'Other',
      time: timeLabelH(now, id, h12).toLowerCase(),
    }))
  }, [open, all, now, h12])

  const groups = useMemo(() => {
    const needle = q.trim().toLowerCase()
    if (needle) {
      const hit = rows.filter((r) => `${r.id} ${r.city} ${r.name}`.toLowerCase().replace(/_/g, ' ').includes(needle))
      return hit.length ? [{ title: 'Results', rows: hit }] : []
    }
    const byId = new Map(rows.map((r) => [r.id, r]))
    const top = Array.from(new Set([browserTz(), value, ...POPULAR])).map((id) => byId.get(id) ?? (id === 'Asia/Kolkata' ? byId.get('Asia/Calcutta') : undefined)).filter(Boolean) as Row[]
    const out: { title: string; rows: Row[] }[] = [{ title: 'Popular', rows: top }]
    const regions = new Map<string, Row[]>()
    rows.forEach((r) => { (regions.get(r.region) ?? regions.set(r.region, []).get(r.region)!).push(r) })
    Array.from(regions.keys()).sort((a, b) => (a === 'Other' ? 1 : b === 'Other' ? -1 : a.localeCompare(b))).forEach((k) => out.push({ title: k, rows: regions.get(k)! }))
    return out
  }, [rows, q, value])

  const pick = (id: string) => { onChange(id); setOpen(false); setQ('') }

  return (
    <div className="relative" ref={box}>
      <p className="mb-1 text-xs font-extrabold uppercase tracking-wide text-ink-mute">Time zone</p>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="listbox" aria-expanded={open}
        className="flex max-w-full items-center gap-2 rounded-lg py-1 pr-1 text-left text-sm font-semibold hover:text-brand-700">
        <Globe size={15} className="shrink-0 text-ink-soft" />
        <span className="truncate">{tzLongName(value, now)} ({timeLabelH(now, value, h12).toLowerCase()})</span>
        <ChevronUp size={14} className={`shrink-0 text-ink-soft transition-transform ${open ? '' : 'rotate-180'}`} />
      </button>

      {open && (
        <div className="absolute bottom-full left-0 z-40 mb-2 w-[min(350px,calc(100vw-3rem))] rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl" role="listbox">
          <label className="flex items-center gap-2 rounded-xl border-2 border-brand-500 px-3 py-2">
            <Search size={16} className="shrink-0 text-ink-soft" />
            <input ref={search} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search..." className="w-full bg-transparent text-sm outline-none" />
          </label>
          <div className="mt-3 flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wide">Time zone</span>
            <button type="button" onClick={() => setHour12(!h12)} className="flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-ink-soft" aria-label="Toggle 12 or 24 hour clock">
              <span className={h12 ? 'text-ink' : ''}>am/pm</span>
              <span className={`relative h-4 w-8 rounded-full transition ${h12 ? 'bg-slate-300' : 'bg-brand-600'}`}>
                <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-all ${h12 ? 'left-0.5' : 'left-[18px]'}`} />
              </span>
              <span className={h12 ? '' : 'text-ink'}>24h</span>
            </button>
          </div>
          <div className="mt-2 max-h-72 overflow-y-auto pr-1">
            {groups.length === 0 && <p className="p-4 text-center text-sm text-ink-soft">No time zone found.</p>}
            {groups.map((g) => (
              <div key={g.title}>
                <p className="sticky top-0 bg-white py-1.5 text-xs font-extrabold uppercase tracking-wide text-ink">{g.title}</p>
                {g.rows.map((r) => (
                  <button type="button" key={g.title + r.id} onClick={() => pick(r.id)} role="option" aria-selected={r.id === value}
                    className={`flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2 text-left text-sm transition hover:bg-brand-50 ${r.id === value ? 'bg-brand-50 font-bold text-brand-700' : ''}`}>
                    <span className="min-w-0">
                      <span className="block truncate">{r.name}</span>
                      <span className="block truncate text-xs font-normal text-ink-mute">{r.city}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5 tabular text-ink-soft">{r.id === value && <Check size={14} />}{r.time}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
