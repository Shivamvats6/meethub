import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { AlarmClock, ArrowLeft, Bell, BellRing, CalendarClock, CalendarPlus, CalendarX, Check, FileSignature, Play, Receipt, SlidersHorizontal, Trash2, UserPlus, Volume2, VolumeX, X } from 'lucide-react'
import { del, get, post, put } from '../lib/api'
import { timeAgo } from '../lib/format'
import { TONES, audioReady, playTone, unlockAudio } from '../lib/tones'

type Item = { id: number; type: string; title: string; body: string | null; url: string | null; read: boolean; at: string }
type Settings = { sound: boolean; tone: string; volume: number; lead: number }
type Data = { items: Item[]; unread: number; settings: Settings; leads: number[] }

const META: Record<string, { icon: typeof Bell; tint: string }> = {
  booking: { icon: CalendarPlus, tint: 'bg-emerald-50 text-emerald-600' },
  cancel: { icon: CalendarX, tint: 'bg-rose-50 text-rose-600' },
  resched: { icon: CalendarClock, tint: 'bg-amber-50 text-amber-600' },
  contract: { icon: FileSignature, tint: 'bg-violet-50 text-violet-600' },
  invoice: { icon: Receipt, tint: 'bg-sky-50 text-sky-600' },
  lead: { icon: UserPlus, tint: 'bg-orange-50 text-orange-600' },
  reminder: { icon: AlarmClock, tint: 'bg-brand-50 text-brand-600' },
}
const POLL_MS = 30000

/** Browser/OS banner for alerts that arrive while the app is in the background. */
function osNotify(n: Item) {
  try {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted' || !document.hidden) return
    const opts = { body: n.body ?? '', icon: '/icons/icon-192.png', tag: `mh-${n.id}` }
    if (navigator.serviceWorker) navigator.serviceWorker.ready.then((r) => r.showNotification(n.title, opts)).catch(() => new Notification(n.title, opts))
    else new Notification(n.title, opts)
  } catch { /* ignore */ }
}

export default function NotificationBell() {
  const nav = useNavigate()
  const [data, setData] = useState<Data | null>(null)
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<'list' | 'settings'>('list')
  const [toast, setToast] = useState<Item | null>(null)
  const [silent, setSilent] = useState(false)
  const lastId = useRef<number | null>(null)
  const settingsRef = useRef<Settings | null>(null)
  const box = useRef<HTMLDivElement>(null)

  const apply = useCallback((d: Data, announce: boolean) => {
    settingsRef.current = d.settings
    const top = d.items.reduce((m, i) => Math.max(m, i.id), 0)
    if (announce && lastId.current !== null) {
      const fresh = d.items.filter((i) => i.id > (lastId.current as number) && !i.read)
      if (fresh.length) {
        const ring = fresh.some((i) => i.type === 'reminder')
        if (d.settings.sound) {
          const ok = playTone(d.settings.tone, d.settings.volume, ring ? 2 : 1)
          setSilent(!ok)
        }
        setToast(fresh[0])
        fresh.forEach(osNotify)
      }
    }
    if (lastId.current === null || top > lastId.current) lastId.current = top
    setData(d)
  }, [])

  const load = useCallback(() => get<Data>('/api/notifications').then((d) => apply(d, true)).catch(() => {}), [apply])

  useEffect(() => {
    load()
    const t = setInterval(() => { if (!document.hidden) load() }, POLL_MS)
    const vis = () => { if (!document.hidden) load() }
    document.addEventListener('visibilitychange', vis)
    // sound needs one tap/click on the page before browsers allow it
    const unlock = () => { unlockAudio(); if (audioReady()) setSilent(false) }
    window.addEventListener('pointerdown', unlock, { passive: true })
    window.addEventListener('keydown', unlock)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', vis); window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock) }
  }, [load])

  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 6000); return () => clearTimeout(t) }, [toast])

  const unread = data?.unread ?? 0
  const markAll = async () => apply(await post<Data>('/api/notifications/read'), false)
  const clear = async () => { if (confirm('Clear all notifications?')) apply(await del<Data>('/api/notifications'), false) }
  const openItem = async (n: Item) => {
    setOpen(false); setToast(null)
    if (!n.read) post<Data>('/api/notifications/read', { ids: [n.id] }).then((d) => apply(d, false)).catch(() => {})
    if (n.url) nav(n.url)
  }
  const toggle = () => { unlockAudio(); setView('list'); setOpen(!open); if (!open) load() }

  const s = data?.settings

  return (
    <div ref={box} className="relative">
      <button className="relative grid h-10 w-10 place-items-center rounded-xl hover:bg-slate-100 active:bg-slate-100" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} onClick={toggle}>
        {unread > 0 ? <BellRing size={20} className="text-brand-600" /> : <Bell size={20} />}
        {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid min-w-[18px] place-items-center rounded-full bg-brand-600 px-1 text-[10px] font-bold leading-[18px] text-white ring-2 ring-white">{unread > 9 ? '9+' : unread}</span>}
      </button>

      {createPortal(<>
      {/* In-app toast for a fresh alert */}
      {toast && !open && (
        <button onClick={() => openItem(toast)} className="fixed inset-x-3 top-[72px] z-[75] mx-auto flex max-w-sm items-start gap-3 rounded-2xl border border-slate-100 bg-white p-3 text-left shadow-2xl animate-[toastin_.3s_ease-out] sm:left-auto sm:right-6">
          <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${(META[toast.type] ?? META.booking).tint}`}>{(() => { const I = (META[toast.type] ?? META.booking).icon; return <I size={20} /> })()}</span>
          <span className="min-w-0 flex-1"><b className="block text-sm">{toast.title}</b><span className="line-clamp-2 text-xs text-ink-soft">{toast.body}</span></span>
          <span className="p-1 text-ink-mute" onClick={(e) => { e.stopPropagation(); setToast(null) }}><X size={16} /></span>
        </button>
      )}

      {open && (
        <>
          <div className="fixed inset-0 z-[60] bg-slate-900/30 sm:bg-transparent" onClick={() => setOpen(false)} />
          <div className="fixed inset-x-0 bottom-0 z-[61] flex max-h-[85vh] flex-col overflow-hidden rounded-t-3xl border border-slate-100 bg-white shadow-2xl sm:inset-x-auto sm:bottom-auto sm:right-6 sm:top-[68px] sm:max-h-[min(640px,80vh)] sm:w-[400px] sm:rounded-2xl">
            <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3">
              {view === 'settings' && <button className="grid h-8 w-8 place-items-center rounded-lg hover:bg-slate-100" onClick={() => setView('list')} aria-label="Back"><ArrowLeft size={18} /></button>}
              <h3 className="flex-1 text-base font-extrabold">{view === 'list' ? 'Notifications' : 'Sound & reminders'}</h3>
              {view === 'list' && <>
                {unread > 0 && <button className="rounded-lg px-2 py-1 text-xs font-bold text-brand-700 hover:bg-brand-50" onClick={markAll}>Mark all read</button>}
                <button className="grid h-8 w-8 place-items-center rounded-lg hover:bg-slate-100" onClick={() => setView('settings')} aria-label="Sound settings"><SlidersHorizontal size={17} /></button>
              </>}
              <button className="grid h-8 w-8 place-items-center rounded-lg hover:bg-slate-100 sm:hidden" onClick={() => setOpen(false)} aria-label="Close"><X size={18} /></button>
            </div>

            {view === 'list' ? (
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                {silent && s?.sound && <button onClick={() => { unlockAudio(); playTone(s.tone, s.volume); setSilent(false) }} className="flex w-full items-center gap-2 bg-amber-50 px-4 py-2 text-left text-xs font-semibold text-amber-800"><VolumeX size={15} /> Tap here once to allow notification sound in this browser</button>}
                {!data && <p className="p-8 text-center text-sm text-ink-soft">Loading…</p>}
                {data && data.items.length === 0 && (
                  <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
                    <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600"><Bell size={26} /></span>
                    <p className="font-bold">You're all caught up</p>
                    <p className="text-sm text-ink-soft">New bookings, cancellations, signed contracts, payments and meeting reminders will show up here.</p>
                  </div>
                )}
                {data?.items.map((n) => {
                  const m = META[n.type] ?? META.booking
                  const I = m.icon
                  return (
                    <button key={n.id} onClick={() => openItem(n)} className={`flex w-full items-start gap-3 border-b border-slate-50 px-4 py-3 text-left transition hover:bg-slate-50 ${n.read ? '' : 'bg-brand-50/40'}`}>
                      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${m.tint}`}><I size={19} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start justify-between gap-2"><b className="text-sm leading-snug">{n.title}</b>{!n.read && <i className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-600" />}</span>
                        {n.body && <span className="mt-0.5 block text-[13px] leading-snug text-ink-soft">{n.body}</span>}
                        <span className="mt-1 block text-xs text-ink-mute">{timeAgo(n.at)}</span>
                      </span>
                    </button>
                  )
                })}
                {data && data.items.length > 0 && <button onClick={clear} className="flex w-full items-center justify-center gap-1.5 py-3 text-xs font-semibold text-ink-mute hover:text-brand-700"><Trash2 size={14} /> Clear all</button>}
              </div>
            ) : (
              s && <SoundSettings s={s} leads={data!.leads} onChange={async (n) => { settingsRef.current = n; setData({ ...data!, settings: n }); try { apply(await put<Data>('/api/notification-settings', n), false) } catch { /* keep local */ } }} />
            )}
          </div>
        </>
      )}
      </>, document.body)}
      <style>{`@keyframes toastin{from{opacity:0;transform:translateY(-10px)}to{opacity:1;transform:none}}`}</style>
    </div>
  )
}

function SoundSettings({ s, leads, onChange }: { s: Settings; leads: number[]; onChange: (n: Settings) => void }) {
  const [perm, setPerm] = useState<string>(typeof Notification === 'undefined' ? 'unsupported' : Notification.permission)
  const pick = (id: string) => { unlockAudio(); playTone(id, s.volume); onChange({ ...s, tone: id, sound: true }) }
  return (
    <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-4">
      <label className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3">
        <span className="flex items-center gap-2 text-sm font-bold">{s.sound ? <Volume2 size={18} className="text-brand-600" /> : <VolumeX size={18} />} Notification sound</span>
        <input type="checkbox" className="h-5 w-5 accent-brand-600" checked={s.sound} onChange={(e) => { unlockAudio(); onChange({ ...s, sound: e.target.checked }) }} />
      </label>

      <div className={s.sound ? '' : 'pointer-events-none opacity-40'}>
        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-ink-mute">Tone (tap to hear)</p>
        <div className="grid grid-cols-2 gap-2">
          {TONES.map((t) => {
            const on = s.tone === t.id
            return (
              <button key={t.id} onClick={() => pick(t.id)} className={`relative flex flex-col items-start gap-1 rounded-2xl border p-3 text-left transition ${on ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-100' : 'border-slate-200 hover:border-brand-300'}`}>
                <span className={`grid h-7 w-7 place-items-center rounded-full ${on ? 'bg-brand-600 text-white' : 'bg-slate-100 text-ink-soft'}`}>{on ? <Check size={14} /> : <Play size={12} />}</span>
                <b className="text-[13px] leading-tight">{t.name}</b>
                <span className="text-[11px] leading-snug text-ink-soft">{t.hint}</span>
              </button>
            )
          })}
        </div>

        <p className="mb-1 mt-5 text-xs font-bold uppercase tracking-wide text-ink-mute">Volume · {s.volume}%</p>
        <input type="range" min={0} max={100} step={5} value={s.volume} className="w-full accent-brand-600"
          onChange={(e) => onChange({ ...s, volume: +e.target.value })} onPointerUp={() => playTone(s.tone, s.volume)} onKeyUp={() => playTone(s.tone, s.volume)} />
      </div>

      <div>
        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-ink-mute">Remind me before a meeting</p>
        <div className="flex flex-wrap gap-2">
          {leads.map((m) => (
            <button key={m} onClick={() => onChange({ ...s, lead: m })} className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${s.lead === m ? 'bg-brand-600 text-white shadow-brand' : 'bg-slate-100 text-ink-soft'}`}>{m} min</button>
          ))}
        </div>
        <p className="mt-2 text-xs text-ink-soft">Reminders ring twice, and again when the meeting starts. Sound plays while BookMe21.com is open in a tab or installed app.</p>
      </div>

      {perm !== 'unsupported' && (
        <div className="rounded-2xl border border-slate-200 p-3">
          <p className="text-sm font-bold">Alerts when BookMe21.com is in the background</p>
          {perm === 'granted' ? <p className="mt-0.5 text-xs text-emerald-700">Turned on for this browser.</p>
            : perm === 'denied' ? <p className="mt-0.5 text-xs text-ink-soft">Blocked in your browser settings. Allow notifications for this site to turn it on.</p>
              : <button className="btn-ghost mt-2" onClick={async () => setPerm(await Notification.requestPermission())}><Bell size={15} /> Turn on browser alerts</button>}
        </div>
      )}

      <button className="btn-ghost w-full" onClick={() => { unlockAudio(); playTone(s.tone, s.volume, 2) }}><BellRing size={16} /> Test reminder ring</button>
    </div>
  )
}
