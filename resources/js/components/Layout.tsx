import BrandIcon from './BrandIcon'
import { withBase } from '../lib/sp'
import { LegalLinks, MadeBy } from './LegalFooter'
import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3, Bell, CalendarCheck, Check, CalendarDays, ChevronDown, Download, FileSignature, FileText,
  CreditCard, Compass, GitBranch, Grid2x2, Home, Layers, Link2, LogOut, Plug, Plus, Search, Settings, Share, Sparkles, Users, UserSquare2, WifiOff, X, Zap,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import AiChat from './AiChat'
import ScheduleModal from './ScheduleModal'
import { get } from '../lib/api'
import NotificationBell from './NotificationBell'
import ProductTour, { tourSeen } from './ProductTour'
import { useInstall, useOnline } from '../lib/pwa'

type NavItem = { to: string; label: string; short: string; icon: typeof Home; end?: boolean; admin?: boolean; billing?: boolean }

const nav: NavItem[] = [
  { to: '/', label: 'Dashboard', short: 'Home', icon: Home, end: true },
  { to: '/calendar', label: 'Calendar', short: 'Calendar', icon: CalendarDays },
  { to: '/event-types', label: 'Event Types', short: 'Events', icon: Layers },
  { to: '/bookings', label: 'Bookings', short: 'Bookings', icon: CalendarCheck },
  { to: '/contacts', label: 'Contacts (CRM)', short: 'Contacts', icon: UserSquare2 },
  { to: '/forms', label: 'Forms & Routing', short: 'Forms', icon: GitBranch, admin: true },
  { to: '/contracts', label: 'Contracts', short: 'Contracts', icon: FileSignature },
  { to: '/invoices', label: 'Invoices', short: 'Invoices', icon: FileText },
  { to: '/analytics', label: 'Analytics', short: 'Analytics', icon: BarChart3 },
  { to: '/team', label: 'Team', short: 'Team', icon: Users, admin: true },
  { to: '/workflows', label: 'Workflows', short: 'Flows', icon: Zap, admin: true },
  { to: '/integrations', label: 'Integrations', short: 'Apps', icon: Plug },
  { to: '/addons', label: 'Add-ons', short: 'Add-ons', icon: Sparkles, admin: true },
  { to: '/billing', label: 'Plan & billing', short: 'Billing', icon: CreditCard, admin: true, billing: true },
  { to: '/settings', label: 'Settings', short: 'Settings', icon: Settings, admin: true },
]

/** The four destinations pinned to the phone tab bar (the rest live under "More"). */
const TAB_ROUTES = ['/', '/calendar', '/bookings']

/** Copy the public booking link; falls back for browsers that block the async clipboard API. */
function useCopyLink() {
  const { user } = useApp()
  const link = `${location.origin}${withBase('/book/' + (user?.slug ?? ''))}`
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    let ok = false
    try {
      await navigator.clipboard.writeText(link)
      ok = true
    } catch {
      const t = document.createElement('textarea')
      t.value = link
      t.style.position = 'fixed'
      t.style.opacity = '0'
      document.body.appendChild(t)
      t.select()
      try { ok = document.execCommand('copy') } catch { ok = false }
      document.body.removeChild(t)
    }
    if (!ok) window.prompt('Copy your booking link:', link)
    setCopied(ok)
    if (ok) setTimeout(() => setCopied(false), 2000)
  }
  return { link, copied, copy }
}

const initials = (s: string) => s.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()

function Logo() {
  const { branding } = useApp()
  if (branding.logo_url) {
    return <img src={branding.logo_url} alt={branding.app_name} style={{ height: branding.logo_size || 36 }} className="mx-2 max-w-[210px] object-contain object-left" />
  }
  return (
    <div className="flex items-center gap-2.5 px-2">
      <BrandIcon size={38} />
      <span className="truncate text-xl font-extrabold tracking-tight">{branding.app_name}</span>
    </div>
  )
}

function Sidebar() {
  const { user, branding } = useApp()
  const items = nav.filter((n) => (!n.admin || user?.role === 'admin') && (!n.billing || branding.billing_live))
  const { link, copied, copy } = useCopyLink()

  return (
    <div className="flex h-full flex-col gap-3 p-4">
      <Logo />
      <nav className="sidebar-scroll -mx-1 flex-1 space-y-0.5 overflow-y-auto overflow-x-hidden px-1">
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            data-tour={`nav${to}`}
            className={({ isActive }) =>
              `nav-link group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition-all duration-200 ${
                isActive
                  ? 'bg-brand-600 text-white shadow-brand'
                  : 'text-ink-soft hover:bg-brand-50 hover:pl-4 hover:text-brand-700'
              }`
            }
          >
            <Icon size={18} className="transition-transform duration-200 group-hover:scale-110" />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* compact booking-link card */}
      <div data-tour="booking-link" className="rounded-2xl border border-brand-100 bg-gradient-to-br from-brand-50 to-white p-3">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-brand-600 shadow-card"><CalendarDays size={18} /></span>
          <div className="min-w-0">
            <p className="text-[13px] font-bold leading-tight">Your Booking Page</p>
            <a href={link} target="_blank" rel="noreferrer" className="block truncate text-[11px] font-semibold text-brand-600 hover:underline" title={link}>{link.replace(/^https?:\/\//, '')}</a>
          </div>
        </div>
        <button className="btn-primary mt-2.5 w-full !py-1.5 text-xs" onClick={copy}>
          {copied ? <><Check size={14} /> Link copied!</> : <><Link2 size={14} /> Copy Booking Link</>}
        </button>
      </div>

      <div className="flex items-center justify-between gap-2 px-1">
        <LegalLinks short className="!text-[11px]" />
        <MadeBy className="shrink-0 !px-2 !py-0.5 !text-[10px]" />
      </div>
    </div>
  )
}

function Rail() {
  const { user, branding } = useApp()
  const items = nav.filter((n) => (!n.admin || user?.role === 'admin') && (!n.billing || branding.billing_live))
  const { copied, copy } = useCopyLink()
  return (
    <div className="flex h-full flex-col items-center gap-3 py-4">
      <BrandIcon size={40} />
      <nav className="no-scrollbar flex w-full flex-1 flex-col items-center gap-1 overflow-y-auto px-2">
        {items.map(({ to, short, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} title={short} data-tour={`nav${to}`}
            className={({ isActive }) => `flex w-full flex-col items-center gap-1 rounded-xl py-2 text-[10px] font-semibold transition ${isActive ? 'bg-brand-600 text-white shadow-brand' : 'text-ink-soft hover:bg-brand-50 hover:text-brand-700'}`}>
            <Icon size={20} />{short}
          </NavLink>
        ))}
      </nav>
      <button onClick={copy} data-tour="booking-link" title="Copy booking link" aria-label="Copy booking link" className="grid h-11 w-11 place-items-center rounded-xl border border-brand-100 bg-brand-50 text-brand-700">
        {copied ? <Check size={18} /> : <Link2 size={18} />}
      </button>
    </div>
  )
}

function InstallRow({ onDone }: { onDone?: () => void }) {
  const { canInstall, iosHint, install } = useInstall()
  const [ios, setIos] = useState(false)
  if (!canInstall && !iosHint) return null
  return (
    <>
      <button
        className="flex w-full items-center gap-3 rounded-2xl bg-brand-50 px-4 py-3.5 text-left"
        onClick={async () => { if (canInstall) { await install(); onDone?.() } else setIos(!ios) }}
      >
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-600 text-white"><Download size={18} /></span>
        <span className="flex-1"><b className="block text-sm">Install app</b><span className="text-xs text-ink-soft">Add to your home screen, opens full screen</span></span>
      </button>
      {ios && (
        <p className="rounded-2xl bg-slate-50 px-4 py-3 text-xs text-ink-soft">
          Tap <Share size={13} className="mx-0.5 inline -translate-y-px" /> <b>Share</b> in Safari, then choose <b>Add to Home Screen</b>.
        </p>
      )}
    </>
  )
}

/** Phone: bottom tab bar with a centre "+" action, like a native app. */
function TabBar({ onAdd, onMore, moreActive }: { onAdd: () => void; onMore: () => void; moreActive: boolean }) {
  const tab = (to: string, label: string, Icon: typeof Home) => (
    <NavLink key={to} to={to} end={to === '/'} data-tour={`nav${to}`}
      className={({ isActive }) => `relative flex flex-1 flex-col items-center gap-0.5 pt-2 text-[10.5px] font-semibold transition active:scale-95 ${isActive ? 'text-brand-600' : 'text-ink-mute'}`}>
      {({ isActive }) => (<>
        <span className={`absolute top-0 h-[3px] w-8 rounded-b-full bg-brand-600 transition ${isActive ? 'opacity-100' : 'opacity-0'}`} />
        <Icon size={22} strokeWidth={isActive ? 2.5 : 2} />{label}
      </>)}
    </NavLink>
  )
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/70 bg-white/90 backdrop-blur-xl md:hidden" aria-label="Main">
      <div className="flex h-16 items-stretch px-1">
        {tab('/', 'Home', Home)}
        {tab('/calendar', 'Calendar', CalendarDays)}
        <div className="flex flex-1 justify-center">
          <button onClick={onAdd} data-tour="tab-add" aria-label="Schedule a meeting"
            className="-mt-5 grid h-14 w-14 place-items-center rounded-full bg-brand-600 text-white shadow-brand ring-4 ring-white transition active:scale-90">
            <Plus size={28} strokeWidth={2.5} />
          </button>
        </div>
        {tab('/bookings', 'Bookings', CalendarCheck)}
        <button onClick={onMore} data-tour="tab-more" className={`flex flex-1 flex-col items-center gap-0.5 pt-2 text-[10.5px] font-semibold transition active:scale-95 ${moreActive ? 'text-brand-600' : 'text-ink-mute'}`}>
          <Grid2x2 size={22} strokeWidth={moreActive ? 2.5 : 2} />More
        </button>
      </div>
    </nav>
  )
}

/** Phone: "More" bottom sheet = app launcher grid + quick actions. */
function MoreSheet({ onClose }: { onClose: () => void }) {
  const { user, logout, branding } = useApp()
  const navigate = useNavigate()
  const { link, copied, copy } = useCopyLink()
  const items = nav.filter((n) => !TAB_ROUTES.includes(n.to) && (!n.admin || user?.role === 'admin') && (!n.billing || branding.billing_live))
  if (!user) return null
  return (
    <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="More">
      <div className="fade-in absolute inset-0 bg-slate-900/45" onClick={onClose} />
      <div className="sheet-up absolute inset-x-0 bottom-0 max-h-[88dvh] overflow-y-auto rounded-t-3xl bg-white px-4 pt-3 shadow-2xl" style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}>
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-300" />
        <div className="mb-4 flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-full bg-brand-600 text-base font-bold text-white">{initials(user.name)}</div>
          <div className="min-w-0 flex-1"><p className="truncate font-extrabold">{user.name}</p><p className="truncate text-xs text-ink-soft">{user.email}</p></div>
          <button onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full bg-slate-100"><X size={18} /></button>
        </div>

        <div className="grid grid-cols-4 gap-2.5">
          {items.map(({ to, short, icon: Icon }) => (
            <NavLink key={to} to={to} onClick={onClose}
              className={({ isActive }) => `flex flex-col items-center gap-1.5 rounded-2xl px-1 py-3 text-[11px] font-semibold transition active:scale-95 ${isActive ? 'bg-brand-600 text-white shadow-brand' : 'bg-slate-50 text-ink'}`}>
              {({ isActive }) => (<><Icon size={22} className={isActive ? '' : 'text-brand-600'} />{short}</>)}
            </NavLink>
          ))}
        </div>

        <div className="mt-4 space-y-2.5">
          <button onClick={copy} className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 px-4 py-3.5 text-left">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-600">{copied ? <Check size={18} /> : <Link2 size={18} />}</span>
            <span className="min-w-0 flex-1"><b className="block text-sm">{copied ? 'Link copied!' : 'Copy booking link'}</b><span className="block truncate text-xs text-ink-soft">{link.replace(/^https?:\/\//, '')}</span></span>
          </button>
          <InstallRow onDone={onClose} />
          <button onClick={() => { onClose(); setTimeout(() => window.dispatchEvent(new Event('start-tour')), 250) }} className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 px-4 py-3.5 text-left">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-600"><Compass size={18} /></span>
            <span className="min-w-0 flex-1"><b className="block text-sm">Product tour</b><span className="block text-xs text-ink-soft">A quick walkthrough of the app</span></span>
          </button>
          <button onClick={async () => { await logout(); navigate('/login') }} className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-sm font-bold text-brand-700">
            <LogOut size={18} /> Sign out
          </button>
          <div className="flex flex-col items-center gap-2 pt-2"><LegalLinks /><MadeBy /></div>
        </div>
      </div>
    </div>
  )
}

function InstallMenuItem({ onDone }: { onDone: () => void }) {
  const { canInstall, install } = useInstall()
  if (!canInstall) return null
  return (
    <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold hover:bg-slate-50" onClick={async () => { await install(); onDone() }}>
      <Download size={16} /> Install app
    </button>
  )
}

function ProfileMenu() {
  const { user, logout } = useApp()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  if (!user) return null

  return (
    <div className="relative" ref={ref}>
      <button className="flex items-center gap-2.5 rounded-xl p-1 pr-2 hover:bg-slate-100" onClick={() => setOpen(!open)}>
        <div className="grid h-9 w-9 place-items-center rounded-full bg-brand-600 text-sm font-bold text-white">{initials(user.name)}</div>
        <div className="hidden text-left leading-tight sm:block">
          <p className="text-sm font-bold">{user.name}</p>
          <p className="text-xs text-ink-soft">{user.role === 'admin' ? 'Administrator' : 'Member'}</p>
        </div>
        <ChevronDown size={16} className="hidden text-ink-soft sm:block" />
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 w-52 rounded-xl border border-slate-100 bg-white p-1.5 shadow-card">
          <p className="truncate px-3 py-2 text-xs text-ink-soft">{user.email}</p>
          <InstallMenuItem onDone={() => setOpen(false)} />
          <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold hover:bg-slate-50" onClick={() => { setOpen(false); window.dispatchEvent(new Event('start-tour')) }}>
            <Compass size={16} /> Product tour
          </button>
          <button
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-50"
            onClick={async () => {
              await logout()
              navigate('/login')
            }}
          >
            <LogOut size={16} /> Sign out
          </button>
        </div>
      )}
    </div>
  )
}

export default function Layout() {
  const [more, setMore] = useState(false)
  const [schedule, setSchedule] = useState(false)
  const [ai, setAi] = useState(false)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const online = useOnline()
  const { user, branding, impersonating } = useApp()

  useEffect(() => {
    const load = () => get<{ ai: boolean }>('/api/addons/status').then((r) => setAi(r.ai)).catch(() => {})
    load()
    window.addEventListener('addons-changed', load)
    return () => window.removeEventListener('addons-changed', load)
  }, [])

  useEffect(() => { setMore(false) }, [pathname])

  // First visit of the dashboard: offer the tour once per person (replay from the profile menu).
  useEffect(() => {
    if (!user || impersonating || pathname !== '/' || tourSeen(user.id)) return
    const t = window.setTimeout(() => window.dispatchEvent(new Event('start-tour')), 1200)
    return () => window.clearTimeout(t)
  }, [user, impersonating, pathname])

  const onTabRoute = TAB_ROUTES.includes(pathname)

  return (
    <div className="flex h-full">
      {/* thin brand progress bar that sweeps across the top on every page change */}
      <div key={`bar-${pathname}`} className="route-bar" aria-hidden="true" />
      {/* Desktop: full sidebar. Tablet: compact icon rail. Phone: bottom tab bar (below). */}
      <aside className="hidden w-64 shrink-0 border-r border-white/70 bg-white/70 backdrop-blur lg:block">
        <Sidebar />
      </aside>
      <aside className="pt-safe hidden w-[84px] shrink-0 border-r border-white/70 bg-white/70 backdrop-blur md:block lg:hidden">
        <Rail />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {!online && (
          <div className="pt-safe flex items-center justify-center gap-2 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white">
            <WifiOff size={14} /> You're offline. Changes can't be saved until you reconnect.
          </div>
        )}
        <header className="pt-safe sticky top-0 z-20 border-b border-white/70 bg-white/80 backdrop-blur-xl">
          <div className="flex items-center gap-3 px-4 py-2.5 sm:px-6 md:py-3">
            {/* phone: brand mark + app name (each page shows its own large title) */}
            <div className="flex min-w-0 items-center gap-2.5 md:hidden">
              {(branding.favicon_url || branding.logo_url)
                ? <img src={(branding.favicon_url || branding.logo_url)!} alt="" style={{ height: branding.icon_size || 32, width: branding.icon_size || 32 }} className="shrink-0 rounded-lg object-contain" />
                : <BrandIcon size={32} />}
              <p className="truncate text-lg font-extrabold tracking-tight">{branding.app_name}</p>
            </div>

            <div className="relative hidden max-w-xl flex-1 md:block">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-mute" />
              <input
                placeholder="Search bookings, contacts, events..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-16 text-sm outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
              />
              <kbd className="absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-ink-soft lg:block">
                Ctrl K
              </kbd>
            </div>

            <div className="ml-auto flex items-center gap-1.5 sm:gap-3">
              <div data-tour="bell"><NotificationBell /></div>
              <div className="hidden md:block"><ProfileMenu /></div>
              {/* phone: avatar opens the More sheet */}
              {user && <button className="grid h-9 w-9 place-items-center rounded-full bg-brand-600 text-xs font-bold text-white md:hidden" onClick={() => setMore(true)} aria-label="Account menu">{initials(user.name)}</button>}
            </div>
          </div>
        </header>

        {impersonating && <div className="bg-amber-100 px-4 py-1.5 text-center text-xs font-bold text-amber-900">Support session: you are signed in as this workspace's admin.</div>}
        {user?.role === 'admin' && branding.billing_live && branding.trial_days_left != null && branding.trial_days_left <= 7 && (
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-brand-600 px-4 py-2 text-center text-xs font-bold text-white sm:text-sm">
            {branding.trial_days_left >= 0 ? `Your free trial ends in ${branding.trial_days_left} day${branding.trial_days_left === 1 ? '' : 's'}.` : 'Your free trial has ended.'}
            <NavLink to="/billing" className="rounded-full bg-white px-3 py-0.5 text-brand-700">Choose a plan</NavLink>
          </div>
        )}
        <main className="flex-1 overflow-y-auto overscroll-contain p-4 pb-28 sm:p-6 md:pb-6">
          <div key={pathname} className="page-in">
            <Outlet />
          </div>
        </main>
      </div>

      <TabBar onAdd={() => setSchedule(true)} onMore={() => setMore(true)} moreActive={more || !onTabRoute} />
      {more && <MoreSheet onClose={() => setMore(false)} />}
      {schedule && <ScheduleModal initialDate={new Date()} onClose={() => setSchedule(false)} onCreated={() => { setSchedule(false); navigate('/bookings') }} />}
      {ai && <AiChat />}
      <ProductTour />
    </div>
  )
}
