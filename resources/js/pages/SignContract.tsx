import { FormEvent, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { CheckCircle2, Download, Loader2, PenLine, ShieldCheck, XCircle } from 'lucide-react'
import { BrandMark } from './InvoiceView'
import { useApp } from '../context/AppContext'
import ContractText from '../components/ContractText'
import PublicFrame from '../components/PublicFrame'
import SignaturePad from '../components/SignaturePad'
import { get, post } from '../lib/api'

type C = {
  number: string; title: string; body: string; status: string; signer_name: string; signed_at: string | null
  signature_name: string | null; signature_image: string | null; content_hash: string | null; declined_at: string | null
}
type Biz = { business_name: string; business_address?: string | null; business_email?: string | null; business_phone?: string | null; business_tax_id?: string | null; logo_url?: string | null }

const input = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100'

/** Public page /c/:token where the client reads, signs or declines a contract. */
export function SignContract() {
  const { token } = useParams()
  const { branding } = useApp()
  const [c, setC] = useState<C | null>(null)
  const [biz, setBiz] = useState<Biz | null>(null)
  const [error, setError] = useState('')
  const [name, setName] = useState('')
  const [agree, setAgree] = useState(false)
  const [png, setPng] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [declining, setDeclining] = useState(false)
  const [reason, setReason] = useState('')

  const load = () =>
    get<{ contract: C; business: Biz }>(`/api/public/c/${token}`)
      .then((r) => { setC(r.contract); setBiz(r.business); setName((n) => n || r.contract.signer_name) })
      .catch((e) => setError(e.message || 'Contract not found.'))

  useEffect(() => { load() }, [token])

  const sign = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      await post(`/api/public/c/${token}/sign`, { full_name: name, agree, signature_image: png })
      await load()
    } catch (err: any) { setError(err.message) } finally { setBusy(false) }
  }

  const decline = async () => {
    setBusy(true); setError('')
    try { await post(`/api/public/c/${token}/decline`, { reason }); await load() } catch (err: any) { setError(err.message) } finally { setBusy(false) }
  }

  if (!c) {
    return <PublicFrame>{error ? <div className="card p-8 text-center text-ink-soft">{error}</div> : <div className="grid place-items-center p-16 text-brand-600"><Loader2 className="animate-spin" /></div>}</PublicFrame>
  }

  const open = c.status === 'sent' || c.status === 'viewed'

  return (
    <PublicFrame hideBrand>
      <div className="overflow-hidden rounded-3xl bg-white shadow-card ring-1 ring-slate-100 print:rounded-none print:shadow-none print:ring-0">
        <div className="h-2 bg-gradient-to-r from-brand-700 via-brand-500 to-brand-300" />
        <div className="p-6 sm:p-12">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="max-w-sm">
            <BrandMark name={biz?.business_name ?? ''} logo={biz?.logo_url || branding.logo_url} />
            <div className="mt-3 space-y-0.5 text-sm text-ink-soft">
              {biz?.business_address && <p className="whitespace-pre-line">{biz.business_address}</p>}
              {biz?.business_email && <p>{biz.business_email}</p>}
              {biz?.business_phone && <p>{biz.business_phone}</p>}
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-ink-mute">Agreement</p>
            <p className="mt-1 text-sm font-bold tabular text-ink-soft">{c.number}</p>
            <button onClick={() => window.print()} className="btn-ghost mt-3 print:hidden"><Download size={16} /> Download PDF</button>
          </div>
        </div>

        <div className="mt-8 border-y border-slate-100 py-6">
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">{c.title}</h1>
          <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div className="rounded-2xl bg-slate-50 px-4 py-3"><p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink-mute">Between</p><p className="mt-0.5 font-bold">{biz?.business_name}</p></div>
            <div className="rounded-2xl bg-slate-50 px-4 py-3"><p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink-mute">And</p><p className="mt-0.5 font-bold">{c.signer_name}</p></div>
          </div>
        </div>

        <div className="mt-6">
          <ContractText body={c.body} />
        </div>

        {c.status !== 'signed' && c.status !== 'declined' && (
          <div className="mt-10 grid gap-6 border-t border-slate-100 pt-6 text-sm sm:grid-cols-2">
            <div><div className="h-16 border-b border-slate-300" /><p className="mt-1 font-bold">{biz?.business_name}</p><p className="text-xs text-ink-mute">For the business</p></div>
            <div><div className="h-16 border-b border-dashed border-brand-300" /><p className="mt-1 font-bold">{c.signer_name}</p><p className="text-xs text-ink-mute">Signature of the client</p></div>
          </div>
        )}

        {c.status === 'signed' && (
          <div className="mt-8 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
            <p className="flex items-center gap-2 font-bold text-emerald-800"><CheckCircle2 size={18} /> Signed</p>
            {c.signature_image && <img src={c.signature_image} alt="Signature" className="my-3 h-20 object-contain" />}
            <p className="text-lg font-semibold" style={{ fontFamily: 'cursive' }}>{c.signature_name}</p>
            <p className="text-xs text-emerald-800">{c.signed_at && new Date(c.signed_at).toLocaleString()} · fingerprint {c.content_hash?.slice(0, 16)}…</p>
          </div>
        )}

        {c.status === 'declined' && <p className="mt-8 flex items-center gap-2 rounded-2xl bg-slate-100 p-4 font-semibold text-slate-700"><XCircle size={18} /> This contract was declined.</p>}
        {c.status === 'expired' && <p className="mt-8 rounded-2xl bg-amber-50 p-4 font-semibold text-amber-800">This link has expired. Please ask {biz?.business_name} for a new one.</p>}

        {open && (
          <form onSubmit={sign} className="mt-8 space-y-4 rounded-3xl bg-slate-50 p-5 ring-1 ring-slate-100 sm:p-6 print:hidden">
            <h2 className="flex items-center gap-2 text-lg font-extrabold"><PenLine size={18} className="text-brand-600" /> Sign this contract</h2>
            <p className="flex items-center gap-1.5 text-xs text-ink-soft"><ShieldCheck size={14} className="text-emerald-600" /> Your signature is legally recorded with the time and a tamper-proof fingerprint.</p>
            {error && <p className="rounded-xl bg-brand-50 p-3 text-sm text-brand-700">{error}</p>}
            <label className="block text-sm font-semibold">Type your full legal name
              <input required className={`${input} mt-1`} value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            {name && <p className="text-2xl" style={{ fontFamily: 'cursive' }}>{name}</p>}
            <SignaturePad onChange={setPng} />
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1 accent-brand-600" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              I have read this contract and agree to sign it electronically. I understand my typed name{png ? ' and drawn signature' : ''}, the time and my IP address are recorded as my signature.
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <button className="btn-primary" disabled={busy || !agree || name.trim().length < 2}>{busy ? 'Signing…' : 'Sign contract'}</button>
              <button type="button" className="text-sm font-semibold text-ink-soft hover:text-brand-600" onClick={() => setDeclining(true)}>Decline</button>
            </div>
            {declining && (
              <div className="space-y-2 rounded-xl bg-slate-50 p-4">
                <textarea className={input} rows={2} placeholder="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} />
                <div className="flex gap-2"><button type="button" className="btn-ghost" onClick={decline} disabled={busy}>Confirm decline</button><button type="button" className="text-sm font-semibold" onClick={() => setDeclining(false)}>Cancel</button></div>
              </div>
            )}
          </form>
        )}
        </div>
      </div>
    </PublicFrame>
  )
}
