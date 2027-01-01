import { ClipboardEvent, KeyboardEvent, useEffect, useRef } from 'react'

/** Six separate boxes; handles typing, backspace, arrows and pasting a whole code. */
export default function OtpInput({ value, onChange, onComplete, disabled, error }: { value: string; onChange: (v: string) => void; onComplete?: (v: string) => void; disabled?: boolean; error?: boolean }) {
  const refs = useRef<(HTMLInputElement | null)[]>([])
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? '')

  useEffect(() => { if (!window.matchMedia?.('(pointer: coarse)').matches) refs.current[0]?.focus() }, [])

  const set = (v: string) => { const c = v.replace(/\D/g, '').slice(0, 6); onChange(c); if (c.length === 6) onComplete?.(c) }

  const key = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      e.preventDefault()
      if (digits[i]) set(value.slice(0, i) + value.slice(i + 1))
      else if (i > 0) { set(value.slice(0, i - 1) + value.slice(i)); refs.current[i - 1]?.focus() }
    } else if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus()
    else if (e.key === 'ArrowRight' && i < 5) refs.current[i + 1]?.focus()
  }
  const type = (i: number, raw: string) => {
    const d = raw.replace(/\D/g, '')
    if (!d) return
    if (d.length > 1) { set(d); refs.current[Math.min(d.length, 5)]?.focus(); return }
    const next = (value.slice(0, i) + d + value.slice(i + 1)).slice(0, 6)
    set(next); refs.current[Math.min(i + 1, 5)]?.focus()
  }
  const paste = (e: ClipboardEvent) => { e.preventDefault(); const d = e.clipboardData.getData('text').replace(/\D/g, ''); if (d) { set(d); refs.current[Math.min(d.length, 5)]?.focus() } }

  return (
    <div className="flex justify-center gap-2 sm:gap-2.5" onPaste={paste}>
      {digits.map((d, i) => (
        <input
          key={i} ref={(el) => { refs.current[i] = el }} value={d} disabled={disabled}
          inputMode="numeric" pattern="[0-9]*" maxLength={6} autoComplete={i === 0 ? 'one-time-code' : 'off'} aria-label={`Digit ${i + 1}`}
          onChange={(e) => type(i, e.target.value)} onKeyDown={(e) => key(i, e)} onFocus={(e) => e.target.select()}
          className={`h-14 w-11 rounded-2xl border bg-slate-50 text-center text-2xl font-extrabold text-ink outline-none transition sm:h-16 sm:w-[52px] ${error ? 'border-red-300 bg-red-50' : d ? 'border-brand-300 bg-white shadow-[0_6px_18px_-10px_rgba(220,38,38,.6)]' : 'border-slate-200'} focus:border-brand-500 focus:bg-white focus:ring-4 focus:ring-brand-100`}
        />
      ))}
    </div>
  )
}
