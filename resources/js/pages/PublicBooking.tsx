import BrandIcon from '../components/BrandIcon'
import { FormEvent, ReactNode, useEffect, useMemo, useState } from 'react'
import LegalFooter from '../components/LegalFooter'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import ProviderIcon from '../components/ProviderIcon'
import { ArrowLeft, ArrowRight, CalendarCheck, Check, Clock, ExternalLink, Globe, Loader2, Users, Video } from 'lucide-react'
import GuestsInput from '../components/GuestsInput'
import MiniCalendar from '../components/MiniCalendar'
import { Answers, Question, QuestionInputs } from '../components/QuestionFields'
import { useApp } from '../context/AppContext'
import { get, post } from '../lib/api'
import { browserTz, cellKey, dateKey, longDate, shortDate, timeLabel, timezones } from '../lib/format'

type Host = { name: string; slug: string; job_title: string | null; timezone: string }
type EventInfo = {
  name: string; slug: string; description: string | null; duration_minutes: number; color: string
  locations: { value: string; label: string }[]; max_days_ahead: number
  kind?: string; questions?: Question[]; collect_phone?: boolean
}
type BookingInfo = {
  uuid: string; event_name: string; duration_minutes: number; host_name: string; invitee_name: string
  invitee_email: string; invitee_timezone: string; starts_at: string; ends_at: string; status: string
  meeting_provider: string; meeting_provider_label: string; meeting_url: string | null; guests?: string[]; is_guest?: boolean
}

const input =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100'

export function Shell({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  const { branding } = useApp()
  return (
    <div className="min-h-full p-4 sm:p-8">
      <div className={`mx-auto ${wide ? 'max-w-5xl' : 'max-w-xl'}`}>
        <div className="mb-5 flex justify-center">
          {branding.logo_url
            ? <img src={branding.logo_url} alt={branding.app_name} style={{ height: branding.logo_size || 36 }} className="max-w-[240px] object-contain" />
            : <span className="flex items-center gap-2 text-lg font-extrabold"><BrandIcon size={34} />{branding.app_name}</span>}
        </div>
        {children}
        <LegalFooter />
      </div>
    </div>
  )
}


function Avatar({ name, size = 48 }: { name: string; size?: number }) {
  return (
    <div className="grid shrink-0 place-items-center rounded-full bg-brand-600 font-bold text-white" style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()}
    </div>
  )
}

/** Left column, like Calendly: who, what, how long, where. */
function InfoPanel({ host, event, children }: { host: Host; event: EventInfo; children?: ReactNode }) {
  return (
    <aside className="border-b border-slate-100 p-6 lg:border-b-0 lg:border-r lg:p-8">
      <div className="flex items-center gap-3 lg:block">
        <Avatar name={host.name} size={48} />
        <div className="lg:mt-4">
          <p className="text-sm font-semibold text-ink-soft">{host.name}</p>
          {host.job_title && <p className="hidden text-xs text-ink-mute lg:block">{host.job_title}</p>}
        </div>
      </div>
      <h1 className="mt-3 text-2xl font-extrabold leading-tight tracking-tight">{event.name}</h1>
      <div className="mt-3 space-y-2 text-sm font-semibold text-ink-soft">
        <p className="flex items-center gap-2"><Clock size={16} className="text-brand-600" /> {event.duration_minutes} min</p>
        <p className="flex items-center gap-2"><Video size={16} className="text-brand-600" /> {event.locations.length === 1 ? event.locations[0].label : 'Online, phone or in person'}</p>
        {children}
      </div>
      {event.description && <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-ink-soft">{event.description}</p>}
    </aside>
  )
}

/** Calendar with the times column that slides in beside it once a date is clicked. */
function Scheduler({ tz, setTz, byDay, loading, noSlots, dayKey, time, onDay, onTime, onMonth, onNext, nextLabel = 'Next', heading }: {
  tz: string; setTz: (z: string) => void; byDay: Map<string, string[]>; loading: boolean; noSlots: boolean
  dayKey?: string; time?: string; onDay: (k: string) => void; onTime: (t: string) => void; onMonth: (d: Date) => void
  onNext: () => void; nextLabel?: string; heading?: string
}) {
  const zones = useMemo(() => timezones(), [])
  const daySlots = dayKey ? byDay.get(dayKey) ?? [] : []
  return (
    <div className="p-6 lg:p-8">
      <h2 className="mb-4 text-lg font-extrabold">{heading ?? 'Select a date & time'}</h2>
      <div className={`flex flex-col gap-6 ${dayKey ? 'md:flex-row' : ''}`}>
        <div className="w-full md:max-w-[360px] md:flex-none">
          <MiniCalendar
            value={dayKey ? new Date(Number(dayKey.slice(0, 4)), Number(dayKey.slice(5, 7)) - 1, Number(dayKey.slice(8, 10))) : undefined}
            isEnabled={(d) => byDay.has(cellKey(d))}
            onChange={(d) => onDay(cellKey(d))}
            onMonthChange={onMonth}
          />
          {loading && <p className="mt-2 flex items-center justify-center gap-2 text-xs text-ink-soft"><Loader2 size={13} className="animate-spin" /> Loading times...</p>}
          {!loading && noSlots && <p className="mt-2 text-center text-xs text-ink-soft">No times available this month.</p>}
          <div className="mt-4">
            <p className="mb-1 text-xs font-extrabold uppercase tracking-wide text-ink-mute">Time zone</p>
            <label className="relative flex items-center gap-2 text-sm font-semibold">
              <Globe size={15} className="text-ink-soft" />
              <select className="w-full max-w-[280px] cursor-pointer truncate rounded-lg border border-transparent bg-transparent py-1 pr-2 hover:border-slate-200" value={tz} onChange={(e) => setTz(e.target.value)}>
                {!zones.includes(tz) && <option value={tz}>{tz}</option>}
                {zones.map((z) => <option key={z} value={z}>{z}</option>)}
              </select>
            </label>
          </div>
        </div>

        {dayKey && (
          <div className="min-w-0 md:w-56 md:flex-none">
            <p className="mb-3 text-sm font-extrabold">{shortDate(daySlots[0] ?? new Date(), tz)}</p>
            {daySlots.length === 0
              ? <p className="text-sm text-ink-soft">No times left on this day.</p>
              : (
                <div className="grid max-h-[360px] grid-cols-2 gap-2 overflow-y-auto pr-1 md:grid-cols-1">
                  {daySlots.map((sl) => time === sl ? (
                    <div key={sl} className="col-span-2 flex gap-2 md:col-span-1">
                      <span className="flex-1 rounded-xl bg-slate-800 px-2 py-3 text-center text-sm font-bold tabular text-white">{timeLabel(sl, tz)}</span>
                      <button onClick={onNext} className="flex-1 rounded-xl bg-brand-600 px-2 py-3 text-sm font-bold text-white shadow-brand transition hover:bg-brand-700">{nextLabel}</button>
                    </div>
                  ) : (
                    <button key={sl} onClick={() => onTime(sl)} className="rounded-xl border-2 border-brand-200 bg-white px-2 py-3 text-sm font-bold tabular text-brand-700 transition hover:border-brand-600 hover:bg-brand-50">
                      {timeLabel(sl, tz)}
                    </button>
                  ))}
                </div>
              )}
          </div>
        )}
      </div>
    </div>
  )
}

function HostHeader({ host }: { host: Host }) {
  return (
    <div className="flex items-center gap-4 bg-gradient-to-br from-brand-50 to-white p-6">
      <div className="grid h-16 w-16 place-items-center rounded-full bg-brand-600 text-xl font-bold text-white">
        {host.name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()}
      </div>
      <div>
        <p className="text-sm text-ink-soft">Book a meeting with</p>
        <h1 className="text-2xl font-extrabold">{host.name}</h1>
        {host.job_title && <p className="text-sm text-ink-soft">{host.job_title}</p>}
      </div>
    </div>
  )
}

function StepTitle({ n, title }: { n: number; title: string }) {
  return (
    <div className="mb-3 flex items-center gap-3">
      <span className="grid h-8 w-8 place-items-center rounded-full bg-brand-100 text-sm font-bold text-brand-700">{n}</span>
      <h3 className="text-lg font-bold">{title}</h3>
    </div>
  )
}

/* ---------------------------- /book/:host ---------------------------- */
export function HostPage() {
  const { host: slug } = useParams()
  const [data, setData] = useState<{ host: Host; event_types: EventInfo[] } | null>(null)
  const [missing, setMissing] = useState(false)

  useEffect(() => {
    get(`/api/public/u/${slug}`).then(setData).catch(() => setMissing(true))
  }, [slug])

  if (missing) return <Shell><div className="card p-10 text-center font-semibold">This booking page does not exist.</div></Shell>
  if (!data) return <Shell><div className="skeleton h-64" /></Shell>

  return (
    <Shell>
      <div className="card overflow-hidden">
        <HostHeader host={data.host} />
        <div className="space-y-3 p-6">
          {data.event_types.length === 0 && <p className="text-center text-sm text-ink-soft">No meetings are available to book right now.</p>}
          {data.event_types.map((e) => (
            <Link key={e.slug} to={`/book/${data.host.slug}/${e.slug}`} className="flex items-center gap-4 rounded-2xl border border-slate-100 border-l-4 bg-white p-4 shadow-card transition hover:border-brand-200" style={{ borderLeftColor: e.color }}>
              <div className="flex-1">
                <p className="font-bold">{e.name}</p>
                <p className="flex items-center gap-1.5 text-sm text-ink-soft"><Clock size={14} /> {e.duration_minutes} min</p>
              </div>
              <ArrowRight size={18} className="text-brand-600" />
            </Link>
          ))}
        </div>
      </div>
    </Shell>
  )
}

/* ------------------------- /book/:host/:event ------------------------- */
export function BookingFlow() {
  const { host: hostSlug, event: eventSlug } = useParams()
  const [search] = useSearchParams()
  const [host, setHost] = useState<Host | null>(null)
  const [event, setEvent] = useState<EventInfo | null>(null)
  const [missing, setMissing] = useState(false)

  const [tz, setTz] = useState(browserTz())
  const [location, setLocation] = useState('')
  const [slots, setSlots] = useState<string[]>([])
  const [loadingSlots, setLoadingSlots] = useState(false)
  const [month, setMonth] = useState<Date | null>(null)
  const [dayKey, setDayKey] = useState<string | undefined>()
  const [time, setTime] = useState<string | undefined>()
  const [step, setStep] = useState<'pick' | 'details' | 'done'>('pick')
  const [form, setForm] = useState({ name: search.get('name') ?? '', email: search.get('email') ?? '', phone: '', company: '', website: '', notes: '' })
  const [answers, setAnswers] = useState<Answers>({})
  const [guests, setGuests] = useState<string[]>([])
  const [emailsOn, setEmailsOn] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [booking, setBooking] = useState<BookingInfo | null>(null)
  const [token, setToken] = useState('')
  useEffect(() => {
    get(`/api/public/u/${hostSlug}/${eventSlug}`)
      .then((r) => {
        setHost(r.host)
        setEvent(r.event_type)
        setLocation(r.event_type.locations[0]?.value ?? '')
      })
      .catch(() => setMissing(true))
  }, [hostSlug, eventSlug])

  // Load slots for the visible month whenever month or timezone changes.
  useEffect(() => {
    if (!month || !event) return
    const pad = (n: number) => String(n).padStart(2, '0')
    const from = `${month.getFullYear()}-${pad(month.getMonth() + 1)}-01`
    const last = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
    const to = `${month.getFullYear()}-${pad(month.getMonth() + 1)}-${pad(last)}`
    setLoadingSlots(true)
    get(`/api/public/u/${hostSlug}/${eventSlug}/slots?from=${from}&to=${to}&timezone=${encodeURIComponent(tz)}`)
      .then((r) => setSlots(r.slots))
      .catch(() => setSlots([]))
      .finally(() => setLoadingSlots(false))
  }, [month, tz, event, hostSlug, eventSlug])

  const byDay = useMemo(() => {
    const m = new Map<string, string[]>()
    slots.forEach((s) => {
      const k = dateKey(s, tz)
      m.set(k, [...(m.get(k) ?? []), s])
    })
    return m
  }, [slots, tz])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!time) return
    setBusy(true)
    setError('')
    try {
      const r = await post(`/api/public/u/${hostSlug}/${eventSlug}/book`, {
        start: time, name: form.name, email: form.email, phone: form.phone || null, company: form.company || null, website: form.website || null, notes: form.notes || null, timezone: tz, location, guests,
        answers, routing_submission_id: search.get('sub') ? Number(search.get('sub')) : null,
        utm_source: search.get('utm_source'), utm_medium: search.get('utm_medium'), utm_campaign: search.get('utm_campaign'),
      })
      setBooking(r.booking)
      setEmailsOn(r.emails !== false)
      setToken(r.token)
      setStep('done')
    } catch (err: any) {
      setError(err.message)
      if (err.status === 409) { setStep('pick'); setTime(undefined); setMonth(month ? new Date(month) : null) }
    } finally {
      setBusy(false)
    }
  }

  // The meeting link is created right after the response; refresh a few times to show it.
  useEffect(() => {
    if (step !== 'done' || !booking || booking.meeting_url || !['google_meet', 'zoom', 'teams', 'webex'].includes(booking.meeting_provider)) return
    let tries = 0
    const t = setInterval(async () => {
      tries++
      try {
        const r = await get(`/api/public/b/${booking.uuid}?token=${token}`)
        if (r.booking.meeting_url) { setBooking(r.booking); clearInterval(t) }
      } catch { /* ignore */ }
      if (tries >= 6) clearInterval(t)
    }, 2500)
    return () => clearInterval(t)
  }, [step, booking, token])

  if (missing) return <Shell><div className="card p-10 text-center font-semibold">This booking link is not available.</div></Shell>
  if (!host || !event) return <Shell><div className="skeleton h-96" /></Shell>

  if (step === 'done' && booking) {
    return (
      <Shell>
        <div className="card space-y-5 p-8 text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-100 text-emerald-600"><Check size={34} strokeWidth={3} /></div>
          <div>
            <h1 className="text-2xl font-extrabold">You're booked!</h1>
            <p className="text-sm text-ink-soft">{emailsOn ? <>A confirmation email is on its way to <b>{booking.invitee_email}</b>.</> : <>Save these details — email confirmations are not enabled for this host yet.</>}</p>
            {guests.length > 0 && <p className="mt-1 flex items-center justify-center gap-1.5 text-xs text-ink-soft"><Users size={13} /> {guests.length} guest{guests.length > 1 ? 's' : ''} will get the invite by email (view-only).</p>}
          </div>
          <div className="space-y-2 rounded-2xl border border-slate-100 bg-white p-4 text-left shadow-card">
            <p className="font-bold">{booking.event_name} with {booking.host_name}</p>
            <p className="flex items-center gap-2 text-sm"><Clock size={15} className="text-brand-600" /> {longDate(booking.starts_at, tz)}, {timeLabel(booking.starts_at, tz)} – {timeLabel(booking.ends_at, tz)}</p>
            <p className="flex items-center gap-2 text-sm"><Globe size={15} className="text-brand-600" /> {tz}</p>
            <p className="flex items-center gap-2 text-sm"><ProviderIcon provider={booking.meeting_provider} size={18} /> {booking.meeting_provider_label}
              {booking.meeting_url
                ? (/^https?:\/\//.test(booking.meeting_url)
                    ? <a href={booking.meeting_url} target="_blank" rel="noreferrer" className="flex items-center gap-1 font-semibold text-brand-600">Join link <ExternalLink size={13} /></a>
                    : <span className="font-semibold">{booking.meeting_url}</span>)
                : ['google_meet', 'zoom', 'teams', 'webex'].includes(booking.meeting_provider) ? <span className="text-ink-soft">(link will appear in your email)</span> : null}
            </p>
          </div>
          <Link className="btn-ghost" to={`/booking/${booking.uuid}?token=${token}`}>View, reschedule or cancel</Link>
        </div>
      </Shell>
    )
  }

  const goDay = (k: string) => { setDayKey(k); setTime(undefined) }
  const endTime = time ? new Date(new Date(time).getTime() + event.duration_minutes * 60000) : null

  return (
    <Shell wide>
      <div className="card overflow-hidden !p-0 lg:grid lg:grid-cols-[300px_1fr]">
        <InfoPanel host={host} event={event}>
          {step === 'details' && time && endTime && (
            <div className="mt-1 space-y-1.5 rounded-xl bg-brand-50 p-3 text-brand-700">
              <p className="flex items-start gap-2"><CalendarCheck size={16} className="mt-0.5 shrink-0" /> <span>{timeLabel(time, tz)} – {timeLabel(endTime, tz)}, {longDate(time, tz)}</span></p>
              <p className="flex items-center gap-2"><Globe size={16} className="shrink-0" /> {tz}</p>
            </div>
          )}
        </InfoPanel>

        {step === 'pick' && (
          <div>
            <Scheduler tz={tz} setTz={(z) => { setTz(z); setTime(undefined) }} byDay={byDay} loading={loadingSlots} noSlots={!!month && slots.length === 0}
              dayKey={dayKey} time={time} onDay={goDay} onTime={setTime} onMonth={setMonth} onNext={() => { setError(''); setStep('details') }} />
            {error && <p className="mx-6 mb-6 rounded-xl bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-700 lg:mx-8">{error}</p>}
          </div>
        )}

        {step === 'details' && time && (
          <form onSubmit={submit} className="space-y-4 p-6 lg:p-8">
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => setStep('pick')} className="grid h-9 w-9 place-items-center rounded-full border border-slate-200 text-ink-soft hover:bg-slate-50" aria-label="Back"><ArrowLeft size={16} /></button>
              <h2 className="text-lg font-extrabold">Enter details</h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label className="mb-1.5 block text-sm font-semibold">Your name *</label>
                <input className={input} required autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div><label className="mb-1.5 block text-sm font-semibold">Email *</label>
                <input className={input} type="email" required autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              {event.collect_phone && (
                <div className="sm:col-span-2"><label className="mb-1.5 block text-sm font-semibold">Mobile number <span className="font-normal text-ink-mute">(optional, for SMS reminders)</span></label>
                  <input className={input} type="tel" inputMode="tel" placeholder="+91 98765 43210" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
              )}
              <div><label className="mb-1.5 block text-sm font-semibold">Company <span className="font-normal text-ink-mute">(optional)</span></label>
                <input className={input} autoComplete="organization" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} /></div>
              <div><label className="mb-1.5 block text-sm font-semibold">Website <span className="font-normal text-ink-mute">(optional)</span></label>
                <input className={input} inputMode="url" autoComplete="url" placeholder="https://" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} /></div>
              <QuestionInputs questions={event.questions ?? []} answers={answers} onChange={setAnswers} />
            </div>
            {event.locations.length > 1 && (
              <div>
                <label className="mb-1.5 block text-sm font-semibold">How should we meet?</label>
                <div className="flex flex-wrap gap-2">
                  {event.locations.map((l) => (
                    <button type="button" key={l.value} onClick={() => setLocation(l.value)} className={`inline-flex items-center gap-2 rounded-full border-2 px-3.5 py-2 text-sm font-semibold transition ${location === l.value ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-slate-200 bg-white hover:border-brand-200'}`}>
                      <ProviderIcon provider={l.value} size={18} /> {l.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div>
              <label className="mb-1.5 block text-sm font-semibold">Anything you'd like us to know?</label>
              <textarea className={input} rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </div>
            <div>
              <GuestsInput value={guests} onChange={setGuests} ownEmail={form.email} />
              <p className="mt-1.5 text-xs text-ink-mute">Guests get the invite by email. They can view it, but cannot change or reschedule.</p>
            </div>
            {error && <p className="rounded-xl bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-700">{error}</p>}
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
              <button type="button" className="btn-ghost" onClick={() => setStep('pick')}>Back</button>
              <button className="btn-primary !px-8 !py-3 sm:ml-auto" disabled={busy}>{busy ? <Loader2 size={18} className="animate-spin" /> : 'Schedule event'}</button>
            </div>
          </form>
        )}
      </div>
    </Shell>
  )
}

/* ---------------------------- /booking/:uuid ---------------------------- */
export function ManageBooking() {
  const { uuid } = useParams()
  const [search] = useSearchParams()
  const token = search.get('token') ?? ''
  const [b, setB] = useState<BookingInfo | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [moving, setMoving] = useState(search.get('reschedule') === '1')
  const [moved, setMoved] = useState(false)
  const tz = b?.invitee_timezone || browserTz()

  useEffect(() => {
    get(`/api/public/b/${uuid}?token=${encodeURIComponent(token)}`).then((r) => setB(r.booking)).catch((e) => setError(e.message))
  }, [uuid, token])

  const cancel = async () => {
    if (!confirm('Cancel this meeting?')) return
    setBusy(true)
    try {
      const r = await post(`/api/public/b/${uuid}/cancel`, { token })
      setB(r.booking)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  if (error && !b) return <Shell><div className="card p-10 text-center font-semibold">{error}</div></Shell>
  if (!b) return <Shell><div className="skeleton h-64" /></Shell>

  const cancelled = b.status === 'cancelled'
  const upcoming = new Date(b.starts_at) > new Date()

  if (moving && !cancelled && upcoming) {
    return (
      <Shell wide>
        <ReschedulePicker uuid={uuid!} token={token} booking={b} onBack={() => setMoving(false)}
          onDone={(nb) => { setB(nb); setMoving(false); setMoved(true); setError('') }} />
      </Shell>
    )
  }

  return (
    <Shell>
      <div className="card space-y-5 p-8">
        <div className="text-center">
          <h1 className="text-2xl font-extrabold">{cancelled ? 'This meeting was cancelled' : moved ? 'Your meeting was moved' : 'Your booking'}</h1>
          {moved && <p className="text-sm text-ink-soft">A new confirmation email is on its way to {b.invitee_email}.</p>}
        </div>
        <div className="space-y-2 rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
          <p className="font-bold">{b.event_name} with {b.host_name}</p>
          <p className="flex items-center gap-2 text-sm"><Clock size={15} className="text-brand-600" /> {longDate(b.starts_at, tz)}, {timeLabel(b.starts_at, tz)} – {timeLabel(b.ends_at, tz)}</p>
          <p className="flex items-center gap-2 text-sm"><Globe size={15} className="text-brand-600" /> {tz}</p>
          {!cancelled && (
            <p className="flex items-center gap-2 text-sm"><ProviderIcon provider={b.meeting_provider} size={18} /> {b.meeting_provider_label}
              {b.meeting_url && (/^https?:\/\//.test(b.meeting_url)
                ? <a href={b.meeting_url} target="_blank" rel="noreferrer" className="font-semibold text-brand-600">Join link</a>
                : <span className="font-semibold">{b.meeting_url}</span>)}
            </p>
          )}
        </div>
        {error && <p className="rounded-xl bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-700">{error}</p>}
        {!cancelled && upcoming && (
          <div className="flex flex-col gap-3 sm:flex-row">
            <button className="btn-primary flex-1" onClick={() => setMoving(true)}><CalendarCheck size={16} /> Reschedule</button>
            <button className="btn-ghost flex-1" onClick={cancel} disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : 'Cancel meeting'}</button>
          </div>
        )}
      </div>
    </Shell>
  )
}

/** Date + time picker for moving an existing booking (guest side). */
function ReschedulePicker({ uuid, token, booking, onBack, onDone }: {
  uuid: string; token: string; booking: BookingInfo; onBack: () => void; onDone: (b: BookingInfo) => void
}) {
  const [tz, setTz] = useState(booking.invitee_timezone || browserTz())
  const [slots, setSlots] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [month, setMonth] = useState<Date | null>(null)
  const [dayKey, setDayKey] = useState<string | undefined>()
  const [time, setTime] = useState<string | undefined>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!month) return
    const pad = (n: number) => String(n).padStart(2, '0')
    const from = `${month.getFullYear()}-${pad(month.getMonth() + 1)}-01`
    const last = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
    const to = `${month.getFullYear()}-${pad(month.getMonth() + 1)}-${pad(last)}`
    setLoading(true)
    get(`/api/public/b/${uuid}/slots?token=${encodeURIComponent(token)}&from=${from}&to=${to}&timezone=${encodeURIComponent(tz)}`)
      .then((r) => setSlots(r.slots))
      .catch(() => setSlots([]))
      .finally(() => setLoading(false))
  }, [month, tz, uuid, token])

  const byDay = useMemo(() => {
    const m = new Map<string, string[]>()
    slots.forEach((s) => {
      const k = dateKey(s, tz)
      m.set(k, [...(m.get(k) ?? []), s])
    })
    return m
  }, [slots, tz])
  const confirm = async () => {
    if (!time) return
    setBusy(true)
    setError('')
    try {
      const r = await post(`/api/public/b/${uuid}/reschedule`, { token, start: time })
      onDone(r.booking)
    } catch (e: any) {
      setError(e.message)
      if (e.status === 409) { setTime(undefined); setMonth(month ? new Date(month) : null) }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card overflow-hidden !p-0 lg:grid lg:grid-cols-[300px_1fr]">
      <aside className="border-b border-slate-100 p-6 lg:border-b-0 lg:border-r lg:p-8">
        <Avatar name={booking.host_name} size={48} />
        <p className="mt-3 text-sm font-semibold text-ink-soft">{booking.host_name}</p>
        <h1 className="mt-1 text-2xl font-extrabold leading-tight">{booking.event_name}</h1>
        <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-ink-soft"><Clock size={16} className="text-brand-600" /> {booking.duration_minutes} min</p>
        <div className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-ink-soft">
          <p className="text-xs font-extrabold uppercase tracking-wide text-ink-mute">Current time</p>
          <p className="mt-1 font-semibold line-through decoration-slate-300">{longDate(booking.starts_at, tz)}, {timeLabel(booking.starts_at, tz)}</p>
        </div>
      </aside>
      <div>
        <Scheduler tz={tz} setTz={(z) => { setTz(z); setTime(undefined) }} byDay={byDay} loading={loading} noSlots={!!month && slots.length === 0}
          heading="Pick a new time" dayKey={dayKey} time={time} onDay={(k) => { setDayKey(k); setTime(undefined) }} onTime={setTime} onMonth={setMonth}
          onNext={confirm} nextLabel={busy ? '...' : 'Confirm'} />
        {error && <p className="mx-6 mb-4 rounded-xl bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-700 lg:mx-8">{error}</p>}
        <div className="px-6 pb-6 lg:px-8"><button className="btn-ghost" onClick={onBack}><ArrowLeft size={15} /> Back</button></div>
      </div>
    </div>
  )
}
