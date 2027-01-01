import { FormEvent, useState } from 'react'
import { KeyRound, MailCheck, ShieldCheck } from 'lucide-react'
import { post } from '../../lib/api'
import OtpInput from './OtpInput'
import { AuthCard } from './AuthShell'
import { BackLink, EmailField, ErrorNote, Heading, PasswordField, PrimaryButton, Resend, SentTo } from './AuthParts'

const msg = (e: any) => e?.message || 'Something went wrong. Please try again.'

/** Forgot password: email -> 6-digit code + new password -> done. */
export function ForgotPassword({ onBack, minLen = 8, initialEmail = '' }: { onBack: () => void; minLen?: number; initialEmail?: string }) {
  const [step, setStep] = useState<'email' | 'reset' | 'done'>('email')
  const [email, setEmail] = useState(initialEmail)
  const [code, setCode] = useState('')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [wait, setWait] = useState(45)

  const send = async (e?: FormEvent) => {
    e?.preventDefault(); setBusy(true); setErr('')
    try { const r = await post<{ resend_in?: number }>('/api/password/forgot', { email }); setWait(r.resend_in ?? 45); setStep('reset') }
    catch (x) { setErr(msg(x)) } finally { setBusy(false) }
  }
  const reset = async (e: FormEvent) => {
    e.preventDefault(); setErr('')
    if (code.length !== 6) return setErr('Enter the 6-digit code from your email.')
    if (pw.length < minLen) return setErr(`Use at least ${minLen} characters for the new password.`)
    if (pw !== pw2) return setErr('The two passwords do not match.')
    setBusy(true)
    try { await post('/api/password/reset', { email, code, password: pw, password_confirmation: pw2 }); setStep('done') }
    catch (x) { setErr(msg(x)) } finally { setBusy(false) }
  }

  if (step === 'done') return (
    <AuthCard>
      <Heading icon={<ShieldCheck size={24} />} title="Password updated" sub="You can now sign in with your new password." />
      <button onClick={onBack} className="flex w-full items-center justify-center rounded-2xl bg-gradient-to-b from-brand-500 to-brand-700 px-4 py-3.5 text-[15px] font-extrabold text-white shadow-[0_16px_30px_-12px_rgba(220,38,38,.75)]">Back to sign in</button>
    </AuthCard>
  )

  return (
    <AuthCard>
      {step === 'email' ? (
        <form onSubmit={send} className="space-y-5">
          <Heading icon={<KeyRound size={24} />} title="Forgot your password?" sub="Enter your email and we will send you a 6-digit code to set a new one." />
          <EmailField value={email} onChange={setEmail} autoFocus />
          <ErrorNote text={err} />
          <PrimaryButton busy={busy}>Send code</PrimaryButton>
        </form>
      ) : (
        <form onSubmit={reset} className="space-y-5">
          <Heading icon={<MailCheck size={24} />} title="Check your email" sub="Enter the code and choose a new password." />
          <SentTo email={email} />
          <OtpInput value={code} onChange={setCode} error={!!err && code.length === 6} />
          <PasswordField label="New password" value={pw} onChange={setPw} autoComplete="new-password" placeholder={`At least ${minLen} characters`} />
          <PasswordField label="Confirm new password" value={pw2} onChange={setPw2} autoComplete="new-password" />
          <ErrorNote text={err} />
          <PrimaryButton busy={busy}>Update password</PrimaryButton>
          <Resend key={wait + step} seconds={wait} onResend={async () => { await post('/api/password/forgot', { email }) }} />
        </form>
      )}
      <BackLink onClick={onBack} />
    </AuthCard>
  )
}

/** Passwordless sign-in: email -> 6-digit code -> signed in. */
export function CodeLogin({ onBack, onDone, initialEmail = '' }: { onBack: () => void; onDone: (r: any) => void; initialEmail?: string }) {
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState(initialEmail)
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [wait, setWait] = useState(45)

  const send = async (e?: FormEvent) => {
    e?.preventDefault(); setBusy(true); setErr('')
    try { const r = await post<{ resend_in?: number }>('/api/login/code', { email }); setWait(r.resend_in ?? 45); setStep('code') }
    catch (x) { setErr(msg(x)) } finally { setBusy(false) }
  }
  const verify = async (c = code) => {
    if (c.length !== 6 || busy) return
    setBusy(true); setErr('')
    try { onDone(await post('/api/login/verify', { email, code: c, remember: true })) }
    catch (x) { setErr(msg(x)); setCode(''); setBusy(false) }
  }

  return (
    <AuthCard>
      {step === 'email' ? (
        <form onSubmit={send} className="space-y-5">
          <Heading icon={<MailCheck size={24} />} title="Sign in with an email code" sub="No password needed. We will email you a one-time 6-digit code." />
          <EmailField value={email} onChange={setEmail} autoFocus />
          <ErrorNote text={err} />
          <PrimaryButton busy={busy}>Email me a code</PrimaryButton>
        </form>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); verify() }} className="space-y-5">
          <Heading icon={<ShieldCheck size={24} />} title="Enter your code" sub="It expires in 10 minutes and works only once." />
          <SentTo email={email} />
          <OtpInput value={code} onChange={setCode} onComplete={verify} disabled={busy} error={!!err} />
          <ErrorNote text={err} />
          <PrimaryButton busy={busy} disabled={code.length !== 6}>Verify and sign in</PrimaryButton>
          <Resend key={wait} seconds={wait} onResend={async () => { await post('/api/login/code', { email }) }} />
        </form>
      )}
      <BackLink onClick={onBack} />
    </AuthCard>
  )
}
