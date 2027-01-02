import { useEffect, useState } from 'react'
import {
  AlertTriangle, Building2, CalendarClock, CalendarX2, Check, Clock, Copy, ExternalLink, Globe, Hourglass, Loader2,
  Mail, MapPin, MessageSquareText, Phone, Repeat, Users, Video, X,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import ProviderIcon from './ProviderIcon'
import { ApiError, get, post } from '../lib/api'
import { providers } from '../lib/data'
import { initials, locationLabels, longDate, timeLabel } from '../lib/format'

type Detail = {
  id: number; uuid: string; status: string
  invitee_name: string; invitee_email: string; invitee_phone: string | null; invitee_company: string | null; invitee_website: string | null; invitee_timezone: string | null
  notes: string | null; starts_at: string; ends_at: string; created_at: string | null
  meeting_provider: string; meeting_url: string | null; meeting_error: string | null
  reschedule_count: number; answers: { id: string; label: string; value: string | string[] }[]
  guests: { email: string; name?: string | null }[]
  host_name: string | null; host_email: string | null; host_title: string | null; host_id: number
  cancel_reason: string | null; cancelled_by: string | null; utm_source: string | null; manage_url: string
  event: { name: string; description: string | null; duration_minutes: number; color: string | null; locations: string[] } | null
  contact: { id: number; status: string; company: string | null; website: string | null; phone: string | null } | null
}

const href = (u: string) => (/^https?:\/\//i.test(u) ? u : `https://${u}`)

function relative(start: string, end: string, status: string): { text: string; tone: string } {
  const now = Date.now(), s = +new Date(start), e = +new Date(end)
  const span = (ms: number) => {
    const m = Math.round(Math.abs(ms) / 60000)
    if (m < 60) return `${m} min`
    if (m < 60 * 24) return `${Math.round(m / 60)} hr`
    return `${Math.round(m / 1440)} day${Math.round(m / 1440) === 1 ? '' : 's'}`
  }
  if (status === 'cancelled') return { text: 'Cancelled', tone: 'bg-slate-100 text-slate-600' }
  if (status === 'no_show') return { text: 'No-show', tone: 'bg-brand-50 text-brand-700' }
  if (s <= now && now < e) return { text: 'Happening now', tone: 'bg-brand-600 text-white' }
  if (now < s) return { text: `Starts in ${span(s - now)}`, tone: 'bg-emerald-50 text-emerald-700' }
  return { text: `Ended ${span(now - e)} ago`, tone: 'bg-slate-100 text-slate-600' }
}

function Row({ icon: Icon, label, children }: { icon: typeof Mail; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2">
      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-50 text-ink-soft"><Icon size={15} /></span>
      <div className="min-w-0 flex-1"><p className="text-[11px] font-bold uppercase tracking-wide text-ink-mute">{label}</p><div className="break-words text-sm font-semibold">{children}</div></div>
    </div>
  )
}

/** Premium detail popup for one meeting: who, when, where, answers, and the actions a host needs (join, reschedule, cancel, no-show). */
export default function MeetingModal({ id, tz, onClose, onChanged }: { id: number; tz: string; onClose: () => void; onChanged: () => void }) {
  const [b, setB] = useState<Detail | null>(null)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [reason, setReason] = useState('')

  useEffect(() => {
    get<{ booking: Detail }>(`/api/bookings/${id}`).then((r) => setB(r.booking)).catch((e: ApiError) => setError(e.message || 'Could not load this meeting.'))
  }, [id])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [onClose])

  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true); setError('')
    try { await fn(); onChanged(); onClose() } catch (e: any) { setError(e.message || 'Something went wrong.') } finally { setBusy(false) }
  }

  const color = b?.event?.color || '#DC2626'
  const rel = b ? relative(b.starts_at, b.ends_at, b.status) : null
  const ended = b ? +new Date(b.ends_at) < Date.now() : false
  const active = b ? b.status !== 'cancelled' : false
  const loc = b ? (locationLabels[b.meeting_provider] ?? providers[b.meeting_provider]?.label ?? b.meeting_provider) : ''
  const copy = async () => {
    if (!b?.meeting_url) return
    try { await navigator.clipboard.writeText(b.meeting_url); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* clipboard blocked */ }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}
        className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="relative shrink-0 border-b border-slate-100 px-6 pb-5 pt-6" style={{ background: `linear-gradient(135deg, ${color}14, #ffffff 60%)` }}>
          <span className="absolute inset-x-0 top-0 h-1.5" style={{ background: color }} />
          <button type="button" onClick={onClose} aria-label="Close" className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full bg-white/80 text-ink-soft shadow-sm hover:bg-white"><X size={18} /></button>
          {!b ? (
            <div className="grid h-28 place-items-center text-ink-soft">{error ? <p className="text-sm font-semibold text-brand-700">{error}</p> : <Loader2 className="animate-spin" />}</div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2 pr-10">
                {rel && <span className={`chip ${rel.tone}`}>{rel.text}</span>}
                {b.reschedule_count > 0 && <span className="chip gap-1 bg-amber-100 text-amber-800"><Repeat size={12} /> Rescheduled {b.reschedule_count}×</span>}
              </div>
              <h2 className="mt-3 text-2xl font-extrabold leading-tight tracking-tight">{b.event?.name ?? 'Meeting'} <span className="font-semibold text-ink-soft">with {b.invitee_name}</span></h2>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold text-ink-soft">
                <span className="flex items-center gap-1.5"><CalendarClock size={15} style={{ color }} /> {longDate(b.starts_at, tz)}</span>
                <span className="flex items-center gap-1.5 tabular"><Clock size={15} style={{ color }} /> {timeLabel(b.starts_at, tz)} – {timeLabel(b.ends_at, tz)}</span>
                <span className="flex items-center gap-1.5"><Hourglass size={15} style={{ color }} /> {b.event?.duration_minutes ?? Math.round((+new Date(b.ends_at) - +new Date(b.starts_at)) / 60000)} min</span>
              </div>
              {b.meeting_url && active && !ended && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <a href={b.meeting_url} target="_blank" rel="noopener noreferrer" className="btn-primary"><Video size={16} /> Join meeting</a>
                  <button type="button" onClick={copy} className="btn-ghost">{copied ? <><Check size={15} /> Copied</> : <><Copy size={15} /> Copy link</>}</button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Body */}
        {b && (
          <div className="grow overflow-y-auto px-6 py-5">
            {b.meeting_error && (
              <p className="mb-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-800"><AlertTriangle size={16} className="mt-0.5 shrink-0" /> {b.meeting_error}</p>
            )}
            {b.status === 'cancelled' && (
              <p className="mb-4 rounded-xl bg-slate-50 p-3 text-sm text-ink-soft"><b className="text-ink">Cancelled{b.cancelled_by ? ` by ${b.cancelled_by}` : ''}.</b>{b.cancel_reason ? ` Reason: ${b.cancel_reason}` : ''}</p>
            )}

            <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
              <section>
                <h3 className="mb-1 text-xs font-extrabold uppercase tracking-wider text-brand-700">Client</h3>
                <div className="mb-2 flex items-center gap-3">
                  <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-sm font-bold text-white">{initials(b.invitee_name)}</div>
                  <div className="min-w-0"><p className="truncate font-extrabold">{b.invitee_name}</p>
                    {b.contact && <Link to="/contacts" onClick={onClose} className="text-xs font-semibold capitalize text-brand-600 hover:underline">{b.contact.status} contact →</Link>}</div>
                </div>
                <Row icon={Mail} label="Email"><a className="text-brand-700 hover:underline" href={`mailto:${b.invitee_email}`}>{b.invitee_email}</a></Row>
                {b.invitee_phone && <Row icon={Phone} label="Phone"><a className="hover:underline" href={`tel:${b.invitee_phone.replace(/\s/g, '')}`}>{b.invitee_phone}</a></Row>}
                {b.invitee_company && <Row icon={Building2} label="Company">{b.invitee_company}</Row>}
                {b.invitee_website && <Row icon={Globe} label="Website"><a className="inline-flex items-center gap-1 text-brand-700 hover:underline" href={href(b.invitee_website)} target="_blank" rel="noopener noreferrer">{b.invitee_website} <ExternalLink size={12} /></a></Row>}
                {b.invitee_timezone && <Row icon={Clock} label="Their local time"><span className="tabular">{timeLabel(b.starts_at, b.invitee_timezone)}</span> <span className="font-normal text-ink-soft">· {b.invitee_timezone.replace(/_/g, ' ')}</span></Row>}
              </section>

              <section>
                <h3 className="mb-1 text-xs font-extrabold uppercase tracking-wider text-brand-700">Meeting</h3>
                <Row icon={CalendarClock} label="Event type">{b.event?.name ?? '–'}{b.event?.description && <span className="mt-0.5 block text-xs font-normal text-ink-soft">{b.event.description}</span>}</Row>
                <Row icon={MapPin} label="Location"><span className="inline-flex items-center gap-1.5"><ProviderIcon provider={b.meeting_provider} size={16} /> {loc}</span>
                  {b.meeting_url && <a className="mt-0.5 block truncate text-xs font-normal text-brand-700 hover:underline" href={b.meeting_url} target="_blank" rel="noopener noreferrer">{b.meeting_url}</a>}</Row>
                <Row icon={Users} label="Host">{b.host_name ?? '–'}{b.host_title && <span className="font-normal text-ink-soft"> · {b.host_title}</span>}{b.host_email && <span className="block text-xs font-normal text-ink-soft">{b.host_email}</span>}</Row>
                {b.created_at && <Row icon={Check} label="Booked on">{longDate(b.created_at, tz)}{b.utm_source ? <span className="font-normal text-ink-soft"> · via {b.utm_source}</span> : null}</Row>}
              </section>
            </div>

            {b.guests.length > 0 && (
              <section className="mt-5">
                <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-brand-700">Guests (view-only)</h3>
                <div className="flex flex-wrap gap-2">{b.guests.map((g) => <span key={g.email} className="chip bg-slate-100 text-slate-700">{g.name ? `${g.name} · ` : ''}{g.email}</span>)}</div>
              </section>
            )}

            {b.notes && (
              <section className="mt-5">
                <h3 className="mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-brand-700"><MessageSquareText size={13} /> Notes from the client</h3>
                <p className="whitespace-pre-line rounded-xl bg-slate-50 p-3 text-sm leading-relaxed">{b.notes}</p>
              </section>
            )}

            {b.answers.length > 0 && (
              <section className="mt-5">
                <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-brand-700">Booking form answers</h3>
                <dl className="divide-y divide-slate-100 rounded-xl border border-slate-100">
                  {b.answers.map((a) => (
                    <div key={a.id} className="grid gap-1 p-3 text-sm sm:grid-cols-[40%_1fr]">
                      <dt className="text-ink-soft">{a.label}</dt><dd className="font-semibold">{Array.isArray(a.value) ? a.value.join(', ') : a.value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
            {error && <p className="mt-4 rounded-xl bg-brand-50 p-3 text-sm font-semibold text-brand-700">{error}</p>}
          </div>
        )}

        {/* Actions */}
        {b && active && (
          <div className="shrink-0 border-t border-slate-100 bg-slate-50/70 px-6 py-4">
            {cancelling ? (
              <div className="space-y-2">
                <p className="text-sm font-semibold">Cancel this meeting? {b.invitee_name} will be notified by email.</p>
                <textarea rows={2} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100" placeholder="Reason (optional, shared with the client)" value={reason} onChange={(e) => setReason(e.target.value)} />
                <div className="flex justify-end gap-2">
                  <button type="button" className="btn-ghost" onClick={() => setCancelling(false)} disabled={busy}>Keep meeting</button>
                  <button type="button" className="btn-primary" disabled={busy} onClick={() => act(() => post(`/api/bookings/${b.id}/cancel`, { reason: reason || null }))}>{busy ? <Loader2 size={15} className="animate-spin" /> : <CalendarX2 size={15} />} Cancel meeting</button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  {!ended && <a href={b.manage_url} target="_blank" rel="noopener noreferrer" className="btn-ghost"><CalendarClock size={15} /> Reschedule</a>}
                  {ended && b.status === 'confirmed' && <button type="button" className="btn-ghost" disabled={busy} onClick={() => confirm(`Mark ${b.invitee_name} as a no-show? Active no-show emails will be sent.`) && act(() => post(`/api/bookings/${b.id}/no-show`))}>Mark no-show</button>}
                  <Link to="/bookings" onClick={onClose} className="btn-ghost">All bookings</Link>
                </div>
                {!ended && <button type="button" className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-50" onClick={() => setCancelling(true)}><CalendarX2 size={15} /> Cancel meeting</button>}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
