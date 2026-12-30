import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft, ArrowRight, Bell, CalendarCheck, CalendarDays, FileSignature, Layers, Link2, Plug, PartyPopper, Plus, Grid2x2, Settings, Sparkles, UserSquare2, X,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { withBase } from '../lib/sp'

type Step = {
  id: string
  /** value of the data-tour attribute to spotlight; omit for a centred card */
  target?: string
  icon: typeof Layers
  title: string
  body: string
}

/**
 * Every step whose target is not on screen (hidden on this device, or a page the person's role cannot see)
 * is dropped when the tour starts, so phones get the tab-bar steps and desktops get the sidebar steps.
 */
const STEPS: Step[] = [
  { id: 'welcome', icon: Sparkles, title: 'Welcome to {app}!', body: 'Take a 1-minute tour of the main areas. You can skip it any time and replay it later from your profile menu.' },
  { id: 'event-types', target: 'nav/event-types', icon: Layers, title: 'Event Types', body: 'Create the kinds of meetings people can book, like a 30-minute call. Each one gets its own booking link, availability and meeting app.' },
  { id: 'booking-link', target: 'booking-link', icon: Link2, title: 'Your booking link', body: 'Copy this link and share it on WhatsApp, email or your website. Clients pick a free time and the meeting lands in your calendar.' },
  { id: 'add', target: 'tab-add', icon: Plus, title: 'Schedule in one tap', body: 'Use the + button to book a meeting yourself: pick a date, a contact and a time.' },
  { id: 'calendar', target: 'nav/calendar', icon: CalendarDays, title: 'Calendar', body: 'See all meetings by day, week or month. Tap a day to see its agenda or add a meeting.' },
  { id: 'bookings', target: 'nav/bookings', icon: CalendarCheck, title: 'Bookings', body: 'Every upcoming and past booking in one list. Reschedule, cancel or mark a no-show from here.' },
  { id: 'contacts', target: 'nav/contacts', icon: UserSquare2, title: 'Contacts (CRM)', body: 'People who book with you are saved here automatically, with their history, notes and tags.' },
  { id: 'contracts', target: 'nav/contracts', icon: FileSignature, title: 'Contracts & Invoices', body: 'Send a contract for e-signature, create invoices and track who has signed or paid, all without leaving the app.' },
  { id: 'integrations', target: 'nav/integrations', icon: Plug, title: 'Integrations', body: 'Connect Google Calendar, Zoom, Outlook, Teams or Webex so busy times block slots and meeting links are created for you.' },
  { id: 'more', target: 'tab-more', icon: Grid2x2, title: 'Everything else is under More', body: 'Contacts, Contracts, Invoices, Analytics, Integrations and Settings are all here.' },
  { id: 'bell', target: 'bell', icon: Bell, title: 'Notifications & reminder tones', body: 'New bookings, signed contracts and paid invoices show up here. Tap the sliders icon inside to pick your reminder tone and volume.' },
  { id: 'settings', target: 'nav/settings', icon: Settings, title: 'Settings', body: 'Set your logo and colours, your business details and your email (SMTP) so confirmations and contracts go out under your name.' },
  { id: 'done', icon: PartyPopper, title: "You're all set!", body: 'A good first step: create your first Event Type and share the link.' },
]

const KEY = () => `mh_tour_v1:${withBase('/')}`

export const tourSeen = (userId?: number | string) => {
  try { return localStorage.getItem(`${KEY()}:${userId ?? ''}`) === '1' } catch { return true }
}
const markSeen = (userId?: number | string) => { try { localStorage.setItem(`${KEY()}:${userId ?? ''}`, '1') } catch { /* private mode */ } }

const visible = (sel?: string): HTMLElement | undefined => {
  if (!sel) return undefined
  return (Array.from(document.querySelectorAll(`[data-tour="${sel}"]`)) as HTMLElement[]).find((el) => {
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  })
}

type Box = { top: number; left: number; width: number; height: number }

/** Guided product tour: spotlight + tooltip card, skippable, replayable via the "start-tour" window event. */
export default function ProductTour() {
  const { user, branding } = useApp()
  const navigate = useNavigate()
  const [steps, setSteps] = useState<Step[] | null>(null)
  const [i, setI] = useState(0)
  const [box, setBox] = useState<Box | null>(null)
  const [cardH, setCardH] = useState(220)
  const [vw, setVw] = useState(window.innerWidth)
  const [vh, setVh] = useState(window.innerHeight)
  const cardRef = useRef<HTMLDivElement>(null)

  const start = useCallback(() => {
    const list = STEPS.filter((s) => !s.target || visible(s.target))
    setI(0)
    setSteps(list)
    markSeen(user?.id)
  }, [user?.id])

  const close = useCallback(() => { setSteps(null); setBox(null); markSeen(user?.id) }, [user?.id])

  useEffect(() => {
    const h = () => start()
    window.addEventListener('start-tour', h)
    return () => window.removeEventListener('start-tour', h)
  }, [start])

  const step = steps?.[i]

  // measure the spotlighted element now, and keep it in sync with scrolling / resizing / layout changes
  const measure = useCallback(() => {
    setVw(window.innerWidth); setVh(window.innerHeight)
    const el = visible(step?.target)
    if (!el) { setBox(null); return }
    const r = el.getBoundingClientRect()
    setBox({ top: r.top, left: r.left, width: r.width, height: r.height })
  }, [step])

  useLayoutEffect(() => {
    if (!step) return
    visible(step.target)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    measure()
  }, [step, measure])

  useEffect(() => {
    if (!steps) return
    const id = window.setInterval(measure, 250)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => { window.clearInterval(id); window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true) }
  }, [steps, measure])

  useLayoutEffect(() => { if (cardRef.current) setCardH(cardRef.current.offsetHeight) }, [step, steps, vw])

  const total = steps?.length ?? 0
  const next = useCallback(() => { if (i < total - 1) setI(i + 1); else close() }, [i, total, close])
  const back = useCallback(() => { if (i > 0) setI(i - 1) }, [i])

  useEffect(() => {
    if (!steps) return
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      else if (e.key === 'ArrowRight' || e.key === 'Enter') next()
      else if (e.key === 'ArrowLeft') back()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [steps, next, back, close])

  if (!steps || !step) return null

  const phone = vw < 768
  const cw = phone ? Math.min(vw - 24, 380) : 350
  const pad = 8
  const hole = box && { top: box.top - pad, left: box.left - pad, width: box.width + pad * 2, height: box.height + pad * 2 }

  let top: number, left: number
  if (!hole) {
    top = Math.max(12, (vh - cardH) / 2); left = (vw - cw) / 2
  } else if (phone) {
    const mid = hole.top + hole.height / 2
    left = (vw - cw) / 2
    top = mid > vh / 2 ? Math.max(12, hole.top - cardH - 14) : Math.min(vh - cardH - 12, hole.top + hole.height + 14)
  } else {
    const gap = 16
    const fitsRight = hole.left + hole.width + gap + cw <= vw - 12
    const fitsLeft = hole.left - gap - cw >= 12
    const fitsBelow = hole.top + hole.height + gap + cardH <= vh - 12
    if (fitsRight) { left = hole.left + hole.width + gap; top = hole.top + hole.height / 2 - cardH / 2 }
    else if (fitsLeft) { left = hole.left - gap - cw; top = hole.top + hole.height / 2 - cardH / 2 }
    else if (fitsBelow) { top = hole.top + hole.height + gap; left = hole.left + hole.width / 2 - cw / 2 }
    else { top = hole.top - gap - cardH; left = hole.left + hole.width / 2 - cw / 2 }
    left = Math.min(Math.max(12, left), vw - cw - 12)
    top = Math.min(Math.max(12, top), vh - cardH - 12)
  }

  const Icon = step.icon
  const last = i === total - 1
  const title = step.title.replace('{app}', branding.app_name || 'BookMe21.com')

  return (
    <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label="Product tour">
      {/* dim layer: a hole around the target, or a plain dim for centred cards */}
      {hole
        ? <div className="pointer-events-none fixed rounded-2xl ring-2 ring-brand-400 transition-all duration-300 ease-out" style={{ top: hole.top, left: hole.left, width: hole.width, height: hole.height, boxShadow: '0 0 0 9999px rgba(15,23,42,.62)' }} />
        : <div className="fixed inset-0 bg-slate-900/60" />}
      {/* swallow clicks outside the card so nothing underneath is triggered mid-tour */}
      <div className="fixed inset-0" onClick={(e) => e.stopPropagation()} />

      <div ref={cardRef} className="fixed rounded-2xl bg-white p-5 shadow-2xl transition-all duration-300 ease-out" style={{ top, left, width: cw }}>
        <button onClick={close} aria-label="Skip tour" className="absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-full text-ink-mute hover:bg-slate-100"><X size={16} /></button>
        <div className="mb-3 flex items-center gap-3 pr-6">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-600 text-white shadow-brand"><Icon size={20} /></span>
          <h2 className="text-base font-extrabold leading-tight">{title}</h2>
        </div>
        <p className="text-sm leading-relaxed text-ink-soft">{step.body}</p>

        <div className="mt-4 flex items-center justify-center gap-1.5" aria-hidden="true">
          {steps.map((s, n) => <span key={s.id} className={`h-1.5 rounded-full transition-all ${n === i ? 'w-5 bg-brand-600' : 'w-1.5 bg-slate-200'}`} />)}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          {!last
            ? <button onClick={close} className="text-sm font-semibold text-ink-soft hover:text-brand-600">Skip tour</button>
            : <span className="text-xs text-ink-mute">Replay: profile menu → Product tour</span>}
          <div className="flex items-center gap-2">
            {i > 0 && <button onClick={back} className="btn-ghost !px-3 !py-2" aria-label="Back"><ArrowLeft size={16} /></button>}
            {last ? (
              <>
                <button onClick={close} className="btn-ghost !py-2">Finish</button>
                <button onClick={() => { close(); navigate('/event-types') }} className="btn-primary !py-2">Create event type</button>
              </>
            ) : (
              <button onClick={next} className="btn-primary !py-2">{i === 0 ? 'Start tour' : 'Next'} <ArrowRight size={16} /></button>
            )}
          </div>
        </div>
        {!last && i > 0 && <p className="mt-2 text-center text-[11px] text-ink-mute">{i} of {total - 2}</p>}
      </div>
    </div>
  )
}
