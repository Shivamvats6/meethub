import { KeyboardEvent, useState } from 'react'
import { Plus, UserPlus, X } from 'lucide-react'

const ok = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)

/** Add extra attendees by email: type or paste, press Enter / comma / space to add. */
export default function GuestsInput({ value, onChange, max = 10, ownEmail }: { value: string[]; onChange: (v: string[]) => void; max?: number; ownEmail?: string }) {
  const [open, setOpen] = useState(value.length > 0)
  const [text, setText] = useState('')
  const [err, setErr] = useState('')

  const add = (raw: string) => {
    const parts = raw.split(/[\s,;]+/).map((p) => p.trim().toLowerCase()).filter(Boolean)
    if (!parts.length) return
    let next = [...value]
    for (const p of parts) {
      if (!ok(p)) { setErr(`"${p}" is not a valid email.`); continue }
      if (ownEmail && p === ownEmail.toLowerCase()) { setErr('That is your own email, so it is already included.'); continue }
      if (next.includes(p)) continue
      if (next.length >= max) { setErr(`You can add up to ${max} guests.`); break }
      next.push(p); setErr('')
    }
    onChange(next)
    setText('')
  }
  const key = (e: KeyboardEvent<HTMLInputElement>) => {
    if (['Enter', ',', ' ', ';'].includes(e.key) && text.trim()) { e.preventDefault(); add(text) }
    else if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1))
  }

  if (!open) {
    return <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 px-3.5 py-1.5 text-sm font-bold text-brand-600 hover:bg-brand-50"><UserPlus size={15} /> Add guests</button>
  }

  return (
    <div>
      <label className="mb-1.5 block text-sm font-semibold">Add guests <span className="font-normal text-ink-mute">(optional, they get the invite by email)</span></label>
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-2 focus-within:border-brand-400 focus-within:ring-2 focus-within:ring-brand-100">
        {value.map((g) => (
          <span key={g} className="inline-flex items-center gap-1 rounded-full bg-brand-50 py-1 pl-3 pr-1.5 text-xs font-semibold text-brand-700">{g}
            <button type="button" onClick={() => onChange(value.filter((x) => x !== g))} aria-label={`Remove ${g}`} className="rounded-full p-0.5 hover:bg-brand-100"><X size={12} /></button>
          </span>
        ))}
        <input
          value={text} onChange={(e) => { setText(e.target.value); setErr('') }} onKeyDown={key} onBlur={() => add(text)} onPaste={(e) => { const t = e.clipboardData.getData('text'); if (/[\s,;]/.test(t.trim())) { e.preventDefault(); add(t) } }}
          type="email" inputMode="email" placeholder={value.length ? 'Add another email' : 'name@company.com'}
          className="min-w-[150px] flex-1 bg-transparent px-2 py-1 text-sm outline-none"
        />
        {text.trim() && <button type="button" onClick={() => add(text)} aria-label="Add" className="grid h-7 w-7 place-items-center rounded-full bg-brand-600 text-white"><Plus size={14} /></button>}
      </div>
      {err && <p className="mt-1 text-xs font-semibold text-brand-700">{err}</p>}
      <p className="mt-1 text-xs text-ink-mute">Guests can see the meeting details but cannot reschedule or cancel it.</p>
    </div>
  )
}
