import { FormEvent, useEffect, useMemo, useState } from 'react'
import { CalendarCheck, Check, Copy, Download, ExternalLink, HelpCircle, Inbox, Loader2, Mail, Pencil, Plus, Route, Target, Trash2, Upload, X } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { withBase } from '../lib/sp'
import ViewToggle from '../components/ViewToggle'
import ImportModal, { ImportField, ImportResult } from '../components/ImportModal'
import { useViewMode } from '../lib/useViewMode'
import { DateRangeFilter, FilterBar, FilterSelect, SearchBox } from '../components/Filters'
import { DateRange, emptyRange, inRange, rangeKeys } from '../lib/dateRange'
import { del, get, post, put } from '../lib/api'
import { Question, QuestionsEditor, newQuestion } from '../components/QuestionFields'

type Action = { type: 'event_type' | 'message' | 'redirect'; event_type_id?: number; message?: string; url?: string }
type Rule = { field_id: string; operator: string; value: string; action: Action }
type Form = {
  id?: number; name: string; slug: string; description: string | null; fields: Question[]; rules: Rule[]; fallback: Action
  is_active: boolean; submissions_count?: number; public_url?: string
}
type Lead = {
  id: number; form: string | null; name: string | null; email: string | null; answers: { id: string; label: string; value: string | string[] }[]
  outcome: string; outcome_label: string | null; qualified: boolean; booked: boolean; created_at: string
}
type EventOpt = { id: number; name: string }

const input =
  'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100'
const label = 'mb-1.5 block text-sm font-semibold'

const opLabels: Record<string, string> = {
  equals: 'is', not_equals: 'is not', contains: 'contains', any_of: 'is any of (comma separated)', gt: 'is greater than', lt: 'is less than', not_empty: 'is answered',
}

const leadFields: ImportField[] = [
  { key: 'name', label: 'Name', aliases: ['full name', 'lead', 'lead name', 'your name'] },
  { key: 'email', label: 'Email', aliases: ['e-mail', 'work email', 'email address', 'mail'] },
  { key: 'qualified', label: 'Qualified (yes/no)', aliases: ['result', 'status', 'fit'] },
  { key: 'result', label: 'Outcome note', aliases: ['outcome', 'notes', 'remarks'] },
  { key: 'answers', label: 'Answers', aliases: ['answer', 'responses', 'details'] },
  { key: 'date', label: 'Date', aliases: ['created', 'submitted', 'submitted at', 'created at'] },
]
const leadSample = 'Name,Email,Qualified,Outcome note,Answers,Date\nAsha Verma,asha@example.com,yes,Booked intro call,"Budget: 50k; Service: Website",2026-12-20\nRahul Mehta,rahul@example.com,no,Too early,"Budget: under 5k",2026-12-22\n'
const initials = (n: string | null) => (n || '?').split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()

const blank = (): Form => ({
  name: '', slug: '', description: '', fields: [{ ...newQuestion(), label: 'Your name' }, { ...newQuestion(), label: 'Work email', type: 'email', required: true }],
  rules: [], fallback: { type: 'message', message: 'Thanks for your interest! We will be in touch by email.' }, is_active: true,
})

/** Editor for "what happens" (book a meeting / show message / go to a page). */
function ActionEditor({ value, onChange, events }: { value: Action; onChange: (a: Action) => void; events: EventOpt[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      <select className={`${input} !w-40`} value={value.type} onChange={(e) => onChange({ type: e.target.value as Action['type'], event_type_id: events[0]?.id })}>
        <option value="event_type">Book a meeting</option>
        <option value="message">Show message</option>
        <option value="redirect">Go to a page</option>
      </select>
      {value.type === 'event_type' && (
        <select className={`${input} min-w-0 flex-1`} value={value.event_type_id ?? ''} onChange={(e) => onChange({ ...value, event_type_id: Number(e.target.value) })}>
          {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.name}</option>)}
        </select>
      )}
      {value.type === 'message' && <input className={`${input} min-w-0 flex-1`} placeholder="Message to show" value={value.message ?? ''} onChange={(e) => onChange({ ...value, message: e.target.value })} />}
      {value.type === 'redirect' && <input className={`${input} min-w-0 flex-1`} type="url" placeholder="https://..." value={value.url ?? ''} onChange={(e) => onChange({ ...value, url: e.target.value })} />}
    </div>
  )
}

export default function RoutingForms() {
  const [tab, setTab] = useState<'forms' | 'leads'>('forms')
  const [forms, setForms] = useState<Form[]>([])
  const [events, setEvents] = useState<EventOpt[]>([])
  const [ops, setOps] = useState<string[]>([])
  const [leads, setLeads] = useState<Lead[]>([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<Form | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState<number | null>(null)
  const { user } = useApp()
  const tz = user?.timezone || 'UTC'
  const [view, setView] = useViewMode('forms')
  const [leadView, setLeadView] = useViewMode('leads')
  const [fq, setFq] = useState('')
  const [fState, setFState] = useState('')
  const [fRules, setFRules] = useState('')
  const [fSort, setFSort] = useState('')
  const [lq, setLq] = useState('')
  const [lForm, setLForm] = useState('')
  const [lResult, setLResult] = useState('')
  const [lRange, setLRange] = useState<DateRange>(emptyRange)
  const [lSort, setLSort] = useState('')
  const [importing, setImporting] = useState(false)

  const load = async () => {
    const r = await get<{ forms: Form[]; event_types: EventOpt[]; operators: string[] }>('/api/routing-forms')
    setForms(r.forms)
    setEvents(r.event_types)
    setOps(r.operators)
    setLoading(false)
  }
  const loadLeads = async () => setLeads((await get<{ submissions: Lead[] }>('/api/leads')).submissions)

  useEffect(() => { load().catch(() => setLoading(false)) }, [])
  useEffect(() => { if (tab === 'leads') loadLeads() }, [tab])

  const open = (f: Form) => { setError(''); setEditing(JSON.parse(JSON.stringify(f))) }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!editing) return
    setBusy(true)
    setError('')
    const payload = { ...editing, slug: editing.slug || null, description: editing.description || null }
    try {
      if (editing.id) await put(`/api/routing-forms/${editing.id}`, payload)
      else await post('/api/routing-forms', payload)
      setEditing(null)
      await load()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const remove = async (f: Form) => {
    if (!confirm(`Delete "${f.name}" and its leads?`)) return
    await del(`/api/routing-forms/${f.id}`)
    await load()
  }

  const copy = async (f: Form) => {
    await navigator.clipboard?.writeText(f.public_url ?? '')
    setCopied(f.id ?? null)
    setTimeout(() => setCopied(null), 1500)
  }

  const shownForms = useMemo(() => {
    const n = fq.trim().toLowerCase()
    const out = forms.filter((f) => (!n || `${f.name} ${f.slug} ${f.description ?? ''}`.toLowerCase().includes(n))
      && (!fState || (fState === 'active') === f.is_active)
      && (!fRules || (fRules === 'yes') === (f.rules.length > 0)))
    const by: Record<string, (a: Form, b: Form) => number> = { name: (a, b) => a.name.localeCompare(b.name), leads: (a, b) => (b.submissions_count ?? 0) - (a.submissions_count ?? 0) }
    return fSort ? [...out].sort(by[fSort]) : out
  }, [forms, fq, fState, fRules, fSort])

  const shownLeads = useMemo(() => {
    const n = lq.trim().toLowerCase()
    const out = leads.filter((l) => (!n || `${l.name ?? ''} ${l.email ?? ''} ${l.form ?? ''} ${l.outcome_label ?? ''} ${l.answers.map((a) => a.value).join(' ')}`.toLowerCase().includes(n))
      && (!lForm || l.form === lForm)
      && (!lResult || (lResult === 'qualified' ? l.qualified : lResult === 'not_fit' ? !l.qualified : lResult === 'booked' ? l.booked : !l.booked))
      && (lRange.preset === 'all' || inRange(l.created_at, lRange, tz)))
    return lSort === 'oldest' ? [...out].reverse() : lSort === 'name' ? [...out].sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '')) : out
  }, [leads, lq, lForm, lResult, lRange, lSort, tz])

  const lStats = useMemo(() => {
    const q = leads.filter((l) => l.qualified).length
    const b = leads.filter((l) => l.booked).length
    return { total: leads.length, q, b, rate: leads.length ? Math.round((b / leads.length) * 100) : 0 }
  }, [leads])

  const doImport = async (rows: Record<string, string>[], o: { mode: 'skip' | 'update'; extra: Record<string, string> }) => {
    const r = await post<ImportResult>('/api/leads/import', { rows, mode: o.mode, form_id: Number(o.extra.form_id) })
    await loadLeads()
    await load()
    return r
  }

  const exportHref = () => {
    const k = rangeKeys(lRange, tz)
    const p = new URLSearchParams()
    const f = forms.find((x) => x.name === lForm)
    if (f?.id) p.set('form', String(f.id))
    if (k) { p.set('from', k[0]); p.set('to', k[1]) }
    return withBase(`/api/leads/export?${p}`)
  }

  const setRule = (i: number, patch: Partial<Rule>) => editing && setEditing({ ...editing, rules: editing.rules.map((r, k) => (k === i ? { ...r, ...patch } : r)) })
  const addRule = () => editing && setEditing({
    ...editing,
    rules: [...editing.rules, { field_id: editing.fields[0]?.id ?? '', operator: 'equals', value: '', action: { type: 'event_type', event_type_id: events[0]?.id } }],
  })

  return (
    <div className="mx-auto max-w-[1400px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Forms &amp; Routing</h1>
          <p className="text-sm text-ink-soft">Qualify leads with a short form, then send each visitor to the right meeting.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {tab === 'leads' && <>
            <button className="btn-ghost" onClick={() => setImporting(true)} disabled={forms.length === 0}><Upload size={16} /> Import CSV</button>
            <a className="btn-ghost" href={exportHref()}><Download size={16} /> Export CSV</a>
          </>}
          <button className="btn-primary" onClick={() => open(blank())}><Plus size={16} /> New form</button>
        </div>
      </div>

      <div className="flex w-fit rounded-xl bg-slate-100 p-1 text-sm font-semibold">
        {([['forms', 'Forms'], ['leads', 'Leads']] as const).map(([k, t]) => (
          <button key={k} onClick={() => setTab(k)} className={`rounded-lg px-4 py-1.5 ${tab === k ? 'bg-brand-600 text-white shadow-brand' : 'text-ink-soft'}`}>{t}</button>
        ))}
      </div>

      {tab === 'forms' && (
        <>
          <FilterBar
            search={<SearchBox value={fq} onChange={setFq} placeholder="Search forms..." />}
            right={<ViewToggle value={view} onChange={setView} />}
            activeCount={[fState, fRules, fSort].filter(Boolean).length} onClear={() => { setFState(''); setFRules(''); setFSort('') }}
            shown={shownForms.length} total={forms.length} noun="form"
          >
            <FilterSelect icon={<Check size={15} />} label="Status" value={fState} onChange={setFState} options={[{ value: 'active', label: 'Active' }, { value: 'paused', label: 'Paused' }]} />
            <FilterSelect icon={<Route size={15} />} label="Routing" value={fRules} onChange={setFRules} options={[{ value: 'yes', label: 'Has routing rules' }, { value: 'no', label: 'No rules' }]} />
            <FilterSelect label="Sort" value={fSort} onChange={setFSort} allLabel="Newest first" options={[{ value: 'name', label: 'Name A–Z' }, { value: 'leads', label: 'Most leads' }]} />
          </FilterBar>

          {loading && <div className="skeleton h-28" />}
          {!loading && forms.length === 0 && <div className="card p-10 text-center text-sm text-ink-soft">No forms yet. Create one to start qualifying leads.</div>}
          {!loading && forms.length > 0 && shownForms.length === 0 && <div className="card p-10 text-center font-bold">No forms match these filters</div>}

          {view === 'grid' ? (
            <div className="stagger grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {shownForms.map((f) => (
                <article key={f.id} className={`card lift flex flex-col !p-5 ${f.is_active ? '' : 'opacity-70'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-brand"><Route size={20} /></span>
                    <span className={`chip ${f.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-ink-soft'}`}>{f.is_active ? 'Active' : 'Paused'}</span>
                  </div>
                  <h3 className="mt-3 truncate text-lg font-extrabold">{f.name}</h3>
                  {f.description && <p className="line-clamp-2 text-sm text-ink-soft">{f.description}</p>}
                  <p className="mt-2 truncate rounded-lg bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-ink-soft">{f.public_url}</p>
                  <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                    {([['Questions', f.fields.length, HelpCircle], ['Rules', f.rules.length, Route], ['Leads', f.submissions_count ?? 0, Inbox]] as const).map(([l, v, Icon]) => (
                      <div key={l} className="rounded-xl bg-slate-50 py-2"><Icon size={14} className="mx-auto text-brand-600" /><p className="mt-0.5 text-lg font-extrabold leading-none tabular">{v}</p><p className="text-[11px] text-ink-soft">{l}</p></div>
                    ))}
                  </div>
                  <div className="mt-auto flex items-center gap-1 border-t border-slate-100 pt-4 mt-4">
                    <button className="btn-ghost !px-3 !py-2" onClick={() => copy(f)}>{copied === f.id ? <Check size={15} /> : <Copy size={15} />} {copied === f.id ? 'Copied' : 'Copy link'}</button>
                    <span className="ml-auto flex">
                      <a className="rounded-lg p-2.5 text-ink-soft hover:bg-slate-100" href={f.public_url} target="_blank" rel="noreferrer" aria-label="Open"><ExternalLink size={16} /></a>
                      <button className="rounded-lg p-2.5 text-ink-soft hover:bg-slate-100" onClick={() => open(f)} aria-label="Edit"><Pencil size={16} /></button>
                      <button className="rounded-lg p-2.5 text-ink-soft hover:bg-brand-50 hover:text-brand-700" onClick={() => remove(f)} aria-label="Delete"><Trash2 size={16} /></button>
                    </span>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="card divide-y divide-slate-100 overflow-hidden !p-0">
              {shownForms.map((f) => (
                <div key={f.id} className={`flex flex-wrap items-center gap-x-4 gap-y-2 p-4 hover:bg-slate-50/70 ${f.is_active ? '' : 'opacity-70'}`}>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600"><Route size={18} /></span>
                  <div className="min-w-0 flex-1 basis-52">
                    <p className="flex items-center gap-2 font-extrabold"><span className="truncate">{f.name}</span><span className={`chip ${f.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-ink-soft'}`}>{f.is_active ? 'Active' : 'Paused'}</span></p>
                    <p className="text-xs text-ink-soft">{f.fields.length} questions · {f.rules.length} routing rules · {f.submissions_count} leads</p>
                    <p className="truncate font-mono text-[11px] text-ink-mute">{f.public_url}</p>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <button className="btn-ghost !px-3 !py-2" onClick={() => copy(f)}>{copied === f.id ? <Check size={15} /> : <Copy size={15} />}<span className="hidden sm:inline"> {copied === f.id ? 'Copied' : 'Copy link'}</span></button>
                    <a className="rounded-lg p-2.5 text-ink-soft hover:bg-slate-100" href={f.public_url} target="_blank" rel="noreferrer" aria-label="Open"><ExternalLink size={16} /></a>
                    <button className="rounded-lg p-2.5 text-ink-soft hover:bg-slate-100" onClick={() => open(f)} aria-label="Edit"><Pencil size={16} /></button>
                    <button className="rounded-lg p-2.5 text-ink-soft hover:bg-brand-50 hover:text-brand-700" onClick={() => remove(f)} aria-label="Delete"><Trash2 size={16} /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'leads' && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {([['Total leads', lStats.total, 'text-ink', Inbox], ['Qualified', lStats.q, 'text-emerald-600', Target], ['Meetings booked', lStats.b, 'text-brand-600', CalendarCheck], ['Booking rate', `${lStats.rate}%`, 'text-sky-600', Mail]] as const).map(([l, v, c, Icon]) => (
              <div key={l} className="card flex items-center gap-3 !p-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-50"><Icon size={18} className={c} /></span>
                <div><p className={`text-2xl font-extrabold leading-none tabular ${c}`}>{v}</p><p className="mt-1 text-xs font-semibold text-ink-soft">{l}</p></div>
              </div>
            ))}
          </div>

          <FilterBar
            search={<SearchBox value={lq} onChange={setLq} placeholder="Search name, email, answers..." />}
            right={<ViewToggle value={leadView} onChange={setLeadView} />}
            activeCount={[lForm, lResult, lSort].filter(Boolean).length + (lRange.preset !== 'all' ? 1 : 0)} onClear={() => { setLForm(''); setLResult(''); setLSort(''); setLRange(emptyRange) }}
            shown={shownLeads.length} total={leads.length} noun="lead"
          >
            <FilterSelect icon={<Route size={15} />} label="Form" value={lForm} onChange={setLForm} options={forms.map((f) => ({ value: f.name, label: f.name }))} />
            <FilterSelect icon={<Target size={15} />} label="Result" value={lResult} onChange={setLResult} options={[{ value: 'qualified', label: 'Qualified' }, { value: 'not_fit', label: 'Not a fit' }, { value: 'booked', label: 'Booked a meeting' }, { value: 'not_booked', label: 'Not booked' }]} />
            <DateRangeFilter value={lRange} onChange={setLRange} presets={['all', 'today', 'this_week', 'this_month', 'last_7', 'last_30', 'custom']} />
            <FilterSelect label="Sort" value={lSort} onChange={setLSort} allLabel="Newest first" options={[{ value: 'oldest', label: 'Oldest first' }, { value: 'name', label: 'Name A–Z' }]} />
          </FilterBar>

          {leads.length === 0 ? (
            <div className="card p-10 text-center">
              <p className="font-bold">No leads yet</p>
              <p className="mx-auto mb-4 max-w-md text-sm text-ink-soft">Leads appear when someone fills one of your forms. Already have a list? Import it.</p>
              <button className="btn-primary" disabled={forms.length === 0} onClick={() => setImporting(true)}><Upload size={16} /> Import CSV</button>
            </div>
          ) : shownLeads.length === 0 ? (
            <div className="card p-10 text-center font-bold">No leads match these filters</div>
          ) : leadView === 'grid' ? (
            <div className="stagger grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {shownLeads.map((l) => (
                <article key={l.id} className="card lift flex flex-col !p-5">
                  <div className="flex items-start gap-3">
                    <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-sm font-bold text-white">{initials(l.name)}</div>
                    <div className="min-w-0 flex-1"><p className="truncate font-extrabold">{l.name || 'Unknown'}</p><p className="truncate text-xs text-ink-soft">{l.email || 'No email'}</p></div>
                    <span className={`chip shrink-0 ${l.qualified ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-ink-soft'}`}>{l.qualified ? 'Qualified' : 'Not a fit'}</span>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="chip bg-slate-100 text-slate-600">{l.form}</span>
                    {l.booked && <span className="chip bg-brand-50 text-brand-700"><CalendarCheck size={12} /> Booked</span>}
                  </div>
                  {l.answers.length > 0 && (
                    <div className="mt-3 space-y-1 rounded-xl bg-slate-50 p-3 text-xs">
                      {l.answers.slice(0, 4).map((a) => <p key={a.id} className="truncate"><b>{a.label}:</b> <span className="text-ink-soft">{Array.isArray(a.value) ? a.value.join(', ') : a.value}</span></p>)}
                      {l.answers.length > 4 && <p className="text-ink-mute">+{l.answers.length - 4} more answers</p>}
                    </div>
                  )}
                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-ink-soft" style={{ marginTop: 12 }}>
                    <span className="truncate">{l.outcome_label}</span>
                    <span className="shrink-0">{new Date(l.created_at).toLocaleDateString()}</span>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="card overflow-x-auto !p-0">
              <table className="m-cards w-full text-left text-sm md:min-w-[860px]">
                <thead className="bg-slate-50/70 text-xs uppercase text-ink-mute"><tr><th className="p-3">Lead</th><th className="p-3">Form</th><th className="p-3">Answers</th><th className="p-3">Result</th><th className="p-3">Date</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {shownLeads.map((l) => (
                    <tr key={l.id} className="align-top hover:bg-slate-50">
                      <td className="p-3"><div className="flex items-center gap-3"><div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">{initials(l.name)}</div><div className="min-w-0"><p className="truncate font-bold">{l.name || '-'}</p><p className="truncate text-xs text-ink-soft">{l.email}</p></div></div></td>
                      <td className="p-3" data-label="Form">{l.form}</td>
                      <td className="max-w-xs p-3 text-xs text-ink-soft">{l.answers.map((a) => <div key={a.id}><b className="text-ink">{a.label}:</b> {Array.isArray(a.value) ? a.value.join(', ') : a.value}</div>)}</td>
                      <td className="p-3">
                        <span className={`chip ${l.qualified ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-ink-soft'}`}>{l.qualified ? 'Qualified' : 'Not a fit'}</span>
                        {l.booked && <span className="chip ml-1 bg-brand-50 text-brand-700">Booked</span>}
                        <p className="mt-1 max-w-[14rem] truncate text-xs text-ink-soft">{l.outcome_label}</p>
                      </td>
                      <td className="whitespace-nowrap p-3 text-xs text-ink-soft" data-label="Date">{new Date(l.created_at).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {importing && (
            <ImportModal title="Import leads" noun="leads" fields={leadFields} sample={leadSample} sampleName="leads-sample.csv" onClose={() => setImporting(false)} onImport={doImport}
              extraDefaults={{ form_id: String(forms[0]?.id ?? '') }}
              renderExtra={(x, set) => (<>
                <p className="mb-1.5 text-sm font-bold">Add these leads to</p>
                <select className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" value={x.form_id} onChange={(e) => set('form_id', e.target.value)}>{forms.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
                <p className="mt-2 text-xs text-ink-soft">Leads with an email also appear in Contacts. In “Answers” write <code>Question: answer; Question: answer</code>.</p>
              </>)} />
          )}
        </>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4">
          <form onSubmit={save} className="card my-6 w-full max-w-3xl space-y-6 p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold">{editing.id ? 'Edit form' : 'New routing form'}</h2>
              <button type="button" className="btn-ghost !p-2" onClick={() => setEditing(null)}><X size={16} /></button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div><label className={label}>Form name</label><input className={input} required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></div>
              <div><label className={label}>Link name (URL)</label><input className={input} placeholder="auto" value={editing.slug} onChange={(e) => setEditing({ ...editing, slug: e.target.value.toLowerCase() })} /></div>
            </div>
            <div><label className={label}>Intro text (optional)</label><textarea className={input} rows={2} value={editing.description ?? ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></div>

            <section>
              <h3 className="mb-2 font-bold">1. Questions</h3>
              <QuestionsEditor value={editing.fields} onChange={(f) => setEditing({ ...editing, fields: f })} />
              <p className="mt-2 text-xs text-ink-soft">Tip: add an Email question (and one labelled "Name") and the guest's details are pre-filled on the booking page.</p>
            </section>

            <section>
              <h3 className="mb-1 font-bold">2. Routing rules</h3>
              <p className="mb-3 text-xs text-ink-soft">The first rule that matches decides where the visitor goes.</p>
              <div className="space-y-3">
                {editing.rules.map((r, i) => (
                  <div key={i} className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold">If</span>
                      <select className={`${input} !w-44`} value={r.field_id} onChange={(e) => setRule(i, { field_id: e.target.value })}>
                        {editing.fields.map((f) => <option key={f.id} value={f.id}>{f.label || '(untitled)'}</option>)}
                      </select>
                      <select className={`${input} !w-52`} value={r.operator} onChange={(e) => setRule(i, { operator: e.target.value })}>
                        {ops.map((o) => <option key={o} value={o}>{opLabels[o] ?? o}</option>)}
                      </select>
                      {r.operator !== 'not_empty' && <input className={`${input} min-w-0 flex-1`} placeholder="value" value={r.value} onChange={(e) => setRule(i, { value: e.target.value })} />}
                      <button type="button" className="rounded-lg p-1.5 hover:bg-brand-50 hover:text-brand-700" onClick={() => setEditing({ ...editing, rules: editing.rules.filter((_, k) => k !== i) })}><Trash2 size={15} /></button>
                    </div>
                    <div className="flex items-start gap-2"><span className="pt-2 text-sm font-semibold">then</span><div className="flex-1"><ActionEditor value={r.action} events={events} onChange={(a) => setRule(i, { action: a })} /></div></div>
                  </div>
                ))}
                <button type="button" className="btn-ghost" onClick={addRule}><Plus size={15} /> Add rule</button>
              </div>
            </section>

            <section>
              <h3 className="mb-2 font-bold">3. Otherwise (no rule matched)</h3>
              <ActionEditor value={editing.fallback} events={events} onChange={(a) => setEditing({ ...editing, fallback: a })} />
            </section>

            <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" className="accent-brand-600" checked={editing.is_active} onChange={(e) => setEditing({ ...editing, is_active: e.target.checked })} /> Active</label>
            {error && <p className="rounded-xl bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-700">{error}</p>}
            <div className="flex justify-end gap-3">
              <button type="button" className="btn-ghost" onClick={() => setEditing(null)}>Cancel</button>
              <button className="btn-primary" disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : 'Save form'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
