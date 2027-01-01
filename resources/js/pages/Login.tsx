import { FormEvent, useState } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { withBase } from '../lib/sp'
import LegalFooter from '../components/LegalFooter'
import AuthShell, { AuthCard } from '../components/auth/AuthShell'
import { CodeLogin, ForgotPassword } from '../components/auth/AuthFlows'
import { Divider, EmailField, ErrorNote, GoogleButton, Heading, PasswordField, PrimaryButton } from '../components/auth/AuthParts'

const googleErrors: Record<string, string> = {
  no_account: 'No account exists for that Google email. Ask your admin to add you first.',
  unverified: 'That Google email is not verified.',
  cancelled: 'Google sign-in was cancelled.',
  state: 'Google sign-in expired. Please try again.',
  token: 'Google could not complete sign-in. Please try again.',
  not_enabled: 'Google sign-in is not enabled.',
}

export default function Login() {
  const [params] = useSearchParams()
  const googleError = googleErrors[params.get('google_error') ?? ''] ?? ''
  const { user, login, branding } = useApp()
  const [mode, setMode] = useState<'password' | 'forgot' | 'code'>('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to="/" replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setError('')
    try { await login(email, password, remember) } catch (err: any) { setError(err.message || 'Login failed') } finally { setBusy(false) }
  }

  return (
    <AuthShell title={branding.app_name} logoUrl={branding.logo_url} logoSize={branding.logo_size || 36}>
      {mode === 'forgot' && <ForgotPassword initialEmail={email} onBack={() => setMode('password')} />}
      {mode === 'code' && <CodeLogin initialEmail={email} onBack={() => setMode('password')} onDone={() => window.location.assign(withBase('/'))} />}
      {mode === 'password' && (
        <AuthCard>
          <Heading title="Welcome back" sub={`Sign in to ${branding.app_name}`} />
          {branding.google_login && (<><GoogleButton href={withBase('/auth/google')} /><Divider>or with email</Divider></>)}
          <form onSubmit={submit} className="space-y-4">
            <EmailField value={email} onChange={setEmail} autoFocus />
            <PasswordField label="Password" value={password} onChange={setPassword} autoComplete="current-password" />
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-sm text-ink-soft"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="accent-brand-600" />Keep me signed in</label>
              <button type="button" onClick={() => setMode('forgot')} className="text-sm font-bold text-brand-600 hover:underline">Forgot password?</button>
            </div>
            <ErrorNote text={error || googleError} />
            <PrimaryButton busy={busy}>Sign in</PrimaryButton>
          </form>
          <button type="button" onClick={() => setMode('code')} className="mx-auto mt-5 block text-sm font-bold text-ink-soft hover:text-brand-600">Email me a sign-in code instead</button>
          <p className="mt-4 text-center text-sm text-ink-soft">New here? <a href="/signup" className="font-bold text-brand-600 hover:underline">Create your free account</a></p>
          <p className="mt-4 text-center text-xs leading-relaxed text-ink-mute">By signing in you agree to our <a href="/terms-and-conditions" target="_blank" rel="noreferrer" className="font-bold underline">Terms</a> and <a href="/privacy-policy" target="_blank" rel="noreferrer" className="font-bold underline">Privacy Policy</a>, including how Google data is used.</p>
        </AuthCard>
      )}
      <LegalFooter platform />
    </AuthShell>
  )
}
