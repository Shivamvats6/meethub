import { LayoutGrid, List } from 'lucide-react'
import type { ViewMode } from '../lib/useViewMode'

/** Segmented Grid / List switch. */
export default function ViewToggle({ value, onChange }: { value: ViewMode; onChange: (m: ViewMode) => void }) {
  const btn = (m: ViewMode, label: string, Icon: typeof List) => (
    <button
      type="button" onClick={() => onChange(m)} aria-pressed={value === m} aria-label={`${label} view`} title={`${label} view`}
      className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition ${value === m ? 'bg-brand-600 text-white shadow-brand' : 'text-ink-soft hover:text-brand-600'}`}
    >
      <Icon size={15} /> <span className="hidden sm:inline">{label}</span>
    </button>
  )
  return <div className="inline-flex gap-1 rounded-xl bg-slate-100 p-1">{btn('grid', 'Grid', LayoutGrid)}{btn('list', 'List', List)}</div>
}
