import { dateKey } from './format'

export type RangePreset = 'all' | 'today' | 'tomorrow' | 'this_week' | 'next_7' | 'this_month' | 'next_month' | 'last_7' | 'last_30' | 'custom'
export type DateRange = { preset: RangePreset; from: string; to: string }

export const emptyRange: DateRange = { preset: 'all', from: '', to: '' }

export const presetLabels: Record<RangePreset, string> = {
  all: 'Any date', today: 'Today', tomorrow: 'Tomorrow', this_week: 'This week', next_7: 'Next 7 days',
  this_month: 'This month', next_month: 'Next month', last_7: 'Last 7 days', last_30: 'Last 30 days', custom: 'Custom range',
}

const addDays = (key: string, n: number) => {
  const d = new Date(`${key}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** [from, to] as "YYYY-MM-DD" keys (inclusive) for a preset, relative to today in the given timezone. */
export function rangeKeys(r: DateRange, tz: string): [string, string] | null {
  if (r.preset === 'all') return null
  if (r.preset === 'custom') return r.from || r.to ? [r.from || '0000-01-01', r.to || '9999-12-31'] : null
  const today = dateKey(new Date(), tz)
  const dow = new Date(`${today}T12:00:00Z`).getUTCDay() // 0 = Sunday
  const monday = addDays(today, -((dow + 6) % 7))
  const y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7))
  const monthEnd = (yy: number, mm: number) => `${yy}-${String(mm).padStart(2, '0')}-${String(new Date(yy, mm, 0).getDate()).padStart(2, '0')}`
  switch (r.preset) {
    case 'today': return [today, today]
    case 'tomorrow': return [addDays(today, 1), addDays(today, 1)]
    case 'this_week': return [monday, addDays(monday, 6)]
    case 'next_7': return [today, addDays(today, 7)]
    case 'this_month': return [`${today.slice(0, 8)}01`, monthEnd(y, m)]
    case 'next_month': { const ny = m === 12 ? y + 1 : y, nm = m === 12 ? 1 : m + 1; return [`${ny}-${String(nm).padStart(2, '0')}-01`, monthEnd(ny, nm)] }
    case 'last_7': return [addDays(today, -7), today]
    case 'last_30': return [addDays(today, -30), today]
  }
  return null
}

export const inRange = (iso: string, r: DateRange, tz: string) => {
  const k = rangeKeys(r, tz)
  if (!k) return true
  const d = dateKey(iso, tz)
  return d >= k[0] && d <= k[1]
}
