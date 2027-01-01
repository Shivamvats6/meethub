import { FormEvent, useEffect, useState } from 'react'
import { Check, Copy, Trash2, Upload } from 'lucide-react'
import { del, get, post, put } from '../lib/api'
import { Brand, useBrand } from './brand'
import { Field, Notice, input } from './ui'

type App = { client_id: string | null; client_secret_set: boolean; redirect_uri: string; tenant?: string }
type Data = {
  base_url: string; base_url_is_default: boolean
  apps: Record<'google' | 'zoom' | 'microsoft' | 'webex', App>
  smtp: { smtp_host: string | null; smtp_port: string; smtp_username: string | null; smtp_password_set: boolean; smtp_encryption: string; mail_from_address: string | null }
  billing: {
    grace_days: number; inactive_message: string | null; legal_email?: string | null
    gateway: '' | 'stripe' | 'razorpay'; trial_days: number; allow_workspace_smtp: boolean; reminders_enabled: boolean; live: boolean
    stripe_secret_set: boolean; stripe_webhook_secret_set: boolean; razorpay_key_id: string | null; razorpay_key_secret_set: boolean; razorpay_webhook_secret_set: boolean
    webhook_stripe: string; webhook_razorpay: string
    stripe_secret?: string; stripe_webhook_secret?: string; razorpay_key_secret?: string; razorpay_webhook_secret?: string
  }
}

const titles = { google: 'Google (Calendar, Meet, Sign in)', zoom: 'Zoom', microsoft: 'Microsoft (Outlook + Teams)', webex: 'Webex' } as const

function Copyable({ value }: { value: string }) {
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

function BrandingCard() {
  const { brand, setBrand } = useBrand()
  const [name, setName] = useState(brand.name)
  const [size, setSize] = useState(brand.logo_size)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const upload = (path: string, field: string) => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (!f) return
    const fd = new FormData(); fd.append(field, f)
    try { setBrand(await post<Brand>(path, fd)); setMsg({ ok: true, text: 'Uploaded.' }) }
    catch (x: any) { setMsg({ ok: false, text: x.message }) }
    e.target.value = ''
  }
  const save = async (e: FormEvent) => {
    e.preventDefault(); setMsg(null)
    try { setBrand(await put<Brand>('/api/platform/branding', { name, logo_size: size })); setMsg({ ok: true, text: 'Saved.' }) }
    catch (x: any) { setMsg({ ok: false, text: x.message }) }
  }

  return (
    <form onSubmit={save} className="panel space-y-5 p-5 sm:p-6">
      <div><h2 className="text-lg font-extrabold">Platform branding</h2><p className="text-sm text-ink-soft">Name, logo and favicon of this admin panel, the home page and the public Privacy/Terms pages. Customer workspaces have their own branding.</p></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Platform name"><input className={input} required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <div>
          <div className="mb-1.5 flex items-center justify-between"><label className="text-sm font-semibold">Logo size</label><span className="chip bg-slate-100 text-xs font-bold">{size}px</span></div>
          <input type="range" min={20} max={120} step={2} value={size} onChange={(e) => setSize(Number(e.target.value))} className="w-full accent-brand-600" />
        </div>
      </div>
      <div>
        <label className="mb-1.5 block text-sm font-semibold">Logo (PNG, JPG or WebP, max 2 MB)</label>
        <div className="flex flex-wrap items-center gap-3">
          {brand.logo_url && <img src={brand.logo_url} alt="logo" style={{ height: Math.min(size, 64) }} className="max-w-[220px] rounded-lg border border-slate-100 object-contain p-1" />}
          <label className="btn-ghost cursor-pointer"><Upload size={16} /> Upload logo<input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={upload('/api/platform/logo', 'logo')} /></label>
          {brand.logo_url && <button type="button" className="btn-ghost" onClick={async () => setBrand(await del<Brand>('/api/platform/logo'))}><Trash2 size={16} /> Remove</button>}
        </div>
      </div>
      <div>
        <label className="mb-1.5 block text-sm font-semibold">Favicon (square PNG, ICO, JPG or WebP, max 512 KB)</label>
        <div className="flex flex-wrap items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-xl border border-slate-100 bg-slate-50">{brand.favicon_url ? <img src={brand.favicon_url} alt="favicon" className="h-8 w-8 object-contain" /> : <span className="text-xs text-ink-mute">none</span>}</span>
          <label className="btn-ghost cursor-pointer"><Upload size={16} /> Upload favicon<input type="file" accept="image/png,image/jpeg,image/webp,image/x-icon,image/vnd.microsoft.icon,.ico" className="hidden" onChange={upload('/api/platform/favicon', 'favicon')} /></label>
          {brand.favicon_url && <button type="button" className="btn-ghost" onClick={async () => setBrand(await del<Brand>('/api/platform/favicon'))}><Trash2 size={16} /> Remove</button>}
        </div>
      </div>
      <div>
        <label className="mb-1.5 block text-sm font-semibold">App icon for "Install app" / home screen (square PNG, JPG or WebP, at least 512×512 px, max 4 MB)</label>
        <div className="flex flex-wrap items-center gap-3">
          <span className="grid h-14 w-14 place-items-center rounded-2xl border border-slate-100 bg-slate-50">{brand.pwa_icon_url ? <img src={brand.pwa_icon_url} alt="app icon" className="h-11 w-11 rounded-xl object-contain" /> : null}</span>
          <label className="btn-ghost cursor-pointer"><Upload size={16} /> Upload app icon<input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={upload('/api/platform/pwa-icon', 'icon')} /></label>
          {brand.pwa_custom && <button type="button" className="btn-ghost" onClick={async () => setBrand(await del<Brand>('/api/platform/pwa-icon'))}><Trash2 size={16} /> Back to default</button>}
        </div>
        <p className="mt-1.5 text-xs text-ink-soft">All icon sizes (Android, iPhone, maskable) are generated automatically. Already-installed apps keep the old icon until they are removed and installed again.</p>
      </div>
      <Notice n={msg} />
      <button className="btn-primary">Save branding</button>
    </form>
  )
}

export default function PlatformSettings() {
  const [d, setD] = useState<Data | null>(null)
  const [secrets, setSecrets] = useState<Record<string, string>>({})
  const [smtpPw, setSmtpPw] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [pw, setPw] = useState({ current_password: '', password: '', password_confirmation: '' })
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => { get<Data>('/api/platform').then(setD) }, [])
  if (!d) return <div className="skeleton h-64" />

  const setApp = (k: keyof Data['apps'], patch: Partial<App>) => setD({ ...d, apps: { ...d.apps, [k]: { ...d.apps[k], ...patch } } })

  const save = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setMsg(null)
    try {
      const apps: Record<string, any> = {}
      for (const k of Object.keys(d.apps) as (keyof Data['apps'])[]) {
        apps[k] = { client_id: d.apps[k].client_id ?? '', client_secret: secrets[k] ?? '' }
        if (k === 'microsoft') apps[k].tenant = d.apps.microsoft.tenant ?? 'common'
      }
      const r = await put<Data>('/api/platform', { apps, smtp: { ...d.smtp, smtp_password: smtpPw, smtp_port: d.smtp.smtp_port || null }, billing: d.billing })
      setD(r); setSecrets({}); setSmtpPw('')
      setMsg({ ok: true, text: 'Saved.' })
    } catch (x: any) { setMsg({ ok: false, text: x.message }) } finally { setBusy(false) }
  }

  const changePw = async (e: FormEvent) => {
    e.preventDefault(); setPwMsg(null)
    try { await put('/api/password', pw); setPw({ current_password: '', password: '', password_confirmation: '' }); setPwMsg({ ok: true, text: 'Password changed.' }) }
    catch (x: any) { setPwMsg({ ok: false, text: x.message }) }
  }

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-extrabold tracking-tight">Platform settings</h1><p className="text-sm text-ink-soft">Set once for all customers.</p></div>

      <BrandingCard />

      {d.base_url_is_default && (
        <p className="rounded-2xl bg-amber-50 p-4 text-sm font-semibold text-amber-800">
          APP_URL in your .env is still the default. Set it to your real address (for example https://app.yourdomain.com), otherwise OAuth redirect URIs and email links will be wrong. Current: {d.base_url}
        </p>
      )}

      <form onSubmit={save} className="space-y-6">
        <section className="panel space-y-5 p-5 sm:p-7">
          <div><h2 className="text-lg font-extrabold">Integration apps</h2>
            <p className="text-sm text-ink-soft">Create one OAuth app per provider and paste its credentials. Every customer then connects their own account through it. Register exactly the redirect URI shown.</p></div>
          {(Object.keys(titles) as (keyof typeof titles)[]).map((k) => {
            const a = d.apps[k]
            return (
              <div key={k} className="space-y-3 rounded-2xl border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-3"><b>{titles[k]}</b>
                  <span className={`chip ${a.client_id && a.client_secret_set ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-ink-soft'}`}>{a.client_id && a.client_secret_set ? 'Configured' : 'Not set'}</span></div>
                <Field label="Redirect URI"><Copyable value={a.redirect_uri} /></Field>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Client ID"><input className={input} value={a.client_id ?? ''} onChange={(e) => setApp(k, { client_id: e.target.value })} /></Field>
                  <Field label="Client secret"><input type="password" className={input} autoComplete="new-password" placeholder={a.client_secret_set ? 'Saved (leave blank to keep)' : ''} value={secrets[k] ?? ''} onChange={(e) => setSecrets({ ...secrets, [k]: e.target.value })} /></Field>
                </div>
                {k === 'microsoft' && <Field label="Tenant" hint="common = any Microsoft account."><input className={input} value={a.tenant ?? 'common'} onChange={(e) => setApp(k, { tenant: e.target.value })} /></Field>}
                {k === 'google' && <p className="text-xs text-ink-soft">Google calendar scopes are sensitive: publish the consent screen as <b>In production</b> and complete Google verification once for the whole platform.</p>}
              </div>
            )
          })}
        </section>

        <section className="panel space-y-4 p-5 sm:p-7">
          <div><h2 className="text-lg font-extrabold">Default email server</h2><p className="text-sm text-ink-soft">Used by customers who have not set their own SMTP. Emails show the customer's app name as sender.</p></div>
          <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
            <Field label="SMTP host"><input className={input} value={d.smtp.smtp_host ?? ''} onChange={(e) => setD({ ...d, smtp: { ...d.smtp, smtp_host: e.target.value } })} /></Field>
            <Field label="Port"><input className={input} value={d.smtp.smtp_port} onChange={(e) => setD({ ...d, smtp: { ...d.smtp, smtp_port: e.target.value } })} /></Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Username"><input className={input} value={d.smtp.smtp_username ?? ''} onChange={(e) => setD({ ...d, smtp: { ...d.smtp, smtp_username: e.target.value } })} /></Field>
            <Field label="Password"><input type="password" className={input} autoComplete="new-password" placeholder={d.smtp.smtp_password_set ? 'Saved (leave blank to keep)' : ''} value={smtpPw} onChange={(e) => setSmtpPw(e.target.value)} /></Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Encryption"><select className={input} value={d.smtp.smtp_encryption} onChange={(e) => setD({ ...d, smtp: { ...d.smtp, smtp_encryption: e.target.value } })}><option value="tls">TLS (587)</option><option value="ssl">SSL (465)</option><option value="none">None</option></select></Field>
            <Field label="From address"><input type="email" className={input} value={d.smtp.mail_from_address ?? ''} onChange={(e) => setD({ ...d, smtp: { ...d.smtp, mail_from_address: e.target.value } })} /></Field>
          </div>
        </section>

        <section className="panel space-y-4 p-5 sm:p-7">
          <h2 className="text-lg font-extrabold">Subscriptions</h2>
          <Field label="Grace days after expiry" hint="Workspaces keep working this many days after their end date. 0 = block immediately."><input type="number" min={0} max={90} className={`${input} max-w-[160px]`} value={d.billing.grace_days} onChange={(e) => setD({ ...d, billing: { ...d.billing, grace_days: Number(e.target.value) } })} /></Field>
          <Field label="Support / legal email" hint="Shown as the contact address on the public Privacy Policy and Terms pages."><input type="email" className={input} placeholder="support@devobyte.in" value={d.billing.legal_email ?? ''} onChange={(e) => setD({ ...d, billing: { ...d.billing, legal_email: e.target.value } })} /></Field>
          <Field label="Message shown when a workspace is suspended or expired"><textarea rows={2} className={input} value={d.billing.inactive_message ?? ''} onChange={(e) => setD({ ...d, billing: { ...d.billing, inactive_message: e.target.value } })} /></Field>
        </section>

        <section className="panel space-y-4 p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold">Online billing (Stripe / Razorpay)</h2>
            <span className={`chip ${d.billing.live ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>{d.billing.live ? 'Live: sign-ups and online payments are on' : 'Not live yet'}</span>
          </div>
          <p className="text-sm text-ink-soft">Billing goes live automatically when a gateway below is saved with its keys and at least one plan is on sale (Plans page). Until then nothing changes for existing customers.</p>
          <Field label="Payment gateway" hint="Customers pay you through this one gateway.">
            <select className={input} value={d.billing.gateway} onChange={(e) => setD({ ...d, billing: { ...d.billing, gateway: e.target.value as any } })}>
              <option value="">Off</option><option value="razorpay">Razorpay (India)</option><option value="stripe">Stripe (international)</option>
            </select>
          </Field>
          {d.billing.gateway === 'stripe' && (
            <div className="space-y-4 rounded-2xl bg-slate-50 p-4">
              <Field label="Stripe secret key"><input type="password" autoComplete="new-password" className={input} placeholder={d.billing.stripe_secret_set ? 'Saved (leave blank to keep)' : 'sk_live_...'} value={d.billing.stripe_secret ?? ''} onChange={(e) => setD({ ...d, billing: { ...d.billing, stripe_secret: e.target.value } })} /></Field>
              <Field label="Stripe webhook signing secret"><input type="password" autoComplete="new-password" className={input} placeholder={d.billing.stripe_webhook_secret_set ? 'Saved (leave blank to keep)' : 'whsec_...'} value={d.billing.stripe_webhook_secret ?? ''} onChange={(e) => setD({ ...d, billing: { ...d.billing, stripe_webhook_secret: e.target.value } })} /></Field>
              <Field label="Webhook URL to add in Stripe" hint="Event: checkout.session.completed"><Copyable value={d.billing.webhook_stripe} /></Field>
            </div>
          )}
          {d.billing.gateway === 'razorpay' && (
            <div className="space-y-4 rounded-2xl bg-slate-50 p-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Razorpay Key ID"><input className={input} placeholder="rzp_live_..." value={d.billing.razorpay_key_id ?? ''} onChange={(e) => setD({ ...d, billing: { ...d.billing, razorpay_key_id: e.target.value } })} /></Field>
                <Field label="Razorpay Key Secret"><input type="password" autoComplete="new-password" className={input} placeholder={d.billing.razorpay_key_secret_set ? 'Saved (leave blank to keep)' : ''} value={d.billing.razorpay_key_secret ?? ''} onChange={(e) => setD({ ...d, billing: { ...d.billing, razorpay_key_secret: e.target.value } })} /></Field>
              </div>
              <Field label="Razorpay webhook secret"><input type="password" autoComplete="new-password" className={input} placeholder={d.billing.razorpay_webhook_secret_set ? 'Saved (leave blank to keep)' : ''} value={d.billing.razorpay_webhook_secret ?? ''} onChange={(e) => setD({ ...d, billing: { ...d.billing, razorpay_webhook_secret: e.target.value } })} /></Field>
              <Field label="Webhook URL to add in Razorpay" hint="Event: payment_link.paid"><Copyable value={d.billing.webhook_razorpay} /></Field>
            </div>
          )}
          <Field label="Free trial length (days)" hint="New sign-ups get this many days before they must pay."><input type="number" min={1} max={90} className={`${input} max-w-[160px]`} value={d.billing.trial_days} onChange={(e) => setD({ ...d, billing: { ...d.billing, trial_days: Number(e.target.value) } })} /></Field>
          <label className="flex items-start gap-2.5 text-sm"><input type="checkbox" className="mt-1" checked={d.billing.reminders_enabled} onChange={(e) => setD({ ...d, billing: { ...d.billing, reminders_enabled: e.target.checked } })} />
            <span><b>Send renewal reminder emails automatically</b><br /><span className="text-ink-soft">7, 3 and 1 day before a trial or plan ends, and 1 and 7 days after. Needs the email server above.</span></span></label>
          <label className="flex items-start gap-2.5 text-sm"><input type="checkbox" className="mt-1" checked={d.billing.allow_workspace_smtp} onChange={(e) => setD({ ...d, billing: { ...d.billing, allow_workspace_smtp: e.target.checked } })} />
            <span><b>Let workspaces use their own email (SMTP)</b><br /><span className="text-ink-soft">Switch off to hide Settings → Email for every workspace. All emails then go through the platform mail server above, with replies going to the customer.</span></span></label>
        </section>

        <Notice n={msg} />
        <button className="btn-primary" disabled={busy}>Save platform settings</button>
      </form>

      <form onSubmit={changePw} className="panel max-w-lg space-y-4 p-5 sm:p-7">
        <h2 className="text-lg font-extrabold">Change your password</h2>
        <Field label="Current password"><input type="password" className={input} value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} /></Field>
        <Field label="New password (min 10 characters)"><input type="password" className={input} value={pw.password} onChange={(e) => setPw({ ...pw, password: e.target.value })} /></Field>
        <Field label="Repeat new password"><input type="password" className={input} value={pw.password_confirmation} onChange={(e) => setPw({ ...pw, password_confirmation: e.target.value })} /></Field>
        <Notice n={pwMsg} />
        <button className="btn-ghost">Change password</button>
      </form>
    </div>
  )
}
