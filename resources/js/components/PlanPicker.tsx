import { useEffect, useMemo, useState } from 'react'
import { Check, Loader2, Ticket, X } from 'lucide-react'
import { post } from '../lib/api'

export type PlanInfo = {
  id: number; name: string; slug: string; description: string | null; currency: string
  prices: { monthly: number | null; yearly: number | null; lifetime: number | null }
  max_users: number | null; max_event_types: number | null; features: string[]; is_popular: boolean
}
export type Period = 'monthly' | 'yearly' | 'lifetime'

const LABEL: Record<Period, string> = { monthly: 'Monthly', yearly: 'Yearly', lifetime: 'One-time' }
const UNIT: Record<Period, string> = { monthly: '/month', yearly: '/year', lifetime: ' once' }

export const fmtMoney = (n: number, c: string) => {
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: c, maximumFractionDigits: n % 1 ? 2 : 0 }).format(n) } catch { return `${c} ${n}` }
}

/** Plan cards with a Monthly / Yearly / One-time switch. Used by the Billing page and the "subscription expired" screen. */
type Quote = { valid: boolean; final?: number; discount?: number; message?: string }

export default function PlanPicker({ plans, currentPlanId, onPay, busy, couponPath }: { plans: PlanInfo[]; currentPlanId?: number | null; onPay: (planId: number, period: Period, coupon?: string) => void; busy: number | null; couponPath?: string }) {
  const periods = useMemo(() => (['monthly', 'yearly', 'lifetime'] as Period[]).filter((p) => plans.some((pl) => pl.prices[p])), [plans])
  const [period, setPeriod] = useState<Period>(periods[0] ?? 'monthly')
  const active = periods.includes(period) ? period : periods[0]
  const [code, setCode] = useState('')
  const [applied, setApplied] = useState('')
  const [quotes, setQuotes] = useState<Record<number, Quote>>({})
  const [checking, setChecking] = useState(false)

  // price every plan with the applied coupon (again whenever the period changes)
  useEffect(() => {
    if (!applied || !couponPath || !active) { setQuotes({}); return }
    let live = true
    setChecking(true)
    Promise.all(plans.filter((p) => p.prices[active]).map((p) => post<Quote>(couponPath, { plan_id: p.id, period: active, coupon: applied }).then((q) => [p.id, q] as const).catch(() => [p.id, { valid: false, message: 'Could not check the coupon.' }] as const)))
      .then((r) => { if (live) setQuotes(Object.fromEntries(r)) }).finally(() => live && setChecking(false))
    return () => { live = false }
  }, [applied, active, plans, couponPath])

  const anyValid = Object.values(quotes).some((q) => q.valid)
  const problem = applied && !checking && Object.keys(quotes).length > 0 && !anyValid ? Object.values(quotes)[0]?.message : ''

  if (!plans.length) return <p className="rounded-2xl bg-slate-50 p-5 text-center text-sm text-ink-soft">No plans are on sale yet.</p>

  return (
    <div className="space-y-5">
      {couponPath && (
        <div className="mx-auto w-full max-w-md">
          <form onSubmit={(e) => { e.preventDefault(); setApplied(code.trim().toUpperCase()) }} className="flex items-center gap-2 rounded-2xl border border-dashed border-[#d4af37] bg-[#fffbeb] p-1.5 pl-3.5">
            <Ticket size={17} className="shrink-0 text-[#a8871f]" />
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Have a coupon code?" aria-label="Coupon code" className="min-w-0 flex-1 bg-transparent font-mono text-sm font-bold uppercase tracking-wider outline-none placeholder:font-sans placeholder:font-medium placeholder:normal-case placeholder:tracking-normal" />
            {applied ? <button type="button" onClick={() => { setApplied(''); setCode('') }} className="rounded-xl p-2 text-ink-soft hover:bg-white" aria-label="Remove coupon"><X size={16} /></button>
              : <button disabled={!code.trim()} className="rounded-xl bg-ink px-4 py-2 text-sm font-bold text-white disabled:opacity-40">Apply</button>}
          </form>
          {checking && <p className="mt-2 text-center text-xs text-ink-soft">Checking coupon…</p>}
          {problem && <p className="mt-2 text-center text-sm font-semibold text-brand-700">{problem}</p>}
          {anyValid && <p className="mt-2 text-center text-sm font-bold text-emerald-700">Coupon {applied} applied</p>}
        </div>
      )}
      {periods.length > 1 && (
        <div className="mx-auto flex w-fit rounded-full bg-slate-100 p-1">
          {periods.map((p) => (
            <button key={p} type="button" onClick={() => setPeriod(p)} className={`rounded-full px-4 py-1.5 text-sm font-bold transition ${active === p ? 'bg-white text-brand-700 shadow-card' : 'text-ink-soft'}`}>{LABEL[p]}</button>
          ))}
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {plans.map((pl) => {
          const price = active ? pl.prices[active] : null
          const current = currentPlanId === pl.id
          const q = quotes[pl.id]
          const disc = q?.valid ? q : null
          return (
            <div key={pl.id} className={`relative flex flex-col rounded-3xl border bg-white p-5 shadow-card ${pl.is_popular ? 'border-brand-400 ring-2 ring-brand-200' : 'border-slate-200'}`}>
              {pl.is_popular && <span className="absolute -top-3 left-5 rounded-full bg-brand-600 px-3 py-0.5 text-xs font-extrabold text-white">Most popular</span>}
              <h3 className="text-lg font-extrabold">{pl.name}</h3>
              {pl.description && <p className="mt-1 text-sm text-ink-soft">{pl.description}</p>}
              <p className="mt-4 text-3xl font-extrabold tracking-tight">
                {price ? <>{disc && <span className="mr-2 text-lg font-bold text-ink-mute line-through">{fmtMoney(price, pl.currency)}</span>}{fmtMoney(disc ? disc.final! : price, pl.currency)}<span className="text-sm font-bold text-ink-mute">{active ? UNIT[active] : ''}</span></> : <span className="text-base font-bold text-ink-mute">Not offered</span>}
              </p>
              <ul className="mt-4 flex-1 space-y-2 text-sm">
                <li className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-emerald-600" />{pl.max_users ? `Up to ${pl.max_users} team members` : 'Unlimited team members'}</li>
                <li className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-emerald-600" />{pl.max_event_types ? `Up to ${pl.max_event_types} event types` : 'Unlimited event types'}</li>
                {pl.features.map((f) => <li key={f} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-emerald-600" />{f}</li>)}
              </ul>
              <button type="button" disabled={!price || busy !== null} onClick={() => active && onPay(pl.id, active, disc ? applied : undefined)} className="btn-primary mt-5 w-full justify-center">
                {busy === pl.id ? <Loader2 size={16} className="animate-spin" /> : null}
                {disc && disc.final === 0 ? 'Activate free' : current && active !== 'lifetime' ? 'Renew / extend' : current ? 'Buy again' : 'Choose plan'}
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
