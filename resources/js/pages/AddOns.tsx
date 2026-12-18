import { FormEvent, ReactNode, useEffect, useState } from 'react'
import { Bot, Check, CreditCard, Loader2, MessageSquare, ShieldCheck } from 'lucide-react'
import Toggle from '../components/Toggle'
import { get, post, put } from '../lib/api'

type Field = { set?: boolean; value?: string }
type Addon = { enabled: boolean; configured: boolean; fields: Record<string, Field> }
type Data = { addons: Record<'ai' | 'payments' | 'sms', Addon>; webhooks: { stripe: string; razorpay: string } }

const input = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100'

function Card({ icon, title, blurb, enabled, features, children }: { icon: ReactNode; title: string; blurb: string; enabled: boolean; features: string[]; children: ReactNode }) {
  return (
    <section className="lift group overflow-hidden rounded-3xl border border-white/70 bg-white shadow-card lg:grid lg:grid-cols-[320px_1fr]">
      {/* left: identity */}
      <div className="relative overflow-hidden bg-gradient-to-br from-brand-600 to-brand-700 p-6 text-white">
        <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-white/10 blur-2xl transition-transform duration-700 group-hover:scale-125" />
        <div className="pointer-events-none absolute -bottom-16 -left-10 h-40 w-40 rounded-full bg-black/10 blur-2xl" />
        <div className="relative">
          <div className="flex items-center justify-between">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur transition-transform duration-300 group-hover:scale-105">{icon}</span>
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${enabled ? 'bg-emerald-400/90 text-emerald-950' : 'bg-white/20 text-white'}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${enabled ? 'bg-emerald-900' : 'bg-white/70'}`} />{enabled ? 'Active' : 'Off'}
            </span>
          </div>
          <h2 className="mt-5 text-xl font-extrabold">{title}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-white/85">{blurb}</p>
          <ul className="mt-4 space-y-1.5 text-sm text-white/90">
            {features.map((f) => <li key={f} className="flex items-start gap-2"><Check size={15} className="mt-0.5 shrink-0" />{f}</li>)}
          </ul>
        </div>
      </div>
      {/* right: settings */}
      <div className="p-5 sm:p-7">{children}</div>
    </section>
  )
}

/** Generic form for one add-on: shows a text box per field, never shows saved secrets, blank secret = keep. */
function AddonForm({ id, data, fields, extra, testPhone }: {
  id: 'ai' | 'payments' | 'sms'
  data: Addon
  fields: { name: string; label: string; secret?: boolean; placeholder?: string; type?: 'select'; options?: [string, string][]; textarea?: boolean; show?: (v: Record<string, string>) => boolean; hint?: string }[]
  extra?: (v: Record<string, string>) => ReactNode
  testPhone?: boolean
}) {
  const initial = () => Object.fromEntries(fields.map((f) => [f.name, f.secret ? '' : data.fields[f.name]?.value ?? '']))
  const [v, setV] = useState<Record<string, string>>(initial)
  const [enabled, setEnabled] = useState(data.enabled)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [phone, setPhone] = useState('')

  useEffect(() => { setEnabled(data.enabled) }, [data.enabled])

  const save = async (e?: FormEvent) => {
    e?.preventDefault()
    setBusy(true); setMsg(null)
    try {
      await put(`/api/addons/${id}`, { enabled, ...v })
      setV(initial()); setMsg({ ok: true, text: enabled ? 'Saved and turned on.' : 'Saved. This add-on is off.' })
      window.dispatchEvent(new Event('addons-changed'))
    } catch (err: any) { setMsg({ ok: false, text: err.message }); setEnabled(false) } finally { setBusy(false) }
  }

  const test = async () => {
    setBusy(true); setMsg(null)
    try { const r = await post<{ message: string }>(`/api/addons/${id}/test`, testPhone ? { phone } : {}); setMsg({ ok: true, text: r.message }) }
    catch (err: any) { setMsg({ ok: false, text: err.message }) } finally { setBusy(false) }
  }

  return (
    <form onSubmit={save} className="space-y-3">
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-4 py-3">
        <div><p className="text-sm font-bold">Turn on this add-on</p><p className="text-xs text-ink-soft">{enabled ? 'Enabled after you press Save.' : 'Stays hidden from everyone until enabled.'}</p></div>
        <Toggle checked={enabled} onChange={setEnabled} label="Turn on" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {fields.filter((f) => !f.show || f.show(v)).map((f) => (
          <label key={f.name} className={`text-sm font-semibold ${f.textarea ? 'sm:col-span-2' : ''}`}>{f.label}
            {f.type === 'select'
              ? <select className={`${input} mt-1`} value={v[f.name]} onChange={(e) => setV({ ...v, [f.name]: e.target.value })}>{f.options!.map(([val, l]) => <option key={val} value={val}>{l}</option>)}</select>
              : f.textarea
                ? <textarea rows={2} className={`${input} mt-1 font-mono text-xs`} placeholder={f.placeholder} value={v[f.name]} onChange={(e) => setV({ ...v, [f.name]: e.target.value })} />
                : <input className={`${input} mt-1`} type={f.secret ? 'password' : 'text'} autoComplete="off" placeholder={f.secret && data.fields[f.name]?.set ? '•••••••• saved (leave blank to keep)' : f.placeholder} value={v[f.name]} onChange={(e) => setV({ ...v, [f.name]: e.target.value })} />}
            {f.hint && <span className="mt-1 block text-xs font-normal text-ink-mute">{f.hint}</span>}
          </label>
        ))}
      </div>
      {extra?.(v)}
      {msg && <p className={`rounded-xl px-3 py-2 text-sm font-semibold ${msg.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-brand-50 text-brand-700'}`}>{msg.text}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn-primary" disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : 'Save'}</button>
        {testPhone && <input className={`${input} max-w-[200px]`} placeholder="Test phone +91…" value={phone} onChange={(e) => setPhone(e.target.value)} />}
        <button type="button" className="btn-ghost" disabled={busy || !data.configured || (testPhone && !phone)} onClick={test}>Test connection</button>
        {!data.configured && <span className="text-xs text-ink-mute">Save your keys to enable testing.</span>}
      </div>
    </form>
  )
}

export default function AddOns() {
  const [d, setD] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const load = () => get<Data>('/api/addons').then(setD).catch((e) => setError(e.message))
  useEffect(() => { load() }, [])
  useEffect(() => { const h = () => load(); window.addEventListener('addons-changed', h); return () => window.removeEventListener('addons-changed', h) }, [])

  if (error) return <div className="card p-6 text-sm text-brand-700">{error}</div>
  if (!d) return <div className="grid place-items-center p-20 text-ink-soft"><Loader2 className="animate-spin" /></div>
  const a = d.addons

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Add-ons</h1>
          <p className="text-sm text-ink-soft">Optional features. Everything is off until you add your own keys and turn it on.</p>
        </div>
        <span className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-semibold shadow-card"><ShieldCheck size={16} className="text-emerald-600" /> Keys are encrypted and never shown again</span>
      </div>
      <div className="stagger space-y-6">

      <Card icon={<Bot size={24} />} title="AI assistant" enabled={a.ai.enabled} features={['Chat button on every page', 'Drafts contracts for you', 'Read-only, changes nothing']} blurb="A chat helper (bottom-right of every page) that answers questions about your meetings, invoices and leads, and drafts contracts. It is read-only: it cannot change anything.">
        <AddonForm id="ai" data={a.ai} fields={[
          { name: 'provider', label: 'Provider', type: 'select', options: [['anthropic', 'Anthropic (Claude)'], ['gemini', 'Google Gemini'], ['openai', 'OpenAI or compatible']] },
          { name: 'api_key', label: 'API key', secret: true },
          { name: 'model', label: 'Model (optional)', placeholder: 'claude-sonnet-4-5 / gemini-2.5-flash / gpt-4o-mini' },
          { name: 'base_url', label: 'Base URL (OpenAI-compatible only)', placeholder: 'https://api.openai.com/v1', show: (v) => v.provider === 'openai', hint: 'Use another URL for OpenRouter or a local model. Gemini has its own option above.' },
        ]} extra={() => <p className="rounded-xl bg-slate-50 p-3 text-xs text-ink-soft">Each question sends a short summary of your upcoming meetings, contacts count and open invoices (names and emails of guests included) to the AI provider you choose. Pick a provider you trust with that data.</p>} />
      </Card>

      <Card icon={<CreditCard size={24} />} title="Online payments" enabled={a.payments.enabled} features={['Stripe or Razorpay', '“Pay online” on invoices', 'Auto-marks invoices paid']} blurb="Clients can pay an invoice online from the invoice link. Paid invoices are marked paid automatically through a webhook.">
        <AddonForm id="payments" data={a.payments} fields={[
          { name: 'provider', label: 'Gateway', type: 'select', options: [['stripe', 'Stripe'], ['razorpay', 'Razorpay (India)']] },
          { name: 'stripe_secret', label: 'Stripe secret key', secret: true, placeholder: 'sk_live_… or sk_test_…', show: (v) => v.provider === 'stripe' },
          { name: 'stripe_webhook_secret', label: 'Stripe webhook signing secret', secret: true, placeholder: 'whsec_…', show: (v) => v.provider === 'stripe' },
          { name: 'razorpay_key_id', label: 'Razorpay Key ID', placeholder: 'rzp_live_…', show: (v) => v.provider === 'razorpay' },
          { name: 'razorpay_key_secret', label: 'Razorpay Key Secret', secret: true, show: (v) => v.provider === 'razorpay' },
          { name: 'razorpay_webhook_secret', label: 'Razorpay webhook secret', secret: true, show: (v) => v.provider === 'razorpay' },
        ]} extra={(v) => (
          <div className="space-y-1.5 rounded-xl bg-slate-50 p-3 text-xs text-ink-soft">
            <p className="font-bold text-ink">Webhook setup (required, otherwise invoices will not be marked paid)</p>
            {v.provider === 'razorpay'
              ? <p>Razorpay Dashboard → Settings → Webhooks → add this URL, event <b>payment_link.paid</b>, and paste the secret you choose above:<br /><code className="break-all">{d.webhooks.razorpay}</code></p>
              : <p>Stripe Dashboard → Developers → Webhooks → add this endpoint, events <b>checkout.session.completed</b> and <b>checkout.session.async_payment_succeeded</b>, then paste the signing secret above:<br /><code className="break-all">{d.webhooks.stripe}</code></p>}
            <p>The webhook URL must be public (https). On localhost it will not receive anything. Use the gateway's CLI or a tunnel for testing.</p>
          </div>
        )} />
      </Card>

      <Card icon={<MessageSquare size={24} />} title="SMS" enabled={a.sms.enabled} features={['Twilio or any HTTP gateway', 'Confirmations and reminders', 'Optional phone field on booking']} blurb="Text confirmations and reminders to guests. Create or switch on SMS workflows under Workflows; guests are asked for a phone number when booking.">
        <AddonForm id="sms" testPhone data={a.sms} fields={[
          { name: 'provider', label: 'Provider', type: 'select', options: [['twilio', 'Twilio'], ['http', 'Custom HTTP gateway (MSG91, Fast2SMS, …)']] },
          { name: 'twilio_sid', label: 'Twilio Account SID', show: (v) => v.provider === 'twilio' },
          { name: 'twilio_token', label: 'Twilio Auth Token', secret: true, show: (v) => v.provider === 'twilio' },
          { name: 'twilio_from', label: 'From number or Messaging Service SID', placeholder: '+1415… or MG…', show: (v) => v.provider === 'twilio' },
          { name: 'http_method', label: 'Method', type: 'select', options: [['POST', 'POST'], ['GET', 'GET']], show: (v) => v.provider === 'http' },
          { name: 'http_content_type', label: 'Body type (POST)', type: 'select', options: [['form', 'Form (a=b&c=d)'], ['json', 'JSON']], show: (v) => v.provider === 'http' },
          { name: 'http_url', label: 'Gateway URL', placeholder: 'https://api.example.com/send?to={to}&text={message}', show: (v) => v.provider === 'http', textarea: true, hint: 'Use {to} and {message} where the number and text go.' },
          { name: 'http_body', label: 'Request body (POST)', placeholder: '{"to":"{to}","message":"{message}"}', show: (v) => v.provider === 'http' && v.http_method !== 'GET', textarea: true },
          { name: 'http_headers', label: 'Headers (one per line)', secret: true, placeholder: 'Authorization: Bearer xxxx', show: (v) => v.provider === 'http', textarea: true },
          { name: 'default_country_code', label: 'Default country code', placeholder: '91', hint: 'Added to 10-digit numbers typed without a country code.' },
          { name: 'collect_phone', label: 'Ask guests for a phone number', type: 'select', options: [['0', 'No'], ['1', 'Yes, optional field on the booking form']] },
        ]} />
      </Card>
      </div>
    </div>
  )
}
