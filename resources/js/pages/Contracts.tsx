import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import { Copy, ExternalLink, FileSignature, Loader2, Plus, Send, Trash2, X } from 'lucide-react'
import ContractText from '../components/ContractText'
import { del, get, post, put } from '../lib/api'
import { useApp } from '../context/AppContext'
import { Sparkles } from 'lucide-react'
import ViewToggle from '../components/ViewToggle'
import { useViewMode } from '../lib/useViewMode'
import { DateRangeFilter, FilterBar, FilterSelect, SearchBox } from '../components/Filters'
import { DateRange, emptyRange, inRange } from '../lib/dateRange'

type Row = { id: number; number: string; title: string; status: string; contact_id: number | null; signer_name: string; signer_email: string; sent_at: string | null; viewed_at: string | null; signed_at: string | null; expires_at: string | null; created_at: string; link: string | null }
type Full = Row & { body: string; declined_at: string | null; decline_reason: string | null; content_hash: string | null; signature_name: string | null; signature_image: string | null; signed_ip: string | null; created_by: string | null }
type Template = { id: number; name: string; body: string }
type ContactLite = { id: number; name: string; email: string }

const input = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100'
const style: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-700', sent: 'bg-sky-50 text-sky-700', viewed: 'bg-amber-50 text-amber-700', signed: 'bg-emerald-50 text-emerald-700',
  declined: 'bg-brand-50 text-brand-700', void: 'bg-slate-100 text-slate-500', expired: 'bg-slate-100 text-slate-500',
}
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : '–')

export default function Contracts() {
  const { user } = useApp()
  const admin = user?.role === 'admin'
  const [tab, setTab] = useState<'contracts' | 'templates'>('contracts')
  const [rows, setRows] = useState<Row[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [templates, setTemplates] = useState<Template[]>([])
  const [tags, setTags] = useState<string[]>([])
  const [contacts, setContacts] = useState<ContactLite[]>([])
  const [filter, setFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [detail, setDetail] = useState<Full | null>(null)
  const [form, setForm] = useState<{ id?: number; title: string; body: string; template_id: string; contact_id: string; signer_name: string; signer_email: string } | null>(null)
  const [tpl, setTpl] = useState<Partial<Template> | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [aiOn, setAiOn] = useState(false)
  const [aiBusy, setAiBusy] = useState(false)
  const [view, setView] = useViewMode('contracts')
  const [q, setQ] = useState('')
  const [range, setRange] = useState<DateRange>(emptyRange)
  const [sort, setSort] = useState('')
  const tz = user?.timezone || 'UTC'
  const shown = useMemo(() => {
    const n = q.trim().toLowerCase()
    const out = rows.filter((c) => (!n || `${c.title} ${c.number} ${c.signer_name} ${c.signer_email}`.toLowerCase().includes(n)) && (range.preset === 'all' || inRange(c.created_at, range, tz)))
    const by: Record<string, (a: Row, b: Row) => number> = { oldest: (a, b) => a.id - b.id, title: (a, b) => a.title.localeCompare(b.title), signer: (a, b) => a.signer_name.localeCompare(b.signer_name) }
    return sort ? [...out].sort(by[sort]) : out
  }, [rows, q, range, sort, tz])

  const load = useCallback(async () => {
    const [c, t] = await Promise.all([get(`/api/contracts?status=${filter}`), get('/api/contract-templates')])
    setRows(c.contracts); setCounts(c.counts); setTemplates(t.templates); setTags(t.merge_tags); setLoading(false)
  }, [filter])

  useEffect(() => { load().catch(() => setLoading(false)) }, [load])
  useEffect(() => { get<{ ai: boolean }>('/api/addons/status').then((r) => setAiOn(r.ai)).catch(() => {}) }, [])
  useEffect(() => { get('/api/contacts').then((r) => setContacts(r.contacts)).catch(() => {}) }, [])

  const open = async (id: number) => { setError(''); setNote(''); setDetail((await get(`/api/contracts/${id}`)).contract) }

  const startNew = () => { setError(''); setForm({ title: '', body: '', template_id: '', contact_id: '', signer_name: '', signer_email: '' }) }
  const pickContact = (id: string) => {
    const c = contacts.find((x) => String(x.id) === id)
    setForm((f) => f && { ...f, contact_id: id, signer_name: c ? c.name : f.signer_name, signer_email: c ? c.email : f.signer_email })
  }
  const pickTemplate = (id: string) => {
    const t = templates.find((x) => String(x.id) === id)
    setForm((f) => f && { ...f, template_id: id, body: t ? t.body : f.body, title: f.title || (t ? t.name : '') })
  }

  const save = async (e: FormEvent) => {
    e.preventDefault(); if (!form) return
    setBusy(true); setError('')
    const body = { title: form.title, body: form.body, template_id: form.template_id || null, contact_id: form.contact_id || null, signer_name: form.signer_name, signer_email: form.signer_email }
    try {
      const r = form.id ? await put(`/api/contracts/${form.id}`, body) : await post('/api/contracts', body)
      setForm(null); await load(); setDetail(r.contract)
    } catch (err: any) { setError(err.message) } finally { setBusy(false) }
  }

  const act = async (fn: () => Promise<any>, ok?: string) => {
    setBusy(true); setError(''); setNote('')
    try { const r = await fn(); if (r?.contract) setDetail(r.contract); if (ok) setNote(ok); await load(); return r } catch (err: any) { setError(err.message) } finally { setBusy(false) }
  }

  const saveTpl = async (e: FormEvent) => {
    e.preventDefault(); if (!tpl) return
    try {
      if (tpl.id) await put(`/api/contract-templates/${tpl.id}`, { name: tpl.name, body: tpl.body }); else await post('/api/contract-templates', { name: tpl.name, body: tpl.body })
      setTpl(null); await load()
    } catch (err: any) { setError(err.message) }
  }

  const total = Object.values(counts).reduce((a, b) => a + b, 0)

  return (
    <div className="mx-auto max-w-[1400px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Contracts</h1>
          <p className="text-sm text-ink-soft">Send a contract, let the client sign online, keep a signed record.</p>
        </div>
        <div className="flex gap-2">
          <div className="flex rounded-xl bg-slate-100 p-1 text-sm font-semibold">
            {(['contracts', 'templates'] as const).map((t) => <button key={t} onClick={() => setTab(t)} className={`rounded-lg px-3 py-1 capitalize ${tab === t ? 'bg-brand-600 text-white shadow-brand' : 'text-ink-soft'}`}>{t}</button>)}
          </div>
          {tab === 'contracts' ? <button className="btn-primary" onClick={startNew}><Plus size={16} /> New contract</button>
            : admin && <button className="btn-primary" onClick={() => setTpl({ name: '', body: '' })}><Plus size={16} /> New template</button>}
        </div>
      </div>

      {error && !form && !detail && !tpl && <p className="rounded-xl bg-brand-50 p-3 text-sm text-brand-700">{error}</p>}

      {tab === 'contracts' ? (
        <div className="space-y-4">
          <FilterBar
            search={<SearchBox value={q} onChange={setQ} placeholder="Search title, number or signer..." />}
            right={<ViewToggle value={view} onChange={setView} />}
            activeCount={[filter, sort].filter(Boolean).length + (range.preset !== 'all' ? 1 : 0)} onClear={() => { setFilter(''); setSort(''); setRange(emptyRange) }}
            shown={shown.length} total={rows.length} noun="contract"
          >
            <FilterSelect icon={<FileSignature size={15} />} label="Status" value={filter} onChange={setFilter} options={['draft', 'sent', 'viewed', 'signed', 'declined', 'void'].map((v) => ({ value: v, label: `${v[0].toUpperCase()}${v.slice(1)} (${counts[v] ?? 0})` }))} />
            <DateRangeFilter value={range} onChange={setRange} presets={['all', 'today', 'this_week', 'this_month', 'last_7', 'last_30', 'custom']} />
            <FilterSelect label="Sort" value={sort} onChange={setSort} allLabel="Newest first" options={[{ value: 'oldest', label: 'Oldest first' }, { value: 'title', label: 'Title A–Z' }, { value: 'signer', label: 'Signer A–Z' }]} />
          </FilterBar>
          {loading ? <div className="grid place-items-center p-12 text-ink-soft"><Loader2 className="animate-spin" /></div>
            : rows.length === 0 ? <div className="card p-10 text-center text-sm text-ink-soft">No contracts yet. Click “New contract”.</div>
            : shown.length === 0 ? <div className="card p-10 text-center font-bold">No contracts match these filters</div>
            : view === 'grid' ? (
              <div className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {shown.map((c) => (
                  <article key={c.id} onClick={() => open(c.id)} className="card lift cursor-pointer !p-5">
                    <div className="flex items-start justify-between gap-2">
                      <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600"><FileSignature size={19} /></span>
                      <span className={`chip capitalize ${style[c.status]}`}>{c.status}</span>
                    </div>
                    <p className="mt-3 truncate text-base font-extrabold">{c.title}</p>
                    <p className="text-xs font-semibold text-ink-mute">{c.number}</p>
                    <p className="mt-3 truncate text-sm font-semibold">{c.signer_name}</p>
                    <p className="truncate text-xs text-ink-soft">{c.signer_email}</p>
                    <div className="mt-3 flex justify-between border-t border-slate-100 pt-3 text-xs text-ink-soft">
                      <span>{c.signed_at ? `Signed ${new Date(c.signed_at).toLocaleDateString()}` : c.sent_at ? `Sent ${new Date(c.sent_at).toLocaleDateString()}` : 'Not sent yet'}</span>
                      {c.viewed_at && c.status !== 'signed' && <span>Viewed</span>}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="card overflow-x-auto !p-0">
                <table className="m-cards w-full text-left text-sm md:min-w-[720px]">
                  <thead className="bg-slate-50/70 text-xs uppercase text-ink-mute"><tr><th className="p-3">Contract</th><th className="p-3">Signer</th><th className="p-3">Status</th><th className="p-3">Sent</th><th className="p-3">Signed</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {shown.map((c) => (
                      <tr key={c.id} className="cursor-pointer hover:bg-slate-50" onClick={() => open(c.id)}>
                        <td className="p-3"><p className="font-bold">{c.title}</p><p className="text-xs text-ink-mute">{c.number}</p></td>
                        <td className="p-3"><p className="font-semibold">{c.signer_name}</p><p className="text-xs text-ink-soft">{c.signer_email}</p></td>
                        <td className="p-3"><span className={`chip capitalize ${style[c.status]}`}>{c.status}</span></td>
                        <td className="p-3 text-xs text-ink-soft" data-label="Sent">{c.sent_at ? new Date(c.sent_at).toLocaleDateString() : '–'}</td>
                        <td className="p-3 text-xs text-ink-soft" data-label="Signed">{c.signed_at ? new Date(c.signed_at).toLocaleDateString() : '–'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {templates.map((t) => (
            <div key={t.id} className="card p-5">
              <FileSignature className="mb-2 text-brand-600" size={22} />
              <h3 className="font-bold">{t.name}</h3>
              <p className="mt-1 line-clamp-4 whitespace-pre-line text-xs text-ink-soft">{t.body.replace(/^# /gm, '')}</p>
              {admin && <div className="mt-3 flex gap-2"><button className="btn-ghost" onClick={() => setTpl(t)}>Edit</button><button className="btn-ghost text-brand-700" onClick={async () => { if (confirm(`Delete template “${t.name}”?`)) { await del(`/api/contract-templates/${t.id}`); load() } }}><Trash2 size={15} /></button></div>}
            </div>
          ))}
        </div>
      )}

      {/* Detail drawer */}
      {detail && !form && (
        <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/40" onClick={() => setDetail(null)}>
          <div className="h-full w-full max-w-xl overflow-y-auto bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-start justify-between">
              <div><p className="text-xs font-bold text-ink-mute">{detail.number}</p><h2 className="text-xl font-extrabold">{detail.title}</h2>
                <span className={`chip mt-1 capitalize ${style[detail.status]}`}>{detail.status}</span></div>
              <button onClick={() => setDetail(null)} aria-label="Close"><X size={20} /></button>
            </div>
            {error && <p className="mb-3 rounded-xl bg-brand-50 p-3 text-sm text-brand-700">{error}</p>}
            {note && <p className="mb-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{note}</p>}

            <dl className="mb-4 grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-xs text-ink-mute">Signer</dt><dd className="font-semibold">{detail.signer_name}</dd><dd className="text-xs text-ink-soft">{detail.signer_email}</dd></div>
              <div><dt className="text-xs text-ink-mute">Created by</dt><dd>{detail.created_by ?? '–'}</dd></div>
              <div><dt className="text-xs text-ink-mute">Sent</dt><dd>{when(detail.sent_at)}</dd></div>
              <div><dt className="text-xs text-ink-mute">Viewed</dt><dd>{when(detail.viewed_at)}</dd></div>
              {detail.expires_at && detail.status !== 'signed' && <div><dt className="text-xs text-ink-mute">Link expires</dt><dd>{when(detail.expires_at)}</dd></div>}
            </dl>

            {detail.status === 'signed' && (
              <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm">
                <p className="font-bold text-emerald-800">Signed {when(detail.signed_at)}</p>
                {detail.signature_image && <img src={detail.signature_image} alt="Signature" className="my-2 h-16 object-contain" />}
                <p className="font-semibold" style={{ fontFamily: 'cursive' }}>{detail.signature_name}</p>
                <p className="mt-1 break-all text-xs text-emerald-900">IP {detail.signed_ip ?? '–'} · fingerprint {detail.content_hash}</p>
              </div>
            )}
            {detail.status === 'declined' && <p className="mb-4 rounded-xl bg-slate-100 p-3 text-sm">Declined {when(detail.declined_at)}{detail.decline_reason ? ` — “${detail.decline_reason}”` : ''}</p>}

            <div className="mb-4 flex flex-wrap gap-2">
              {['draft', 'sent', 'viewed'].includes(detail.status) && (
                <button className="btn-primary" disabled={busy} onClick={() => act(() => post(`/api/contracts/${detail.id}/send`, {}), `Email sent to ${detail.signer_email}.`)}><Send size={15} /> {detail.status === 'draft' ? 'Send for signature' : 'Resend'}</button>
              )}
              {['draft', 'sent', 'viewed'].includes(detail.status) && (
                <button className="btn-ghost" disabled={busy} title="Marks the contract as sent and gives you the signing link to share on WhatsApp or anywhere else" onClick={async () => {
                  const r = await act(() => post(`/api/contracts/${detail.id}/send`, { skip_email: true }), 'Marked as sent. Link copied: share it with the signer.')
                  const l = (r as any)?.contract?.link
                  if (l) navigator.clipboard?.writeText(l)
                }}><Copy size={15} /> Get link without email</button>
              )}
              {detail.status === 'draft' && <button className="btn-ghost" onClick={() => setForm({ id: detail.id, title: detail.title, body: detail.body, template_id: '', contact_id: detail.contact_id ? String(detail.contact_id) : '', signer_name: detail.signer_name, signer_email: detail.signer_email })}>Edit</button>}
              {detail.link && <button className="btn-ghost" onClick={() => { navigator.clipboard?.writeText(detail.link!); setNote('Link copied.') }}><Copy size={15} /> Copy link</button>}
              {detail.link && <a className="btn-ghost" href={detail.link} target="_blank" rel="noreferrer"><ExternalLink size={15} /> Open</a>}
              {['sent', 'viewed', 'draft'].includes(detail.status) && detail.status !== 'draft' && <button className="btn-ghost" disabled={busy} onClick={() => confirm('Void this contract? The signing link stops working.') && act(() => post(`/api/contracts/${detail.id}/void`, {}))}>Void</button>}
              {detail.status !== 'signed' && <button className="btn-ghost text-brand-700" disabled={busy} onClick={async () => { if (confirm('Delete this contract?')) { await act(() => del(`/api/contracts/${detail.id}`)); setDetail(null) } }}><Trash2 size={15} /></button>}
            </div>

            <div className="rounded-xl border border-slate-100 p-4"><ContractText body={detail.body} /></div>
          </div>
        </div>
      )}

      {/* Create / edit contract */}
      {form && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4" onClick={() => setForm(null)}>
          <form onSubmit={save} onClick={(e) => e.stopPropagation()} className="max-h-[94vh] w-full max-w-2xl space-y-3 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between"><h2 className="text-lg font-extrabold">{form.id ? 'Edit contract' : 'New contract'}</h2><button type="button" onClick={() => setForm(null)}><X size={20} /></button></div>
            {error && <p className="rounded-xl bg-brand-50 p-3 text-sm text-brand-700">{error}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-semibold sm:col-span-2">Existing contact (optional)
                <select className={`${input} mt-1`} value={form.contact_id} onChange={(e) => pickContact(e.target.value)}>
                  <option value="">— enter manually —</option>{contacts.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.email}</option>)}
                </select></label>
              <label className="text-sm font-semibold">Signer name<input required className={`${input} mt-1`} value={form.signer_name} onChange={(e) => setForm({ ...form, signer_name: e.target.value })} /></label>
              <label className="text-sm font-semibold">Signer email<input required type="email" className={`${input} mt-1`} value={form.signer_email} onChange={(e) => setForm({ ...form, signer_email: e.target.value })} /></label>
              <label className="text-sm font-semibold">Template
                <select className={`${input} mt-1`} value={form.template_id} onChange={(e) => pickTemplate(e.target.value)}>
                  <option value="">— none —</option>{templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select></label>
              <label className="text-sm font-semibold">Title<input required className={`${input} mt-1`} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
            </div>
            {aiOn && !form.id && (
              <button type="button" className="btn-ghost text-xs" disabled={aiBusy} onClick={async () => {
                const prompt = window.prompt('Describe the contract (who, what service, price/terms, duration):', form.title ? `A contract for: ${form.title}` : '')
                if (!prompt) return
                setAiBusy(true); setError('')
                try { const r = await post<{ body: string }>('/api/ai/draft-contract', { prompt }); setForm((f) => f && { ...f, body: r.body, title: f.title || prompt.slice(0, 60) }) } catch (e: any) { setError(e.message) } finally { setAiBusy(false) }
              }}><Sparkles size={14} /> {aiBusy ? 'Drafting…' : 'Draft with AI'}</button>
            )}
            <label className="block text-sm font-semibold">Contract text
              <textarea required rows={14} className={`${input} mt-1 font-mono text-[13px]`} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} /></label>
            <p className="text-xs text-ink-soft">Start a line with <code># </code> for a heading. Tags filled when you save: {tags.map((t) => <code key={t} className="mr-1">{`{{${t}}}`}</code>)}</p>
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setForm(null)}>Cancel</button><button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save draft'}</button></div>
          </form>
        </div>
      )}

      {/* Template editor */}
      {tpl && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4" onClick={() => setTpl(null)}>
          <form onSubmit={saveTpl} onClick={(e) => e.stopPropagation()} className="max-h-[94vh] w-full max-w-2xl space-y-3 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between"><h2 className="text-lg font-extrabold">{tpl.id ? 'Edit template' : 'New template'}</h2><button type="button" onClick={() => setTpl(null)}><X size={20} /></button></div>
            <label className="block text-sm font-semibold">Name<input required className={`${input} mt-1`} value={tpl.name ?? ''} onChange={(e) => setTpl({ ...tpl, name: e.target.value })} /></label>
            <label className="block text-sm font-semibold">Text<textarea required rows={16} className={`${input} mt-1 font-mono text-[13px]`} value={tpl.body ?? ''} onChange={(e) => setTpl({ ...tpl, body: e.target.value })} /></label>
            <p className="text-xs text-ink-soft">Tags: {tags.map((t) => <code key={t} className="mr-1">{`{{${t}}}`}</code>)}</p>
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setTpl(null)}>Cancel</button><button className="btn-primary">Save template</button></div>
          </form>
        </div>
      )}
    </div>
  )
}
