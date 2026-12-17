import { useState } from 'react'
import { MapPin, Phone, Video } from 'lucide-react'
import { providers } from '../lib/data'

/**
 * Brand icon for a meeting / calendar provider.
 * Loads /images/providers/<file>.png (128×128 recommended) and falls back to a coloured tile
 * when the file is missing, so the UI never shows a broken image.
 */
export default function ProviderIcon({ provider, size = 28 }: { provider: string; size?: number }) {
  const [broken, setBroken] = useState(false)
  const p = providers[provider]

  if (!p) {
    const Icon = provider === 'phone' ? Phone : provider === 'in_person' ? MapPin : Video
    return (
      <span className="grid shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600" style={{ width: size, height: size }}>
        <Icon size={size * 0.55} />
      </span>
    )
  }

  if (!broken) {
    return (
      <img
        src={`/images/providers/${p.file}.png`}
        alt={p.label}
        title={p.label}
        width={size}
        height={size}
        loading="lazy"
        onError={() => setBroken(true)}
        className="shrink-0 rounded-md object-contain"
        style={{ width: size, height: size }}
      />
    )
  }

  return (
    <span
      className="grid shrink-0 place-items-center rounded-lg font-extrabold text-white"
      style={{ width: size, height: size, background: p.color, fontSize: size * 0.45 }}
      title={p.label}
    >
      {p.label[0]}
    </span>
  )
}
