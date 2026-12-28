import { ReactNode, useState } from 'react'
import { CalendarRange, ChevronDown, Search, SlidersHorizontal, X } from 'lucide-react'
import { DateRange, RangePreset, presetLabels } from '../lib/dateRange'

export type Opt = { value: string; label: string }

const pill = 'relative inline-flex h-10 items-center gap-2 rounded-xl border bg-white pl-3 pr-8 text-sm font-semibold transition focus-within:ring-2 focus-within:ring-brand-100'

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="relative block min-w-0 flex-1 sm:max-w-sm">
      <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-mute" />
      <input
        value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-9 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
      />
      {value && <button type="button" onClick={() => onChange('')} aria-label="Clear search" className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-mute hover:bg-slate-100"><X size={14} /></button>}
    </label>
  )
}

/** A pill-style dropdown (native select underneath, so it works well on phones). */
export function FilterSelect({ icon, label, value, onChange, options, allLabel = 'All' }: {
  icon?: ReactNode; label: string; value: string; onChange: (v: string) => void; options: Opt[]; allLabel?: string
}) {
  const active = value !== ''
  const current = options.find((o) => o.value === value)?.label
  return (
    <label className={`${pill} ${active ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-slate-200 text-ink'}`}>
      {icon}
      <span className="pointer-events-none max-w-[160px] truncate"><span className={active ? 'opacity-70' : 'text-ink-soft'}>{label}{active ? ': ' : ''}</span>{active ? current : ''}</span>
      <ChevronDown size={15} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 opacity-60" />
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} className="absolute inset-0 h-full w-full cursor-pointer opacity-0">
        <option value="">{allLabel}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  )
}

export function DateRangeFilter({ value, onChange, presets }: { value: DateRange; onChange: (r: DateRange) => void; presets: RangePreset[] }) {
  const active = value.preset !== 'all'
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className={`${pill} ${active ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-slate-200 text-ink'}`}>
        <CalendarRange size={16} />
        <span className="pointer-events-none">{value.preset === 'all' ? <span className="text-ink-soft">Date</span> : presetLabels[value.preset]}</span>
        <ChevronDown size={15} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 opacity-60" />
        <select value={value.preset} onChange={(e) => onChange({ ...value, preset: e.target.value as RangePreset })} aria-label="Date range" className="absolute inset-0 h-full w-full cursor-pointer opacity-0">
          {presets.map((p) => <option key={p} value={p}>{presetLabels[p]}</option>)}
        </select>
      </label>
      {value.preset === 'custom' && (
        <div className="flex items-center gap-1.5">
          <input type="date" aria-label="From date" value={value.from} max={value.to || undefined} onChange={(e) => onChange({ ...value, from: e.target.value })} className="h-10 rounded-xl border border-slate-200 bg-white px-2.5 text-sm outline-none focus:border-brand-400" />
          <span className="text-ink-mute">–</span>
          <input type="date" aria-label="To date" value={value.to} min={value.from || undefined} onChange={(e) => onChange({ ...value, to: e.target.value })} className="h-10 rounded-xl border border-slate-200 bg-white px-2.5 text-sm outline-none focus:border-brand-400" />
        </div>
      )}
    </div>
  )
}

/** Search + filter row. On phones the filters fold behind a "Filters" button. */
export function FilterBar({ search, activeCount, onClear, shown, total, noun, right, children }: {
  search: ReactNode; activeCount: number; onClear: () => void; shown: number; total: number; noun: string; right?: ReactNode; children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  return (
    <div className="card space-y-3 p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-2">
        {search}
        <button type="button" onClick={() => setOpen(!open)} className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3 text-sm font-semibold sm:hidden ${activeCount ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-slate-200 bg-white'}`}>
          <SlidersHorizontal size={16} /> Filters{activeCount > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand-600 px-1 text-[11px] text-white">{activeCount}</span>}
        </button>
        <div className="ml-auto">{right}</div>
      </div>
      <div className={`${open ? 'flex' : 'hidden'} flex-wrap items-center gap-2 sm:flex`}>
        {children}
        {activeCount > 0 && <button type="button" onClick={onClear} className="inline-flex h-10 items-center gap-1 rounded-xl px-3 text-sm font-semibold text-brand-600 hover:bg-brand-50"><X size={14} /> Clear all</button>}
      </div>
      <p className="text-xs font-semibold text-ink-mute">Showing {shown} of {total} {noun}{total === 1 ? '' : 's'}</p>
    </div>
  )
}
