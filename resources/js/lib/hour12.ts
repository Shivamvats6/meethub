import { useSyncExternalStore } from 'react'

/** 12h (am/pm) vs 24h clock for the public booking pages. Remembered per browser; changing it re-renders every subscriber. */
const KEY = 'bm_clock24'
let h12 = true
try { h12 = localStorage.getItem(KEY) !== '1' } catch { /* storage blocked */ }
const subs = new Set<() => void>()

export const getHour12 = () => h12
export function setHour12(v: boolean) {
  h12 = v
  try { localStorage.setItem(KEY, v ? '0' : '1') } catch { /* ignore */ }
  subs.forEach((f) => f())
}
export const useHour12 = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => h12, () => true)
