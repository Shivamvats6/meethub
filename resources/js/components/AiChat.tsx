import { FormEvent, useEffect, useRef, useState } from 'react'
import { Bot, Loader2, Send, Sparkles, X } from 'lucide-react'
import { post } from '../lib/api'

type Msg = { role: 'user' | 'assistant'; content: string }
const suggestions = ['What meetings do I have this week?', 'Which invoices are overdue?', 'How many no-shows did we have this month?', 'Summarise my recent leads']

/** Floating read-only assistant. Appears only when the AI add-on is on. */
export default function AiChat() {
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }) }, [msgs, busy, open])

  const ask = async (q: string) => {
    if (!q.trim() || busy) return
    const next: Msg[] = [...msgs, { role: 'user', content: q.trim() }]
    setMsgs(next); setText(''); setBusy(true); setError('')
    try {
      const r = await post<{ reply: string }>('/api/ai/chat', { messages: next.slice(-12) })
      setMsgs([...next, { role: 'assistant', content: r.reply }])
    } catch (e: any) { setError(e.message) } finally { setBusy(false) }
  }

  const submit = (e: FormEvent) => { e.preventDefault(); ask(text) }

  return (
    <>
      {!open && (
        <button onClick={() => setOpen(true)} aria-label="Open AI assistant" className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-40 grid h-14 w-14 md:bottom-5 md:right-5 place-items-center rounded-full bg-brand-600 text-white shadow-brand transition hover:scale-105 hover:bg-brand-700">
          <Sparkles size={24} />
        </button>
      )}
      {open && (
        <div className="fixed inset-x-2 bottom-2 z-[60] flex h-[min(640px,calc(100dvh-16px))] flex-col md:inset-x-auto md:bottom-5 md:right-5 md:h-[min(560px,calc(100vh-40px))] md:w-[380px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center gap-2 bg-brand-600 px-4 py-3 text-white">
            <Bot size={18} /><p className="flex-1 text-sm font-extrabold">AI assistant</p>
            {msgs.length > 0 && <button className="text-xs font-semibold opacity-80 hover:opacity-100" onClick={() => setMsgs([])}>Clear</button>}
            <button onClick={() => setOpen(false)} aria-label="Close"><X size={18} /></button>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4 text-sm">
            {msgs.length === 0 && (
              <div className="space-y-2">
                <p className="text-ink-soft">Ask about your meetings, contacts, invoices or leads. I can read your data but never change it.</p>
                {suggestions.map((s) => <button key={s} onClick={() => ask(s)} className="block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-left font-semibold text-ink hover:border-brand-300">{s}</button>)}
              </div>
            )}
            {msgs.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : ''}`}>
                <p className={`max-w-[88%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 leading-relaxed ${m.role === 'user' ? 'bg-brand-600 text-white' : 'bg-white text-ink shadow-card'}`}>{m.content}</p>
              </div>
            ))}
            {busy && <p className="flex items-center gap-2 text-ink-soft"><Loader2 size={14} className="animate-spin" /> Thinking…</p>}
            {error && <p className="rounded-xl bg-brand-50 p-2.5 text-xs font-semibold text-brand-700">{error}</p>}
            <div ref={end} />
          </div>
          <form onSubmit={submit} className="flex gap-2 border-t border-slate-100 bg-white p-3">
            <input className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-400" placeholder="Ask anything…" maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
            <button className="btn-primary !px-3" disabled={busy || !text.trim()} aria-label="Send"><Send size={16} /></button>
          </form>
        </div>
      )}
    </>
  )
}
