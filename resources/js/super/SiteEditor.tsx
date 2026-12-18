import { createContext, useContext, useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, ExternalLink, Loader2, Mail, Plus, RotateCcw, Save, Trash2, Upload } from 'lucide-react'
import { ApiError, del, get, post, put } from '../lib/api'
import { Field, Notice, input } from './ui'

type Any = any
type Lead = { id: number; name: string; email: string; phone: string | null; company: string | null; message: string | null; read_at: string | null; created_at: string }

const TABS = ['Hero', 'Features', 'Screenshots', 'Steps & FAQ', 'Security', 'Contact & footer', 'SEO & sections', 'Inquiries'] as const
type Tab = (typeof TABS)[number]

type Ctx = { c: Any; set: (p: (string | number)[], v: Any) => void; base: string; setMsg: (m: { ok: boolean; text: string } | null) => void }
const SiteCtx = createContext<Ctx>(null as unknown as Ctx)
const pick = (c: Any, path: (string | number)[]) => path.reduce((o: Any, k) => o?.[k], c)

function Img({ label, path }: { label: string; path: (string | number)[] }) {
  const { c, set, base, setMsg } = useContext(SiteCtx)
  const v: string = pick(c, path) ?? ''
  const url = /^https?:/.test(v) ? v : base + v.replace(/^\//, '')
  const up = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return
    const fd = new FormData(); fd.append('image', f)
    try { const r = await post<Any>('/api/site/image', fd); set(path, r.path) }
    catch (x) { setMsg({ ok: false, text: (x as ApiError).message }) }
    e.target.value = ''
  }
  return (
    <Field label={label} hint="PNG, JPG or WebP, up to 4 MB. Or paste an image path / URL.">
      <div className="flex flex-wrap items-center gap-3">
        {v && <img src={url} alt="" className="h-16 w-28 rounded-lg border border-slate-200 object-cover" />}
        <label className="btn-ghost cursor-pointer"><Upload size={16} /> Upload<input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={up} /></label>
        <input className={`${input} min-w-[200px] flex-1`} value={v} onChange={(e) => set(path, e.target.value)} />
      </div>
    </Field>
  )
}

function List({ path, blank, title, render, max = 24 }: { path: (string | number)[]; blank: Any; title: (it: Any, i: number) => string; render: (i: number) => React.ReactNode; max?: number }) {
  const { c, set } = useContext(SiteCtx)
  const items: Any[] = pick(c, path) ?? []
  const move = (i: number, d: number) => { const a = [...items]; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; set(path, a) }
  return (
    <div className="space-y-3">
      {items.map((it, i) => (
        <div key={i} className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="truncate text-sm font-bold">{i + 1}. {title(it, i) || 'Untitled'}</span>
            <span className="flex shrink-0 gap-1">
              <button type="button" className="btn-ghost !p-1.5" onClick={() => move(i, -1)}><ArrowUp size={15} /></button>
              <button type="button" className="btn-ghost !p-1.5" onClick={() => move(i, 1)}><ArrowDown size={15} /></button>
              <button type="button" className="btn-ghost !p-1.5 text-brand-700" onClick={() => set(path, items.filter((_, k) => k !== i))}><Trash2 size={15} /></button>
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">{render(i)}</div>
        </div>
      ))}
      {items.length < max && <button type="button" className="btn-ghost" onClick={() => set(path, [...items, structuredClone(blank)])}><Plus size={16} /> Add</button>}
    </div>
  )
}

function Card({ children, title }: { children: React.ReactNode; title?: string }) {
  return <div className="panel space-y-4 p-5 sm:p-6">{title && <h3 className="text-base font-extrabold">{title}</h3>}{children}</div>
}

export default function SiteEditor() {
  const [c, setC] = useState<Any>(null)
  const [icons, setIcons] = useState<string[]>([])
  const [base, setBase] = useState('/')
  const [unread, setUnread] = useState(0)
  const [tab, setTab] = useState<Tab>('Hero')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const load = async () => {
    const r = await get<Any>('/api/site')
    setC(r.content); setIcons(r.icons); setBase(r.image_base); setUnread(r.unread)
  }
  useEffect(() => { load().catch((e) => setMsg({ ok: false, text: e.message })) }, [])

  if (!c) return <div className="grid place-items-center py-24"><Loader2 className="animate-spin text-brand-600" /></div>

  // immutable update by path, e.g. set(['hero','title'], 'x')
  const set = (path: (string | number)[], v: Any) => {
    const next = structuredClone(c)
    let o = next
    path.slice(0, -1).forEach((k) => (o = o[k]))
    o[path[path.length - 1]] = v
    setC(next)
  }
  const get_ = (path: (string | number)[]) => path.reduce((o: Any, k) => o?.[k], c)

  const save = async () => {
    setBusy(true); setMsg(null)
    try { const r = await put<Any>('/api/site', { content: c }); setC(r.content); setMsg({ ok: true, text: 'Saved. The website is updated.' }) }
    catch (x) { setMsg({ ok: false, text: (x as ApiError).message }) }
    setBusy(false)
  }
  const reset = async () => {
    if (!confirm('Reset ALL website content to the defaults? Your edits will be lost.')) return
    setBusy(true)
    try { const r = await post<Any>('/api/site/reset'); setC(r.content); setMsg({ ok: true, text: 'Reset to defaults.' }) }
    catch (x) { setMsg({ ok: false, text: (x as ApiError).message }) }
    setBusy(false)
  }

  const T = (label: string, path: (string | number)[], hint?: string) => (
    <Field label={label} hint={hint}><input className={input} value={get_(path) ?? ''} onChange={(e) => set(path, e.target.value)} /></Field>
  )
  const A = (label: string, path: (string | number)[], rows = 3) => (
    <Field label={label}><textarea rows={rows} className={input} value={get_(path) ?? ''} onChange={(e) => set(path, e.target.value)} /></Field>
  )
  const IconSel = (path: (string | number)[]) => (
    <Field label="Icon"><select className={input} value={get_(path)} onChange={(e) => set(path, e.target.value)}>{icons.map((i) => <option key={i}>{i}</option>)}</select></Field>
  )
  return (
    <SiteCtx.Provider value={{ c, set, base, setMsg }}>
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="text-2xl font-extrabold">Website</h1><p className="text-sm text-ink-soft">Everything on your public home page can be edited here. Changes go live when you press Save.</p></div>
        <div className="flex flex-wrap gap-2">
          <a href="/" target="_blank" rel="noreferrer" className="btn-ghost"><ExternalLink size={16} /> View site</a>
          <button type="button" className="btn-ghost" onClick={reset} disabled={busy}><RotateCcw size={16} /> Reset</button>
          {tab !== 'Inquiries' && <button type="button" className="btn-primary" onClick={save} disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Save</button>}
        </div>
      </div>
      <Notice n={msg} />
      <div className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1">
        {TABS.map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)} className={`shrink-0 rounded-xl px-3.5 py-2 text-sm font-semibold ${tab === t ? 'bg-brand-600 text-white' : 'bg-white text-ink-soft ring-1 ring-slate-200'}`}>
            {t}{t === 'Inquiries' && unread > 0 && <span className="ml-1.5 rounded-full bg-white/90 px-1.5 text-xs text-brand-700">{unread}</span>}
          </button>
        ))}
      </div>

      {tab === 'Hero' && (<>
        <Card title="Top section">
          {T('Small badge', ['hero', 'badge'])}
          <div className="grid gap-4 sm:grid-cols-2">{T('Headline', ['hero', 'title'])}{T('Highlighted part (red)', ['hero', 'highlight'])}</div>
          {A('Sub text', ['hero', 'subtitle'])}
          <div className="grid gap-4 sm:grid-cols-2">
            {T('Main button text', ['hero', 'primary_label'])}{T('Main button link', ['hero', 'primary_link'], 'e.g. #contact or https://...')}
            {T('Second button text', ['hero', 'secondary_label'])}{T('Second button link', ['hero', 'secondary_link'])}
          </div>
          <Img label="Hero image" path={['hero', 'image']} />
        </Card>
        <Card title="Small ticks under the buttons">
          {(c.hero.chips as string[]).map((ch, i) => (
            <div key={i} className="flex gap-2"><input className={input} value={ch} onChange={(e) => set(['hero', 'chips', i], e.target.value)} />
              <button type="button" className="btn-ghost" onClick={() => set(['hero', 'chips'], c.hero.chips.filter((_: Any, k: number) => k !== i))}><Trash2 size={15} /></button></div>
          ))}
          {c.hero.chips.length < 6 && <button type="button" className="btn-ghost" onClick={() => set(['hero', 'chips'], [...c.hero.chips, ''])}><Plus size={16} /> Add</button>}
        </Card>
        <Card title="Numbers strip"><List path={['stats']} blank={{ value: '', label: '' }} title={(s) => s.value} max={6}
          render={(i) => (<>{T('Number', ['stats', i, 'value'])}{T('Label', ['stats', i, 'label'])}</>)} /></Card>
      </>)}

      {tab === 'Features' && (<>
        <Card title="Section heading">{T('Title', ['features', 'title'])}{A('Sub text', ['features', 'subtitle'], 2)}</Card>
        <Card title="Feature cards"><List path={['features', 'items']} blank={{ icon: 'check', title: '', text: '' }} title={(f) => f.title}
          render={(i) => (<>{IconSel(['features', 'items', i, 'icon'])}{T('Title', ['features', 'items', i, 'title'])}<div className="sm:col-span-2">{A('Text', ['features', 'items', i, 'text'], 2)}</div></>)} /></Card>
      </>)}

      {tab === 'Screenshots' && (<>
        <Card title="Section heading">{T('Title', ['showcase', 'title'])}{A('Sub text', ['showcase', 'subtitle'], 2)}</Card>
        <Card title="Screens (shown as tabs)"><List path={['showcase', 'items']} blank={{ title: '', text: '', image: '' }} title={(s) => s.title} max={12}
          render={(i) => (<>{T('Tab name', ['showcase', 'items', i, 'title'])}<div>{A('Caption', ['showcase', 'items', i, 'text'], 2)}</div><div className="sm:col-span-2"><Img label="Screenshot" path={['showcase', 'items', i, 'image']} /></div></>)} /></Card>
      </>)}

      {tab === 'Steps & FAQ' && (<>
        <Card title="How it works">{T('Title', ['steps', 'title'])}
          <List path={['steps', 'items']} blank={{ title: '', text: '' }} title={(s) => s.title} max={6}
            render={(i) => (<>{T('Step title', ['steps', 'items', i, 'title'])}{T('Text', ['steps', 'items', i, 'text'])}</>)} /></Card>
        <Card title="Integrations strip">{T('Title', ['integrations', 'title'])}{A('Sub text', ['integrations', 'subtitle'], 2)}</Card>
        <Card title="FAQ">{T('Title', ['faq', 'title'])}
          <List path={['faq', 'items']} blank={{ q: '', a: '' }} title={(f) => f.q}
            render={(i) => (<><div className="sm:col-span-2">{T('Question', ['faq', 'items', i, 'q'])}</div><div className="sm:col-span-2">{A('Answer', ['faq', 'items', i, 'a'], 3)}</div></>)} /></Card>
      </>)}

      {tab === 'Security' && (<>
        <Card title="Security section">{T('Title', ['security', 'title'])}{A('Sub text', ['security', 'subtitle'], 2)}
          <List path={['security', 'items']} blank={{ icon: 'lock', title: '', text: '' }} title={(s) => s.title} max={8}
            render={(i) => (<>{IconSel(['security', 'items', i, 'icon'])}{T('Title', ['security', 'items', i, 'title'])}<div className="sm:col-span-2">{A('Text', ['security', 'items', i, 'text'], 2)}</div></>)} /></Card>
        <Card title="Google data-use notice (needed for Google verification)">{T('Title', ['google', 'title'])}{A('Text', ['google', 'text'], 5)}</Card>
      </>)}

      {tab === 'Contact & footer' && (
        <Card title="Contact section">
          {T('Title', ['contact', 'title'])}{A('Sub text', ['contact', 'subtitle'], 2)}
          <div className="grid gap-4 sm:grid-cols-2">
            {T('Email', ['contact', 'email'], 'Empty = legal email from Platform settings')}{T('Phone', ['contact', 'phone'], 'Hidden when empty')}
            {T('WhatsApp number', ['contact', 'whatsapp'], 'Digits with country code, hidden when empty')}{T('Address', ['contact', 'address'])}
            {T('Form button text', ['contact', 'button_label'])}{T('Footer tagline', ['footer', 'tagline'])}
          </div>
        </Card>
      )}

      {tab === 'SEO & sections' && (<>
        <Card title="Google / social preview">
          {T('Page title', ['seo', 'title'])}{A('Description', ['seo', 'description'], 3)}<Img label="Share image" path={['seo', 'image']} />
        </Card>
        <Card title="Show or hide sections">
          <div className="grid gap-2 sm:grid-cols-2">
            {Object.keys(c.sections).map((k) => (
              <label key={k} className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold capitalize">
                <input type="checkbox" checked={!!c.sections[k]} onChange={(e) => set(['sections', k], e.target.checked)} /> {k}
              </label>
            ))}
          </div>
          <p className="text-xs text-ink-soft">Logo, favicon and name come from Platform → Branding.</p>
        </Card>
      </>)}

      {tab === 'Inquiries' && <Inquiries onChange={setUnread} />}
    </div>
    </SiteCtx.Provider>
  )
}

function Inquiries({ onChange }: { onChange: (n: number) => void }) {
  const [rows, setRows] = useState<Lead[] | null>(null)
  const load = async () => { const r = await get<{ leads: Lead[]; unread: number }>('/api/site/leads'); setRows(r.leads); onChange(r.unread) }
  useEffect(() => { load() }, [])
  if (!rows) return <div className="grid place-items-center py-12"><Loader2 className="animate-spin text-brand-600" /></div>
  if (!rows.length) return <div className="panel p-8 text-center text-sm text-ink-soft"><Mail className="mx-auto mb-2" /> No messages yet. Website contact form messages appear here.</div>
  return (
    <div className="space-y-3">
      {rows.map((l) => (
        <div key={l.id} className={`panel p-4 ${l.read_at ? '' : 'ring-2 ring-brand-200'}`}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div><p className="font-bold">{l.name} {!l.read_at && <span className="chip ml-1 bg-brand-50 text-brand-700">New</span>}</p>
              <p className="text-sm text-ink-soft"><a className="underline" href={`mailto:${l.email}`}>{l.email}</a>{l.phone ? ` · ${l.phone}` : ''}{l.company ? ` · ${l.company}` : ''}</p></div>
            <div className="flex gap-1">
              {!l.read_at && <button className="btn-ghost" onClick={async () => { await put(`/api/site/leads/${l.id}/read`); load() }}>Mark read</button>}
              <button className="btn-ghost text-brand-700" onClick={async () => { if (confirm('Delete this message?')) { await del(`/api/site/leads/${l.id}`); load() } }}><Trash2 size={15} /></button>
            </div>
          </div>
          {l.message && <p className="mt-2 whitespace-pre-wrap text-sm">{l.message}</p>}
          <p className="mt-2 text-xs text-ink-soft">{new Date(l.created_at).toLocaleString()}</p>
        </div>
      ))}
    </div>
  )
}
