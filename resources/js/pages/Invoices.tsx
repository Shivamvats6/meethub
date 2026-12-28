import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import { Building2, CalendarDays, Copy, Download, ExternalLink, FileText, Loader2, Percent, Plus, Send, Trash2, Wallet, X } from 'lucide-react'
import { del, get, post, put } from '../lib/api'
import { useApp } from '../context/AppContext'
import { addDaysPlain, money, plainDate, todayPlain } from '../lib/format'
import { withBase } from '../lib/sp'
import ViewToggle from '../components/ViewToggle'
import { useViewMode } from '../lib/useViewMode'
import { DateRangeFilter, FilterBar, FilterSelect, SearchBox } from '../components/Filters'
import { DateRange, emptyRange, rangeKeys } from '../lib/dateRange'

type Item = { description: string; hsn?: string; gst_rate?: number | string; qty: number | string; price: number | string }
type Gst = { enabled: boolean; mode: 'cgst_sgst' | 'igst' | 'gst'; breakup: { rate: number; taxable: number; tax: number }[]; cgst: number; sgst: number; igst: number; place_of_supply?: string | null; place_name?: string | null; client_gstin?: string | null }
type Row = { id: number; number: string; status: string; raw_status: string; client_name: string; client_email: string; currency: string; issue_date: string; due_date: string; total: number; paid: number; balance: number; link: string | null; contact_id: number | null }
type Full = Row & { client_company: string | null; client_address: string | null; items: Item[]; tax_percent: number; discount: number; subtotal: number; tax_amount: number; gst: Gst | null; notes: string | null; payments: { id: number; amount: number; paid_on: string; method: string | null; note: string | null }[] }
type Summary = { currency: string; outstanding: number; overdue: number; paid_this_month: number }
type Biz = Record<string, string>
type ContactLite = { id: number; name: string; email: string; company: string | null }
type FormState = { id?: number; contact_id: string; client_name: string; client_email: string; client_company: string; client_address: string; currency: string; issue_date: string; due_date: string; items: Item[]; tax_percent: string; discount: string; notes: string; gst: boolean; place_of_supply: string; client_gstin: string }

const input = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100'
const style: Record<string, string> = { draft: 'bg-slate-100 text-slate-700', sent: 'bg-sky-50 text-sky-700', paid: 'bg-emerald-50 text-emerald-700', overdue: 'bg-brand-50 text-brand-700', void: 'bg-slate-100 text-slate-500' }

// Same maths as the server (whole cents) so the preview matches what gets saved.
function calc(items: Item[], taxPct: number, discount: number) {
  const sub = items.reduce((a, it) => a + Math.round(Math.max(0, Number(it.qty) || 0) * Math.round(Math.max(0, Number(it.price) || 0) * 100)), 0)
  const disc = Math.min(sub, Math.round(Math.max(0, discount) * 100))
  const tax = Math.round(((sub - disc) * Math.max(0, Math.min(100, taxPct))) / 100)
  return { subtotal: sub / 100, discount: disc / 100, tax: tax / 100, total: (sub - disc + tax) / 100 }
}

// Same GST maths as the server (per-line rate, discount shared in proportion, whole cents).
function calcGst(items: Item[], discount: number, mode: 'cgst_sgst' | 'igst' | 'gst') {
  const lines = items.map((it) => Math.round(Math.max(0, Number(it.qty) || 0) * Math.round(Math.max(0, Number(it.price) || 0) * 100)))
  const sub = lines.reduce((a, b) => a + b, 0)
  const disc = Math.min(sub, Math.round(Math.max(0, discount) * 100))
  let left = disc, tax = 0
  const last = lines.length - 1
  lines.forEach((l, k) => {
    const share = Math.min(k === last ? left : sub > 0 ? Math.round((disc * l) / sub) : 0, l, left)
    left -= share
    tax += Math.round(((l - share) * Math.max(0, Math.min(100, Number(items[k].gst_rate) || 0))) / 100)
  })
  const half = mode === 'cgst_sgst' ? Math.floor(tax / 2) : 0
  return { subtotal: sub / 100, discount: disc / 100, tax: tax / 100, total: (sub - disc + tax) / 100, cgst: half / 100, sgst: (mode === 'cgst_sgst' ? tax - half : 0) / 100, igst: (mode === 'igst' ? tax : 0) / 100 }
}

const GST_RATES = ['0', '0.25', '3', '5', '12', '18', '28']

export default function Invoices() {
  const { user } = useApp()
  const admin = user?.role === 'admin'
  const [rows, setRows] = useState<Row[]>([])
  const [summary, setSummary] = useState<Summary[]>([])
  const [filter, setFilter] = useState('')
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)
  const [contacts, setContacts] = useState<ContactLite[]>([])
  const [biz, setBiz] = useState<Biz | null>(null)
  const [currencies, setCurrencies] = useState<string[]>(['USD'])
  const [detail, setDetail] = useState<Full | null>(null)
  const [form, setForm] = useState<FormState | null>(null)
  const [bizForm, setBizForm] = useState<Biz | null>(null)
  const [pay, setPay] = useState({ amount: '', paid_on: todayPlain(), method: '', note: '' })
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [states, setStates] = useState<Record<string, string>>({})
  const [view, setView] = useViewMode('invoices')
  const [range, setRange] = useState<DateRange>(emptyRange)
  const [fCur, setFCur] = useState('')
  const [sort, setSort] = useState('')

  const load = useCallback(async () => {
    const k = rangeKeys(range, user?.timezone || 'UTC')
    const r = await get(`/api/invoices?status=${filter}&q=${encodeURIComponent(q)}${k ? `&from=${k[0]}&to=${k[1]}` : ''}`)
    setRows(r.invoices); setSummary(r.summary); setLoading(false)
  }, [filter, q, range, user?.timezone])

  useEffect(() => { const t = setTimeout(() => { load().catch(() => setLoading(false)) }, 250); return () => clearTimeout(t) }, [load])
  useEffect(() => {
    get('/api/contacts').then((r) => setContacts(r.contacts)).catch(() => {})
    get('/api/business').then((r) => { setBiz(r.business); setCurrencies(r.currencies); setStates(r.states ?? {}) }).catch(() => {})
  }, [])

  const open = async (id: number) => {
    setError(''); setNote('')
    const inv: Full = (await get(`/api/invoices/${id}`)).invoice
    setDetail(inv); setPay({ amount: inv.balance > 0 ? String(inv.balance) : '', paid_on: todayPlain(), method: '', note: '' })
  }

  const startNew = () => {
    setError('')
    const t = todayPlain()
    const rate = biz?.gst_default_rate ?? '18'
    setForm({ contact_id: '', client_name: '', client_email: '', client_company: '', client_address: '', currency: biz?.default_currency ?? 'USD', issue_date: t, due_date: addDaysPlain(t, 14), items: [{ description: '', hsn: '', gst_rate: rate, qty: 1, price: '' }], tax_percent: biz?.default_tax ?? '0', discount: '0', notes: '', gst: gstOn, place_of_supply: biz?.gst_state ?? '', client_gstin: '' })
  }
  const startEdit = (i: Full) => setForm({ id: i.id, contact_id: i.contact_id ? String(i.contact_id) : '', client_name: i.client_name, client_email: i.client_email, client_company: i.client_company ?? '', client_address: i.client_address ?? '', currency: i.currency, issue_date: i.issue_date, due_date: i.due_date, items: i.items.length ? i.items : [{ description: '', qty: 1, price: '' }], tax_percent: String(i.tax_percent), discount: String(i.discount), notes: i.notes ?? '', gst: !!i.gst, place_of_supply: i.gst?.place_of_supply ?? '', client_gstin: i.gst?.client_gstin ?? '' })

  const pickContact = (id: string) => {
    const c = contacts.find((x) => String(x.id) === id)
    setForm((f) => f && { ...f, contact_id: id, client_name: c ? c.name : f.client_name, client_email: c ? c.email : f.client_email, client_company: c?.company ?? f.client_company })
  }

  const gstOn = biz?.gst_enabled === '1'
  const modeOf = (f: FormState): 'cgst_sgst' | 'igst' | 'gst' => !biz?.gst_state || !f.place_of_supply ? 'gst' : biz.gst_state === f.place_of_supply ? 'cgst_sgst' : 'igst'
  const totals = useMemo(() => {
    if (!form) return null
    if (form.gst) return calcGst(form.items, Number(form.discount) || 0, modeOf(form))
    return { ...calc(form.items, Number(form.tax_percent) || 0, Number(form.discount) || 0), cgst: 0, sgst: 0, igst: 0 }
  }, [form, biz]) // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (e: FormEvent) => {
    e.preventDefault(); if (!form) return
    setBusy(true); setError('')
    const body = { ...form, contact_id: form.contact_id || null, gst_enabled: form.gst, place_of_supply: form.gst ? form.place_of_supply || null : null, client_gstin: form.gst ? form.client_gstin || null : null, tax_percent: form.gst ? 0 : Number(form.tax_percent) || 0, discount: Number(form.discount) || 0, items: form.items.map((i) => ({ description: i.description, hsn: form.gst ? i.hsn || '' : '', gst_rate: form.gst ? Number(i.gst_rate) || 0 : 0, qty: Number(i.qty) || 0, price: Number(i.price) || 0 })) }
    try {
      const r = form.id ? await put(`/api/invoices/${form.id}`, body) : await post('/api/invoices', body)
      setForm(null); await load(); setDetail(r.invoice); setPay({ amount: r.invoice.balance > 0 ? String(r.invoice.balance) : '', paid_on: todayPlain(), method: '', note: '' })
    } catch (err: any) { setError(err.message) } finally { setBusy(false) }
  }

  const act = async (fn: () => Promise<any>, ok?: string) => {
    setBusy(true); setError(''); setNote('')
    try {
      const r = await fn()
      if (r?.invoice) { setDetail(r.invoice); setPay((p) => ({ ...p, amount: r.invoice.balance > 0 ? String(r.invoice.balance) : '' })) }
      if (ok) setNote(ok)
      await load()
    } catch (err: any) { setError(err.message) } finally { setBusy(false) }
  }

  const saveBiz = async (e: FormEvent) => {
    e.preventDefault(); if (!bizForm) return
    try { const r = await put('/api/business', bizForm); setBiz(r.business); setBizForm(null) } catch (err: any) { setError(err.message) }
  }

  const shownRows = useMemo(() => {
    const out = rows.filter((r) => !fCur || r.currency === fCur)
    const by: Record<string, (a: Row, b: Row) => number> = { oldest: (a, b) => a.id - b.id, amount: (a, b) => b.total - a.total, due: (a, b) => a.due_date.localeCompare(b.due_date), client: (a, b) => a.client_name.localeCompare(b.client_name) }
    return sort ? [...out].sort(by[sort]) : out
  }, [rows, fCur, sort])

  const setItem = (idx: number, patch: Partial<Item>) => setForm((f) => f && { ...f, items: f.items.map((it, k) => (k === idx ? { ...it, ...patch } : it)) })

  return (
    <div className="mx-auto max-w-[1400px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Invoices</h1>
          <p className="text-sm text-ink-soft">Create, email and track invoices. Record payments as they come in.</p>
        </div>
        <div className="flex gap-2">
          <a className="btn-ghost" href={withBase(`/api/invoices/export?status=${filter}${(() => { const k = rangeKeys(range, user?.timezone || 'UTC'); return k ? `&from=${k[0]}&to=${k[1]}` : '' })()}`)}><Download size={16} /> Export CSV</a>
          {admin && <button className="btn-ghost" onClick={() => biz && setBizForm({ ...biz })}><Building2 size={16} /> Business details</button>}
          <button className="btn-primary" onClick={startNew}><Plus size={16} /> New invoice</button>
        </div>
      </div>

      {summary.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-3">
          {summary.slice(0, 1).flatMap((s) => [
            ['Outstanding', s.outstanding, 'text-ink'], ['Overdue', s.overdue, 'text-brand-600'], ['Paid this month', s.paid_this_month, 'text-emerald-600'],
          ].map(([label, v, cls]) => (
            <div key={String(label)} className="card p-5"><p className="text-sm font-semibold text-ink-soft">{label as string}</p><p className={`text-3xl font-extrabold tabular ${cls}`}>{money(v as number, s.currency)}</p></div>
          )))}
          {summary.length > 1 && <p className="text-xs text-ink-mute sm:col-span-3">Showing {summary[0].currency}. You also have invoices in {summary.slice(1).map((s) => s.currency).join(', ')}.</p>}
        </div>
      )}

      <FilterBar
        search={<SearchBox value={q} onChange={setQ} placeholder="Search number, client or email..." />}
        right={<ViewToggle value={view} onChange={setView} />}
        activeCount={[filter, fCur, sort].filter(Boolean).length + (range.preset !== 'all' ? 1 : 0)} onClear={() => { setFilter(''); setFCur(''); setSort(''); setRange(emptyRange) }}
        shown={shownRows.length} total={rows.length} noun="invoice"
      >
        <FilterSelect icon={<FileText size={15} />} label="Status" value={filter} onChange={setFilter} options={['draft', 'sent', 'overdue', 'paid', 'void'].map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) }))} />
        <DateRangeFilter value={range} onChange={setRange} presets={['all', 'today', 'this_week', 'this_month', 'last_7', 'last_30', 'custom']} />
        <FilterSelect icon={<Wallet size={15} />} label="Currency" value={fCur} onChange={setFCur} options={Array.from(new Set(rows.map((r) => r.currency))).map((v) => ({ value: v, label: v }))} />
        <FilterSelect label="Sort" value={sort} onChange={setSort} allLabel="Newest first" options={[{ value: 'oldest', label: 'Oldest first' }, { value: 'amount', label: 'Highest amount' }, { value: 'due', label: 'Due date' }, { value: 'client', label: 'Client A–Z' }]} />
      </FilterBar>

      {loading ? <div className="grid place-items-center p-12 text-ink-soft"><Loader2 className="animate-spin" /></div>
        : rows.length === 0 ? <div className="card p-10 text-center"><p className="font-bold">No invoices here yet</p><p className="mb-4 text-sm text-ink-soft">Create one, or change the filters.</p><button className="btn-primary" onClick={startNew}><Plus size={16} /> New invoice</button></div>
        : view === 'grid' ? (
          <div className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {shownRows.map((i) => (
              <article key={i.id} onClick={() => open(i.id)} className="card lift cursor-pointer overflow-hidden !p-0">
                <div className={`h-1.5 ${i.status === 'paid' ? 'bg-emerald-500' : i.status === 'overdue' ? 'bg-brand-600' : i.status === 'sent' ? 'bg-sky-500' : 'bg-slate-300'}`} />
                <div className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0"><p className="text-xs font-bold tracking-wide text-ink-mute">{i.number}</p><p className="truncate text-base font-extrabold">{i.client_name}</p><p className="truncate text-xs text-ink-soft">{i.client_email}</p></div>
                    <span className={`chip capitalize ${style[i.status]}`}>{i.status}</span>
                  </div>
                  <p className="mt-4 text-2xl font-extrabold tabular">{money(i.total, i.currency)}</p>
                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-ink-soft">
                    <span className="inline-flex items-center gap-1"><CalendarDays size={13} /> Due {plainDate(i.due_date)}</span>
                    <span className="font-bold text-ink">{i.raw_status === 'void' ? 'Void' : i.balance > 0 ? `${money(i.balance, i.currency)} left` : 'Settled'}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="card overflow-x-auto !p-0">
            <table className="m-cards w-full text-left text-sm md:min-w-[720px]">
              <thead className="bg-slate-50/70 text-xs uppercase text-ink-mute"><tr><th className="p-3">Invoice</th><th className="p-3">Client</th><th className="p-3">Status</th><th className="p-3">Issued</th><th className="p-3">Due</th><th className="p-3 text-right">Total</th><th className="p-3 text-right">Balance</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {shownRows.map((i) => (
                  <tr key={i.id} className="cursor-pointer hover:bg-slate-50" onClick={() => open(i.id)}>
                    <td className="p-3 font-bold">{i.number}</td>
                    <td className="p-3"><p className="font-semibold">{i.client_name}</p><p className="text-xs text-ink-soft">{i.client_email}</p></td>
                    <td className="p-3"><span className={`chip capitalize ${style[i.status]}`}>{i.status}</span></td>
                    <td className="p-3 text-xs text-ink-soft" data-label="Issued">{plainDate(i.issue_date)}</td>
                    <td className="p-3 text-xs text-ink-soft" data-label="Due">{plainDate(i.due_date)}</td>
                    <td className="p-3 text-right tabular" data-label="Total">{money(i.total, i.currency)}</td>
                    <td className="p-3 text-right font-semibold tabular" data-label="Balance">{money(i.raw_status === 'void' ? 0 : i.balance, i.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

      {/* Detail drawer */}
      {detail && !form && (
        <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/40" onClick={() => setDetail(null)}>
          <div className="h-full w-full max-w-xl overflow-y-auto bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-start justify-between">
              <div><h2 className="text-xl font-extrabold">{detail.number}</h2><span className={`chip mt-1 capitalize ${style[detail.status]}`}>{detail.status}</span></div>
              <button onClick={() => setDetail(null)} aria-label="Close"><X size={20} /></button>
            </div>
            {error && <p className="mb-3 rounded-xl bg-brand-50 p-3 text-sm text-brand-700">{error}</p>}
            {note && <p className="mb-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{note}</p>}
            <p className="text-sm"><b>{detail.client_name}</b> · {detail.client_email}</p>
            <p className="mb-3 text-xs text-ink-soft">Issued {plainDate(detail.issue_date)} · Due {plainDate(detail.due_date)}</p>

            <div className="mb-4 flex flex-wrap gap-2">
              {['draft', 'sent'].includes(detail.raw_status) && <button className="btn-primary" disabled={busy} onClick={() => act(() => post(`/api/invoices/${detail.id}/send`, {}), `Email sent to ${detail.client_email}.`)}><Send size={15} /> {detail.raw_status === 'draft' ? 'Send to client' : 'Resend'}</button>}
              {['draft', 'sent'].includes(detail.raw_status) && <button className="btn-ghost" onClick={() => startEdit(detail)}>Edit</button>}
              {detail.link && <button className="btn-ghost" onClick={() => { navigator.clipboard?.writeText(detail.link!); setNote('Link copied.') }}><Copy size={15} /> Copy link</button>}
              {detail.link && <a className="btn-ghost" href={detail.link} target="_blank" rel="noreferrer"><ExternalLink size={15} /> Open</a>}
              {detail.raw_status !== 'void' && detail.raw_status !== 'draft' && <button className="btn-ghost" disabled={busy} onClick={() => confirm('Void this invoice?') && act(() => post(`/api/invoices/${detail.id}/void`, {}))}>Void</button>}
              {detail.raw_status === 'draft' && <button className="btn-ghost text-brand-700" disabled={busy} onClick={async () => { if (confirm('Delete this draft?')) { await act(() => del(`/api/invoices/${detail.id}`)); setDetail(null) } }}><Trash2 size={15} /></button>}
            </div>

            <table className="mb-3 w-full text-sm">
              <thead className="border-b border-slate-200 text-left text-xs uppercase text-ink-mute"><tr><th className="py-1.5">Item</th>{detail.gst && <th>HSN</th>}<th className="text-right">Qty</th><th className="text-right">Price</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{detail.items.map((it, k) => <tr key={k}><td className="py-1.5">{it.description}</td>{detail.gst && <td className="tabular text-ink-soft">{it.hsn || '–'}</td>}<td className="text-right tabular">{it.qty}</td><td className="text-right tabular">{money(Number(it.price), detail.currency)}</td></tr>)}</tbody>
            </table>
            <div className="mb-5 ml-auto w-56 space-y-1 text-sm">
              <div className="flex justify-between"><span className="text-ink-soft">Subtotal</span><span className="tabular">{money(detail.subtotal, detail.currency)}</span></div>
              {detail.discount > 0 && <div className="flex justify-between"><span className="text-ink-soft">Discount</span><span className="tabular">−{money(detail.discount, detail.currency)}</span></div>}
              {detail.gst ? (<>
                {detail.gst.mode === 'cgst_sgst' && <><div className="flex justify-between"><span className="text-ink-soft">CGST</span><span className="tabular">{money(detail.gst.cgst, detail.currency)}</span></div><div className="flex justify-between"><span className="text-ink-soft">SGST</span><span className="tabular">{money(detail.gst.sgst, detail.currency)}</span></div></>}
                {detail.gst.mode === 'igst' && <div className="flex justify-between"><span className="text-ink-soft">IGST</span><span className="tabular">{money(detail.gst.igst, detail.currency)}</span></div>}
                {detail.gst.mode === 'gst' && <div className="flex justify-between"><span className="text-ink-soft">GST</span><span className="tabular">{money(detail.tax_amount, detail.currency)}</span></div>}
              </>) : detail.tax_percent > 0 && <div className="flex justify-between"><span className="text-ink-soft">Tax {detail.tax_percent}%</span><span className="tabular">{money(detail.tax_amount, detail.currency)}</span></div>}
              <div className="flex justify-between border-t border-slate-200 pt-1 font-extrabold"><span>Total</span><span className="tabular">{money(detail.total, detail.currency)}</span></div>
              <div className="flex justify-between text-emerald-700"><span>Paid</span><span className="tabular">{money(detail.paid, detail.currency)}</span></div>
              <div className="flex justify-between font-bold"><span>Balance</span><span className="tabular">{money(detail.balance, detail.currency)}</span></div>
            </div>

            <h3 className="mb-2 text-sm font-bold">Payments</h3>
            {detail.payments.length === 0 && <p className="mb-2 text-sm text-ink-soft">No payments recorded.</p>}
            <div className="mb-3 space-y-1.5">
              {detail.payments.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-sm">
                  <span>{plainDate(p.paid_on)} · <b>{money(p.amount, detail.currency)}</b>{p.method ? ` · ${p.method}` : ''}{p.note ? ` · ${p.note}` : ''}</span>
                  <button aria-label="Remove payment" onClick={() => confirm('Remove this payment?') && act(() => del(`/api/invoices/${detail.id}/payments/${p.id}`))}><Trash2 size={14} className="text-ink-mute hover:text-brand-600" /></button>
                </div>
              ))}
            </div>
            {detail.raw_status !== 'void' && detail.balance > 0 && (
              <form className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3" onSubmit={(e) => { e.preventDefault(); act(() => post(`/api/invoices/${detail.id}/payments`, { ...pay, amount: Number(pay.amount) }), 'Payment recorded.') }}>
                <input className={input} type="number" step="0.01" min="0.01" placeholder="Amount" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} required />
                <input className={input} type="date" value={pay.paid_on} onChange={(e) => setPay({ ...pay, paid_on: e.target.value })} />
                <input className={input} placeholder="Method (UPI, bank, cash…)" value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })} />
                <input className={input} placeholder="Note" value={pay.note} onChange={(e) => setPay({ ...pay, note: e.target.value })} />
                <button className="btn-primary col-span-2" disabled={busy}>Record payment</button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Invoice editor */}
      {form && totals && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4" onClick={() => setForm(null)}>
          <form onSubmit={save} onClick={(e) => e.stopPropagation()} className="max-h-[94vh] w-full max-w-3xl space-y-3 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between"><h2 className="text-lg font-extrabold">{form.id ? 'Edit invoice' : 'New invoice'}</h2><button type="button" onClick={() => setForm(null)}><X size={20} /></button></div>
            {error && <p className="rounded-xl bg-brand-50 p-3 text-sm text-brand-700">{error}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-semibold sm:col-span-2">Existing contact (optional)
                <select className={`${input} mt-1`} value={form.contact_id} onChange={(e) => pickContact(e.target.value)}><option value="">— enter manually —</option>{contacts.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.email}</option>)}</select></label>
              <label className="text-sm font-semibold">Client name<input required className={`${input} mt-1`} value={form.client_name} onChange={(e) => setForm({ ...form, client_name: e.target.value })} /></label>
              <label className="text-sm font-semibold">Client email<input required type="email" className={`${input} mt-1`} value={form.client_email} onChange={(e) => setForm({ ...form, client_email: e.target.value })} /></label>
              <label className="text-sm font-semibold">Company<input className={`${input} mt-1`} value={form.client_company} onChange={(e) => setForm({ ...form, client_company: e.target.value })} /></label>
              <label className="text-sm font-semibold">Billing address<input className={`${input} mt-1`} value={form.client_address} onChange={(e) => setForm({ ...form, client_address: e.target.value })} /></label>
              <label className="text-sm font-semibold">Currency<select className={`${input} mt-1`} value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>{currencies.map((c) => <option key={c}>{c}</option>)}</select></label>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-sm font-semibold">Issued<input type="date" required className={`${input} mt-1`} value={form.issue_date} onChange={(e) => setForm({ ...form, issue_date: e.target.value })} /></label>
                <label className="text-sm font-semibold">Due<input type="date" required className={`${input} mt-1`} value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} /></label>
              </div>
            </div>

            <div>
              <p className="mb-1 text-sm font-semibold">Items</p>
              <div className="space-y-2.5">
                {form.items.map((it, k) => (
                  <div key={k} className="rounded-xl border border-slate-200 p-3">
                    <div className="flex items-start gap-2">
                      <input className={input} placeholder="Item or service description" value={it.description} onChange={(e) => setItem(k, { description: e.target.value })} />
                      <button type="button" aria-label="Remove line" disabled={form.items.length === 1} onClick={() => setForm({ ...form, items: form.items.filter((_, j) => j !== k) })} className="mt-2.5 shrink-0"><X size={16} className="text-ink-mute" /></button>
                    </div>
                    <div className={`mt-2 grid gap-2 ${form.gst ? 'grid-cols-2 sm:grid-cols-[1fr_72px_1fr_96px_1fr]' : 'grid-cols-3 sm:grid-cols-[72px_1fr_1fr]'}`}>
                      {form.gst && <input className={input} placeholder="HSN / SAC" inputMode="numeric" maxLength={8} value={it.hsn ?? ''} onChange={(e) => setItem(k, { hsn: e.target.value.replace(/[^0-9A-Za-z]/g, '') })} />}
                      <input className={input} type="number" min="0" step="any" placeholder="Qty" aria-label="Quantity" value={it.qty} onChange={(e) => setItem(k, { qty: e.target.value })} />
                      <input className={input} type="number" min="0" step="0.01" placeholder="Price" aria-label="Price" value={it.price} onChange={(e) => setItem(k, { price: e.target.value })} />
                      {form.gst && (
                        <select className={input} aria-label="GST rate" value={GST_RATES.includes(String(it.gst_rate)) ? String(it.gst_rate) : String(it.gst_rate ?? '18')} onChange={(e) => setItem(k, { gst_rate: e.target.value })}>
                          {!GST_RATES.includes(String(it.gst_rate ?? '18')) && <option value={String(it.gst_rate)}>{it.gst_rate}%</option>}
                          {GST_RATES.map((r) => <option key={r} value={r}>{r}%</option>)}
                        </select>
                      )}
                      <span className={`self-center text-right text-sm font-bold tabular ${form.gst ? 'col-span-2 sm:col-span-1' : 'col-span-3 sm:col-span-1'}`}>{money(calc([it], 0, 0).total, form.currency)}</span>
                    </div>
                  </div>
                ))}
              </div>
              <button type="button" className="mt-2 text-sm font-semibold text-brand-600" onClick={() => setForm({ ...form, items: [...form.items, { description: '', hsn: '', gst_rate: biz?.gst_default_rate ?? '18', qty: 1, price: '' }] })}>+ Add line</button>
            </div>

            {gstOn && (
              <div className={`rounded-2xl border-2 p-4 transition ${form.gst ? 'border-brand-200 bg-brand-50/40' : 'border-slate-200'}`}>
                <label className="flex cursor-pointer items-center justify-between gap-3">
                  <span><span className="flex items-center gap-2 text-sm font-extrabold"><Percent size={15} className="text-brand-600" /> GST tax invoice</span><span className="text-xs text-ink-soft">Adds HSN/SAC, per-item GST and CGST / SGST / IGST on the bill. Optional.</span></span>
                  <input type="checkbox" className="h-5 w-5 shrink-0 accent-brand-600" checked={form.gst} onChange={(e) => setForm({ ...form, gst: e.target.checked })} />
                </label>
                {form.gst && (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <label className="text-sm font-semibold">Place of supply
                      <select className={`${input} mt-1`} value={form.place_of_supply} onChange={(e) => setForm({ ...form, place_of_supply: e.target.value })}>
                        <option value="">Not specified (single GST line)</option>
                        {Object.entries(states).map(([c, n]) => <option key={c} value={c}>{c} · {n}</option>)}
                      </select></label>
                    <label className="text-sm font-semibold">Client GSTIN (optional)
                      <input className={`${input} mt-1 uppercase tracking-wide`} maxLength={15} placeholder="22AAAAA0000A1Z5" value={form.client_gstin} onChange={(e) => setForm({ ...form, client_gstin: e.target.value.toUpperCase() })} /></label>
                    <p className="text-xs text-ink-soft sm:col-span-2">{modeOf(form) === 'cgst_sgst' ? 'Same state as you: tax is split into CGST + SGST.' : modeOf(form) === 'igst' ? 'Different state: IGST is charged.' : 'Pick the place of supply to split the tax into CGST/SGST or IGST.'}</p>
                  </div>
                )}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
              <label className="text-sm font-semibold">Notes (shown on the invoice)<textarea rows={4} className={`${input} mt-1`} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
              <div className="space-y-2 text-sm">
                <label className="block font-semibold">Discount<input type="number" min="0" step="0.01" className={`${input} mt-1`} value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })} /></label>
                {!form.gst && <label className="block font-semibold">Tax %<input type="number" min="0" max="100" step="0.01" className={`${input} mt-1`} value={form.tax_percent} onChange={(e) => setForm({ ...form, tax_percent: e.target.value })} /></label>}
                <div className="flex justify-between"><span className="text-ink-soft">Subtotal</span><span className="tabular">{money(totals.subtotal, form.currency)}</span></div>
                {form.gst && modeOf(form) === 'cgst_sgst' ? <>
                  <div className="flex justify-between"><span className="text-ink-soft">CGST</span><span className="tabular">{money(totals.cgst, form.currency)}</span></div>
                  <div className="flex justify-between"><span className="text-ink-soft">SGST</span><span className="tabular">{money(totals.sgst, form.currency)}</span></div></>
                  : form.gst && modeOf(form) === 'igst' ? <div className="flex justify-between"><span className="text-ink-soft">IGST</span><span className="tabular">{money(totals.igst, form.currency)}</span></div>
                  : <div className="flex justify-between"><span className="text-ink-soft">{form.gst ? 'GST' : 'Tax'}</span><span className="tabular">{money(totals.tax, form.currency)}</span></div>}
                <div className="flex justify-between border-t border-slate-200 pt-1 text-base font-extrabold"><span>Total</span><span className="tabular">{money(totals.total, form.currency)}</span></div>
              </div>
            </div>
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setForm(null)}>Cancel</button><button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save invoice'}</button></div>
          </form>
        </div>
      )}

      {/* Business details */}
      {bizForm && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4" onClick={() => setBizForm(null)}>
          <form onSubmit={saveBiz} onClick={(e) => e.stopPropagation()} className="max-h-[94vh] w-full max-w-xl space-y-3 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between"><h2 className="text-lg font-extrabold">Business details</h2><button type="button" onClick={() => setBizForm(null)}><X size={20} /></button></div>
            {error && <p className="rounded-xl bg-brand-50 p-3 text-sm text-brand-700">{error}</p>}
            <p className="text-xs text-ink-soft">Shown on contracts and invoices.</p>
            {([['business_name', 'Business name'], ['business_email', 'Email'], ['business_phone', 'Phone'], ['business_tax_id', 'Tax / GST ID']] as const).map(([k, l]) => (
              <label key={k} className="block text-sm font-semibold">{l}<input className={`${input} mt-1`} value={bizForm[k] ?? ''} onChange={(e) => setBizForm({ ...bizForm, [k]: e.target.value })} /></label>
            ))}
            <label className="block text-sm font-semibold">Address<textarea rows={2} className={`${input} mt-1`} value={bizForm.business_address ?? ''} onChange={(e) => setBizForm({ ...bizForm, business_address: e.target.value })} /></label>
            <div className="grid grid-cols-3 gap-3">
              <label className="text-sm font-semibold">Number prefix<input className={`${input} mt-1`} value={bizForm.invoice_prefix ?? ''} onChange={(e) => setBizForm({ ...bizForm, invoice_prefix: e.target.value })} /></label>
              <label className="text-sm font-semibold">Currency<select className={`${input} mt-1`} value={bizForm.default_currency} onChange={(e) => setBizForm({ ...bizForm, default_currency: e.target.value })}>{currencies.map((c) => <option key={c}>{c}</option>)}</select></label>
              <label className="text-sm font-semibold">Default tax %<input type="number" min="0" max="100" step="0.01" className={`${input} mt-1`} value={bizForm.default_tax ?? '0'} onChange={(e) => setBizForm({ ...bizForm, default_tax: e.target.value })} /></label>
            </div>
            <div className={`rounded-2xl border-2 p-4 ${bizForm.gst_enabled === '1' ? 'border-brand-200 bg-brand-50/40' : 'border-slate-200'}`}>
              <label className="flex cursor-pointer items-center justify-between gap-3">
                <span><span className="flex items-center gap-2 text-sm font-extrabold"><Percent size={15} className="text-brand-600" /> GST billing</span><span className="text-xs text-ink-soft">Lets you make GST tax invoices with HSN/SAC. Off by default, and each invoice can still be a plain one.</span></span>
                <input type="checkbox" className="h-5 w-5 shrink-0 accent-brand-600" checked={bizForm.gst_enabled === '1'} onChange={(e) => setBizForm({ ...bizForm, gst_enabled: e.target.checked ? '1' : '0' })} />
              </label>
              {bizForm.gst_enabled === '1' && (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label className="text-sm font-semibold">Your state
                    <select className={`${input} mt-1`} value={bizForm.gst_state ?? ''} onChange={(e) => setBizForm({ ...bizForm, gst_state: e.target.value })}><option value="">Select state</option>{Object.entries(states).map(([c, n]) => <option key={c} value={c}>{c} · {n}</option>)}</select></label>
                  <label className="text-sm font-semibold">Default GST %
                    <select className={`${input} mt-1`} value={bizForm.gst_default_rate ?? '18'} onChange={(e) => setBizForm({ ...bizForm, gst_default_rate: e.target.value })}>{GST_RATES.map((r) => <option key={r} value={r}>{r}%</option>)}</select></label>
                  <p className="text-xs text-ink-soft sm:col-span-2">Enter your GSTIN in “Tax / GST ID” above. It prints on every tax invoice.</p>
                </div>
              )}
            </div>
            <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-ink-soft">Your logo on invoices and contracts is the one you upload in Settings → Branding.</p>
            <label className="block text-sm font-semibold">How clients can pay (bank details, UPI ID…)<textarea rows={3} className={`${input} mt-1`} value={bizForm.payment_instructions ?? ''} onChange={(e) => setBizForm({ ...bizForm, payment_instructions: e.target.value })} /></label>
            <label className="block text-sm font-semibold">Invoice terms<textarea rows={2} className={`${input} mt-1`} value={bizForm.default_terms ?? ''} onChange={(e) => setBizForm({ ...bizForm, default_terms: e.target.value })} /></label>
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setBizForm(null)}>Cancel</button><button className="btn-primary">Save</button></div>
          </form>
        </div>
      )}
    </div>
  )
}
