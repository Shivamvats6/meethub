import { FormEvent, useEffect, useState } from 'react'
import { Check, Copy, ExternalLink, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react'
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

  const setRule = (i: number, patch: Partial<Rule>) => editing && setEditing({ ...editing, rules: editing.rules.map((r, k) => (k === i ? { ...r, ...patch } : r)) })
  const addRule = () => editing && setEditing({
    ...editing,
    rules: [...editing.rules, { field_id: editing.fields[0]?.id ?? '', operator: 'equals', value: '', action: { type: 'event_type', event_type_id: events[0]?.id } }],
  })

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Forms &amp; Routing</h1>
          <p className="text-sm text-ink-soft">Qualify leads with a short form, then send each visitor to the right meeting.</p>
        </div>
        <button className="btn-primary" onClick={() => open(blank())}><Plus size={16} /> New form</button>
      </div>

      <div className="flex w-fit rounded-xl bg-slate-100 p-1 text-sm font-semibold">
        {([['forms', 'Forms'], ['leads', 'Leads']] as const).map(([k, t]) => (
          <button key={k} onClick={() => setTab(k)} className={`rounded-lg px-4 py-1.5 ${tab === k ? 'bg-brand-600 text-white shadow-brand' : 'text-ink-soft'}`}>{t}</button>
        ))}
      </div>

      {tab === 'forms' && (
        <>
          {loading && <div className="skeleton h-28" />}
          {!loading && forms.length === 0 && <div className="card p-10 text-center text-sm text-ink-soft">No forms yet. Create one to start qualifying leads.</div>}
          <div className="space-y-3">
            {forms.map((f) => (
              <div key={f.id} className={`card flex flex-wrap items-center gap-4 p-5 ${f.is_active ? '' : 'opacity-60'}`}>
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{f.name}</p>
                  <p className="text-sm text-ink-soft">{f.fields.length} questions · {f.rules.length} routing rules · {f.submissions_count} submissions</p>
                  <p className="truncate font-mono text-xs text-ink-mute">{f.public_url}</p>
                </div>
                <button className="btn-ghost !px-3 !py-2" onClick={() => copy(f)}>{copied === f.id ? <Check size={15} /> : <Copy size={15} />} {copied === f.id ? 'Copied' : 'Copy link'}</button>
                <a className="rounded-lg p-2 text-ink-soft hover:bg-slate-100" href={f.public_url} target="_blank" rel="noreferrer" aria-label="Open"><ExternalLink size={16} /></a>
                <button className="rounded-lg p-2 text-ink-soft hover:bg-slate-100" onClick={() => open(f)} aria-label="Edit"><Pencil size={16} /></button>
                <button className="rounded-lg p-2 text-ink-soft hover:bg-brand-50 hover:text-brand-700" onClick={() => remove(f)} aria-label="Delete"><Trash2 size={16} /></button>
              </div>
            ))}
          </div>
        </>
      )}

      {tab === 'leads' && (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 text-xs uppercase text-ink-mute">
              <tr><th className="p-3">Date</th><th className="p-3">Lead</th><th className="p-3">Form</th><th className="p-3">Answers</th><th className="p-3">Result</th></tr>
            </thead>
            <tbody>
              {leads.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-ink-soft">No leads yet.</td></tr>}
              {leads.map((l) => (
                <tr key={l.id} className="border-b border-slate-50 align-top">
                  <td className="whitespace-nowrap p-3 text-ink-soft">{new Date(l.created_at).toLocaleString()}</td>
                  <td className="p-3"><p className="font-semibold">{l.name || '-'}</p><p className="text-xs text-ink-soft">{l.email || ''}</p></td>
                  <td className="p-3">{l.form}</td>
                  <td className="max-w-xs p-3 text-xs text-ink-soft">{l.answers.map((a) => <div key={a.id}><b className="text-ink">{a.label}:</b> {Array.isArray(a.value) ? a.value.join(', ') : a.value}</div>)}</td>
                  <td className="p-3">
                    <span className={`chip ${l.qualified ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-ink-soft'}`}>{l.qualified ? 'Qualified' : 'Not a fit'}</span>
                    {l.booked && <span className="chip ml-1 bg-brand-50 text-brand-700">Booked</span>}
                    <p className="mt-1 max-w-[14rem] truncate text-xs text-ink-soft">{l.outcome_label}</p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
