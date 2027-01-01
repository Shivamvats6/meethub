import { useId } from 'react'

/** Smooth area chart (no library). values: one point per day. */
export function AreaChart({ values, color = '#dc2626', height = 170, labels }: { values: number[]; color?: string; height?: number; labels?: string[] }) {
  const id = useId().replace(/:/g, '')
  const w = 600, h = height, pad = 8
  const max = Math.max(...values, 1)
  const pts = values.map((v, i) => [pad + (i * (w - pad * 2)) / Math.max(values.length - 1, 1), h - pad - (v / max) * (h - pad * 2 - 6)] as const)
  const line = pts.reduce((d, [x, y], i) => {
    if (i === 0) return `M${x},${y}`
    const [px, py] = pts[i - 1]
    const cx = (px + x) / 2
    return `${d} C${cx},${py} ${cx},${y} ${x},${y}`
  }, '')
  const area = `${line} L${pts[pts.length - 1][0]},${h} L${pts[0][0]},${h} Z`
  const last = pts[pts.length - 1]
  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full" style={{ height }} preserveAspectRatio="none" role="img" aria-label="Trend chart">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".28" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((f) => <line key={f} x1="0" x2={w} y1={h * f} y2={h * f} stroke="#e2e8f0" strokeDasharray="3 5" />)}
        <path d={area} fill={`url(#${id})`} />
        <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        <circle cx={last[0]} cy={last[1]} r="4.5" fill="#fff" stroke={color} strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      </svg>
      {labels && <div className="mt-1 flex justify-between text-[11px] font-semibold text-ink-mute"><span>{labels[0]}</span><span>{labels[labels.length - 1]}</span></div>}
    </div>
  )
}

export function Bars({ values, color = '#d4af37', height = 110 }: { values: number[]; color?: string; height?: number }) {
  const max = Math.max(...values, 1)
  return (
    <div className="flex items-end gap-[3px]" style={{ height }} role="img" aria-label="Bar chart">
      {values.map((v, i) => (
        <span key={i} title={String(v)} className="flex-1 rounded-t-md" style={{ height: `${Math.max(v ? 8 : 3, (v / max) * 100)}%`, background: v ? color : '#e2e8f0', opacity: v ? 0.5 + 0.5 * (v / max) : 1 }} />
      ))}
    </div>
  )
}

export const Delta = ({ now, before }: { now: number; before: number }) => {
  if (!before) return now ? <span className="text-xs font-bold text-emerald-600">new</span> : null
  const p = Math.round(((now - before) / before) * 100)
  return <span className={`text-xs font-extrabold ${p >= 0 ? 'text-emerald-600' : 'text-brand-600'}`}>{p >= 0 ? '▲' : '▼'} {Math.abs(p)}%</span>
}
