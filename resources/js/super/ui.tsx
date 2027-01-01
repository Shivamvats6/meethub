import { ReactNode } from 'react'

export const input =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100'

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink-soft">{hint}</span>}
    </label>
  )
}

export function Notice({ n }: { n: { ok: boolean; text: string } | null }) {
  if (!n) return null
  return <p className={`rounded-xl px-3 py-2 text-sm font-semibold ${n.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-brand-50 text-brand-700'}`}>{n.text}</p>
}

const stateStyle: Record<string, string> = {
  active: 'bg-emerald-50 text-emerald-700',
  suspended: 'bg-slate-200 text-slate-700',
  expired: 'bg-brand-50 text-brand-700',
  provisioning: 'bg-amber-50 text-amber-700',
}
export const StateChip = ({ state }: { state: string }) => <span className={`chip capitalize ${stateStyle[state] ?? 'bg-slate-100'}`}>{state}</span>

export const fmtDate = (d: string | null) =>
  d ? new Date(d + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'No end date'

export const money = (n: number, c: string) => {
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: c, maximumFractionDigits: n % 1 ? 2 : 0 }).format(n) } catch { return `${c} ${n}` }
}

export const daysText = (d: number | null) =>
  d === null ? '' : d < 0 ? `${-d} day${d === -1 ? '' : 's'} overdue` : d === 0 ? 'ends today' : `${d} day${d === 1 ? '' : 's'} left`

const fallbackZones = ['Asia/Kolkata', 'UTC', 'Asia/Dubai', 'Asia/Singapore', 'Asia/Tokyo', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'Australia/Sydney']

export const zones = (): string[] => {
  try {
    const z = (Intl as any).supportedValuesOf?.('timeZone') as string[] | undefined
    if (z?.length) return z.includes('UTC') ? z : ['UTC', ...z]
  } catch { /* old browser */ }
  return fallbackZones
}

/** Browsers may report the retired alias Asia/Calcutta. */
export const normalizeZone = (z: string) => (z === 'Asia/Calcutta' ? 'Asia/Kolkata' : z)

export const detectZone = () => {
  try { return normalizeZone(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC') } catch { return 'UTC' }
}

export function TzSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const list = zones()
  const all = list.includes(value) ? list : [value, ...list]
  return (
    <select className={input} value={value} onChange={(e) => onChange(e.target.value)}>
      {all.map((z) => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}
    </select>
  )
}
