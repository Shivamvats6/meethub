export const browserTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

export function timezones(): string[] {
  const list: string[] | undefined = (Intl as any).supportedValuesOf?.('timeZone')
  return list ?? ['UTC', 'Asia/Kolkata', 'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Europe/London', 'Europe/Berlin', 'Asia/Dubai', 'Asia/Singapore', 'Australia/Sydney']
}

/** "YYYY-MM-DD" of an instant as seen in the given timezone. */
export const dateKey = (iso: string | Date, tz: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso))

/** "YYYY-MM-DD" of a calendar cell (local date parts, no timezone shifting). */
export const cellKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Like timeLabel but lets the caller pick a 12h or 24h clock. */
export const timeLabelH = (iso: string | Date, tz: string, h12: boolean) =>
  new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: h12 ? 'numeric' : '2-digit', minute: '2-digit', hourCycle: h12 ? 'h12' : 'h23' }).format(new Date(iso))

/** "India Standard Time", "Pacific Daylight Time" ... for the zone at the given instant. */
export function tzLongName(tz: string, at: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'long' }).formatToParts(at).find((p) => p.type === 'timeZoneName')?.value ?? tz
  } catch { return tz }
}

export const timeLabel = (iso: string | Date, tz: string) =>
  new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(iso))

export const longDate = (iso: string | Date, tz: string) =>
  new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date(iso))

export const shortDate = (iso: string | Date, tz: string) =>
  new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric' }).format(new Date(iso))

export const locationLabels: Record<string, string> = {
  google_meet: 'Google Meet',
  custom: 'Online meeting',
  phone: 'Phone call',
  in_person: 'In person',
  zoom: 'Zoom',
  teams: 'Microsoft Teams',
  webex: 'Webex',
}

/** Hour of day (e.g. 14.5 = 2:30 PM) of an instant in the given timezone. */
export function hourFraction(iso: string | Date, tz: string): number {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date(iso))
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 0) % 24
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0)
  return h + m / 60
}

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || '?'

export function timeAgo(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} hr ago`
  return `${Math.floor(s / 86400)} d ago`
}

export function money(v: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(v)
  } catch {
    return `${currency} ${v.toFixed(2)}`
  }
}

/** "2026-12-13" → "Dec 13, 2026" (plain calendar date, no timezone shifting). */
export function plainDate(d: string): string {
  const [y, m, day] = d.split('-').map(Number)
  return new Date(y, (m || 1) - 1, day || 1).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export const todayPlain = () => {
  const n = new Date()
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`
}

export const addDaysPlain = (d: string, days: number) => {
  const [y, m, day] = d.split('-').map(Number)
  const n = new Date(y, m - 1, day + days)
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`
}
