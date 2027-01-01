import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CreditCard, Loader2 } from 'lucide-react'
import { get, post } from '../lib/api'
import PlanPicker, { Period, PlanInfo } from '../components/PlanPicker'

type Data = {
  live: boolean; gateway: string | null; is_trial: boolean; valid_until: string | null; days_left: number | null; period: Period | null
  plan: PlanInfo | null; usage: { users: number; event_types: number }; plans: PlanInfo[]
}

const fmt = (d: string | null) => (d ? new Date(d + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '')

export default function Billing() {
  const [d, setD] = useState<Data | null>(null)
  const [busy, setBusy] = useState<number | null>(null)
  const [err, setErr] = useState('')
  const [params] = useSearchParams()
  const paid = params.get('paid') === '1'

  useEffect(() => { get<Data>('/api/billing').then(setD).catch((e) => setErr(e.message)) }, [])

  async function pay(planId: number, period: Period, coupon?: string) {
    setBusy(planId); setErr('')
    try {
      const r = await post<{ url: string }>('/api/billing/checkout', { plan_id: planId, period, coupon })
      window.location.href = r.url
    } catch (e: any) { setErr(e.message); setBusy(null) }
  }

  if (!d) return <div className="grid place-items-center p-10">{err ? <p className="text-sm text-red-600">{err}</p> : <Loader2 className="animate-spin" />}</div>

  const lifetime = d.period === 'lifetime'
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Plan & billing</h1>
        <p className="text-sm text-ink-soft">See your plan and pay online. Your workspace is extended as soon as the payment arrives.</p>
      </div>

      {paid && <p className="rounded-2xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">Thank you! Your payment is being confirmed. This page updates within a minute: refresh if the date below has not changed yet.</p>}
      {err && <p className="rounded-2xl bg-red-50 p-4 text-sm font-semibold text-red-700">{err}</p>}

      <section className="panel grid gap-4 p-5 sm:grid-cols-3 sm:p-6">
        <div><p className="text-xs font-bold uppercase tracking-wide text-ink-mute">Current plan</p>
          <p className="mt-1 text-xl font-extrabold">{d.plan?.name ?? 'No plan'}{d.is_trial && <span className="chip ml-2 bg-amber-100 align-middle text-amber-800">Free trial</span>}</p></div>
        <div><p className="text-xs font-bold uppercase tracking-wide text-ink-mute">{lifetime ? 'Validity' : d.is_trial ? 'Trial ends' : 'Renews / ends on'}</p>
          <p className="mt-1 text-xl font-extrabold">{lifetime ? 'Lifetime' : d.valid_until ? fmt(d.valid_until) : 'No end date'}</p>
          {!lifetime && d.days_left !== null && <p className="text-sm text-ink-soft">{d.days_left >= 0 ? `${d.days_left} day${d.days_left === 1 ? '' : 's'} left` : 'Expired'}</p>}</div>
        <div><p className="text-xs font-bold uppercase tracking-wide text-ink-mute">Usage</p>
          <p className="mt-1 text-sm font-semibold">Team members: {d.usage.users}{d.plan?.max_users ? ` / ${d.plan.max_users}` : ''}</p>
          <p className="text-sm font-semibold">Event types: {d.usage.event_types}{d.plan?.max_event_types ? ` / ${d.plan.max_event_types}` : ''}</p></div>
      </section>

      {!d.live
        ? <p className="rounded-2xl bg-slate-50 p-5 text-center text-sm text-ink-soft"><CreditCard className="mx-auto mb-2" />Online billing is not switched on yet.</p>
        : <PlanPicker plans={d.plans} currentPlanId={d.plan?.id} onPay={pay} busy={busy} couponPath="/api/billing/coupon" />}
    </div>
  )
}
