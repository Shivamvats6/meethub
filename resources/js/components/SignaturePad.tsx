import { ChangeEvent, useEffect, useRef, useState } from 'react'
import { Eraser, Pencil, Upload } from 'lucide-react'

const MAX_CHARS = 250000 // the server accepts up to 280000 characters

/** Turns an uploaded photo/scan of a signature into a small PNG: white paper becomes transparent. */
async function imageToSignaturePng(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('That file is not a readable image.')); i.src = url
    })
    let scale = Math.min(1, 640 / img.width, 220 / img.height)
    for (let attempt = 0; attempt < 6; attempt++) {
      const w = Math.max(40, Math.round(img.width * scale)), h = Math.max(20, Math.round(img.height * scale))
      const c = document.createElement('canvas'); c.width = w; c.height = h
      const ctx = c.getContext('2d')!
      ctx.drawImage(img, 0, 0, w, h)
      const d = ctx.getImageData(0, 0, w, h)
      for (let i = 0; i < d.data.length; i += 4) {
        const lum = 0.299 * d.data[i] + 0.587 * d.data[i + 1] + 0.114 * d.data[i + 2]
        if (lum > 225) d.data[i + 3] = 0 // paper -> transparent
        else if (lum > 170) d.data[i + 3] = Math.round(((225 - lum) / 55) * 255) // soft edge
      }
      ctx.putImageData(d, 0, 0)
      const png = c.toDataURL('image/png')
      if (png.length <= MAX_CHARS) return png
      scale *= 0.7
    }
    throw new Error('This image is too detailed. Use a simple photo or scan of your signature.')
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Signature input: draw on the canvas or upload an image. Calls onChange with a PNG data URL, or null when empty. */
export default function SignaturePad({ onChange }: { onChange: (png: string | null) => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const [empty, setEmpty] = useState(true)
  const [mode, setMode] = useState<'draw' | 'upload'>('draw')
  const [uploaded, setUploaded] = useState<string | null>(null)
  const [err, setErr] = useState('')

  useEffect(() => {
    if (mode !== 'draw') return
    const c = ref.current!
    const ctx = c.getContext('2d')!
    ctx.lineWidth = 2.4
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#0F172A'
  }, [mode])

  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = ref.current!
    const r = c.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height }
  }

  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    drawing.current = true
    const ctx = ref.current!.getContext('2d')!
    const p = pos(e)
    ctx.beginPath()
    ctx.moveTo(p.x, p.y)
    ctx.lineTo(p.x + 0.1, p.y + 0.1)
    ctx.stroke()
  }
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return
    const ctx = ref.current!.getContext('2d')!
    const p = pos(e)
    ctx.lineTo(p.x, p.y)
    ctx.stroke()
  }
  const up = () => {
    if (!drawing.current) return
    drawing.current = false
    setEmpty(false)
    onChange(ref.current!.toDataURL('image/png'))
  }
  const clear = () => {
    const c = ref.current
    if (c) c.getContext('2d')!.clearRect(0, 0, c.width, c.height)
    setEmpty(true)
    setUploaded(null)
    setErr('')
    onChange(null)
  }

  const switchTo = (m: 'draw' | 'upload') => { if (m !== mode) { clear(); setMode(m) } }

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setErr('')
    if (!f.type.startsWith('image/')) { setErr('Please choose an image file (PNG or JPG).'); return }
    try {
      const png = await imageToSignaturePng(f)
      setUploaded(png); onChange(png)
    } catch (ex: any) { setErr(ex.message || 'Could not read that image.') }
  }

  const tab = (m: 'draw' | 'upload', label: string, icon: JSX.Element) => (
    <button type="button" onClick={() => switchTo(m)} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${mode === m ? 'bg-brand-600 text-white shadow-brand' : 'text-ink-soft hover:text-brand-600'}`}>{icon} {label}</button>
  )

  return (
    <div>
      <div className="mb-2 inline-flex gap-1 rounded-xl bg-slate-100 p-1">
        {tab('draw', 'Draw', <Pencil size={13} />)}
        {tab('upload', 'Upload image', <Upload size={13} />)}
      </div>

      {mode === 'draw' ? (
        <div className="relative overflow-hidden rounded-xl border-2 border-dashed border-slate-300 bg-white">
          <canvas
            ref={ref} width={640} height={180} className="block h-36 w-full cursor-crosshair"
            style={{ touchAction: 'none' }}
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up}
          />
          {empty && <span className="pointer-events-none absolute inset-0 grid place-items-center text-sm text-ink-mute">Draw your signature here (optional)</span>}
        </div>
      ) : (
        <label className="grid h-36 cursor-pointer place-items-center overflow-hidden rounded-xl border-2 border-dashed border-slate-300 bg-white text-center hover:border-brand-400">
          <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={pick} />
          {uploaded
            ? <img src={uploaded} alt="Your signature" className="max-h-32 max-w-full object-contain" />
            : <span className="px-4 text-sm text-ink-mute"><Upload className="mx-auto mb-1" size={20} /> Click to upload a photo or scan of your signature<br /><span className="text-xs">PNG or JPG, ideally dark ink on white paper</span></span>}
        </label>
      )}

      {err && <p className="mt-1.5 text-xs font-semibold text-brand-700">{err}</p>}
      <button type="button" onClick={clear} className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-ink-soft hover:text-brand-600"><Eraser size={13} /> {mode === 'draw' ? 'Clear' : 'Remove'}</button>
    </div>
  )
}
