import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'

export type Question = { id: string; label: string; type: string; required: boolean; options: string[] }

export const questionTypes: [string, string][] = [
  ['text', 'Short text'], ['textarea', 'Long text'], ['email', 'Email'], ['phone', 'Phone'], ['number', 'Number'],
  ['select', 'Dropdown'], ['radio', 'Single choice'], ['checkbox', 'Multiple choice'],
]
const choice = ['select', 'radio', 'checkbox']
const input =
  'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100'

export const newQuestion = (): Question => ({ id: 'q_' + Math.random().toString(16).slice(2, 10), label: '', type: 'text', required: false, options: [] })

/** Form builder used for booking questions and routing-form fields. */
export function QuestionsEditor({ value, onChange }: { value: Question[]; onChange: (q: Question[]) => void }) {
  const set = (i: number, patch: Partial<Question>) => onChange(value.map((q, k) => (k === i ? { ...q, ...patch } : q)))
  const move = (i: number, d: number) => {
    const j = i + d
    if (j < 0 || j >= value.length) return
    const next = [...value]
    ;[next[i], next[j]] = [next[j], next[i]]
    onChange(next)
  }

  return (
    <div className="space-y-3">
      {value.map((q, i) => (
        <div key={q.id} className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex gap-2">
            <input className={input} placeholder="Question" value={q.label} onChange={(e) => set(i, { label: e.target.value })} />
            <select className={`${input} !w-40`} value={q.type} onChange={(e) => set(i, { type: e.target.value })}>
              {questionTypes.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          {choice.includes(q.type) && (
            <textarea className={input} rows={3} placeholder={'One option per line\nOption A\nOption B'} value={q.options.join('\n')}
              onChange={(e) => set(i, { options: e.target.value.split('\n') })} />
          )}
          <div className="flex items-center justify-between">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
              <input type="checkbox" className="accent-brand-600" checked={q.required} onChange={(e) => set(i, { required: e.target.checked })} /> Required
            </label>
            <div className="flex gap-1">
              <button type="button" className="rounded-lg p-1.5 hover:bg-white" onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp size={15} /></button>
              <button type="button" className="rounded-lg p-1.5 hover:bg-white" onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown size={15} /></button>
              <button type="button" className="rounded-lg p-1.5 hover:bg-brand-50 hover:text-brand-700" onClick={() => onChange(value.filter((_, k) => k !== i))} aria-label="Remove"><Trash2 size={15} /></button>
            </div>
          </div>
        </div>
      ))}
      <button type="button" className="btn-ghost" onClick={() => onChange([...value, newQuestion()])}><Plus size={15} /> Add question</button>
    </div>
  )
}

export type Answers = Record<string, string | string[]>

/** Renders the inputs for a list of questions (public booking form and public routing form). */
export function QuestionInputs({ questions, answers, onChange }: { questions: Question[]; answers: Answers; onChange: (a: Answers) => void }) {
  const set = (id: string, v: string | string[]) => onChange({ ...answers, [id]: v })

  return (
    <>
      {questions.map((q) => {
        const v = answers[q.id]
        const lbl = <label className="mb-1.5 block text-sm font-semibold">{q.label}{q.required ? <span className="text-brand-600"> *</span> : ''}</label>
        const str = typeof v === 'string' ? v : ''
        return (
          <div key={q.id}>
            {lbl}
            {q.type === 'textarea' && <textarea className={input} rows={3} required={q.required} value={str} onChange={(e) => set(q.id, e.target.value)} />}
            {['text', 'email', 'phone', 'number'].includes(q.type) && (
              <input className={input} required={q.required} type={q.type === 'email' ? 'email' : q.type === 'number' ? 'number' : q.type === 'phone' ? 'tel' : 'text'}
                value={str} onChange={(e) => set(q.id, e.target.value)} />
            )}
            {q.type === 'select' && (
              <select className={input} required={q.required} value={str} onChange={(e) => set(q.id, e.target.value)}>
                <option value="">Select...</option>
                {q.options.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            )}
            {q.type === 'radio' && (
              <div className="space-y-1.5">
                {q.options.map((o) => (
                  <label key={o} className="flex cursor-pointer items-center gap-2 text-sm">
                    <input type="radio" className="accent-brand-600" name={q.id} required={q.required} checked={str === o} onChange={() => set(q.id, o)} /> {o}
                  </label>
                ))}
              </div>
            )}
            {q.type === 'checkbox' && (
              <div className="space-y-1.5">
                {q.options.map((o) => {
                  const arr = Array.isArray(v) ? v : []
                  return (
                    <label key={o} className="flex cursor-pointer items-center gap-2 text-sm">
                      <input type="checkbox" className="accent-brand-600" checked={arr.includes(o)}
                        onChange={(e) => set(q.id, e.target.checked ? [...arr, o] : arr.filter((x) => x !== o))} /> {o}
                    </label>
                  )
                })}
              </div>
            )}
          </div>
        )
      })}
    </>
  )
}
