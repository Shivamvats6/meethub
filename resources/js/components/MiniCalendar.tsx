import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

type Props = {
  value?: Date
  onChange?: (d: Date) => void
  /** return true to enable a date (booking page); omit to enable all */
  isEnabled?: (d: Date) => boolean
  initialMonth?: Date
  /** called with the first day of the visible month (on mount and when navigating) */
  onMonthChange?: (firstOfMonth: Date) => void
  /** "YYYY-MM-DD" → number of meetings; days with a count get a dot */
  marks?: Record<string, number>
}

export default function MiniCalendar({ value, onChange, isEnabled, initialMonth, onMonthChange, marks }: Props) {
  const [month, setMonth] = useState(() => {
    const d = initialMonth ?? value ?? new Date()
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })

  useEffect(() => {
    onMonthChange?.(month)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month])

  const first = month.getDay()
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]

  const same = (a: Date, b?: Date) =>
    !!b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
  const today = new Date()

  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1))

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <button onClick={() => shift(-1)} className="rounded-lg p-1.5 hover:bg-slate-100" aria-label="Previous month">
          <ChevronLeft size={18} />
        </button>
        <p className="text-sm font-bold">
          {month.toLocaleString('en-US', { month: 'long', year: 'numeric' })}
        </p>
        <button onClick={() => shift(1)} className="rounded-lg p-1.5 hover:bg-slate-100" aria-label="Next month">
          <ChevronRight size={18} />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-y-1 text-center">
        {DOW.map((d) => (
          <div key={d} className="pb-1 text-[11px] font-semibold text-ink-mute">{d}</div>
        ))}
        {cells.map((n, i) => {
          if (n === null) return <div key={`e${i}`} />
          const date = new Date(month.getFullYear(), month.getMonth(), n)
          const enabled = isEnabled ? isEnabled(date) : true
          const selected = same(date, value)
          const isToday = same(date, today)
          return (
            <button
              key={n}
              disabled={!enabled}
              onClick={() => onChange?.(date)}
              className={`mx-auto grid h-9 w-9 place-items-center rounded-full text-sm font-semibold tabular transition ${
                selected
                  ? 'bg-brand-600 text-white shadow-brand'
                  : enabled && isEnabled
                  ? 'bg-brand-50 text-brand-700 hover:bg-brand-100'
                  : enabled
                  ? 'text-ink hover:bg-slate-100'
                  : 'cursor-not-allowed text-slate-300'
              } ${isToday && !selected ? 'ring-1 ring-brand-400' : ''} ${marks ? 'relative' : ''}`}
            >
              {n}
              {marks && marks[`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(n).padStart(2, '0')}`] > 0 && (
                <span className={`absolute bottom-1 h-1 w-1 rounded-full ${selected ? 'bg-white' : 'bg-brand-600'}`} />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
