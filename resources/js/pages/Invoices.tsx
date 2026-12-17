import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import { Building2, Copy, ExternalLink, Loader2, Plus, Send, Trash2, X } from 'lucide-react'
import { del, get, post, put } from '../lib/api'
import { useApp } from '../context/AppContext'
import { addDaysPlain, money, plainDate, todayPlain } from '../lib/format'

type Item = { description: string; qty: number | string; price: number | string }
type Row = { id: number; number: string; status: string; raw_status: string; client_name: string; client_email: string; currency: string; issue_date: string; due_date: string; total: number; paid: number; balance: number; link: string | null; contact_id: number | null }
type Full = Row & { client_company: string | null; client_address: string | null; items: Item[]; tax_percent: number; discount: number; subtotal: number; tax_amount: number; notes: string | null; payments: { id: number; amount: number; paid_on: string; method: string | null; note: string | null }[] }
type Summary = { currency: string; outstanding: number; overdue: number; paid_this_month: number }
type Biz = Record<string, string>
type ContactLite = { id: number; name: string; email: string; company: string | null }
type FormState = { id?: number; contact_id: string; client_name: string; client_email: string; client_company: string; client_address: string; currency: string; issue_date: string; due_date: string; items: Item[]; tax_percent: string; discount: string; notes: string }

const input = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100'
const style: Record<string, string> = { draft: 'bg-slate-100 text-slate-700', sent: 'bg-sky-50 text-sky-700', paid: 'bg-emerald-50 text-emerald-700', overdue: 'bg-brand-50 text-brand-700', void: 'bg-slate-100 text-slate-500' }

// Same maths as the server (whole cents) so the preview matches what gets saved.
function calc(items: Item[], taxPct: number, discount: number) {
  const sub = items.reduce((a, it) => a + Math.round(Math.max(0, Number(it.qty) || 0) * Math.round(Math.max(0, Number(it.price) || 0) * 100)), 0)
  const disc = Math.min(sub, Math.round(Math.max(0, discount) * 100))
  const tax = Math.round(((sub - disc) * Math.max(0, Math.min(100, taxPct))) / 100)
  return { subtotal: sub / 100, discount: disc / 100, tax: tax / 100, total: (sub - disc + tax) / 100 }
}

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

  const load = useCallback(async () => {
    const r = await get(`/api/invoices?status=${filter}&q=${encodeURIComponent(q)}`)
    setRows(r.invoices); setSummary(r.summary); setLoading(false)
  }, [filter, q])

  useEffect(() => { const t = setTimeout(() => { load().catch(() => setLoading(false)) }, 250); return () => clearTimeout(t) }, [load])
  useEffect(() => {
    get('/api/contacts').then((r) => setContacts(r.contacts)).catch(() => {})
    get('/api/business').then((r) => { setBiz(r.business); setCurrencies(r.currencies) }).catch(() => {})
  }, [])

  const open = async (id: number) => {
    setError(''); setNote('')
    const inv: Full = (await get(`/api/invoices/${id}`)).invoice
    setDetail(inv); setPay({ amount: inv.balance > 0 ? String(inv.balance) : '', paid_on: todayPlain(), method: '', note: '' })
  }

  const startNew = () => {
    setError('')
    const t = todayPlain()
    setForm({ contact_id: '', client_name: '', client_email: '', client_company: '', client_address: '', currency: biz?.default_currency ?? 'USD', issue_date: t, due_date: addDaysPlain(t, 14), items: [{ description: '', qty: 1, price: '' }], tax_percent: biz?.default_tax ?? '0', discount: '0', notes: '' })
  }
  const startEdit = (i: Full) => setForm({ id: i.id, contact_id: i.contact_id ? String(i.contact_id) : '', client_name: i.client_name, client_email: i.client_email, client_company: i.client_company ?? '', client_address: i.client_address ?? '', currency: i.currency, issue_date: i.issue_date, due_date: i.due_date, items: i.items.length ? i.items : [{ description: '', qty: 1, price: '' }], tax_percent: String(i.tax_percent), discount: String(i.discount), notes: i.notes ?? '' })

  const pickContact = (id: string) => {
    const c = contacts.find((x) => String(x.id) === id)
    setForm((f) => f && { ...f, contact_id: id, client_name: c ? c.name : f.client_name, client_email: c ? c.email : f.client_email, client_company: c?.company ?? f.client_company })
  }

  const totals = useMemo(() => form ? calc(form.items, Number(form.tax_percent) || 0, Number(form.discount) || 0) : null, [form])

  const save = async (e: FormEvent) => {
    e.preventDefault(); if (!form) return
    setBusy(true); setError('')
    const body = { ...form, contact_id: form.contact_id || null, tax_percent: Number(form.tax_percent) || 0, discount: Number(form.discount) || 0, items: form.items.map((i) => ({ description: i.description, qty: Number(i.qty) || 0, price: Number(i.price) || 0 })) }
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

  const setItem = (idx: number, patch: Partial<Item>) => setForm((f) => f && { ...f, items: f.items.map((it, k) => (k === idx ? { ...it, ...patch } : it)) })

  return (
    <div className="mx-auto max-w-[1400px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Invoices</h1>
          <p className="text-sm text-ink-soft">Create, email and track invoices. Record payments as they come in.</p>
        </div>
        <div className="flex gap-2">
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

      <div className="card space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <input className={`${input} max-w-xs`} placeholder="Search number, client or email" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="flex flex-wrap gap-1.5">
            {['', 'draft', 'sent', 'overdue', 'paid', 'void'].map((s) => <button key={s || 'all'} onClick={() => setFilter(s)} className={`chip capitalize ${filter === s ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>{s || 'All'}</button>)}
          </div>
        </div>
        {loading ? <div className="grid place-items-center p-12 text-ink-soft"><Loader2 className="animate-spin" /></div>
          : rows.length === 0 ? <p className="p-10 text-center text-sm text-ink-soft">No invoices here yet.</p> : (
            <div className="overflow-x-auto">
              <table className="m-cards w-full text-left text-sm md:min-w-[720px]">
                <thead className="text-xs uppercase text-ink-mute"><tr><th className="p-2">Invoice</th><th className="p-2">Client</th><th className="p-2">Status</th><th className="p-2">Due</th><th className="p-2 text-right">Total</th><th className="p-2 text-right">Balance</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((i) => (
                    <tr key={i.id} className="cursor-pointer hover:bg-slate-50" onClick={() => open(i.id)}>
                      <td className="p-2 font-bold">{i.number}</td>
                      <td className="p-2"><p className="font-semibold">{i.client_name}</p><p className="text-xs text-ink-soft">{i.client_email}</p></td>
                      <td className="p-2"><span className={`chip capitalize ${style[i.status]}`}>{i.status}</span></td>
                      <td className="p-2 text-xs text-ink-soft" data-label="Due">{plainDate(i.due_date)}</td>
                      <td className="p-2 text-right tabular" data-label="Total">{money(i.total, i.currency)}</td>
                      <td className="p-2 text-right font-semibold tabular" data-label="Balance">{money(i.raw_status === 'void' ? 0 : i.balance, i.currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </div>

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
              <thead className="border-b border-slate-200 text-left text-xs uppercase text-ink-mute"><tr><th className="py-1.5">Item</th><th className="text-right">Qty</th><th className="text-right">Price</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{detail.items.map((it, k) => <tr key={k}><td className="py-1.5">{it.description}</td><td className="text-right tabular">{it.qty}</td><td className="text-right tabular">{money(Number(it.price), detail.currency)}</td></tr>)}</tbody>
            </table>
            <div className="mb-5 ml-auto w-56 space-y-1 text-sm">
              <div className="flex justify-between"><span className="text-ink-soft">Subtotal</span><span className="tabular">{money(detail.subtotal, detail.currency)}</span></div>
              {detail.discount > 0 && <div className="flex justify-between"><span className="text-ink-soft">Discount</span><span className="tabular">−{money(detail.discount, detail.currency)}</span></div>}
              {detail.tax_percent > 0 && <div className="flex justify-between"><span className="text-ink-soft">Tax {detail.tax_percent}%</span><span className="tabular">{money(detail.tax_amount, detail.currency)}</span></div>}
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
              <div className="space-y-2">
                {form.items.map((it, k) => (
                  <div key={k} className="grid grid-cols-[1fr_70px_100px_90px_28px] items-center gap-2">
                    <input className={input} placeholder="Description" value={it.description} onChange={(e) => setItem(k, { description: e.target.value })} />
                    <input className={input} type="number" min="0" step="any" placeholder="Qty" value={it.qty} onChange={(e) => setItem(k, { qty: e.target.value })} />
                    <input className={input} type="number" min="0" step="0.01" placeholder="Price" value={it.price} onChange={(e) => setItem(k, { price: e.target.value })} />
                    <span className="text-right text-sm font-semibold tabular">{money(calc([it], 0, 0).total, form.currency)}</span>
                    <button type="button" aria-label="Remove line" disabled={form.items.length === 1} onClick={() => setForm({ ...form, items: form.items.filter((_, j) => j !== k) })}><X size={16} className="text-ink-mute" /></button>
                  </div>
                ))}
              </div>
              <button type="button" className="mt-2 text-sm font-semibold text-brand-600" onClick={() => setForm({ ...form, items: [...form.items, { description: '', qty: 1, price: '' }] })}>+ Add line</button>
            </div>

            <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
              <label className="text-sm font-semibold">Notes (shown on the invoice)<textarea rows={4} className={`${input} mt-1`} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
              <div className="space-y-2 text-sm">
                <label className="block font-semibold">Discount<input type="number" min="0" step="0.01" className={`${input} mt-1`} value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })} /></label>
                <label className="block font-semibold">Tax %<input type="number" min="0" max="100" step="0.01" className={`${input} mt-1`} value={form.tax_percent} onChange={(e) => setForm({ ...form, tax_percent: e.target.value })} /></label>
                <div className="flex justify-between"><span className="text-ink-soft">Subtotal</span><span className="tabular">{money(totals.subtotal, form.currency)}</span></div>
                <div className="flex justify-between"><span className="text-ink-soft">Tax</span><span className="tabular">{money(totals.tax, form.currency)}</span></div>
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
            <label className="block text-sm font-semibold">How clients can pay (bank details, UPI ID…)<textarea rows={3} className={`${input} mt-1`} value={bizForm.payment_instructions ?? ''} onChange={(e) => setBizForm({ ...bizForm, payment_instructions: e.target.value })} /></label>
            <label className="block text-sm font-semibold">Invoice terms<textarea rows={2} className={`${input} mt-1`} value={bizForm.default_terms ?? ''} onChange={(e) => setBizForm({ ...bizForm, default_terms: e.target.value })} /></label>
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setBizForm(null)}>Cancel</button><button className="btn-primary">Save</button></div>
          </form>
        </div>
      )}
    </div>
  )
}
