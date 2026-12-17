import { Construction } from 'lucide-react'

export default function Placeholder({ title }: { title: string }) {
  return (
    <div className="card flex flex-col items-center justify-center gap-3 p-16 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600">
        <Construction size={26} />
      </div>
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="max-w-sm text-sm text-ink-soft">This module is coming in an upcoming phase.</p>
    </div>
  )
}
