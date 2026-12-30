import { FormEvent, useEffect, useMemo, useRef, useState } from 'react'
import {
  Bell, CalendarClock, CheckCircle2, Clock, Copy, Loader2, Mail, MessageSquare, Pencil, Plus, Search, Send, Sparkles, ThumbsUp,
  Trash2, UserX, Users, X, XCircle, Zap,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { del, get, post, put } from '../lib/api'
import Toggle from '../components/Toggle'

type Workflow = {
  id?: number
  name: string
  channel?: 'email' | 'sms'
  trigger: string
  offset_minutes: number
  audience: 'invitee' | 'host'
  event_type_id: number | null
  subject: string
  body: string
  is_active: boolean
}
type Meta = { workflows: Workflow[]; triggers: string[]; merge_tags: string[] }

const triggerLabels: Record<string, string> = {
  booking_confirmed: 'When a booking is confirmed',
  booking_rescheduled: 'When a booking is rescheduled',
  booking_cancelled: 'When a booking is cancelled',
  before_meeting: 'Before the meeting (reminder)',
  after_meeting: 'After the meeting (follow-up)',
  no_show: 'When marked as no-show',
}

type Icon = LucideIcon
const triggerStyle: Record<string, { icon: Icon; tone: string }> = {
  booking_confirmed: { icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-600' },
  booking_rescheduled: { icon: CalendarClock, tone: 'bg-amber-50 text-amber-600' },
  booking_cancelled: { icon: XCircle, tone: 'bg-brand-50 text-brand-600' },
  before_meeting: { icon: Bell, tone: 'bg-sky-50 text-sky-600' },
  after_meeting: { icon: ThumbsUp, tone: 'bg-violet-50 text-violet-600' },
  no_show: { icon: UserX, tone: 'bg-slate-100 text-slate-600' },
}

const sample: Record<string, string> = {
  invitee_name: 'Sarah Johnson', invitee_email: 'sarah@example.com', host_name: 'Alex Morgan', event_name: '30-minute Meeting',
  date: 'Monday, January 12, 2027', time: '10:00 AM', datetime: 'Monday, January 12, 2027 at 10:00 AM (America/New_York)',
  timezone: 'America/New_York', duration: '30', location: 'https://meet.example.com/abc-defg-hij', meeting_link: 'https://meet.example.com/abc-defg-hij',
  notes: 'Looking forward to it', cancel_reason: '', manage_link: 'https://yourdomain.com/booking/...', reschedule_link: 'https://yourdomain.com/booking/...&reschedule=1',
  cancel_link: 'https://yourdomain.com/booking/...', booking_page_link: 'https://yourdomain.com/book/alex', answers: 'Answers:\nCompany: Acme Inc', app_name: 'BookMe21.com',
}
const fill = (t: string) => t.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (_, k) => sample[k] ?? '')

const input =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100 disabled:bg-slate-50 disabled:text-ink-mute'
const label = 'mb-1.5 block text-sm font-semibold'

const unitOptions: [number, string][] = [[1, 'minutes'], [60, 'hours'], [1440, 'days']]
const splitOffset = (m: number): [number, number] => (m % 1440 === 0 && m > 0 ? [m / 1440, 1440] : m % 60 === 0 && m > 0 ? [m / 60, 60] : [m, 1])

const blank: Workflow = {
  name: '', channel: 'email', trigger: 'before_meeting', offset_minutes: 60, audience: 'invitee', event_type_id: null,
  subject: '', body: 'Hi {{invitee_name}},\n\n', is_active: true,
}

const templates: { title: string; text: string; w: Workflow }[] = [
  {
    title: 'Booking confirmation', text: 'Sent the moment someone books.',
    w: { ...blank, name: 'Booking confirmation', trigger: 'booking_confirmed', offset_minutes: 0, subject: 'Confirmed: {{event_name}} on {{date}}',
      body: 'Hi {{invitee_name}},\n\nYour {{event_name}} with {{host_name}} is confirmed.\n\nWhen: {{datetime}}\nWhere: {{location}}\n\nNeed to change plans? Reschedule: {{reschedule_link}}\nCancel: {{cancel_link}}\n\nSee you soon!' },
  },
  {
    title: '24-hour reminder', text: 'A day before, so nobody forgets.',
    w: { ...blank, name: '24-hour reminder', trigger: 'before_meeting', offset_minutes: 1440, subject: 'Tomorrow: {{event_name}} at {{time}}',
      body: 'Hi {{invitee_name}},\n\nA quick reminder about your {{event_name}} with {{host_name}} tomorrow at {{time}} ({{timezone}}).\n\nJoin here: {{meeting_link}}\n\nCan\'t make it? {{reschedule_link}}' },
  },
  {
    title: '1-hour SMS reminder', text: 'Short text message an hour before.',
    w: { ...blank, name: '1-hour SMS reminder', channel: 'sms', trigger: 'before_meeting', offset_minutes: 60, subject: '',
      body: 'Hi {{invitee_name}}, your {{event_name}} with {{host_name}} starts at {{time}}. Join: {{meeting_link}}' },
  },
  {
    title: 'Thank-you follow-up', text: 'Say thanks a few hours after the call.',
    w: { ...blank, name: 'Thank-you follow-up', trigger: 'after_meeting', offset_minutes: 120, subject: 'Thanks for meeting, {{invitee_name}}',
      body: 'Hi {{invitee_name}},\n\nThanks for taking the time to meet today. If anything came up afterwards, just reply to this email.\n\nWant to book again? {{booking_page_link}}\n\n{{host_name}}' },
  },
  {
    title: 'No-show follow-up', text: 'Offer a new time to people who missed.',
    w: { ...blank, name: 'No-show follow-up', trigger: 'no_show', offset_minutes: 0, subject: 'We missed you, {{invitee_name}}',
      body: 'Hi {{invitee_name}},\n\nWe missed you at {{event_name}}. No problem, you can pick a new time here: {{booking_page_link}}\n\n{{host_name}}' },
  },
]

function whenText(w: Workflow) {
  if (w.trigger !== 'before_meeting' && w.trigger !== 'after_meeting') return triggerLabels[w.trigger]
  const [n, u] = splitOffset(w.offset_minutes)
  const base = unitOptions.find((o) => o[0] === u)?.[1] ?? 'minutes'
  const unit = n === 1 ? base.slice(0, -1) : base
  return `${n} ${unit} ${w.trigger === 'before_meeting' ? 'before' : 'after'} the meeting`
}

function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; icon?: Icon; disabled?: boolean }[] }) {
  return (
    <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-2xl bg-slate-100 p-1">
      {options.map((o) => {
        const Ic = o.icon
        const on = o.value === value
        return (
          <button type="button" key={o.value} disabled={o.disabled} onClick={() => onChange(o.value)}
            className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold transition disabled:opacity-40 ${on ? 'bg-white text-brand-700 shadow-card' : 'text-ink-soft hover:text-ink'}`}>
            {Ic && <Ic size={15} />}{o.label}
          </button>
        )
      })}
    </div>
  )
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-2xl border border-slate-200 p-4">
      <h3 className="flex items-center gap-2 text-sm font-extrabold">
        <span className="grid h-6 w-6 place-items-center rounded-full bg-brand-600 text-xs text-white">{n}</span>{title}
      </h3>
      {children}
    </section>
  )
}

export default function Workflows() {
  const [meta, setMeta] = useState<Meta | null>(null)
  const [events, setEvents] = useState<{ id: number; name: string }[]>([])
  const [editing, setEditing] = useState<Workflow | null>(null)
  const [amount, setAmount] = useState(1)
  const [unit, setUnit] = useState(60)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<'all' | 'active' | 'paused' | 'email' | 'sms'>('all')
  const bodyRef = useRef<HTMLTextAreaElement>(null)

  const load = async () => setMeta(await get<Meta>('/api/workflows'))
  useEffect(() => {
    load()
    get<{ event_types: { id: number; name: string }[] }>('/api/event-types').then((r) => setEvents(r.event_types)).catch(() => {})
  }, [])

  const open = (w: Workflow) => {
    const [n, u] = splitOffset(w.offset_minutes)
    setAmount(n)
    setUnit(u)
    setError('')
    setEditing(w)
  }

  const timed = editing && (editing.trigger === 'before_meeting' || editing.trigger === 'after_meeting')
  const sms = editing?.channel === 'sms'

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!editing) return
    setBusy(true)
    setError('')
    const payload = { ...editing, offset_minutes: timed ? amount * unit : 0 }
    try {
      if (editing.id) await put(`/api/workflows/${editing.id}`, payload)
      else await post('/api/workflows', payload)
      setEditing(null)
      await load()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const toggle = async (w: Workflow) => {
    await put(`/api/workflows/${w.id}`, { ...w, is_active: !w.is_active })
    await load()
  }

  const remove = async (w: Workflow) => {
    if (!confirm(`Delete "${w.name}"?`)) return
    await del(`/api/workflows/${w.id}`)
    await load()
  }

  const duplicate = async (w: Workflow) => {
    setInfo('')
    try {
      await post('/api/workflows', { ...w, id: undefined, name: `${w.name} (copy)`, is_active: false })
      await load()
      setInfo('Copy created and switched off. Edit it, then turn it on.')
    } catch (err: any) {
      setInfo(err.message)
    }
  }

  const test = async (w: Workflow) => {
    setInfo('')
    try {
      const phone = w.channel === 'sms' ? prompt('Send the test SMS to which phone number? (with country code)') : undefined
      if (w.channel === 'sms' && !phone) return
      const r = await post<{ message: string }>(`/api/workflows/${w.id}/test`, phone ? { phone } : undefined)
      setInfo(r.message)
    } catch (err: any) {
      setInfo(err.message)
    }
  }

  const insertTag = (tag: string) => {
    if (!editing) return
    const el = bodyRef.current
    const text = `{{${tag}}}`
    if (!el) return setEditing({ ...editing, body: editing.body + text })
    const s = el.selectionStart
    const e = el.selectionEnd
    setEditing({ ...editing, body: editing.body.slice(0, s) + text + editing.body.slice(e) })
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(s + text.length, s + text.length) })
  }

  const all = meta?.workflows ?? []
  const stats = useMemo(() => ({
    total: all.length,
    active: all.filter((w) => w.is_active).length,
    email: all.filter((w) => w.channel !== 'sms').length,
    sms: all.filter((w) => w.channel === 'sms').length,
  }), [all])

  const shown = all.filter((w) => {
    if (q && !`${w.name} ${w.subject}`.toLowerCase().includes(q.toLowerCase())) return false
    if (filter === 'active') return w.is_active
    if (filter === 'paused') return !w.is_active
    if (filter === 'email') return w.channel !== 'sms'
    if (filter === 'sms') return w.channel === 'sms'
    return true
  })

  const chips: [typeof filter, string][] = [['all', 'All'], ['active', 'Active'], ['paused', 'Paused'], ['email', 'Email'], ['sms', 'SMS']]

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Workflows</h1>
          <p className="text-sm text-ink-soft">Automatic emails and texts for confirmations, reminders, follow-ups and no-shows.</p>
        </div>
        <button className="btn-primary" onClick={() => open({ ...blank })}><Plus size={16} /> New workflow</button>
      </div>

      <div className="stagger grid grid-cols-2 gap-3 lg:grid-cols-4">
        {([['Total', stats.total, Zap, 'bg-brand-50 text-brand-600'], ['Active', stats.active, CheckCircle2, 'bg-emerald-50 text-emerald-600'],
          ['Email', stats.email, Mail, 'bg-sky-50 text-sky-600'], ['SMS', stats.sms, MessageSquare, 'bg-violet-50 text-violet-600']] as const).map(([l, n, Ic, tone]) => (
          <div key={l} className="panel flex items-center gap-3 p-4">
            <span className={`grid h-11 w-11 place-items-center rounded-2xl ${tone}`}><Ic size={20} /></span>
            <div><p className="text-2xl font-extrabold leading-none">{n}</p><p className="mt-1 text-xs font-bold uppercase tracking-wide text-ink-mute">{l}</p></div>
          </div>
        ))}
      </div>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-extrabold"><Sparkles size={16} className="text-brand-600" /> Quick start</h2>
        <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          {templates.map((t) => {
            const st = triggerStyle[t.w.trigger]
            const Ic = t.w.channel === 'sms' ? MessageSquare : st.icon
            return (
              <button key={t.title} onClick={() => open({ ...t.w })} className="lift panel w-60 shrink-0 p-4 text-left">
                <span className={`grid h-10 w-10 place-items-center rounded-xl ${st.tone}`}><Ic size={19} /></span>
                <p className="mt-3 font-bold">{t.title}</p>
                <p className="mt-0.5 text-xs text-ink-soft">{t.text}</p>
                <p className="mt-3 text-xs font-bold text-brand-600">Use template →</p>
              </button>
            )
          })}
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] flex-1">
          <Search size={16} className="absolute left-3.5 top-3 text-ink-mute" />
          <input className={`${input} pl-10`} placeholder="Search workflows" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
          {chips.map(([k, l]) => (
            <button key={k} onClick={() => setFilter(k)} className={`shrink-0 rounded-full px-3.5 py-2 text-sm font-bold transition ${filter === k ? 'bg-brand-600 text-white' : 'bg-white text-ink-soft shadow-card hover:text-ink'}`}>{l}</button>
          ))}
        </div>
      </div>

      {info && <p className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-semibold">{info}</p>}
      {!meta && <div className="skeleton h-40" />}

      {meta && shown.length === 0 && (
        <div className="panel p-10 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600"><Zap size={26} /></span>
          <p className="mt-3 font-extrabold">{all.length ? 'No workflows match' : 'No workflows yet'}</p>
          <p className="text-sm text-ink-soft">{all.length ? 'Try another search or filter.' : 'Pick a quick start template above or create your own.'}</p>
        </div>
      )}

      <div className="stagger grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {shown.map((w) => {
          const st = triggerStyle[w.trigger] ?? triggerStyle.booking_confirmed
          const Ic = st.icon
          const ev = w.event_type_id ? events.find((e) => e.id === w.event_type_id)?.name ?? 'One event type' : 'All event types'
          return (
            <div key={w.id} className={`lift panel flex flex-col p-5 ${w.is_active ? '' : 'opacity-80'}`}>
              <div className="flex items-start gap-3">
                <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${st.tone}`}><Ic size={21} /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-extrabold">{w.name}</p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    <span className={`chip ${w.channel === 'sms' ? 'bg-violet-50 text-violet-700' : 'bg-sky-50 text-sky-700'}`}>{w.channel === 'sms' ? 'SMS' : 'Email'}</span>
                    <span className={`chip ${w.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{w.is_active ? 'Active' : 'Paused'}</span>
                  </div>
                </div>
              </div>

              <div className="mt-4 space-y-1.5 text-sm">
                <p className="flex items-center gap-2 font-semibold"><Clock size={14} className="shrink-0 text-ink-mute" />{whenText(w)}</p>
                <p className="flex items-center gap-2 text-ink-soft"><Users size={14} className="shrink-0 text-ink-mute" />To {w.audience === 'host' ? 'the host' : 'the guest'} · {ev}</p>
              </div>

              <p className="mt-3 line-clamp-2 flex-1 rounded-xl bg-slate-50 px-3 py-2 text-xs leading-relaxed text-ink-soft">
                {w.channel === 'sms' ? w.body : <><b className="text-ink">{w.subject}</b><br />{w.body}</>}
              </p>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <Toggle checked={w.is_active} onChange={() => toggle(w)} label={`${w.name} on or off`} />
                <div className="flex gap-1.5">
                  <button className="btn-ghost !px-2.5 !py-2" title="Send a test" onClick={() => test(w)}><Send size={15} /></button>
                  <button className="btn-ghost !px-2.5 !py-2" title="Duplicate" onClick={() => duplicate(w)}><Copy size={15} /></button>
                  <button className="btn-ghost !px-2.5 !py-2" title="Edit" onClick={() => open(w)}><Pencil size={15} /></button>
                  <button className="btn-ghost !px-2.5 !py-2 hover:!text-brand-600" title="Delete" onClick={() => remove(w)}><Trash2 size={15} /></button>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {editing && meta && (
        <div className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-slate-900/50 backdrop-blur-sm sm:items-start sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && setEditing(null)}>
          <form onSubmit={save} className="page-in w-full max-w-5xl rounded-t-3xl bg-white shadow-2xl sm:my-6 sm:rounded-3xl">
            <div className="sticky top-0 z-10 flex items-center justify-between rounded-t-3xl border-b border-slate-100 bg-white/95 px-5 py-4 backdrop-blur sm:px-7">
              <div>
                <h2 className="text-lg font-extrabold">{editing.id ? 'Edit workflow' : 'New workflow'}</h2>
                <p className="text-xs text-ink-soft">{whenText({ ...editing, offset_minutes: timed ? amount * unit : 0 })}</p>
              </div>
              <button type="button" className="btn-ghost !p-2" aria-label="Close" onClick={() => setEditing(null)}><X size={16} /></button>
            </div>

            <div className="grid gap-5 p-5 sm:p-7 lg:grid-cols-[1.1fr_1fr]">
              <div className="space-y-4">
                <div><label className={label}>Name</label>
                  <input className={input} required placeholder="e.g. 24-hour reminder" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></div>

                <Step n={1} title="When should it run?">
                  <select className={input} value={editing.trigger} onChange={(e) => setEditing({ ...editing, trigger: e.target.value })}>
                    {meta.triggers.map((t) => <option key={t} value={t}>{triggerLabels[t]}</option>)}</select>
                  {timed && (
                    <div><label className={label}>{editing.trigger === 'before_meeting' ? 'How long before' : 'How long after it ends'}</label>
                      <div className="flex gap-2">
                        <input className={input} type="number" min={1} value={amount} onChange={(e) => setAmount(Math.max(1, Number(e.target.value)))} />
                        <select className={input} value={unit} onChange={(e) => setUnit(Number(e.target.value))}>
                          {unitOptions.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                      </div></div>
                  )}
                  <div><label className={label}>Event type</label>
                    <select className={input} value={editing.event_type_id ?? ''} onChange={(e) => setEditing({ ...editing, event_type_id: e.target.value ? Number(e.target.value) : null })}>
                      <option value="">All event types</option>{events.map((ev) => <option key={ev.id} value={ev.id}>{ev.name}</option>)}</select></div>
                </Step>

                <Step n={2} title="Who gets it, and how?">
                  <Segmented value={(editing.channel ?? 'email') as 'email' | 'sms'}
                    onChange={(v) => setEditing({ ...editing, channel: v, audience: v === 'sms' ? 'invitee' : editing.audience })}
                    options={[{ value: 'email', label: 'Email', icon: Mail }, { value: 'sms', label: 'SMS', icon: MessageSquare }]} />
                  <Segmented value={editing.audience} onChange={(v) => setEditing({ ...editing, audience: v })}
                    options={[{ value: 'invitee', label: 'The guest', icon: Users }, { value: 'host', label: 'The host', icon: Users, disabled: sms }]} />
                  {sms && <p className="text-xs text-ink-soft">SMS goes to the guest only, needs the SMS add-on and the guest's phone number.</p>}
                </Step>

                <Step n={3} title="Write the message">
                  {!sms && <div><label className={label}>Subject</label>
                    <input className={input} required value={editing.subject} onChange={(e) => setEditing({ ...editing, subject: e.target.value })} /></div>}
                  <div><label className={label}>Message</label>
                    <textarea ref={bodyRef} className={`${input} font-mono`} rows={sms ? 5 : 11} required maxLength={sms ? 600 : undefined} value={editing.body} onChange={(e) => setEditing({ ...editing, body: e.target.value })} />
                    {sms && <p className="mt-1 text-xs text-ink-soft">{fill(editing.body).length} characters after filling in the details. About 160 characters = 1 SMS segment.</p>}</div>
                  <div>
                    <p className="mb-1.5 text-xs font-semibold text-ink-soft">Click to insert:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {meta.merge_tags.map((t) => (
                        <button type="button" key={t} onClick={() => insertTag(t)} className="chip bg-slate-100 text-xs transition hover:bg-brand-50 hover:text-brand-700">{`{{${t}}}`}</button>
                      ))}
                    </div>
                  </div>
                </Step>
              </div>

              <div className="lg:sticky lg:top-24 lg:self-start">
                <label className={label}>Live preview <span className="font-normal text-ink-mute">(sample data)</span></label>
                {sms ? (
                  <div className="mx-auto w-full max-w-[300px] rounded-[2rem] border-[6px] border-slate-800 bg-slate-100 p-3">
                    <p className="mb-2 text-center text-[10px] font-bold uppercase tracking-wider text-ink-mute">Text message</p>
                    <div className="rounded-2xl rounded-bl-md bg-white p-3 text-sm leading-snug shadow-card"><p className="whitespace-pre-wrap break-words">{fill(editing.body) || '...'}</p></div>
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-card">
                    <div className="flex items-center gap-1.5 bg-slate-200/70 px-3 py-2"><i className="h-2.5 w-2.5 rounded-full bg-brand-400" /><i className="h-2.5 w-2.5 rounded-full bg-amber-300" /><i className="h-2.5 w-2.5 rounded-full bg-emerald-400" /></div>
                    <div className="bg-brand-600 px-4 py-3 text-sm font-extrabold text-white">{sample.app_name}</div>
                    <div className="space-y-2 bg-white p-4 text-sm">
                      <p className="font-bold">{fill(editing.subject) || 'Subject'}</p><hr />
                      <p className="whitespace-pre-wrap break-words leading-relaxed">{fill(editing.body)}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 rounded-b-3xl border-t border-slate-100 bg-white/95 px-5 py-4 backdrop-blur sm:px-7">
              <label className="flex items-center gap-3 text-sm font-bold">
                <Toggle checked={editing.is_active} onChange={(v) => setEditing({ ...editing, is_active: v })} label="Active" /> {editing.is_active ? 'Active' : 'Paused'}
              </label>
              <div className="flex items-center gap-3">
                {error && <p className="max-w-xs text-sm font-semibold text-brand-700">{error}</p>}
                <button type="button" className="btn-ghost" onClick={() => setEditing(null)}>Cancel</button>
                <button className="btn-primary" disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : 'Save workflow'}</button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
