import { withBase } from '../lib/sp'
import LegalFooter from '../components/LegalFooter'
import AuthHero from '../components/AuthHero'
import { FormEvent, useState } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { CalendarCheck, Loader2 } from 'lucide-react'
import { useApp } from '../context/AppContext'

const googleErrors: Record<string, string> = {
  no_account: 'No account exists for that Google email. Ask your admin to add you first.',
  unverified: 'That Google email is not verified.',
  cancelled: 'Google sign-in was cancelled.',
  state: 'Google sign-in expired. Please try again.',
  token: 'Google could not complete sign-in. Please try again.',
  not_enabled: 'Google sign-in is not enabled.',
}

function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z" />
      <path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  )
}

export default function Login() {
  const [params] = useSearchParams()
  const googleError = googleErrors[params.get('google_error') ?? ''] ?? ''
  const { user, login, branding } = useApp()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to="/" replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await login(email, password, remember)
    } catch (err: any) {
      setError(err.message || 'Login failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-full lg:grid-cols-2">
      <AuthHero title={branding.app_name} logoUrl={branding.logo_url} logoSize={branding.logo_size || 36} />
      <div className="grid place-items-center p-4 sm:p-8">
      <div className="w-full max-w-md">
      <div className="card w-full p-8">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          {branding.logo_url ? (
            <img src={branding.logo_url} alt={branding.app_name} style={{ height: Math.round((branding.logo_size || 36) * 1.3) }} className="max-w-[240px] object-contain" />
          ) : (
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-600 text-white shadow-brand">
              <CalendarCheck size={26} />
            </div>
          )}
          <h1 className="text-2xl font-extrabold tracking-tight">Welcome back</h1>
          <p className="text-sm text-ink-soft">Sign in to {branding.app_name}</p>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-semibold">Email</label>
            <input
              type="email" required autoFocus={!window.matchMedia?.('(pointer: coarse)').matches} value={email} onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold">Password</label>
            <input
              type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-ink-soft">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="accent-brand-600" />
            Keep me signed in
          </label>

          {(error || googleError) && <p className="rounded-xl bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-700">{error || googleError}</p>}

          <button className="btn-primary w-full !py-3" disabled={busy}>
            {busy ? <Loader2 size={18} className="animate-spin" /> : 'Sign in'}
          </button>
        </form>

        {branding.google_login && (
          <>
            <div className="my-5 flex items-center gap-3 text-xs font-semibold text-ink-mute">
              <span className="h-px flex-1 bg-slate-200" />or<span className="h-px flex-1 bg-slate-200" />
            </div>
            {/* Full page navigation on purpose: Google's OAuth flow needs a real redirect. */}
            <a href={withBase('/auth/google')} className="btn-ghost w-full !py-3"><GoogleG /> Continue with Google</a>
          </>
        )}
      </div>
      <LegalFooter />
      </div>
      </div>
    </div>
  )
}
