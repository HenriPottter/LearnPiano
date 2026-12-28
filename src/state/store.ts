import { useEffect, useRef, useState } from 'preact/hooks'
import { readState } from './migrate.ts'
import { initialState, type AppState, type Settings, type TrumpetState } from './model.ts'

export * from './model.ts'
export { readState } from './migrate.ts'

const KEY = 'learnpiano-v3'
/** Stände vor der Trompete und aus der Zeit der festen Lektionen. Sie bleiben als Sicherung liegen, bis alles gelöscht wird. */
const OLD_KEYS = ['learnpiano-v2', 'learnpiano-v1']
/** Text eines Stands, der sich nicht lesen ließ. Ohne diese Kopie überschriebe ihn der nächste Speichervorgang. */
const BROKEN_KEY = 'learnpiano-unlesbar'

/** Der Stand kommt aus einem älteren Eintrag und soll sofort im neuen liegen */
let moved = false
function read(): AppState {
  if (typeof localStorage === 'undefined') return initialState()
  for (const k of [KEY, ...OLD_KEYS]) {
    let text: string | null = null
    try {
      text = localStorage.getItem(k)
      if (!text) continue
      const s = readState(JSON.parse(text))
      moved = k !== KEY
      return s
    } catch {
      // Unlesbar: aufheben und die nächste Quelle versuchen
      try { if (text && k === KEY) localStorage.setItem(BROKEN_KEY, text) } catch { /* kein Platz */ }
    }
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
  /** Alles löschen, auch die Sicherungen der alten Stände */
  reset() {
    try { for (const k of [...OLD_KEYS, BROKEN_KEY]) localStorage.removeItem(k) } catch { /* ohne Speicher gibt es nichts zu löschen */ }
    store.replace(initialState())
  },
}

if (typeof window !== 'undefined') {
  if (moved) save()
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
/** Ist gerade die Trompete gewählt? */
export const useHorn = () => useStore((s) => s.instrument === 'trumpet')
export function setTrumpet(p: Partial<TrumpetState>) {
  store.set((s) => ({ ...s, trumpet: { ...s.trumpet, ...p } }))
}
/** Stimmung und Empfindlichkeit des Mikrofons, je Instrument für sich */
export const tuningOf = ({ instrument, trumpet, settings }: AppState) => {
  const { a4, gate } = instrument === 'trumpet' ? trumpet : settings
  return { a4, gate }
}
/**
 * Begleitung über Kopfhörer, während das eingebaute Mikrofon zuhört. Auf dem iPad kann eine Web-App Eingang und
 * Ausgang nicht getrennt wählen: Der Ton landet dann auf dem Lautsprecher und damit im Mikrofon. Deshalb an der
 * Trompete vorerst aus. Wird das möglich, genügt hier `true`, Schalter und Hinweise dafür sind noch da.
 */
export const SPLIT_AUDIO: boolean = false
/** Darf die App klingen, während sie zuhört? */
export const phonesOf = ({ instrument, settings }: AppState) => settings.headphones && (instrument !== 'trumpet' || SPLIT_AUDIO)
export const setTuning = (p: Partial<Pick<Settings, 'a4' | 'gate'>>) => (state.instrument === 'trumpet' ? setTrumpet(p) : setSettings(p))
