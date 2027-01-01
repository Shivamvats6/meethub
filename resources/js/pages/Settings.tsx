import { ChangeEvent, FormEvent, useEffect, useState } from 'react'
import { privacyUrl, termsUrl } from '../components/LegalFooter'
import { CalendarCheck, Check, Copy, Loader2, Mail, Palette, Plug, ShieldCheck, Trash2, Upload } from 'lucide-react'
import Toggle from '../components/Toggle'
import { del, get, post, put } from '../lib/api'
import { Branding, useApp } from '../context/AppContext'
import ProviderIcon from '../components/ProviderIcon'

const googleIcons = ['google_calendar', 'google_meet']

type Smtp = {
  smtp_host: string | null
  smtp_port: string
  smtp_username: string | null
  smtp_password_set: boolean
  smtp_encryption: 'tls' | 'ssl' | 'none'
  mail_from_address: string | null
  mail_from_name: string | null
}

const input =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100'

function Notice({ n }: { n: { ok: boolean; text: string } | null }) {
  if (!n) return null
  return (
    <p className={`rounded-xl px-3 py-2 text-sm font-semibold ${n.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-brand-50 text-brand-700'}`}>
      {n.text}
    </p>
  )
}

const tabs = [
  ['branding', 'Branding', 'Name, colour and logo', Palette],
  ['google', 'Sign-in', 'Sign in with Google', Plug],
  ['email', 'Email (SMTP)', 'Confirmations and reminders', Mail],
  ['account', 'Account & data', 'Privacy, disconnect, delete', ShieldCheck],
] as const

/** Privacy controls: where Google is connected, how to disconnect, and self-service deletion (Privacy Policy sections 15 and 16). */
function AccountData() {
  const { user, branding } = useApp()
  const isAdmin = user?.role === 'admin'
  const [mode, setMode] = useState<'me' | 'workspace' | null>(null)
  const [pw, setPw] = useState('')
  const [word, setWord] = useState('')
  const [slug, setSlug] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const workspaceSlug = window.location.pathname.split('/')[1]

  const run = async () => {
    setBusy(true); setErr('')
    try {
      await del(mode === 'me' ? '/api/account' : '/api/workspace', { password: pw, confirm: word, slug })
      window.location.assign('/')
    } catch (e: any) { setErr(e.message || 'Could not delete.'); setBusy(false) }
  }

  return (
    <>
      <div className="panel space-y-3 p-5 sm:p-7">
        <h2 className="text-lg font-extrabold">Your data and Google access</h2>
        <p className="text-sm text-ink-soft">{branding.app_name} only uses Google data to show your availability, create calendar events and Google Meet links, and let you sign in. It is never sold or used for advertising. Read the <a className="font-bold text-brand-600 hover:underline" href={privacyUrl} target="_blank" rel="noreferrer">Privacy Policy</a> and <a className="font-bold text-brand-600 hover:underline" href={termsUrl} target="_blank" rel="noreferrer">Terms</a>.</p>
        <ul className="list-disc space-y-1 pl-5 text-sm text-ink-soft">
          <li>To stop access, open <b>Integrations</b> and press Disconnect. The Google permission is revoked and our stored tokens are deleted straight away.</li>
          <li>You can also remove access any time at <a className="font-bold text-brand-600 hover:underline" href="https://myaccount.google.com/connections" target="_blank" rel="noreferrer">myaccount.google.com/connections</a>.</li>
          <li>Need a copy of your data or help? Email <a className="font-bold text-brand-600 hover:underline" href="mailto:welcome@bookme21.com">welcome@bookme21.com</a>.</li>
        </ul>
      </div>

      <div className="space-y-4 rounded-3xl border border-brand-200 bg-brand-50/50 p-5 sm:p-7">
        <h2 className="text-lg font-extrabold text-brand-700">Delete</h2>
        {!mode ? (
          <div className="flex flex-wrap gap-2">
            <button className="btn-ghost" onClick={() => setMode('me')}>Delete my account</button>
            {isAdmin && <button className="btn-primary" onClick={() => setMode('workspace')}>Delete the whole workspace</button>}
          </div>
        ) : (
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run() }}>
            <p className="text-sm text-ink-soft">{mode === 'me'
              ? 'This removes your login, your connected Google / meeting accounts and your profile. It cannot be undone.'
              : 'This permanently deletes every booking, contact, contract, invoice, user and setting in this workspace, and its database. It cannot be undone. Export anything you need first.'}</p>
            <input type="password" required autoComplete="current-password" className={input} placeholder="Your password" value={pw} onChange={(e) => setPw(e.target.value)} />
            {mode === 'workspace' && <input required className={input} placeholder={`Type the workspace address: ${workspaceSlug}`} value={slug} onChange={(e) => setSlug(e.target.value)} />}
            <input required className={input} placeholder="Type DELETE to confirm" value={word} onChange={(e) => setWord(e.target.value)} />
            <p className="text-xs text-ink-soft">Signed in only with Google and no password yet? Use "Forgot password" on the sign-in page to create one, or email welcome@bookme21.com.</p>
            {err && <p className="rounded-xl bg-white px-3 py-2 text-sm font-semibold text-brand-700">{err}</p>}
            <div className="flex gap-2"><button className="btn-primary" disabled={busy}>{busy && <Loader2 size={15} className="animate-spin" />} Delete permanently</button><button type="button" className="btn-ghost" onClick={() => { setMode(null); setErr('') }}>Cancel</button></div>
          </form>
        )}
      </div>
    </>
  )
}

function Head({ icon, title, text }: { icon: React.ReactNode; title: React.ReactNode; text?: string }) {
  return (
    <div className="flex items-start gap-3.5">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600">{icon}</span>
      <div className="min-w-0"><h2 className="text-lg font-extrabold leading-tight">{title}</h2>{text && <p className="mt-0.5 text-sm text-ink-soft">{text}</p>}</div>
    </div>
  )
}

function CopyField({ value }: { value: string }) {
  const [ok, setOk] = useState(false)
  return (
    <div className="flex gap-2">
      <input readOnly className={`${input} font-mono text-xs`} value={value} onFocus={(e) => e.currentTarget.select()} />
      <button type="button" className="btn-ghost shrink-0" onClick={() => { navigator.clipboard?.writeText(value); setOk(true); setTimeout(() => setOk(false), 1500) }}>
        {ok ? <><Check size={15} /> Copied</> : <><Copy size={15} /> Copy</>}
      </button>
    </div>
  )
}

export default function Settings() {
  const { branding, setBranding } = useApp()
  const [tab, setTab] = useState<'branding' | 'google' | 'email' | 'account'>('branding')

  // Google sign-in (the Google app itself is owned by the platform)
  const [google, setGoogle] = useState<{ available: boolean; login_enabled: boolean } | null>(null)
  const [gLogin, setGLogin] = useState(false)
  const [gMsg, setGMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [platformSmtp, setPlatformSmtp] = useState(false)
  const [ownSmtpAllowed, setOwnSmtpAllowed] = useState(true)

  // Branding
  const [name, setName] = useState(branding.app_name)
  const [color, setColor] = useState(branding.primary_color)
  const [logoSize, setLogoSize] = useState(branding.logo_size || 36)
  const [iconSize, setIconSize] = useState(branding.icon_size || 32)
  const [brandMsg, setBrandMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [brandBusy, setBrandBusy] = useState(false)

  // SMTP
  const [smtp, setSmtp] = useState<Smtp | null>(null)
  const [smtpPassword, setSmtpPassword] = useState('')
  const [smtpMsg, setSmtpMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [smtpBusy, setSmtpBusy] = useState(false)

  useEffect(() => {
    get<{ smtp: Smtp; google: NonNullable<typeof google>; uses_platform_smtp?: boolean; own_smtp_allowed?: boolean }>('/api/settings')
      .then((r) => {
        setSmtp(r.smtp)
        setGoogle(r.google)
        setGLogin(!!r.google.login_enabled)
        setPlatformSmtp(!!r.uses_platform_smtp)
        setOwnSmtpAllowed(r.own_smtp_allowed !== false)
      })
      .catch(() => {})
  }, [])

  const saveGoogle = async (e: FormEvent) => {
    e.preventDefault()
    setGMsg(null)
    try {
      await put('/api/settings/google', { login_enabled: gLogin })
      setGMsg({ ok: true, text: 'Saved.' })
    } catch (err: any) {
      setGMsg({ ok: false, text: err.message })
    }
  }

  const saveBranding = async (e: FormEvent) => {
    e.preventDefault()
    setBrandBusy(true)
    setBrandMsg(null)
    try {
      const b = await put<Branding>('/api/settings/branding', { app_name: name, primary_color: color, logo_size: logoSize, icon_size: iconSize })
      setBranding(b)
      setBrandMsg({ ok: true, text: 'Branding saved.' })
    } catch (err: any) {
      setBrandMsg({ ok: false, text: err.message })
    } finally {
      setBrandBusy(false)
    }
  }

  const uploadLogo = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const fd = new FormData()
    fd.append('logo', file)
    try {
      setBranding(await post<Branding>('/api/settings/logo', fd))
      setBrandMsg({ ok: true, text: 'Logo updated.' })
    } catch (err: any) {
      setBrandMsg({ ok: false, text: err.message })
    }
    e.target.value = ''
  }

  const removeLogo = async () => {
    setBranding(await del<Branding>('/api/settings/logo'))
  }

  const uploadFavicon = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const fd = new FormData()
    fd.append('favicon', file)
    try {
      setBranding(await post<Branding>('/api/settings/favicon', fd))
      setBrandMsg({ ok: true, text: 'Favicon updated. Refresh the page to see it in the browser tab.' })
    } catch (err: any) {
      setBrandMsg({ ok: false, text: err.message })
    }
    e.target.value = ''
  }

  const removeFavicon = async () => {
    setBranding(await del<Branding>('/api/settings/favicon'))
  }

  const saveSmtp = async (e: FormEvent) => {
    e.preventDefault()
    if (!smtp) return
    setSmtpBusy(true)
    setSmtpMsg(null)
    try {
      await put('/api/settings/smtp', { ...smtp, smtp_password: smtpPassword })
      setSmtpPassword('')
      setSmtp({ ...smtp, smtp_password_set: smtp.smtp_password_set || smtpPassword !== '' })
      setSmtpMsg({ ok: true, text: 'Email settings saved.' })
    } catch (err: any) {
      setSmtpMsg({ ok: false, text: err.message })
    } finally {
      setSmtpBusy(false)
    }
  }

  const testSmtp = async () => {
    setSmtpMsg({ ok: true, text: 'Sending test email...' })
    try {
      const r = await post<{ message: string }>('/api/settings/smtp/test')
      setSmtpMsg({ ok: true, text: r.message })
    } catch (err: any) {
      setSmtpMsg({ ok: false, text: err.message })
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Settings</h1>
        <p className="text-sm text-ink-soft">Branding, sign-in and email delivery for your workspace.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[260px_1fr] lg:items-start">
        {/* tab navigation: vertical card on desktop, swipeable pills on phones */}
        <nav className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:sticky lg:top-4 lg:mx-0 lg:flex-col lg:gap-1.5 lg:overflow-visible lg:rounded-3xl lg:border lg:border-white/70 lg:bg-white lg:p-3 lg:shadow-card">
          {tabs.filter(([k]) => k !== 'email' || ownSmtpAllowed).map(([k, label, hint, Icon]) => {
            const on = tab === k
            return (
              <button key={k} onClick={() => setTab(k)}
                className={`group flex shrink-0 items-center gap-3 rounded-2xl px-4 py-2.5 text-left transition-all duration-200 lg:w-full lg:py-3 ${on ? 'bg-brand-600 text-white shadow-brand' : 'bg-white text-ink-soft shadow-card hover:bg-brand-50 hover:text-brand-700 lg:bg-transparent lg:shadow-none'}`}>
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl transition ${on ? 'bg-white/20' : 'bg-brand-50 text-brand-600 group-hover:bg-white'}`}><Icon size={18} /></span>
                <span className="min-w-0">
                  <span className="block whitespace-nowrap text-sm font-bold">{label}</span>
                  <span className={`hidden text-xs lg:block ${on ? 'text-white/80' : 'text-ink-mute'}`}>{hint}</span>
                </span>
              </button>
            )
          })}
        </nav>

        <div key={tab} className="page-in min-w-0 space-y-5">
      {tab === 'branding' && (
        <form onSubmit={saveBranding} className="panel space-y-6 p-5 sm:p-7">
          <Head icon={<Palette size={22} />} title="Branding" text="Your name, colour and logo appear for you, your team and everyone who books with you." />

          {/* live preview */}
          <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
            <p className="mb-3 text-xs font-bold uppercase tracking-wide text-ink-mute">Live preview</p>
            <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-white p-4 shadow-card">
              {branding.logo_url
                ? <img src={branding.logo_url} alt="" style={{ height: logoSize }} className="max-w-[260px] object-contain" />
                : <span className="flex items-center gap-2.5"><span className="grid h-9 w-9 place-items-center rounded-xl text-white" style={{ background: color }}><CalendarCheck size={19} /></span><b className="text-lg">{name || 'App name'}</b></span>}
              <span className="ml-auto flex items-center gap-2">
                <span className="rounded-xl px-4 py-2 text-sm font-bold text-white shadow" style={{ background: color }}>Book a meeting</span>
                <span className="rounded-full px-3 py-1 text-xs font-bold" style={{ background: `${color}1a`, color }}>Confirmed</span>
              </span>
            </div>
            <p className="mt-2 text-xs text-ink-mute">The preview uses your chosen colour; the rest of the app updates after you save.</p>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold">Application name</label>
            <input className={input} value={name} onChange={(e) => setName(e.target.value)} required />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold">Primary color</label>
            <div className="flex items-center gap-3">
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-11 w-14 cursor-pointer rounded-lg border border-slate-200 bg-white p-1" />
              <input className={`${input} max-w-[160px] font-mono`} value={color} onChange={(e) => setColor(e.target.value)} maxLength={7} />
              <button type="button" className="btn-ghost" onClick={() => setColor('#DC2626')}>Reset to red</button>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold">Logo (PNG, JPG or WebP, max 2 MB)</label>
            <div className="flex flex-wrap items-center gap-3">
              {branding.logo_url && <img src={branding.logo_url} alt="logo" style={{ height: Math.min(logoSize, 64) }} className="max-w-[200px] rounded-lg border border-slate-100 object-contain p-1" />}
              <label className="btn-ghost cursor-pointer"><Upload size={16} /> Upload
                <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={uploadLogo} />
              </label>
              {branding.logo_url && <button type="button" className="btn-ghost" onClick={removeLogo}><Trash2 size={16} /> Remove</button>}
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 flex items-center justify-between"><label className="text-sm font-semibold">Logo size</label><span className="chip bg-slate-100 text-xs font-bold">{logoSize}px</span></div>
              <input type="range" min={20} max={120} step={2} value={logoSize} onChange={(e) => setLogoSize(Number(e.target.value))} className="w-full accent-brand-600" />
              <div className="flex justify-between text-[11px] text-ink-mute"><span>Small</span><span>Large</span></div>
              <p className="mt-1 text-xs text-ink-mute">Height of your logo in the sidebar, sign-in page and booking pages.</p>
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between"><label className="text-sm font-semibold">App icon size</label><span className="chip bg-slate-100 text-xs font-bold">{iconSize}px</span></div>
              <input type="range" min={20} max={64} step={2} value={iconSize} onChange={(e) => setIconSize(Number(e.target.value))} className="w-full accent-brand-600" />
              <div className="flex justify-between text-[11px] text-ink-mute"><span>Small</span><span>Large</span></div>
              <p className="mt-1 text-xs text-ink-mute">Size of the small icon shown in the phone header.</p>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold">Favicon (browser tab icon: square PNG, ICO, JPG or WebP, max 512 KB)</label>
            <div className="flex flex-wrap items-center gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-xl border border-slate-100 bg-slate-50">
                {branding.favicon_url ? <img src={branding.favicon_url} alt="favicon" className="h-8 w-8 object-contain" /> : <CalendarCheck size={22} className="text-brand-600" />}
              </span>
              <label className="btn-ghost cursor-pointer"><Upload size={16} /> Upload favicon
                <input type="file" accept="image/png,image/jpeg,image/webp,image/x-icon,image/vnd.microsoft.icon,.ico" className="hidden" onChange={uploadFavicon} />
              </label>
              {branding.favicon_url && <button type="button" className="btn-ghost" onClick={removeFavicon}><Trash2 size={16} /> Remove</button>}
            </div>
            <p className="mt-1 text-xs text-ink-mute">Browsers show favicons at a fixed small size, so just upload a square image (at least 64×64).</p>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 text-sm">
            <p className="font-semibold">Public Privacy Policy &amp; Terms pages</p>
            <p className="mt-0.5 text-xs text-ink-mute">Ready-made pages for your workspace. Use the first two in the Google / Zoom app settings and on your website. Send the install page to anyone who should add the app to their phone.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {[['Privacy Policy', privacyUrl], ['Terms & Conditions', termsUrl], ['App install page', privacyUrl.replace(/\/privacy$/, '/install')]].map(([l, u]) => (
                <span key={l} className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs">
                  <a href={u} target="_blank" rel="noreferrer" className="font-bold text-brand-700 hover:underline">{l}</a>
                  <span className="max-w-[220px] truncate text-ink-mute">{window.location.origin + u}</span>
                  <button type="button" title="Copy link" onClick={() => navigator.clipboard?.writeText(window.location.origin + u)}><Copy size={13} /></button>
                </span>
              ))}
            </div>
          </div>

          <Notice n={brandMsg} />
          <button className="btn-primary" disabled={brandBusy}>{brandBusy ? <Loader2 size={16} className="animate-spin" /> : 'Save branding'}</button>
        </form>
      )}

      {tab === 'account' && <AccountData />}

      {tab === 'google' && (
        <form onSubmit={saveGoogle} className="panel space-y-5 p-5 sm:p-7">
          <Head icon={<span className="flex">{googleIcons.map((p) => <ProviderIcon key={p} provider={p} size={24} />)}</span>} title="Sign in with Google" text="Let your team log in with their Google account." />
          {google && !google.available && (
            <p className="rounded-2xl bg-amber-50 p-4 text-sm font-semibold text-amber-800">Google sign-in is not available on this platform yet. Please contact support.</p>
          )}
          <div className="rounded-2xl border border-slate-200 p-4">
            <div className="flex items-start justify-between gap-4">
              <span className="text-sm">
                <b>Allow "Sign in with Google"</b>
                <span className="block text-ink-soft">Team members who already have an account can log in with the Google account that uses the same email. Google never creates new accounts by itself.</span>
              </span>
              <Toggle checked={gLogin} onChange={setGLogin} label="Allow Sign in with Google" />
            </div>
          </div>
          <p className="text-sm text-ink-soft">Google Calendar, Meet, Zoom, Teams and Webex are connected by each person under <b>Integrations</b>. Nothing to set up here.</p>
          <Notice n={gMsg} />
          <button className="btn-primary" disabled={!google?.available && !gLogin}>Save</button>
        </form>
      )}

      {tab === 'email' && ownSmtpAllowed && (
        <form onSubmit={saveSmtp} className="panel space-y-5 p-5 sm:p-7">
          {!smtp ? (
            <div className="skeleton h-40" />
          ) : (
            <>
              {platformSmtp && <p className="rounded-2xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">Emails are currently sent through the platform's mail server. You only need this form if you want to send from your own domain.</p>}
              <Head icon={<Mail size={22} />} title="Email delivery (SMTP)" text="Booking confirmations and reminders are sent through this SMTP server. For good deliverability use a transactional provider (Brevo, Amazon SES, Mailgun, Postmark) instead of your hosting's default mail." />
              <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
                <div><label className="mb-1.5 block text-sm font-semibold">SMTP host</label>
                  <input className={input} placeholder="smtp.gmail.com" value={smtp.smtp_host ?? ''} onChange={(e) => setSmtp({ ...smtp, smtp_host: e.target.value })} /></div>
                <div><label className="mb-1.5 block text-sm font-semibold">Port</label>
                  <input className={input} value={smtp.smtp_port} onChange={(e) => setSmtp({ ...smtp, smtp_port: e.target.value })} /></div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div><label className="mb-1.5 block text-sm font-semibold">Username</label>
                  <input className={input} value={smtp.smtp_username ?? ''} onChange={(e) => setSmtp({ ...smtp, smtp_username: e.target.value })} /></div>
                <div><label className="mb-1.5 block text-sm font-semibold">Password</label>
                  <input type="password" className={input} placeholder={smtp.smtp_password_set ? 'Saved (leave blank to keep)' : ''}
                    value={smtpPassword} onChange={(e) => setSmtpPassword(e.target.value)} /></div>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div><label className="mb-1.5 block text-sm font-semibold">Encryption</label>
                  <select className={input} value={smtp.smtp_encryption} onChange={(e) => setSmtp({ ...smtp, smtp_encryption: e.target.value as Smtp['smtp_encryption'] })}>
                    <option value="tls">TLS (587)</option><option value="ssl">SSL (465)</option><option value="none">None</option>
                  </select></div>
                <div><label className="mb-1.5 block text-sm font-semibold">From address</label>
                  <input type="email" required className={input} value={smtp.mail_from_address ?? ''} onChange={(e) => setSmtp({ ...smtp, mail_from_address: e.target.value })} /></div>
                <div><label className="mb-1.5 block text-sm font-semibold">From name</label>
                  <input className={input} value={smtp.mail_from_name ?? ''} onChange={(e) => setSmtp({ ...smtp, mail_from_name: e.target.value })} /></div>
              </div>
              <Notice n={smtpMsg} />
              <div className="flex flex-wrap gap-3">
                <button className="btn-primary" disabled={smtpBusy}>{smtpBusy ? <Loader2 size={16} className="animate-spin" /> : 'Save email settings'}</button>
                <button type="button" className="btn-ghost" onClick={testSmtp}>Send test email to me</button>
              </div>
            </>
          )}
        </form>
      )}
        </div>
      </div>
    </div>
  )
}
