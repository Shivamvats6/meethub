import { FormEvent, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { CheckCircle2, Loader2 } from 'lucide-react'
import { Answers, Question, QuestionInputs } from '../components/QuestionFields'
import { get, post } from '../lib/api'
import { Shell } from './PublicBooking'

type Form = { name: string; description: string | null; fields: Question[] }

/** Public lead-qualification form: sends the visitor to the right meeting, a page, or a polite "not a fit" message. */
export function RoutingPublic() {
  const { slug } = useParams()
  const nav = useNavigate()
  const [form, setForm] = useState<Form | null>(null)
  const [missing, setMissing] = useState(false)
  const [answers, setAnswers] = useState<Answers>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    get<{ form: Form }>(`/api/public/r/${slug}`).then((r) => setForm(r.form)).catch(() => setMissing(true))
  }, [slug])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const r = await post<{ type: string; path?: string; url?: string; message?: string }>(`/api/public/r/${slug}`, { answers })
      if (r.type === 'event_type' && r.path) nav(r.path)
      else if (r.type === 'redirect' && r.url) window.location.href = r.url
      else setMessage(r.message ?? 'Thanks!')
    } catch (err: any) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (missing) return <Shell><div className="card p-10 text-center font-semibold">This form is not available.</div></Shell>
  if (!form) return <Shell><div className="skeleton h-64" /></Shell>

  if (message !== null) {
    return (
      <Shell>
        <div className="card space-y-3 p-10 text-center">
          <CheckCircle2 size={44} className="mx-auto text-emerald-600" />
          <p className="whitespace-pre-wrap text-lg font-semibold">{message}</p>
        </div>
      </Shell>
    )
  }

  return (
    <Shell>
      <form onSubmit={submit} className="card space-y-5 p-8">
        <div>
          <h1 className="text-2xl font-extrabold">{form.name}</h1>
          {form.description && <p className="mt-1 text-sm text-ink-soft">{form.description}</p>}
        </div>
        <QuestionInputs questions={form.fields} answers={answers} onChange={setAnswers} />
        {error && <p className="rounded-xl bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-700">{error}</p>}
        <button className="btn-primary w-full !py-3" disabled={busy}>{busy ? <Loader2 size={18} className="animate-spin" /> : 'Continue'}</button>
      </form>
    </Shell>
  )
}
