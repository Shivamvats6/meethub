import { createContext, useContext } from 'react'

export type Brand = { name: string; logo_url: string | null; favicon_url: string | null; logo_size: number; pwa_icon_url?: string; pwa_custom?: boolean; google_login?: boolean }

export const defaultBrand: Brand = { name: 'BookMe21.com', logo_url: null, favicon_url: null, logo_size: 36 }

/** Platform name / logo / favicon, shared by the sign-in page, sidebar and Platform settings. */
export const BrandCtx = createContext<{ brand: Brand; setBrand: (b: Brand) => void }>({ brand: defaultBrand, setBrand: () => {} })
export const useBrand = () => useContext(BrandCtx)

export function applyFavicon(url: string | null) {
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.appendChild(link) }
  if (url) link.href = url
}
