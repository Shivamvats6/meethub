import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { CreditCard, Download, Loader2, Printer } from 'lucide-react'
import PublicFrame from '../components/PublicFrame'
import { get, post } from '../lib/api'
import { money, plainDate } from '../lib/format'
import { rupeesInWords } from '../lib/words'
import { useApp } from '../context/AppContext'

type Gst = {
  enabled: boolean; mode: 'cgst_sgst' | 'igst' | 'gst'; breakup: { rate: number; taxable: number; tax: number }[]
  cgst: number; sgst: number; igst: number; place_of_supply?: string | null; place_name?: string | null; client_gstin?: string | null; seller_gstin?: string | null
}
type Inv = {
  number: string; status: string; client_name: string; client_email: string; client_company: string | null; client_address: string | null
  currency: string; issue_date: string; due_date: string; items: { description: string; hsn?: string; gst_rate?: number; qty: number; price: number; amount: number }[]
  subtotal: number; discount: number; tax_percent: number; tax_amount: number; total: number; paid: number; balance: number; notes: string | null
  gst: Gst | null
  payments: { id: number; amount: number; paid_on: string; method: string | null }[]
}
type Biz = Record<string, string | null>

const badge: Record<string, string> = { paid: 'bg-emerald-50 text-emerald-700 ring-emerald-200', overdue: 'bg-brand-50 text-brand-700 ring-brand-200', sent: 'bg-sky-50 text-sky-700 ring-sky-200', void: 'bg-slate-100 text-slate-600 ring-slate-200' }
const L = 'text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink-mute'

/** Shown on the invoice itself, at the top: logo if there is one, otherwise a monogram. */
export function BrandMark({ name, logo, size = 56 }: { name: string; logo?: string | null; size?: number }) {
  if (logo) return <img src={logo} alt={name} style={{ maxHeight: size, maxWidth: 220 }} className="object-contain" />
  return (
    <div className="flex items-center gap-3">
      <span className="grid shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 font-extrabold text-white shadow-brand" style={{ width: size * 0.8, height: size * 0.8, fontSize: size * 0.34 }}>
        {name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()}
      </span>
      <span className="text-lg font-extrabold leading-tight">{name}</span>
    </div>
  )
}

/** Public page /i/:token. */
export function InvoiceView() {
  const { token } = useParams()
  const { branding } = useApp()
  const [d, setD] = useState<{ invoice: Inv; business: Biz; terms: string; online_payment?: boolean } | null>(null)
  const [error, setError] = useState('')
  const [paying, setPaying] = useState(false)
  const [payError, setPayError] = useState('')
  const justPaid = new URLSearchParams(location.search).get('paid') === '1'

  useEffect(() => { get(`/api/public/i/${token}`).then(setD).catch((e) => setError(e.message || 'Invoice not found.')) }, [token])

  if (!d) return <PublicFrame>{error ? <div className="card p-8 text-center text-ink-soft">{error}</div> : <div className="grid place-items-center p-16 text-brand-600"><Loader2 className="animate-spin" /></div>}</PublicFrame>

  const { invoice: i, business: b } = d
  const g = i.gst
  const m = (v: number) => money(v, i.currency)
  const logo = (b.logo_url as string | null) || branding.logo_url
  const name = String(b.business_name ?? '')
  const due = i.status === 'void' ? 0 : i.balance
  const hasHsn = !!g && i.items.some((it) => it.hsn)

  return (
    <PublicFrame hideBrand>
      <div className="overflow-hidden rounded-3xl bg-white shadow-card ring-1 ring-slate-100 print:rounded-none print:shadow-none print:ring-0">
        <div className="h-2 bg-gradient-to-r from-brand-700 via-brand-500 to-brand-300" />

        <div className="p-6 sm:p-10">
          {/* Header */}
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="max-w-sm">
              <BrandMark name={name} logo={logo} />
              <div className="mt-4 space-y-0.5 text-sm text-ink-soft">
                {b.business_address && <p className="whitespace-pre-line">{b.business_address}</p>}
                {b.business_email && <p>{b.business_email}</p>}
                {b.business_phone && <p>{b.business_phone}</p>}
                {b.business_tax_id && <p className="pt-1 font-bold text-ink">{g ? 'GSTIN' : 'Tax ID'}: <span className="tabular tracking-wide">{b.business_tax_id}</span></p>}
              </div>
            </div>
            <div className="sm:text-right">
              <p className="text-3xl font-extrabold tracking-tight sm:text-4xl">{g ? 'TAX INVOICE' : 'INVOICE'}</p>
              <p className="mt-1 text-sm font-bold text-ink-soft tabular">{i.number}</p>
              <span className={`mt-3 inline-block rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-wider ring-1 ${badge[i.status] ?? 'bg-slate-100 ring-slate-200'}`}>{i.status}</span>
            </div>
          </div>

          {/* Meta strip */}
          <div className="mt-8 grid gap-px overflow-hidden rounded-2xl bg-slate-100 text-sm sm:grid-cols-4">
            {[['Issue date', plainDate(i.issue_date)], ['Due date', plainDate(i.due_date)], ...(g?.place_name ? [['Place of supply', g.place_name]] : []), ['Amount due', m(due)]].map(([k, v], idx, arr) => (
              <div key={k} className={`bg-slate-50/80 px-4 py-3 ${idx === arr.length - 1 ? 'bg-brand-50' : ''}`}>
                <p className={L}>{k}</p>
                <p className={`mt-0.5 font-extrabold tabular ${idx === arr.length - 1 ? 'text-lg text-brand-700' : ''}`}>{v}</p>
              </div>
            ))}
          </div>

          {/* Parties */}
          <div className="mt-8 grid gap-6 sm:grid-cols-2">
            <div>
              <p className={L}>Billed to</p>
              <p className="mt-1 text-base font-extrabold">{i.client_name}</p>
              {i.client_company && <p className="font-semibold">{i.client_company}</p>}
              {i.client_address && <p className="whitespace-pre-line text-sm text-ink-soft">{i.client_address}</p>}
              <p className="text-sm text-ink-soft">{i.client_email}</p>
              {g?.client_gstin && <p className="mt-1 text-sm font-bold">GSTIN: <span className="tabular tracking-wide">{g.client_gstin}</span></p>}
            </div>
            {g && (g.mode !== 'gst') && (
              <div className="sm:text-right">
                <p className={L}>Tax treatment</p>
                <p className="mt-1 text-sm font-semibold">{g.mode === 'cgst_sgst' ? 'Intra-state supply: CGST + SGST' : 'Inter-state supply: IGST'}</p>
              </div>
            )}
          </div>

          {/* Items */}
          <div className="mt-8 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-900 text-left text-[11px] uppercase tracking-wider text-white">
                  <th className="rounded-l-xl px-3 py-2.5 font-bold">#</th>
                  <th className="px-3 py-2.5 font-bold">Description</th>
                  {hasHsn && <th className="hidden px-3 py-2.5 font-bold sm:table-cell">HSN/SAC</th>}
                  <th className="hidden px-3 py-2.5 text-right font-bold sm:table-cell">Qty</th>
                  <th className="hidden px-3 py-2.5 text-right font-bold sm:table-cell">Rate</th>
                  {g && <th className="hidden px-3 py-2.5 text-right font-bold sm:table-cell">GST</th>}
                  <th className="rounded-r-xl px-3 py-2.5 text-right font-bold">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {i.items.map((it, k) => (
                  <tr key={k} className="align-top">
                    <td className="px-3 py-3 text-ink-mute tabular">{k + 1}</td>
                    <td className="px-3 py-3 font-semibold">{it.description}
                      <span className="mt-0.5 block text-xs font-normal text-ink-soft sm:hidden">{it.qty} × {m(it.price)}{g ? ` · GST ${it.gst_rate ?? 0}%` : ''}{it.hsn ? ` · HSN ${it.hsn}` : ''}</span></td>
                    {hasHsn && <td className="hidden px-3 py-3 tabular text-ink-soft sm:table-cell">{it.hsn || '–'}</td>}
                    <td className="hidden px-3 py-3 text-right tabular sm:table-cell">{it.qty}</td>
                    <td className="hidden px-3 py-3 text-right tabular sm:table-cell">{m(it.price)}</td>
                    {g && <td className="hidden px-3 py-3 text-right tabular text-ink-soft sm:table-cell">{it.gst_rate ?? 0}%</td>}
                    <td className="px-3 py-3 text-right font-bold tabular">{m(it.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals + words */}
          <div className="mt-6 grid gap-6 sm:grid-cols-[1fr_320px]">
            <div className="space-y-4">
              {i.currency === 'INR' && (
                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className={L}>Amount in words</p>
                  <p className="mt-1 text-sm font-bold">{rupeesInWords(i.total)}</p>
                </div>
              )}
              {g && g.breakup.length > 0 && (
                <div className="overflow-x-auto rounded-2xl border border-slate-100">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 text-left uppercase tracking-wider text-ink-mute"><tr><th className="px-3 py-2">GST rate</th><th className="px-3 py-2 text-right">Taxable value</th>{g.mode === 'cgst_sgst' ? <><th className="px-3 py-2 text-right">CGST</th><th className="px-3 py-2 text-right">SGST</th></> : g.mode === 'igst' ? <th className="px-3 py-2 text-right">IGST</th> : <th className="px-3 py-2 text-right">GST</th>}</tr></thead>
                    <tbody className="divide-y divide-slate-100">
                      {g.breakup.map((r) => (
                        <tr key={r.rate}><td className="px-3 py-1.5 font-semibold">{r.rate}%</td><td className="px-3 py-1.5 text-right tabular">{m(r.taxable)}</td>
                          {g.mode === 'cgst_sgst' ? <><td className="px-3 py-1.5 text-right tabular">{m(Math.floor(r.tax * 50) / 100)}</td><td className="px-3 py-1.5 text-right tabular">{m(Math.round((r.tax - Math.floor(r.tax * 50) / 100) * 100) / 100)}</td></> : <td className="px-3 py-1.5 text-right tabular">{m(r.tax)}</td>}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-ink-soft">Subtotal</span><span className="tabular">{m(i.subtotal)}</span></div>
              {i.discount > 0 && <div className="flex justify-between"><span className="text-ink-soft">Discount</span><span className="tabular">−{m(i.discount)}</span></div>}
              {g ? (<>
                {g.mode === 'cgst_sgst' && <><div className="flex justify-between"><span className="text-ink-soft">CGST</span><span className="tabular">{m(g.cgst)}</span></div><div className="flex justify-between"><span className="text-ink-soft">SGST</span><span className="tabular">{m(g.sgst)}</span></div></>}
                {g.mode === 'igst' && <div className="flex justify-between"><span className="text-ink-soft">IGST</span><span className="tabular">{m(g.igst)}</span></div>}
                {g.mode === 'gst' && <div className="flex justify-between"><span className="text-ink-soft">GST</span><span className="tabular">{m(i.tax_amount)}</span></div>}
              </>) : i.tax_percent > 0 && <div className="flex justify-between"><span className="text-ink-soft">Tax ({i.tax_percent}%)</span><span className="tabular">{m(i.tax_amount)}</span></div>}
              <div className="flex items-center justify-between rounded-2xl bg-slate-900 px-4 py-3 text-white"><span className="font-bold">Total</span><span className="text-xl font-extrabold tabular">{m(i.total)}</span></div>
              {i.paid > 0 && <div className="flex justify-between text-emerald-700"><span>Paid</span><span className="tabular">−{m(i.paid)}</span></div>}
              {i.paid > 0 && <div className="flex justify-between text-base font-extrabold"><span>Balance due</span><span className="tabular text-brand-700">{m(i.balance)}</span></div>}
            </div>
          </div>

          {i.payments.length > 0 && (
            <div className="mt-6 rounded-2xl bg-emerald-50/60 p-4 text-sm">
              <p className={L}>Payments received</p>
              {i.payments.map((p) => <p key={p.id} className="mt-1 text-ink-soft">{plainDate(p.paid_on)} · <b className="text-ink">{m(p.amount)}</b>{p.method ? ` · ${p.method}` : ''}</p>)}
            </div>
          )}

          {(b.payment_instructions || i.notes || d.terms) && (
            <div className="mt-8 grid gap-5 border-t border-slate-100 pt-6 text-sm sm:grid-cols-2">
              {b.payment_instructions && i.status !== 'paid' && <div className="rounded-2xl bg-slate-50 p-4"><p className={L}>How to pay</p><p className="mt-1 whitespace-pre-line">{b.payment_instructions}</p></div>}
              {i.notes && <div><p className={L}>Notes</p><p className="mt-1 whitespace-pre-line">{i.notes}</p></div>}
              {d.terms && <div className="sm:col-span-2"><p className={L}>Terms &amp; conditions</p><p className="mt-1 whitespace-pre-line text-xs text-ink-soft">{d.terms}</p></div>}
            </div>
          )}

          <div className="mt-10 flex items-end justify-between gap-6 border-t border-slate-100 pt-5 text-xs text-ink-mute">
            <p>{g ? 'This is a computer generated tax invoice.' : 'This is a computer generated invoice.'} Thank you for your business.</p>
            {g && <div className="text-right"><div className="mb-1 h-px w-40 bg-slate-300" /><p className="font-semibold text-ink-soft">Authorised signatory</p><p>{name}</p></div>}
          </div>

          {justPaid && i.status !== 'paid' && <p className="mt-6 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-700 print:hidden">Thank you! Your payment is being confirmed. This page will show “paid” within a minute. Refresh to check.</p>}
          {payError && <p className="mt-4 rounded-xl bg-brand-50 p-3 text-sm font-semibold text-brand-700 print:hidden">{payError}</p>}
          <div className="mt-8 flex flex-wrap items-center justify-end gap-3 print:hidden">
            {d.online_payment && (
              <button className="btn-primary" disabled={paying} onClick={async () => {
                setPaying(true); setPayError('')
                try { const r = await post<{ url: string }>(`/api/public/i/${token}/pay`); window.location.href = r.url } catch (e: any) { setPayError(e.message); setPaying(false) }
              }}><CreditCard size={16} /> {paying ? 'Opening…' : `Pay ${m(i.balance)} online`}</button>
            )}
            <button onClick={() => window.print()} className="btn-ghost"><Download size={16} /> Download PDF</button>
            <button onClick={() => window.print()} className="btn-ghost"><Printer size={16} /> Print</button>
          </div>
        </div>
      </div>
    </PublicFrame>
  )
}
