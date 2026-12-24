import { useEffect, useLayoutEffect, useState } from 'preact/hooks'
import { isSkill, topicById, type SkillId } from '../content/skills.ts'

export type Route =
  | { name: 'home' } | { name: 'skills' } | { name: 'library' } | { name: 'training' } | { name: 'progress' } | { name: 'settings' }
  | { name: 'skill'; id: SkillId } | { name: 'train'; id: SkillId } | { name: 'test'; id: SkillId }
  | { name: 'topic'; id: string; depth?: 1 | 2 | 3 } | { name: 'piece'; id: string } | { name: 'session' }
  | { name: 'tool'; id: string; arg?: string }
  | { name: 'mic' } | { name: 'placement' }

const PLAIN = ['home', 'skills', 'library', 'training', 'progress', 'settings', 'session', 'mic', 'placement']
/** Gemerkte Ansicht prüfen: Nach einer Aktualisierung kann sie aus einer älteren Fassung stammen */
function clean(r: unknown): Route {
  const x = (r ?? {}) as { name?: string; id?: string; depth?: 1 | 2 | 3 }
  if (x.name === 'path') return { name: 'skills' }
  if (x.name === 'topic' || x.name === 'lesson') return x.id && topicById(x.id) ? { name: 'topic', id: x.id, depth: x.depth } : { name: 'skills' }
  if (x.name === 'skill' || x.name === 'train' || x.name === 'test') return isSkill(x.id) ? ({ name: x.name, id: x.id } as Route) : { name: 'skills' }
  if (x.name === 'piece' || x.name === 'tool') return x.id ? (r as Route) : { name: 'home' }
  return PLAIN.includes(x.name ?? '') ? (r as Route) : { name: 'home' }
}

/**
 * Navigation ohne Änderung der Adresse: iOS fragt sonst in installierten
 * Web-Apps bei jedem Seitenwechsel erneut nach dem Mikrofon.
 */
let route: Route = clean(typeof history !== 'undefined' ? history.state?.route : null)
const subs = new Set<() => void>()
const tell = () => subs.forEach((f) => f())
export function go(r: Route, replace = false) {
  route = r
  history[replace ? 'replaceState' : 'pushState']({ route: r }, '')
  tell()
}
export function back(fallback: Route = { name: 'home' }) {
  if (history.length > 1 && history.state?.route) history.back()
  else go(fallback, true)
}
if (typeof window !== 'undefined') {
  history.replaceState({ route }, '')
  addEventListener('popstate', (e) => { route = clean(e.state?.route); tell() })
}

const useTold = () => {
  const [, f] = useState(0)
  useEffect(() => {
    const g = () => f((n) => n + 1)
    subs.add(g)
    // Kinder richten sich vor ihren Eltern ein: Was sie dabei gemeldet haben, hier nachholen
    g()
    return () => { subs.delete(g) }
  }, [])
}
export function useRoute(): Route {
  useTold()
  return route
}

/** Ansichten, die innerhalb einer Übung auf der lackierten Platte liegen (Notenflug, Testergebnis) */
let plates = 0
export function usePlate() {
  useLayoutEffect(() => {
    plates++
    tell()
    return () => { plates--; tell() }
  }, [])
}
export const onPlate = () => plates > 0
