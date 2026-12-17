import { FormEvent, useEffect, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { get, post, put } from '../lib/api'
import { Field, Notice, input } from './ui'

type App = { client_id: string | null; client_secret_set: boolean; redirect_uri: string; tenant?: string }
type Data = {
  base_url: string; base_url_is_default: boolean
  apps: Record<'google' | 'zoom' | 'microsoft' | 'webex', App>
  smtp: { smtp_host: string | null; smtp_port: string; smtp_username: string | null; smtp_password_set: boolean; smtp_encryption: string; mail_from_address: string | null }
  billing: { grace_days: number; inactive_message: string | null; legal_email?: string | null }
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
