// Turns one brand hex color into the --brand-50..700 CSS variables used by Tailwind.

type RGB = [number, number, number]

const hexToRgb = (hex: string): RGB => {
  const h = hex.replace('#', '')
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}

const mix = (a: RGB, b: RGB, t: number): RGB => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t),
]

export function applyBrandColor(hex: string) {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return
  const base = hexToRgb(hex)
  const white: RGB = [255, 255, 255]
  const black: RGB = [0, 0, 0]

  const scale: Record<string, RGB> = {
    '50': mix(base, white, 0.94),
    '100': mix(base, white, 0.88),
    '200': mix(base, white, 0.74),
    '300': mix(base, white, 0.55),
    '400': mix(base, white, 0.3),
    '500': mix(base, white, 0.12),
    '600': base,
    '700': mix(base, black, 0.15),
  }

  const root = document.documentElement.style
  Object.entries(scale).forEach(([k, v]) => root.setProperty(`--brand-${k}`, v.join(' ')))
}
