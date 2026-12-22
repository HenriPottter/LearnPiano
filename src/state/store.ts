import { useEffect, useRef, useState } from 'preact/hooks'
import type { NameSystem } from '../music/pitch.ts'

export type Mode = 'express' | 'standard' | 'deep'
export type Strictness = 'locker' | 'normal' | 'genau'

export interface Settings {
  names: NameSystem
  theme: 'auto' | 'light' | 'dark'
  useMic: boolean
  /** Mit Kopfhörern darf die App mitspielen, während das Mikrofon hört */
  headphones: boolean
  a4: number
  gate: number
  strict: Strictness
  volume: number
  clickVolume: number
  effects: boolean
  /** Notennamen im Notenbild: automatisch nur in den ersten Kapiteln */
  noteNames: 'auto' | 'on' | 'off'
  fingers: boolean
  keyHints: boolean
  zoom: number
  goalMinutes: number
}

export interface LessonRecord {
  done: number
  /** höchste bearbeitete Tiefe: 1 Express, 2 Standard, 3 In-Depth */
  depth: 1 | 2 | 3
  stars: number
  /** Nutzer möchte die Lektion noch einmal üben */
  repeat?: boolean
}

export interface PieceRecord {
  stars: number
  accuracy: number
  /** bestes Tempo in Prozent des Zieltempos */
  tempo: number
  plays: number
  last: number
  /** Wiederholung fällig am (Tagesschlüssel) */
  due: string
  interval: number
}

export interface SessionRecord {
  at: number
  mode: Mode
  seconds: number
  xp: number
}

export interface Quest { id: string; have: number; need: number; claimed: boolean }

export interface AppState {
  version: 1
  onboarded: boolean
  settings: Settings
  lessons: Record<string, LessonRecord>
  /** durch Einstufung übersprungene Kapitel */
  skipped: string[]
  pieces: Record<string, PieceRecord>
  noteStats: Record<string, { ok: number; bad: number; streak: number }>
  sessions: SessionRecord[]
  xp: number
  badges: Record<string, number>
  streak: { count: number; best: number; last: string; shields: number }
  quests: { day: string; list: Quest[] }
  highscores: Record<string, number>
  /** Übungssekunden je Tag */
  activity: Record<string, number>
  counters: Record<string, number>
  running: RunningSession | null
}

export interface RunningSession {
  mode: Mode
  startedAt: number
  seconds: number
  xpStart: number
  index: number
  /** Schritt innerhalb der laufenden Lektion */
  step: number
  blocks: import('./session.ts').Block[]
}

export const DEFAULT_SETTINGS: Settings = {
  names: 'de', theme: 'auto', useMic: true, headphones: false, a4: 440, gate: -58, strict: 'normal', volume: 0.8, clickVolume: 0.35, effects: true,
  noteNames: 'auto', fingers: true, keyHints: true, zoom: 1.2, goalMinutes: 30,
}

export const initialState = (): AppState => ({
  version: 1, onboarded: false, settings: { ...DEFAULT_SETTINGS }, lessons: {}, skipped: [], pieces: {}, noteStats: {}, sessions: [], xp: 0, badges: {},
  streak: { count: 0, best: 0, last: '', shields: 1 }, quests: { day: '', list: [] }, highscores: {}, activity: {}, counters: {}, running: null,
})

const KEY = 'learnpiano-v1'

/** Fremde oder ältere Stände vorsichtig auf die aktuelle Form bringen */
export function normalize(raw: unknown): AppState {
  const base = initialState()
  if (!raw || typeof raw !== 'object') return base
  const r = raw as Partial<AppState>
  if (r.version !== 1) throw new Error('Unbekanntes Datenformat')
  const isObj = (v: unknown) => !!v && typeof v === 'object' && !Array.isArray(v)
  const out = { ...base }
  for (const k of Object.keys(base) as (keyof AppState)[]) {
    const v = r[k]
    if (v === undefined || v === null) continue
    const b = base[k]
    if (Array.isArray(b) ? !Array.isArray(v) : b !== null && typeof b === 'object' ? !isObj(v) : b !== null && typeof v !== typeof b) continue
    ;(out as Record<string, unknown>)[k] = isObj(b) && !['lessons', 'pieces', 'noteStats', 'badges', 'highscores', 'activity', 'counters'].includes(k) ? { ...(b as object), ...(v as object) } : v
  }
  return out
}

function read(): AppState {
  try {
    const s = typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY)
    return s ? normalize(JSON.parse(s)) : initialState()
  } catch {
    return initialState()
  }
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
}

if (typeof window !== 'undefined') {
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

/** Lokaler Tagesschlüssel JJJJ-MM-TT */
export function dayKey(d: Date | number = new Date()): string {
  const x = new Date(d)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}
export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number)
  return dayKey(new Date(y, m - 1, d + n))
}
export function dayDiff(a: string, b: string): number {
  const p = (k: string) => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d) }
  return Math.round((p(b) - p(a)) / 86400000)
}
