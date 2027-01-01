import { FormEvent, ReactNode, useEffect, useState } from 'react'
import LegalFooter from '../components/LegalFooter'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { Building2, CalendarClock, CreditCard, Globe, History, Hourglass, LayoutDashboard, Loader2, LogOut, Menu, Send, Settings as Cog, ShieldCheck, Ticket, TrendingUp, Users, Wallet } from 'lucide-react'
import { ApiError, get, post } from '../lib/api'
import { applyBrandColor } from '../lib/theme'
import { Field, Notice, StateChip, daysText, fmtDate, input, money } from './ui'
import { TenantDetail, TenantList, TenantNew } from './Tenants'
import PlatformSettings from './PlatformSettings'
import SiteEditor from './SiteEditor'
import Plans from './Plans'
import Coupons from './Coupons'
import Activity from './Activity'
import { AreaChart, Bars, Delta } from './charts'
import AuthShell, { AuthCard, adminPerks } from '../components/auth/AuthShell'
import { CodeLogin, ForgotPassword } from '../components/auth/AuthFlows'
import { Divider, EmailField, ErrorNote, GoogleButton, Heading, PasswordField, PrimaryButton } from '../components/auth/AuthParts'
import { Brand, BrandCtx, applyFavicon, defaultBrand, useBrand } from './brand'

type Admin = { id: number; name: string; email: string }

function Login({ onDone }: { onDone: (a: Admin) => void }) {
  const { brand } = useBrand()
  const [mode, setMode] = useState<'password' | 'forgot' | 'code'>('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const gErr = new URLSearchParams(window.location.search).get('google_error')
  const googleError = gErr ? ({ no_account: 'That Google email is not a platform admin.', cancelled: 'Google sign-in was cancelled.', unverified: 'That Google email is not verified.' } as Record<string, string>)[gErr] ?? 'Google sign-in failed. Please try again.' : ''

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setErr('')
    try { onDone((await post<{ user: Admin }>('/api/login', { email, password })).user) }
    catch (x: any) { setErr(x.message) } finally { setBusy(false) }
  }

  return (
    <AuthShell perks={adminPerks} title={brand.name} logoUrl={brand.logo_url} logoSize={brand.logo_size} tagline="Run your scheduling business." sub="Customers, plans, payments and your marketing site, from one private console.">
      {mode === 'forgot' && <ForgotPassword minLen={10} initialEmail={email} onBack={() => setMode('password')} />}
      {mode === 'code' && <CodeLogin initialEmail={email} onBack={() => setMode('password')} onDone={(r) => onDone(r.user)} />}
      {mode === 'password' && (
        <AuthCard>
          <Heading icon={<ShieldCheck size={24} />} title="Platform admin" sub="Sign in to manage customers and billing." />
          {brand.google_login && (<><GoogleButton href="/super/auth/google" /><Divider>or with email</Divider></>)}
          <form onSubmit={submit} className="space-y-4">
            <EmailField value={email} onChange={setEmail} autoFocus />
            <PasswordField label="Password" value={password} onChange={setPassword} autoComplete="current-password" />
            <div className="text-right"><button type="button" onClick={() => setMode('forgot')} className="text-sm font-bold text-brand-600 hover:underline">Forgot password?</button></div>
            <ErrorNote text={err || googleError} />
            <PrimaryButton busy={busy}>Sign in</PrimaryButton>
          </form>
          <button type="button" onClick={() => setMode('code')} className="mx-auto mt-5 block text-sm font-bold text-ink-soft hover:text-brand-600">Email me a sign-in code instead</button>
        </AuthCard>
      )}
      <LegalFooter platform />
    </AuthShell>
  )
}

type Money = { currency: string; mrr: number; arr: number; revenue_30d: number; revenue_prev_30d: number; series: number[] }
type Dash = {
  counts: Record<'total' | 'active' | 'suspended' | 'expired' | 'provisioning', number>
  expiring: { id: number; slug: string; name: string; valid_until: string | null; state: string }[]
  received_30d: Record<string, number>
  recent_payments: { id: number; tenant_name: string; tenant_slug: string; amount: number; currency: string; paid_on: string; months_added: number }[]
  newest: { id: number; slug: string; name: string; valid_until: string | null; state: string }[]
  revenue: { money: Money[]; signups: number[]; days: string[]; trials_active: number; trials_ending_7d: number; paying: number; conversion_pct: number | null; churned_30d: number; churn_pct: number | null; by_plan: { plan: string; customers: number }[] }
}

function Kpi({ label, value, sub, dark, icon: Icon }: { label: string; value: ReactNode; sub?: ReactNode; dark?: boolean; icon: any }) {
  return (
    <div className={`lux-kpi ${dark ? 'dark' : ''}`}>
      <div className="relative z-10 flex items-start justify-between gap-2">
        <p className={`text-[11px] font-extrabold uppercase tracking-[.14em] ${dark ? 'text-[#e9cf78]' : 'text-ink-mute'}`}>{label}</p>
        <span className={`grid h-9 w-9 place-items-center rounded-xl ${dark ? 'bg-white/10 text-[#e9cf78]' : 'bg-brand-50 text-brand-600'}`}><Icon size={17} /></span>
      </div>
      <p className="relative z-10 mt-3 text-[26px] font-extrabold leading-none tracking-tight sm:text-3xl">{value}</p>
      {sub && <div className={`relative z-10 mt-2 text-xs font-semibold ${dark ? 'text-slate-300' : 'text-ink-soft'}`}>{sub}</div>}
    </div>
  )
}

function Dashboard() {
  const [d, setD] = useState<Dash | null>(null)
  const [cur, setCur] = useState(0)
  const [note, setNote] = useState('')
  useEffect(() => { get<Dash>('/api/dashboard').then(setD).catch(() => {}) }, [])
  if (!d) return <div className="space-y-4"><div className="skeleton h-28" /><div className="skeleton h-64" /></div>

  const r = d.revenue
  const m = r.money[cur] ?? { currency: 'INR', mrr: 0, arr: 0, revenue_30d: 0, revenue_prev_30d: 0, series: Array(30).fill(0) }
  const remind = async (id: number) => {
    try { await post(`/api/tenants/${id}/remind`); setNote('Reminder email sent.') } catch (x: any) { setNote(x.message) }
    setTimeout(() => setNote(''), 4000)
  }
  const totalPlan = r.by_plan.reduce((a, b) => a + b.customers, 0) || 1

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-[11px] font-extrabold uppercase tracking-[.16em] text-[#a8871f]">Overview</p><h1 className="text-2xl font-extrabold sm:text-3xl">Business at a glance</h1></div>
        {r.money.length > 1 && (
          <div className="flex rounded-full bg-white p-1 shadow-card">{r.money.map((x, i) => <button key={x.currency} onClick={() => setCur(i)} className={`rounded-full px-3.5 py-1 text-sm font-bold ${i === cur ? 'bg-ink text-white' : 'text-ink-soft'}`}>{x.currency}</button>)}</div>
        )}
      </div>

      <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Kpi dark icon={TrendingUp} label="MRR" value={money(m.mrr, m.currency)} sub={<>ARR {money(m.arr, m.currency)}</>} />
        <Kpi icon={Wallet} label="Revenue · 30 days" value={money(m.revenue_30d, m.currency)} sub={<Delta now={m.revenue_30d} before={m.revenue_prev_30d} />} />
        <Kpi icon={Users} label="Paying customers" value={r.paying} sub={`${d.counts.total} total · ${d.counts.active} active`} />
        <Kpi icon={Hourglass} label="Free trials" value={r.trials_active} sub={r.trials_ending_7d ? `${r.trials_ending_7d} ending within 7 days` : 'none ending soon'} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <section className="panel p-5 sm:p-6">
          <div className="flex items-center justify-between"><h2 className="font-extrabold">Revenue, last 30 days</h2><span className="text-sm font-extrabold">{money(m.revenue_30d, m.currency)}</span></div>
          <div className="mt-4"><AreaChart values={m.series} labels={[r.days[0]?.slice(5), r.days[r.days.length - 1]?.slice(5)]} /></div>
        </section>
        <section className="panel p-5 sm:p-6">
          <h2 className="font-extrabold">Growth health</h2>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-2xl bg-slate-50 p-3"><dt className="text-[11px] font-bold uppercase text-ink-mute">Trial to paid</dt><dd className="mt-1 text-2xl font-extrabold">{r.conversion_pct === null ? '-' : `${r.conversion_pct}%`}</dd></div>
            <div className="rounded-2xl bg-slate-50 p-3"><dt className="text-[11px] font-bold uppercase text-ink-mute">Churn · 30d</dt><dd className="mt-1 text-2xl font-extrabold">{r.churn_pct === null ? '-' : `${r.churn_pct}%`}</dd><p className="text-[11px] text-ink-soft">{r.churned_30d} left</p></div>
          </dl>
          <p className="mt-5 text-[11px] font-bold uppercase text-ink-mute">New sign-ups</p>
          <div className="mt-2"><Bars values={r.signups} /></div>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <section className="panel p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 font-extrabold"><CalendarClock size={18} className="text-brand-600" /> Renewing soon</h2>{note && <span className="text-xs font-bold text-emerald-700">{note}</span>}</div>
          {d.expiring.length === 0 ? <p className="mt-3 text-sm text-ink-soft">Nothing ends in the next 14 days.</p> : (
            <ul className="mt-3 divide-y divide-slate-100">
              {d.expiring.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 py-3">
                  <Link to={`/tenants/${t.id}`} className="min-w-0 hover:text-brand-700"><b className="block truncate">{t.name}</b><span className="text-xs text-ink-soft">{fmtDate(t.valid_until)}</span></Link>
                  <button onClick={() => remind(t.id)} className="btn-ghost shrink-0 !px-3 !py-1.5 !text-xs"><Send size={13} /> Remind</button>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="panel p-5 sm:p-6">
          <h2 className="font-extrabold">Customers by plan</h2>
          <ul className="mt-4 space-y-3">
            {r.by_plan.map((p) => (
              <li key={p.plan}><div className="flex justify-between text-sm"><b>{p.plan}</b><span className="text-ink-soft">{p.customers}</span></div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-[#d4af37] to-brand-600" style={{ width: `${(p.customers / totalPlan) * 100}%` }} /></div></li>
            ))}
            {r.by_plan.length === 0 && <li className="text-sm text-ink-soft">No customers yet.</li>}
          </ul>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="panel p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-extrabold"><Wallet size={18} className="text-brand-600" /> Latest payments</h2>
          {d.recent_payments.length === 0 ? <p className="mt-3 text-sm text-ink-soft">No payments yet.</p> : (
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {d.recent_payments.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2.5"><span className="min-w-0 truncate"><b>{p.tenant_name}</b> <span className="text-ink-soft">· {p.months_added ? `${p.months_added} mo` : 'lifetime'}</span></span><span className="shrink-0 font-extrabold">{money(p.amount, p.currency)}</span></li>
              ))}
            </ul>
          )}
        </section>
        <section className="panel p-5 sm:p-6">
          <h2 className="font-extrabold">Newest customers</h2>
          <ul className="mt-3 divide-y divide-slate-100">
            {d.newest.map((t) => (
              <li key={t.id}><Link to={`/tenants/${t.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:text-brand-700"><b className="truncate">{t.name}</b><StateChip state={t.state} /></Link></li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}

const groups: { title: string; items: [string, string, any][] }[] = [
  { title: 'Overview', items: [['/', 'Dashboard', LayoutDashboard]] },
  { title: 'Business', items: [['/tenants', 'Customers', Users], ['/plans', 'Plans & orders', CreditCard], ['/coupons', 'Coupons', Ticket]] },
  { title: 'Control', items: [['/activity', 'Activity', History], ['/website', 'Website', Globe], ['/settings', 'Platform', Cog]] },
]
const tabs: [string, string, any][] = [['/', 'Home', LayoutDashboard], ['/tenants', 'Customers', Users], ['/plans', 'Plans', CreditCard], ['/coupons', 'Coupons', Ticket]]
const more: [string, string, any][] = [['/activity', 'Activity', History], ['/website', 'Website', Globe], ['/settings', 'Platform', Cog]]

function Shell({ admin, onLogout }: { admin: Admin; onLogout: () => void }) {
  const { brand } = useBrand()
  const [sheet, setSheet] = useState(false)
  const loc = useLocation()
  useEffect(() => setSheet(false), [loc.pathname])
  const link = ({ isActive }: { isActive: boolean }) => `group relative flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold transition ${isActive ? 'bg-gradient-to-r from-brand-600 to-brand-700 text-white shadow-[0_12px_28px_-12px_rgba(220,38,38,.9)]' : 'text-slate-400 hover:bg-white/[.06] hover:text-white'}`
  const logo = brand.logo_url
    ? <span className="inline-flex rounded-2xl bg-white px-3 py-2 shadow-[0_10px_30px_-12px_rgba(0,0,0,.6)]"><img src={brand.logo_url} alt={brand.name} style={{ height: Math.min(brand.logo_size, 34) }} className="max-w-[150px] object-contain" /></span>
    : <span className="flex items-center gap-2.5 font-extrabold"><span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-600"><Building2 size={19} /></span>{brand.name}</span>
  const initial = (admin.name || admin.email || 'A').trim()[0]?.toUpperCase()

  return (
    <div className="lux flex min-h-full flex-col md:flex-row">
      <aside className="lux-side hidden w-[264px] shrink-0 flex-col p-5 md:flex md:sticky md:top-0 md:h-screen">
        <div className="relative z-10 mb-8 mt-1 px-1">{logo}</div>
        <nav className="relative z-10 flex-1 space-y-6 overflow-y-auto">
          {groups.map((g) => (
            <div key={g.title}>
              <p className="mb-2 px-3.5 text-[10px] font-extrabold uppercase tracking-[.2em] text-slate-500">{g.title}</p>
              <div className="space-y-1">{g.items.map(([to, label, Icon]) => <NavLink key={to} to={to} end={to === '/'} className={link}><Icon size={18} />{label}</NavLink>)}</div>
            </div>
          ))}
        </nav>
        <div className="relative z-10 mt-4 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[.05] p-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#d4af37] to-[#a8871f] font-extrabold text-[#0a0d16]">{initial}</span>
          <span className="min-w-0 flex-1"><b className="block truncate text-sm">{admin.name || 'Admin'}</b><span className="block truncate text-xs text-slate-400">{admin.email}</span></span>
          <button onClick={onLogout} title="Sign out" className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white"><LogOut size={17} /></button>
        </div>
      </aside>

      <header className="lux-side sticky top-0 z-30 flex items-center justify-between px-4 py-3 md:hidden">
        <span className="relative z-10">{logo}</span>
        <span className="relative z-10 grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-[#d4af37] to-[#a8871f] font-extrabold text-[#0a0d16]">{initial}</span>
      </header>

      <main className="min-w-0 flex-1 p-4 pb-28 sm:p-6 md:pb-8 lg:p-8"><div className="page-in mx-auto max-w-6xl">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/tenants" element={<TenantList />} />
          <Route path="/tenants/new" element={<TenantNew />} />
          <Route path="/tenants/:id" element={<TenantDetail />} />
          <Route path="/plans" element={<Plans />} />
          <Route path="/coupons" element={<Coupons />} />
          <Route path="/activity" element={<Activity />} />
          <Route path="/website" element={<SiteEditor />} />
          <Route path="/settings" element={<PlatformSettings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div></main>

      <nav className="fixed inset-x-3 bottom-3 z-40 flex items-center justify-around rounded-[26px] border border-white/10 bg-[#0a0d16]/95 p-1.5 shadow-[0_20px_50px_-12px_rgba(0,0,0,.6)] backdrop-blur md:hidden" style={{ paddingBottom: 'calc(.375rem + env(safe-area-inset-bottom))' }}>
        {tabs.map(([to, label, Icon]) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-2xl px-1 py-2 text-[10.5px] font-bold ${isActive ? 'bg-gradient-to-b from-brand-600 to-brand-700 text-white' : 'text-slate-400'}`}><Icon size={19} />{label}</NavLink>
        ))}
        <button onClick={() => setSheet(true)} className="flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-2xl px-1 py-2 text-[10.5px] font-bold text-slate-400"><Menu size={19} />More</button>
      </nav>

      {sheet && (
        <div className="fixed inset-0 z-50 md:hidden" onClick={() => setSheet(false)}>
          <div className="absolute inset-0 bg-black/50" />
          <div className="absolute inset-x-0 bottom-0 rounded-t-[28px] bg-[#0a0d16] p-5 pb-8 text-white" onClick={(e) => e.stopPropagation()}>
            <span className="mx-auto mb-4 block h-1.5 w-10 rounded-full bg-white/20" />
            <div className="space-y-1">{more.map(([to, label, Icon]) => <NavLink key={to} to={to} className={link}><Icon size={18} />{label}</NavLink>)}</div>
            <button onClick={onLogout} className="mt-3 flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold text-slate-400"><LogOut size={18} /> Sign out <span className="ml-auto truncate text-xs">{admin.email}</span></button>
          </div>
        </div>
      )}
    </div>
  )
}

export default function SuperApp() {
  const [admin, setAdmin] = useState<Admin | null>(null)
  const [loading, setLoading] = useState(true)
  const [brand, setBrandState] = useState<Brand>(defaultBrand)
  const nav2 = useNavigate()

  const setBrand = (b: Brand) => {
    setBrandState(b)
    document.title = `${b.name} Admin`
    applyFavicon(b.favicon_url)
  }

  useEffect(() => {
    applyBrandColor('#DC2626')
    get<Brand>('/api/branding').then(setBrand).catch(() => {})
    get<{ user: Admin }>('/api/me').then((r) => setAdmin(r.user))
      .catch((e) => { if (!(e instanceof ApiError) || e.status !== 401) console.error(e) })
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="grid h-full place-items-center text-brand-600"><Loader2 className="animate-spin" size={28} /></div>
  return (
    <BrandCtx.Provider value={{ brand, setBrand }}>
      {!admin
        ? <Login onDone={(a) => { setAdmin(a); nav2('/') }} />
        : <Shell admin={admin} onLogout={async () => { await post('/api/logout').catch(() => {}); setAdmin(null) }} />}
    </BrandCtx.Provider>
  )
}
