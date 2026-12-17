import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowRight, Check, Loader2 } from 'lucide-react'
import { del, get } from '../lib/api'
import ProviderIcon from '../components/ProviderIcon'

const iconsOf: Record<string, string[]> = { google: ['google_calendar', 'google_meet'], microsoft: ['outlook', 'teams'], zoom: ['zoom'], webex: ['webex'] }

type State = { configured: boolean; connected: boolean; account_email: string | null }
type All = Record<'google' | 'zoom' | 'microsoft' | 'webex', State>

const apps: { key: keyof All; name: string; letter: string; color: string; connected: string; idle: string }[] = [
  { key: 'google', name: 'Google Calendar & Google Meet', letter: 'G', color: '#2563EB',
    connected: 'Bookings are added to your calendar, busy times block slots, and Meet links are created automatically.',
    idle: 'Create Meet links and avoid double bookings.' },
  { key: 'microsoft', name: 'Outlook Calendar & Microsoft Teams', letter: 'M', color: '#0369A1',
    connected: 'Bookings are added to Outlook, busy times block slots, and Teams links are created (work or school account needed for Teams).',
    idle: 'Sync Outlook and create Teams meeting links.' },
  { key: 'zoom', name: 'Zoom', letter: 'Z', color: '#2D8CFF',
    connected: 'A Zoom meeting is created for every booking and moved or removed automatically.',
    idle: 'Create Zoom meetings for bookings.' },
  { key: 'webex', name: 'Webex', letter: 'W', color: '#0891B2',
    connected: 'A Webex meeting is created for every booking and moved or removed automatically.',
    idle: 'Create Webex meetings for bookings.' },
]

export default function Integrations() {
  const [params, setParams] = useSearchParams()
  const [state, setState] = useState<All | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const load = async () => setState(await get<All>('/api/integrations'))

  useEffect(() => {
    load()
    const status = params.get('status')
    const provider = params.get('provider')
    const name = apps.find((a) => a.key === provider)?.name ?? 'Integration'
    if (status === 'connected') setMsg({ ok: true, text: `${name} connected.` })
    if (status === 'error') setMsg({ ok: false, text: params.get('message') || `${name} connection failed.` })
    if (status) setParams({}, { replace: true })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const connect = async (key: string) => {
    setBusy(key)
    setMsg(null)
    try {
      const r = await get<{ url: string }>(`/api/integrations/${key}/connect`)
      window.location.href = r.url
    } catch (err: any) {
      setMsg({ ok: false, text: err.message })
      setBusy(null)
    }
  }

  const disconnect = async (key: string, name: string) => {
    if (!confirm(`Disconnect ${name}? New bookings will no longer use it.`)) return
    await del(`/api/integrations/${key}`)
    await load()
  }

  const connectedCount = state ? apps.filter((a) => state[a.key]?.connected).length : 0

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Integrations</h1>
          <p className="text-sm text-ink-soft">Connect your calendars and meeting platforms.</p>
        </div>
        {state && (
          <span className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-semibold shadow-card">
            <span className={`h-2 w-2 rounded-full ${connectedCount ? 'bg-emerald-500' : 'bg-slate-300'}`} />
            {connectedCount} of {apps.length} connected
          </span>
        )}
      </div>

      {msg && <p className={`rounded-xl px-3 py-2 text-sm font-semibold ${msg.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-brand-50 text-brand-700'}`}>{msg.text}</p>}

      <div className="stagger grid gap-5 md:grid-cols-2">
        {apps.map((a) => {
          const s = state?.[a.key]
          const on = !!s?.connected
          return (
            <section key={a.key} className="lift group relative flex flex-col overflow-hidden rounded-3xl border border-white/70 bg-white shadow-card">
              {/* accent strip + soft glow */}
              <div className={`h-1.5 w-full ${on ? 'bg-gradient-to-r from-emerald-400 to-emerald-600' : 'bg-gradient-to-r from-brand-400 to-brand-700'}`} />
              <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-brand-100/60 blur-3xl transition-opacity duration-500 group-hover:opacity-100 sm:opacity-60" />

              <div className="relative flex flex-1 flex-col gap-4 p-5 sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <span className="flex shrink-0 items-center -space-x-2">
                    {iconsOf[a.key].map((p) => (
                      <span key={p} className="grid h-14 w-14 place-items-center rounded-2xl bg-white shadow-card ring-1 ring-slate-100 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-105">
                        <ProviderIcon provider={p} size={34} />
                      </span>
                    ))}
                  </span>
                  <span className={`chip ${on ? 'bg-emerald-50 text-emerald-700' : s && !s.configured ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-ink-soft'}`}>
                    {on ? <><Check size={12} className="mr-1" /> Connected</> : !s ? '…' : s.configured ? 'Ready to connect' : 'Unavailable'}
                  </span>
                </div>

                <div className="flex-1">
                  <h2 className="text-lg font-extrabold leading-snug">{a.name}</h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                    {!s ? 'Loading...' : on ? a.connected : s.configured ? a.idle : 'Not available yet. Please contact support.'}
                  </p>
                  {on && (
                    <p className="mt-3 flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs font-semibold text-ink-soft">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" /> <span className="truncate">{s?.account_email ?? 'your account'}</span>
                    </p>
                  )}
                  {s && !s.configured && (
                    <p className="mt-2 text-sm text-ink-soft">This integration is not available on the platform yet. Please contact support.</p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <span className="text-xs font-medium text-ink-mute">{on ? 'Syncing new bookings' : 'Not connected'}</span>
                  {on
                    ? <button className="btn-ghost !py-2" onClick={() => disconnect(a.key, a.name)}>Disconnect</button>
                    : <button className="btn-primary !py-2" disabled={!s?.configured || busy === a.key} onClick={() => connect(a.key)}>
                        {busy === a.key ? <Loader2 size={16} className="animate-spin" /> : <>Connect <ArrowRight size={15} /></>}
                      </button>}
                </div>
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
