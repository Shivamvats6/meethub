import { useCallback, useState } from 'react'

export type ViewMode = 'grid' | 'list'

/** Remembers Grid / List per page on this device. Grid is the default everywhere. */
export function useViewMode(page: string): [ViewMode, (m: ViewMode) => void] {
  const key = `mh_view:${page}`
  const [mode, setMode] = useState<ViewMode>(() => {
    try { return localStorage.getItem(key) === 'list' ? 'list' : 'grid' } catch { return 'grid' }
  })
  const set = useCallback((m: ViewMode) => {
    setMode(m)
    try { localStorage.setItem(key, m) } catch { /* private mode */ }
  }, [key])
  return [mode, set]
}
