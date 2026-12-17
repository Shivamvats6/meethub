import { FormEvent, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { CheckCircle2, Loader2, Printer, ShieldCheck, XCircle } from 'lucide-react'
import ContractText from '../components/ContractText'
import PublicFrame from '../components/PublicFrame'
import SignaturePad from '../components/SignaturePad'
import { get, post } from '../lib/api'

type C = {
  number: string; title: string; body: string; status: string; signer_name: string; signed_at: string | null
  signature_name: string | null; signature_image: string | null; content_hash: string | null; declined_at: string | null
}
type Biz = { business_name: string }

const input = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100'

/** Public page /c/:token where the client reads, signs or declines a contract. */
export function SignContract() {
  const { token } = useParams()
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
    <PublicFrame>
      <div className="card p-6 sm:p-10 print:border-0 print:shadow-none">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-ink-mute">{biz?.business_name} · {c.number}</p>
            <h1 className="text-2xl font-extrabold">{c.title}</h1>
          </div>
          <button onClick={() => window.print()} className="btn-ghost print:hidden"><Printer size={16} /> Print / Save PDF</button>
        </div>

        <ContractText body={c.body} />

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
          <form onSubmit={sign} className="mt-8 space-y-4 border-t border-slate-100 pt-6 print:hidden">
            <h2 className="flex items-center gap-2 text-lg font-extrabold"><ShieldCheck size={18} className="text-brand-600" /> Sign this contract</h2>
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
    </PublicFrame>
  )
}
