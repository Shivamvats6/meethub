import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react'
import { ApiError, get, post } from '../lib/api'
import { applyBrandColor } from '../lib/theme'

export type User = {
  id: number
  name: string
  slug: string
  email: string
  role: 'admin' | 'member'
  timezone: string
  job_title: string | null
}

export type Branding = { app_name: string; primary_color: string; logo_url: string | null; logo_size?: number; icon_size?: number; favicon_url?: string | null; google_login?: boolean; inactive?: 'suspended' | 'expired' | null; inactive_message?: string | null; billing_live?: boolean; trial_days_left?: number | null }

type Ctx = {
  user: User | null
  loading: boolean
  impersonating: boolean
  branding: Branding
  login: (email: string, password: string, remember: boolean) => Promise<void>
  logout: () => Promise<void>
  setBranding: (b: Branding) => void
}

const defaultBranding: Branding = { app_name: 'BookMe21.com', primary_color: '#DC2626', logo_url: null, logo_size: 36, icon_size: 32, favicon_url: null }
const AppContext = createContext<Ctx>(null as unknown as Ctx)
export const useApp = () => useContext(AppContext)

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [impersonating, setImpersonating] = useState(false)
  const [branding, setBrandingState] = useState<Branding>(defaultBranding)

  const setBranding = useCallback((b: Branding) => {
    setBrandingState(b)
    applyBrandColor(b.primary_color)
    document.title = b.app_name
  }, [])

  useEffect(() => {
    ;(async () => {
      try {
        setBranding(await get<Branding>('/api/branding'))
      } catch {
        /* keep defaults */
      }
      try {
        const r = await get<{ user: User; impersonating?: boolean }>('/api/me')
        setUser(r.user)
        setImpersonating(!!r.impersonating)
      } catch (e) {
        if (!(e instanceof ApiError) || e.status !== 401) console.error(e)
        setUser(null)
      } finally {
        setLoading(false)
      }
    })()
  }, [setBranding])

  const login = async (email: string, password: string, remember: boolean) => {
    const r = await post<{ user: User }>('/api/login', { email, password, remember })
    setUser(r.user)
  }

  const logout = async () => {
    try {
      await post('/api/logout')
    } finally {
      setUser(null)
    }
  }

  return (
    <AppContext.Provider value={{ user, loading, impersonating, branding, login, logout, setBranding }}>
      {children}
    </AppContext.Provider>
  )
}
