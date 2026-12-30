/**
 * Notification tones, synthesised live with the Web Audio API (no audio files to download or host).
 * Everything is built from soft sine/triangle voices with gentle attacks and a touch of echo,
 * so the sounds stay calm even when they repeat.
 */
export type Tone = { id: string; name: string; hint: string }

export const TONES: Tone[] = [
  { id: 'meethub', name: 'BookMe21.com Signature', hint: 'Warm rising chime, our own sound' },
  { id: 'dew', name: 'Dew Drops', hint: 'Tiny glassy drops, light and fresh' },
  { id: 'glass', name: 'Glass Harmony', hint: 'Calm, airy and floating' },
  { id: 'marimba', name: 'Soft Marimba', hint: 'Cheerful, gentle wood notes' },
  { id: 'bowl', name: 'Zen Bowl', hint: 'Deep, slow and peaceful' },
  { id: 'sunrise', name: 'Sunrise', hint: 'A gentle morning arpeggio' },
  { id: 'lullaby', name: 'Music Box', hint: 'Sweet lullaby melody' },
  { id: 'bell', name: 'Temple Bell', hint: 'One soft, round bell' },
]

let ctx: AudioContext | null = null
let master: GainNode | null = null
let echoIn: GainNode | null = null

const AC: typeof AudioContext | undefined = typeof window !== 'undefined' ? (window.AudioContext || (window as any).webkitAudioContext) : undefined

/** Browsers only allow sound after a tap/click: call this from any user gesture. */
export function unlockAudio(): boolean {
  if (!AC) return false
  if (!ctx) {
    ctx = new AC()
    master = ctx.createGain()
    master.connect(ctx.destination)
    // soft echo bus
    echoIn = ctx.createGain()
    const delay = ctx.createDelay(1)
    delay.delayTime.value = 0.27
    const fb = ctx.createGain()
    fb.gain.value = 0.32
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 2600
    const wet = ctx.createGain()
    wet.gain.value = 0.42
    echoIn.connect(delay)
    delay.connect(lp)
    lp.connect(fb)
    fb.connect(delay)
    lp.connect(wet)
    wet.connect(master)
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx.state !== 'closed'
}

export const audioReady = () => !!ctx && ctx.state === 'running'

type V = { f: number; t: number; d: number; g?: number; type?: OscillatorType; a?: number; h?: number[]; echo?: boolean }

/** One soft voice: fundamental (+ optional quiet harmonics) with a gentle attack and exponential release. */
function voice(v: V, base: number) {
  if (!ctx || !master || !echoIn) return
  const t0 = base + v.t
  const peak = (v.g ?? 0.5) * 0.5
  const env = ctx.createGain()
  env.gain.setValueAtTime(0.0001, t0)
  env.gain.exponentialRampToValueAtTime(peak, t0 + (v.a ?? 0.012))
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + v.d)
  env.connect(master)
  if (v.echo !== false) env.connect(echoIn)
  const parts: [number, number][] = [[1, 1], ...(v.h ?? []).map((m, i) => [m, 0.35 / (i + 1)] as [number, number])]
  parts.forEach(([mul, amp]) => {
    const o = ctx!.createOscillator()
    o.type = v.type ?? 'sine'
    o.frequency.value = v.f * mul
    const g = ctx!.createGain()
    g.gain.value = amp
    o.connect(g)
    g.connect(env)
    o.start(t0)
    o.stop(t0 + v.d + 0.05)
  })
}

const N = { C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880, B5: 987.77, C6: 1046.5, D6: 1174.66, E6: 1318.51, G6: 1567.98, A6: 1760, C7: 2093 }

const PATTERNS: Record<string, V[]> = {
  meethub: [
    { f: N.G5, t: 0, d: 1.1, h: [2], g: 0.55 },
    { f: N.B5, t: 0.16, d: 1.1, h: [2], g: 0.55 },
    { f: N.D6, t: 0.32, d: 1.2, h: [2], g: 0.55 },
    { f: N.G6, t: 0.5, d: 1.9, h: [2, 3], g: 0.5, a: 0.02 },
  ],
  dew: [
    { f: N.E6, t: 0, d: 0.55, g: 0.5 },
    { f: N.A6, t: 0.17, d: 0.55, g: 0.45 },
    { f: N.G6, t: 0.36, d: 0.55, g: 0.45 },
    { f: N.C7, t: 0.6, d: 0.9, g: 0.38 },
  ],
  glass: [
    { f: N.A5, t: 0, d: 2.2, h: [1.5], g: 0.45, a: 0.12 },
    { f: N.E6, t: 0.28, d: 2.4, h: [1.5], g: 0.4, a: 0.14 },
  ],
  marimba: [
    { f: N.C5, t: 0, d: 0.45, h: [4], g: 0.7, a: 0.004, echo: false },
    { f: N.E5, t: 0.14, d: 0.45, h: [4], g: 0.7, a: 0.004, echo: false },
    { f: N.G5, t: 0.28, d: 0.45, h: [4], g: 0.7, a: 0.004, echo: false },
    { f: N.C6, t: 0.44, d: 0.9, h: [4], g: 0.6, a: 0.004 },
  ],
  bowl: [
    { f: 396, t: 0, d: 4.2, h: [2.76, 5.4], g: 0.6, a: 0.03 },
    { f: 594, t: 0.02, d: 3.2, g: 0.18, a: 0.05 },
  ],
  sunrise: [
    { f: N.C5, t: 0, d: 1.4, h: [2], g: 0.45, a: 0.06 },
    { f: N.E5, t: 0.22, d: 1.4, h: [2], g: 0.45, a: 0.06 },
    { f: N.G5, t: 0.44, d: 1.4, h: [2], g: 0.45, a: 0.06 },
    { f: N.B5, t: 0.66, d: 1.5, h: [2], g: 0.42, a: 0.06 },
    { f: N.D6, t: 0.88, d: 2.2, h: [2], g: 0.4, a: 0.08 },
  ],
  lullaby: [
    { f: N.E5, t: 0, d: 0.7, type: 'triangle', h: [3], g: 0.5, a: 0.006 },
    { f: N.E5, t: 0.24, d: 0.7, type: 'triangle', h: [3], g: 0.4, a: 0.006 },
    { f: N.G5, t: 0.48, d: 0.9, type: 'triangle', h: [3], g: 0.5, a: 0.006 },
    { f: N.E5, t: 0.9, d: 0.7, type: 'triangle', h: [3], g: 0.4, a: 0.006 },
    { f: N.G5, t: 1.14, d: 0.7, type: 'triangle', h: [3], g: 0.45, a: 0.006 },
    { f: N.C6, t: 1.38, d: 1.6, type: 'triangle', h: [3], g: 0.5, a: 0.006 },
  ],
  bell: [
    { f: N.B5, t: 0, d: 2.6, h: [2.0, 3.0, 4.2], g: 0.5, a: 0.006 },
    { f: N.E6, t: 0.5, d: 2.6, h: [2.0, 3.0], g: 0.32, a: 0.006 },
  ],
}

/** Length (seconds) of one play of a tone, used to space the repeats of a reminder ring. */
const LENGTH: Record<string, number> = { meethub: 2.4, dew: 1.5, glass: 2.8, marimba: 1.4, bowl: 4.4, sunrise: 3.1, lullaby: 3.1, bell: 3.2 }

/** Play a tone. `rings` > 1 repeats it (used for meeting reminders). Returns false if the browser still blocks sound. */
export function playTone(id: string, volume = 70, rings = 1): boolean {
  if (!unlockAudio() || !ctx || !master) return false
  if (ctx.state !== 'running') return false
  const pat = PATTERNS[id] ?? PATTERNS.meethub
  master.gain.cancelScheduledValues(ctx.currentTime)
  master.gain.value = Math.max(0, Math.min(1, volume / 100)) ** 1.6
  const gap = (LENGTH[id] ?? 2.4) + 0.5
  for (let r = 0; r < rings; r++) pat.forEach((v) => voice(v, ctx!.currentTime + 0.03 + r * gap))
  return true
}
