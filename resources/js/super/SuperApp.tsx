import { FormEvent, useEffect, useState } from 'react'
import LegalFooter from '../components/LegalFooter'
import AuthHero from '../components/AuthHero'
import { Link, Navigate, NavLink, Route, Routes, useNavigate } from 'react-router-dom'
import { Building2, CalendarClock, Loader2, LogOut, Settings as Cog, ShieldCheck, LayoutDashboard, Users, Wallet, Globe } from 'lucide-react'
import { ApiError, get, post } from '../lib/api'
import { applyBrandColor } from '../lib/theme'
import { Field, Notice, StateChip, daysText, fmtDate, input, money } from './ui'
import { TenantDetail, TenantList, TenantNew } from './Tenants'
import PlatformSettings from './PlatformSettings'
import SiteEditor from './SiteEditor'
import { Brand, BrandCtx, applyFavicon, defaultBrand, useBrand } from './brand'

type Admin = { id: number; name: string; email: string }

function Login({ onDone }: { onDone: (a: Admin) => void }) {
  const { brand } = useBrand()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setErr('')
    try { onDone((await post<{ user: Admin }>('/api/login', { email, password })).user) }
    catch (x: any) { setErr(x.message) } finally { setBusy(false) }
  }

  return (
    <div className="grid min-h-full lg:grid-cols-2">
      <AuthHero title={brand.name} logoUrl={brand.logo_url} logoSize={brand.logo_size} tagline="Run your scheduling business." />
      <div className="grid place-items-center p-4 sm:p-8">
      <div className="w-full max-w-sm">
      <form onSubmit={submit} className="panel w-full space-y-4 p-7">
        {brand.logo_url
          ? <img src={brand.logo_url} alt={brand.name} style={{ height: Math.round(brand.logo_size * 1.3) }} className="max-w-[240px] object-contain" />
          : <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-600 text-white shadow-brand"><ShieldCheck size={24} /></span>}
        <div><h1 className="text-xl font-extrabold">{brand.logo_url ? 'Platform admin' : brand.name}</h1><p className="text-sm text-ink-soft">Sign in to manage customers.</p></div>
        <Field label="Email"><input className={input} type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Password"><input className={input} type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <Notice n={err ? { ok: false, text: err } : null} />
        <button className="btn-primary w-full" disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : 'Sign in'}</button>
      </form>
      <LegalFooter />
      </div>
      </div>
    </div>
  )
}

type Dash = {
  counts: Record<'total' | 'active' | 'suspended' | 'expired' | 'provisioning', number>
  expiring: { id: number; slug: string; name: string; valid_until: string | null; state: string }[]
  received_30d: Record<string, number>
  recent_payments: { id: number; tenant_name: string; tenant_slug: string; amount: number; currency: string; paid_on: string; months_added: number }[]
  newest: { id: number; slug: string; name: string; valid_until: string | null; state: string }[]
}

function Dashboard() {
  const [d, setD] = useState<Dash | null>(null)
  useEffect(() => { get<Dash>('/api/dashboard').then(setD).catch(() => {}) }, [])
  if (!d) return <div className="skeleton h-64" />

  const tiles: [string, number, string][] = [
    ['Customers', d.counts.total, 'text-ink'], ['Active', d.counts.active, 'text-emerald-600'],
    ['Expired', d.counts.expired, 'text-brand-600'], ['Suspended', d.counts.suspended, 'text-slate-500'],
  ]
  const received = Object.entries(d.received_30d)

  return (
    <div className="space-y-6">
      <div className="stagger grid grid-cols-2 gap-4 lg:grid-cols-4">
        {tiles.map(([l, n, c]) => (
          <div key={l} className="panel p-5"><p className="text-xs font-bold uppercase tracking-wide text-ink-mute">{l}</p><p className={`mt-2 text-3xl font-extrabold ${c}`}>{n}</p></div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="panel p-5">
          <h2 className="flex items-center gap-2 font-extrabold"><CalendarClock size={18} className="text-brand-600" /> Renewals due in 14 days</h2>
          <ul className="mt-3 divide-y divide-slate-100">
            {d.expiring.length === 0 && <li className="py-6 text-center text-sm text-ink-soft">Nothing due soon.</li>}
            {d.expiring.map((t) => (
              <li key={t.id}><Link to={`/tenants/${t.id}`} className="flex items-center justify-between gap-3 py-3 hover:text-brand-700">
                <span className="min-w-0"><b className="block truncate">{t.name}</b><span className="text-xs text-ink-soft">/{t.slug}</span></span>
                <span className="shrink-0 text-sm font-semibold">{fmtDate(t.valid_until)}</span></Link></li>
            ))}
          </ul>
        </section>

        <section className="panel p-5">
          <h2 className="flex items-center gap-2 font-extrabold"><Wallet size={18} className="text-brand-600" /> Payments received (30 days)</h2>
          <p className="mt-2 flex flex-wrap gap-x-4 text-2xl font-extrabold">{received.length ? received.map(([c, n]) => <span key={c}>{money(Number(n), c)}</span>) : <span className="text-ink-mute">—</span>}</p>
          <ul className="mt-3 divide-y divide-slate-100">
            {d.recent_payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="min-w-0 truncate"><b>{p.tenant_name}</b> <span className="text-ink-soft">· {p.months_added} mo</span></span>
                <span className="shrink-0 font-semibold">{money(p.amount, p.currency)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="panel p-5">
        <h2 className="font-extrabold">Newest customers</h2>
        <ul className="mt-3 divide-y divide-slate-100">
          {d.newest.map((t) => (
            <li key={t.id}><Link to={`/tenants/${t.id}`} className="flex items-center justify-between gap-3 py-3 hover:text-brand-700">
              <b className="truncate">{t.name}</b><span className="flex shrink-0 items-center gap-3 text-sm text-ink-soft">{daysText(null)}<StateChip state={t.state} /></span></Link></li>
          ))}
        </ul>
      </section>
    </div>
  )
}

const nav = [['/', 'Dashboard', LayoutDashboard], ['/tenants', 'Customers', Users], ['/website', 'Website', Globe], ['/settings', 'Platform', Cog]] as const

function Shell({ admin, onLogout }: { admin: Admin; onLogout: () => void }) {
  const { brand } = useBrand()
  return (
    <div className="flex min-h-full flex-col md:flex-row">
      <aside className="flex shrink-0 items-center gap-2 border-b border-slate-200 bg-white p-3 md:w-60 md:flex-col md:items-stretch md:border-b-0 md:border-r md:p-4">
        <div className="flex items-center gap-2.5 px-2 md:mb-4 md:py-2">
          {brand.logo_url
            ? <img src={brand.logo_url} alt={brand.name} style={{ height: brand.logo_size }} className="max-w-[170px] object-contain" />
            : <><span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-600 text-white"><Building2 size={19} /></span>
                <b className="hidden sm:block">{brand.name} admin</b></>}
        </div>
        <nav className="no-scrollbar flex flex-1 gap-1 overflow-x-auto md:flex-col md:overflow-visible">
          {nav.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-bold transition ${isActive ? 'bg-brand-600 text-white shadow-brand' : 'text-ink-soft hover:bg-brand-50 hover:text-brand-700'}`}><Icon size={17} />{label}</NavLink>
          ))}
        </nav>
        <button onClick={onLogout} className="btn-ghost shrink-0 !px-3" title={admin.email}><LogOut size={16} /><span className="hidden md:inline">Sign out</span></button>
      </aside>
      <main className="min-w-0 flex-1 p-4 sm:p-6"><div className="page-in mx-auto max-w-6xl">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/tenants" element={<TenantList />} />
          <Route path="/tenants/new" element={<TenantNew />} />
          <Route path="/tenants/:id" element={<TenantDetail />} />
          <Route path="/website" element={<SiteEditor />} />
          <Route path="/settings" element={<PlatformSettings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div></main>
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
