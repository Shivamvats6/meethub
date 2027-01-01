import { ReactNode, useEffect, useState } from 'react'
import { ArrowLeft, Eye, EyeOff, Loader2, Lock, Mail, MailCheck } from 'lucide-react'

export const fieldCls = 'w-full rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-[15px] outline-none transition placeholder:text-slate-400 focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-100'

export function GoogleG() {
  return (
    <svg width="19" height="19" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z" />
      <path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  )
}

export function GoogleButton({ href, label = 'Continue with Google' }: { href: string; label?: string }) {
  // Full page navigation on purpose: Google's OAuth flow needs a real redirect.
  return <a href={href} className="flex w-full items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-[15px] font-bold text-ink shadow-sm transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"><GoogleG />{label}</a>
}

export function Divider({ children }: { children: ReactNode }) {
  return <div className="my-5 flex items-center gap-3 text-[11px] font-bold uppercase tracking-[.14em] text-slate-400"><span className="h-px flex-1 bg-slate-200" />{children}<span className="h-px flex-1 bg-slate-200" /></div>
}

export function Heading({ icon, title, sub }: { icon?: ReactNode; title: string; sub?: ReactNode }) {
  return (
    <div className="mb-6">
      {icon && <span className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-[0_12px_28px_-10px_rgba(220,38,38,.7)]">{icon}</span>}
      <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-ink">{title}</h1>
      {sub && <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{sub}</p>}
    </div>
  )
}

export function ErrorNote({ text }: { text?: string }) {
  return text ? <p role="alert" className="rounded-2xl bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700">{text}</p> : null
}

export function BackLink({ onClick, children = 'Back to sign in' }: { onClick: () => void; children?: ReactNode }) {
  return <button type="button" onClick={onClick} className="mx-auto mt-5 flex items-center gap-1.5 text-sm font-bold text-ink-soft hover:text-brand-600"><ArrowLeft size={15} />{children}</button>
}

export function PasswordField({ value, onChange, label, autoComplete, placeholder }: { value: string; onChange: (v: string) => void; label: string; autoComplete: string; placeholder?: string }) {
  const [show, setShow] = useState(false)
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-bold">{label}</span>
      <span className="relative block">
        <Lock size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
        <input type={show ? 'text' : 'password'} required value={value} autoComplete={autoComplete} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={`${fieldCls} pl-11 pr-12`} />
        <button type="button" tabIndex={-1} onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:text-ink">{show ? <EyeOff size={17} /> : <Eye size={17} />}</button>
      </span>
    </label>
  )
}

export function EmailField({ value, onChange, autoFocus }: { value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-bold">Email</span>
      <span className="relative block">
        <Mail size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
        <input type="email" required autoComplete="username" autoFocus={autoFocus && !window.matchMedia?.('(pointer: coarse)').matches} value={value} onChange={(e) => onChange(e.target.value)} placeholder="you@company.com" className={`${fieldCls} pl-11`} />
      </span>
    </label>
  )
}

export function PrimaryButton({ busy, children, disabled }: { busy?: boolean; children: ReactNode; disabled?: boolean }) {
  return <button disabled={busy || disabled} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-brand-500 to-brand-700 px-4 py-3.5 text-[15px] font-extrabold text-white shadow-[0_16px_30px_-12px_rgba(220,38,38,.75)] transition hover:-translate-y-0.5 hover:shadow-[0_20px_36px_-12px_rgba(220,38,38,.85)] disabled:translate-y-0 disabled:opacity-60">{busy ? <Loader2 size={18} className="animate-spin" /> : children}</button>
}

/** "Resend code" with a countdown. */
export function Resend({ seconds, onResend }: { seconds: number; onResend: () => Promise<void> }) {
  const [left, setLeft] = useState(seconds)
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (left <= 0) return; const t = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(t) }, [left])
  return left > 0
    ? <p className="text-center text-sm text-ink-mute">Resend code in {left}s</p>
    : <button type="button" disabled={busy} onClick={async () => { setBusy(true); try { await onResend(); setLeft(seconds) } finally { setBusy(false) } }} className="mx-auto block text-sm font-bold text-brand-600 hover:underline">Resend code</button>
}

export function SentTo({ email }: { email: string }) {
  return <span className="mb-4 flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800"><MailCheck size={17} className="shrink-0" /> Code sent to <b className="truncate">{email}</b></span>
}
