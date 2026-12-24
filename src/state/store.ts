import { useEffect, useRef, useState } from 'preact/hooks'
import { readState } from './migrate.ts'
import { initialState, type AppState, type Settings } from './model.ts'

export * from './model.ts'
export { readState } from './migrate.ts'

const KEY = 'learnpiano-v2'
/** Stand der App mit festen Lektionen. Bleibt als Sicherung liegen, bis alles gelöscht wird. */
const OLD_KEY = 'learnpiano-v1'

function read(): AppState {
  if (typeof localStorage === 'undefined') return initialState()
  for (const k of [KEY, OLD_KEY]) {
    try {
      const s = localStorage.getItem(k)
      if (s) return readState(JSON.parse(s))
    } catch { /* unlesbar: nächste Quelle versuchen */ }
  }
  return initialState()
}

let state = read()
const subs = new Set<() => void>()
let saveTimer: ReturnType<typeof setTimeout> | undefined
export let saveFailed = false

function save() {
  clearTimeout(saveTimer)
  saveTimer = undefined
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
    saveFailed = false
  } catch { saveFailed = true }
}

export const store = {
  get: () => state,
  set(fn: (s: AppState) => AppState) {
    const next = fn(state)
    if (next === state) return
    state = next
    subs.forEach((f) => f())
    if (typeof localStorage !== 'undefined') saveTimer ??= setTimeout(save, 250)
  },
  subscribe(f: () => void) {
    subs.add(f)
    return () => { subs.delete(f) }
  },
  replace(s: AppState) {
    state = s
    save()
    subs.forEach((f) => f())
  },
  /** Alles löschen, auch die Sicherung des alten Stands */
  reset() {
    try { localStorage.removeItem(OLD_KEY) } catch { /* ohne Speicher gibt es nichts zu löschen */ }
    store.replace(initialState())
  },
}

if (typeof window !== 'undefined') {
  // Ein umgerechneter Stand soll sofort im neuen Format liegen
  if (state.converted) save()
  addEventListener('pagehide', () => saveTimer && save())
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && saveTimer && save())
}

export function useStore<T>(sel: (s: AppState) => T): T {
  const [, force] = useState(0)
  const ref = useRef({ sel, v: undefined as T })
  const v = sel(state)
  ref.current = { sel, v }
  useEffect(() => store.subscribe(() => { if (!Object.is(ref.current.sel(state), ref.current.v)) force((n) => n + 1) }), [])
  return v
}

export function setSettings(p: Partial<Settings>) {
  store.set((s) => ({ ...s, settings: { ...s.settings, ...p } }))
}
