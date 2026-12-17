import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { CreditCard, Loader2, Printer } from 'lucide-react'
import PublicFrame from '../components/PublicFrame'
import { get, post } from '../lib/api'
import { money, plainDate } from '../lib/format'

type Inv = {
  number: string; status: string; client_name: string; client_email: string; client_company: string | null; client_address: string | null
  currency: string; issue_date: string; due_date: string; items: { description: string; qty: number; price: number; amount: number }[]
  subtotal: number; discount: number; tax_percent: number; tax_amount: number; total: number; paid: number; balance: number; notes: string | null
  payments: { id: number; amount: number; paid_on: string; method: string | null }[]
}
type Biz = Record<string, string>

const badge: Record<string, string> = { paid: 'bg-emerald-50 text-emerald-700', overdue: 'bg-brand-50 text-brand-700', sent: 'bg-sky-50 text-sky-700', void: 'bg-slate-100 text-slate-600' }

/** Public page /i/:token. */
export function InvoiceView() {
  const { token } = useParams()
  const [d, setD] = useState<{ invoice: Inv; business: Biz; terms: string; online_payment?: boolean } | null>(null)
  const [error, setError] = useState('')
  const [paying, setPaying] = useState(false)
  const [payError, setPayError] = useState('')
  const justPaid = new URLSearchParams(location.search).get('paid') === '1'

  useEffect(() => { get(`/api/public/i/${token}`).then(setD).catch((e) => setError(e.message || 'Invoice not found.')) }, [token])

  if (!d) return <PublicFrame>{error ? <div className="card p-8 text-center text-ink-soft">{error}</div> : <div className="grid place-items-center p-16 text-brand-600"><Loader2 className="animate-spin" /></div>}</PublicFrame>

  const { invoice: i, business: b } = d
  const m = (v: number) => money(v, i.currency)

  return (
    <PublicFrame>
      <div className="card p-6 sm:p-10 print:border-0 print:shadow-none">
        <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">Invoice</h1>
            <p className="text-sm text-ink-soft">{i.number}</p>
            <span className={`chip mt-2 uppercase ${badge[i.status] ?? 'bg-slate-100'}`}>{i.status}</span>
          </div>
          <div className="text-right text-sm">
            <p className="text-base font-extrabold">{b.business_name}</p>
            {b.business_address && <p className="whitespace-pre-line text-ink-soft">{b.business_address}</p>}
            {b.business_email && <p className="text-ink-soft">{b.business_email}</p>}
            {b.business_phone && <p className="text-ink-soft">{b.business_phone}</p>}
            {b.business_tax_id && <p className="text-ink-soft">Tax ID: {b.business_tax_id}</p>}
          </div>
        </div>

        <div className="mb-8 grid gap-6 sm:grid-cols-2">
          <div className="text-sm">
            <p className="text-xs font-bold uppercase text-ink-mute">Billed to</p>
            <p className="font-bold">{i.client_name}</p>
            {i.client_company && <p>{i.client_company}</p>}
            {i.client_address && <p className="whitespace-pre-line text-ink-soft">{i.client_address}</p>}
            <p className="text-ink-soft">{i.client_email}</p>
          </div>
          <div className="text-sm sm:text-right">
            <p><span className="text-ink-mute">Issued:</span> <b>{plainDate(i.issue_date)}</b></p>
            <p><span className="text-ink-mute">Due:</span> <b>{plainDate(i.due_date)}</b></p>
            <p className="mt-2 text-xs font-bold uppercase text-ink-mute">Amount due</p>
            <p className="text-2xl font-extrabold text-brand-600">{m(i.status === 'void' ? 0 : i.balance)}</p>
          </div>
        </div>

        <table className="w-full text-sm">
          <thead className="border-b-2 border-slate-200 text-left text-xs uppercase text-ink-mute"><tr><th className="py-2">Description</th><th className="py-2 text-right">Qty</th><th className="py-2 text-right">Price</th><th className="py-2 text-right">Amount</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {i.items.map((it, k) => (
              <tr key={k}><td className="py-2.5">{it.description}</td><td className="py-2.5 text-right tabular">{it.qty}</td><td className="py-2.5 text-right tabular">{m(it.price)}</td><td className="py-2.5 text-right font-semibold tabular">{m(it.amount)}</td></tr>
            ))}
          </tbody>
        </table>

        <div className="ml-auto mt-4 w-full max-w-xs space-y-1.5 text-sm">
          <div className="flex justify-between"><span className="text-ink-soft">Subtotal</span><span className="tabular">{m(i.subtotal)}</span></div>
          {i.discount > 0 && <div className="flex justify-between"><span className="text-ink-soft">Discount</span><span className="tabular">−{m(i.discount)}</span></div>}
          {i.tax_percent > 0 && <div className="flex justify-between"><span className="text-ink-soft">Tax ({i.tax_percent}%)</span><span className="tabular">{m(i.tax_amount)}</span></div>}
          <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold"><span>Total</span><span className="tabular">{m(i.total)}</span></div>
          {i.paid > 0 && <div className="flex justify-between text-emerald-700"><span>Paid</span><span className="tabular">−{m(i.paid)}</span></div>}
          {i.paid > 0 && <div className="flex justify-between font-bold"><span>Balance</span><span className="tabular">{m(i.balance)}</span></div>}
        </div>

        {i.payments.length > 0 && (
          <div className="mt-6 text-sm"><p className="mb-1 text-xs font-bold uppercase text-ink-mute">Payments received</p>
            {i.payments.map((p) => <p key={p.id} className="text-ink-soft">{plainDate(p.paid_on)} · {m(p.amount)}{p.method ? ` · ${p.method}` : ''}</p>)}
          </div>
        )}

        {(b.payment_instructions || i.notes || d.terms) && (
          <div className="mt-8 space-y-4 border-t border-slate-100 pt-5 text-sm">
            {b.payment_instructions && i.status !== 'paid' && <div><p className="text-xs font-bold uppercase text-ink-mute">How to pay</p><p className="whitespace-pre-line">{b.payment_instructions}</p></div>}
            {i.notes && <div><p className="text-xs font-bold uppercase text-ink-mute">Notes</p><p className="whitespace-pre-line">{i.notes}</p></div>}
            {d.terms && <div><p className="text-xs font-bold uppercase text-ink-mute">Terms</p><p className="whitespace-pre-line text-ink-soft">{d.terms}</p></div>}
          </div>
        )}

        {justPaid && i.status !== 'paid' && <p className="mt-6 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-700 print:hidden">Thank you! Your payment is being confirmed. This page will show “paid” within a minute. Refresh to check.</p>}
        {payError && <p className="mt-4 rounded-xl bg-brand-50 p-3 text-sm font-semibold text-brand-700 print:hidden">{payError}</p>}
        <div className="mt-8 flex flex-wrap items-center justify-end gap-3 print:hidden">
          {d.online_payment && (
            <button className="btn-primary" disabled={paying} onClick={async () => {
              setPaying(true); setPayError('')
              try { const r = await post<{ url: string }>(`/api/public/i/${token}/pay`); window.location.href = r.url } catch (e: any) { setPayError(e.message); setPaying(false) }
            }}><CreditCard size={16} /> {paying ? 'Opening…' : `Pay ${m(i.balance)} online`}</button>
          )}
          <button onClick={() => window.print()} className="btn-ghost"><Printer size={16} /> Print / Save PDF</button>
        </div>
      </div>
    </PublicFrame>
  )
}
