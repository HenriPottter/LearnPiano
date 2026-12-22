import { useEffect, useState } from 'preact/hooks'
import type { Mode } from '../state/store.ts'

export type Route =
  | { name: 'home' } | { name: 'path' } | { name: 'library' } | { name: 'training' } | { name: 'progress' } | { name: 'settings' }
  | { name: 'lesson'; id: string; depth?: 1 | 2 | 3 } | { name: 'piece'; id: string } | { name: 'session' }
  | { name: 'tool'; id: string; arg?: string }
  | { name: 'mic' } | { name: 'placement' }

/**
 * Navigation ohne Änderung der Adresse: iOS fragt sonst in installierten
 * Web-Apps bei jedem Seitenwechsel erneut nach dem Mikrofon.
 */
let route: Route = (typeof history !== 'undefined' && (history.state?.route as Route)) || { name: 'home' }
const subs = new Set<() => void>()
export function go(r: Route, replace = false) {
  route = r
  history[replace ? 'replaceState' : 'pushState']({ route: r }, '')
  subs.forEach((f) => f())
}
export function back(fallback: Route = { name: 'home' }) {
  if (history.length > 1 && history.state?.route) history.back()
  else go(fallback, true)
}
if (typeof window !== 'undefined') {
  if (!history.state?.route) history.replaceState({ route }, '')
  addEventListener('popstate', (e) => {
    route = (e.state?.route as Route) ?? { name: 'home' }
    subs.forEach((f) => f())
  })
}
export function useRoute(): Route {
  const [, f] = useState(0)
  useEffect(() => {
    const g = () => f((n) => n + 1)
    subs.add(g)
    return () => { subs.delete(g) }
  }, [])
  return route
}
export type { Mode }
