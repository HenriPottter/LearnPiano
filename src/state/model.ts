import { ALL_IDS, HORN_IDS, isSkill, SKILL_IDS, topicById, type SkillId } from '../content/skills.ts'
import { libraryOn } from '../content/index.ts'
import { TRIAL } from '../content/trumpet.ts'
import type { NameSystem } from '../music/pitch.ts'
import type { Block } from './session.ts'

export type Mode = 'express' | 'standard' | 'deep'
export type Strictness = 'locker' | 'normal' | 'genau'
export type Instrument = 'piano' | 'trumpet'

export interface Settings {
  names: NameSystem
  theme: 'auto' | 'light' | 'dark'
  useMic: boolean
  /** Mit Kopfhörern darf die App mitspielen, während das Mikrofon hört */
  headphones: boolean
  /** Welches Mikrofon zuhört: das eingebaute, auch wenn ein Headset verbunden ist, oder das vom Gerät gewählte */
  micFrom: 'builtin' | 'system'
  a4: number
  gate: number
  strict: Strictness
  volume: number
  clickVolume: number
  effects: boolean
  /** Notennamen im Notenbild: automatisch nur bis Notenlesen Stufe 1 */
  noteNames: 'auto' | 'on' | 'off'
  fingers: boolean
  keyHints: boolean
  zoom: number
  /** Noten als eine laufende Zeile oder als Seite mit Zeilenumbruch */
  layout: 'line' | 'page'
  goalMinutes: number
}

export interface TopicRecord {
  done: number
  /** höchste bearbeitete Tiefe: 1 Express, 2 Standard, 3 In-Depth */
  depth: 1 | 2 | 3
  stars: number
  /** Nutzer möchte das Thema noch einmal üben */
  repeat?: boolean
  /** durch die Einstufung übersprungen */
  known?: boolean
}

export interface SkillRecord {
  /** bestandene Stufe, 0 = noch keine */
  level: number
  /** Füllung des Kreises bis zum nächsten Test, 0–100 */
  points: number
  /** zuletzt geübt, Zeitstempel */
  last: number
  /** nicht bestandene Versuche auf dieser Stufe */
  tries: number
  /** Aufgaben, die im letzten Test nicht saßen */
  weak?: string[]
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
  /** Fehlt bei Lektionen am Klavier */
  on?: 'trumpet'
}

/** Richtig, falsch und zuletzt in Folge richtig, je Note */
export type NoteStats = Record<string, { ok: number; bad: number; streak: number }>

export interface Quest { id: string; have: number; need: number; claimed: boolean }

/** Gespielter Ton: Midi-Nummer und Hand, n = geklopft oder beantwortet */
export type Heard = [midi: number, hand: 'R' | 'L' | 'n']

export interface RunningSession {
  mode: Mode
  startedAt: number
  seconds: number
  xpStart: number
  index: number
  /** Schritt innerhalb des laufenden Abschnitts */
  step: number
  blocks: Block[]
  /** Übungssekunden beim Beginn des laufenden Abschnitts */
  mark: number
  /** Ergebnisse der Schritte im laufenden Abschnitt */
  part: Part
  /** Punkte der fertigen Abschnitte, gutgeschrieben am Ende der Lektion */
  gain: Partial<Record<SkillId, number>>
  /** Auswahl der gespielten Töne für den Abschluss */
  heard: Partial<Record<SkillId, Heard[]>>
}
export interface Part { sum: number; n: number; done: number; skipped: number }
export const emptyPart = (): Part => ({ sum: 0, n: 0, done: 0, skipped: 0 })

/** Was nur für die Trompete gilt. Einstellungen, Serie, Punkte und Übungszeit teilen sich beide Instrumente. */
export interface TrumpetState {
  /** Tag der ersten Übung, leer = noch nie gespielt */
  begun: string
  /** Antwort auf „Kannst du schon Noten lesen?“, null = noch nicht gefragt */
  reads: boolean | null
  /** Angefangene Probelektion und der Schritt, bei dem es weitergeht */
  trial: { step: number } | null
  /** Angefangene Lektion, neben der am Klavier */
  running: RunningSession | null
  /** Schwerpunkt an der Trompete */
  focus: SkillId | null
  /** Stände der Trompetenstücke */
  pieces: Record<string, PieceRecord>
  /** Wie sicher die Griffe sitzen, je notiertem Ton. Die Notenstatistik des Klaviers bleibt davon unberührt. */
  noteStats: NoteStats
  /** Übungssekunden je Tag, die in `activity` schon enthalten sind */
  activity: Record<string, number>
  a4: number
  gate: number
}

export interface AppState {
  version: 3
  /** Das gerade gewählte Instrument */
  instrument: Instrument
  trumpet: TrumpetState
  onboarded: boolean
  settings: Settings
  topics: Record<string, TopicRecord>
  skills: Record<SkillId, SkillRecord>
  /** Kompetenz, die in den Lektionen am Klavier Vorrang hat */
  focus: SkillId | null
  /** Umgerechneter alter Stand, dessen Übersicht noch nicht gesehen wurde */
  converted: boolean
  pieces: Record<string, PieceRecord>
  noteStats: NoteStats
  sessions: SessionRecord[]
  xp: number
  badges: Record<string, number>
  streak: { count: number; best: number; last: string; shields: number }
  quests: { day: string; list: Quest[] }
  highscores: Record<string, number>
  /** Übungssekunden je Tag */
  activity: Record<string, number>
  counters: Record<string, number>
  /** Angefangene Lektion am Klavier */
  running: RunningSession | null
}

/** Angefangene Lektion, Schwerpunkt und Stücke gelten je Instrument. Diese sechs Wege treffen immer das gewählte. */
export const runOf = (s: AppState) => (s.instrument === 'trumpet' ? s.trumpet.running : s.running)
export const withRun = (s: AppState, running: RunningSession | null): AppState => (s.instrument === 'trumpet' ? { ...s, trumpet: { ...s.trumpet, running } } : { ...s, running })
export const focusOf = (s: AppState) => (s.instrument === 'trumpet' ? s.trumpet.focus : s.focus)
export const withFocus = (s: AppState, focus: SkillId | null): AppState => (s.instrument === 'trumpet' ? { ...s, trumpet: { ...s.trumpet, focus } } : { ...s, focus })
export const piecesOf = (s: AppState) => (s.instrument === 'trumpet' ? s.trumpet.pieces : s.pieces)
export const withPieces = (s: AppState, pieces: Record<string, PieceRecord>): AppState => (s.instrument === 'trumpet' ? { ...s, trumpet: { ...s.trumpet, pieces } } : { ...s, pieces })
/** Fertige Lektionen am gewählten Instrument */
export const sessionsOf = (s: AppState) => s.sessions.filter((x) => (x.on ?? 'piano') === s.instrument)

export const DEFAULT_SETTINGS: Settings = {
  names: 'de', theme: 'auto', useMic: true, headphones: false, micFrom: 'builtin', a4: 440, gate: -58, strict: 'normal', volume: 0.8, clickVolume: 0.35, effects: true,
  noteNames: 'auto', fingers: true, keyHints: true, zoom: 1.2, layout: 'line', goalMinutes: 30,
}

/** Trompeten sind viel lauter als ein Klavier, deshalb darf die Schwelle höher liegen */
const emptyTrumpet = (): TrumpetState => ({ begun: '', reads: null, trial: null, running: null, focus: null, pieces: {}, noteStats: {}, activity: {}, a4: 440, gate: -50 })

export const emptySkills = () => Object.fromEntries(ALL_IDS.map((id) => [id, { level: 0, points: 0, last: 0, tries: 0 }])) as Record<SkillId, SkillRecord>

export const initialState = (): AppState => ({
  version: 3, instrument: 'piano', trumpet: emptyTrumpet(), onboarded: false, settings: { ...DEFAULT_SETTINGS }, topics: {}, skills: emptySkills(), focus: null, converted: false, pieces: {}, noteStats: {}, sessions: [], xp: 0, badges: {},
  streak: { count: 0, best: 0, last: '', shields: 1 }, quests: { day: '', list: [] }, highscores: {}, activity: {}, counters: {}, running: null,
})

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d)
/** Nur Einträge behalten, die sich lesen lassen */
export function pickMap<T>(raw: unknown, read: (v: unknown, key: string) => T | undefined): Record<string, T> {
  const out: Record<string, T> = {}
  if (isObj(raw)) for (const [k, v] of Object.entries(raw)) { const x = read(v, k); if (x !== undefined) out[k] = x }
  return out
}
const number = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)

export const readTopic = (v: unknown): TopicRecord | undefined =>
  isObj(v) ? { done: num(v.done, 0, Infinity, 0), depth: num(v.depth, 1, 3, 1) as 1 | 2 | 3, stars: num(v.stars, 0, 3, 0), ...(v.repeat === true ? { repeat: true } : {}), ...(v.known === true ? { known: true } : {}) } : undefined
const readPieces = (raw: unknown, on: Instrument) => pickMap(raw, (v, id): PieceRecord | undefined =>
  isObj(v) && libraryOn(on).some((l) => l.id === id)
    ? { stars: num(v.stars, 0, 3, 0), accuracy: num(v.accuracy, 0, 100, 0), tempo: num(v.tempo, 0, 200, 0), plays: num(v.plays, 0, Infinity, 1), last: num(v.last, 0, Infinity, 0), due: typeof v.due === 'string' ? v.due : '', interval: num(v.interval, 1, 60, 1) } : undefined)

const readStats = (raw: unknown): NoteStats => pickMap(raw, (v) => (isObj(v) ? { ok: num(v.ok, 0, Infinity, 0), bad: num(v.bad, 0, Infinity, 0), streak: num(v.streak, 0, Infinity, 0) } : undefined))

/** Felder, die sich seit Version 1 nicht geändert haben */
export function readShared(r: Record<string, unknown>) {
  const base = initialState()
  const settings = { ...base.settings }
  if (isObj(r.settings)) for (const k of Object.keys(settings) as (keyof Settings)[]) if (typeof r.settings[k] === typeof settings[k]) (settings as Record<string, unknown>)[k] = r.settings[k]
  const st = isObj(r.streak) ? r.streak : {}
  const q = isObj(r.quests) && typeof r.quests.day === 'string' && Array.isArray(r.quests.list) ? (r.quests as unknown as AppState['quests']) : base.quests
  return {
    onboarded: r.onboarded === true, settings,
    pieces: readPieces(r.pieces, 'piano'),
    noteStats: readStats(r.noteStats),
    sessions: (Array.isArray(r.sessions) ? r.sessions : []).filter((x): x is SessionRecord => isObj(x) && ['express', 'standard', 'deep'].includes(x.mode as string) && typeof x.seconds === 'number'),
    xp: num(r.xp, 0, Infinity, 0), badges: pickMap(r.badges, number), highscores: pickMap(r.highscores, number), activity: pickMap(r.activity, number), counters: pickMap(r.counters, number),
    streak: { count: num(st.count, 0, Infinity, 0), best: num(st.best, 0, Infinity, 0), last: typeof st.last === 'string' ? st.last : '', shields: num(st.shields, 0, 2, 1) },
    quests: { day: q.day, list: q.list.filter((x) => isObj(x) && typeof x.id === 'string') },
  }
}

function readRunning(v: unknown, on: Instrument): RunningSession | null {
  if (!isObj(v) || !Array.isArray(v.blocks) || !['express', 'standard', 'deep'].includes(v.mode as string)) return null
  const known = (b: unknown) => isObj(b) && isSkill(b.skill) && (b.type === 'topic' ? !!topicById(b.topic as string) : b.type === 'piece' ? libraryOn(on).some((l) => l.id === b.piece) : b.type === 'train' && Array.isArray(b.tasks))
  const index = num(v.index, 0, 99, 0)
  if (!v.blocks.length || index >= v.blocks.length || !v.blocks.every(known)) return null
  const p = isObj(v.part) ? v.part : {}
  const skillsOnly = <T,>(m: Record<string, T>) => Object.fromEntries(Object.entries(m).filter(([k]) => isSkill(k)))
  return {
    mode: v.mode as Mode, startedAt: num(v.startedAt, 0, Infinity, Date.now()), seconds: num(v.seconds, 0, 86400, 0), xpStart: num(v.xpStart, 0, Infinity, 0), index, step: num(v.step, 0, 99, 0), blocks: v.blocks as Block[],
    mark: num(v.mark, 0, 86400, 0), part: { sum: num(p.sum, 0, Infinity, 0), n: num(p.n, 0, 999, 0), done: num(p.done, 0, 999, 0), skipped: num(p.skipped, 0, 999, 0) },
    gain: skillsOnly(pickMap(v.gain, number)),
    heard: skillsOnly(pickMap(v.heard, (x) => (Array.isArray(x) ? (x.filter((h) => Array.isArray(h) && typeof h[0] === 'number') as Heard[]) : undefined))),
  }
}

function readTrumpet(v: unknown): TrumpetState {
  const base = emptyTrumpet()
  if (!isObj(v)) return base
  return {
    begun: typeof v.begun === 'string' ? v.begun : '', reads: typeof v.reads === 'boolean' ? v.reads : null,
    // Version 2.4.0 kannte nur die Probelektion und legte ihren Schritt unter `running` ab
    trial: [v.trial, v.running].filter((x) => isObj(x) && !Array.isArray(x.blocks)).map((x) => ({ step: num((x as { step?: unknown }).step, 0, 99, 0) }))[0] ?? null,
    running: readRunning(v.running, 'trumpet'), focus: isSkill(v.focus) && HORN_IDS.includes(v.focus) ? v.focus : null,
    pieces: readPieces(v.pieces, 'trumpet'), noteStats: readStats(v.noteStats), activity: pickMap(v.activity, number), a4: num(v.a4, 415, 466, base.a4), gate: num(v.gate, -72, -38, base.gate),
  }
}

/** Fremde oder beschädigte Stände vorsichtig auf die aktuelle Form bringen. Version 2 kannte nur das Klavier, sonst ist alles gleich. */
export function normalize(raw: unknown): AppState {
  if (!isObj(raw) || (raw.version !== 2 && raw.version !== 3)) throw new Error('Unbekanntes Datenformat')
  const skills = emptySkills()
  if (isObj(raw.skills)) for (const id of ALL_IDS) {
    const v = raw.skills[id]
    if (isObj(v)) skills[id] = { level: Math.floor(num(v.level, 0, 99, 0)), points: num(v.points, 0, 100, 0), last: num(v.last, 0, Infinity, 0), tries: num(v.tries, 0, 999, 0), ...(Array.isArray(v.weak) ? { weak: v.weak.filter((x): x is string => typeof x === 'string') } : {}) }
  }
  return {
    ...readShared(raw), version: 3, instrument: raw.instrument === 'trumpet' ? 'trumpet' : 'piano', trumpet: readTrumpet(raw.trumpet),
    topics: pickMap(raw.topics, (v, id) => (topicById(id) || id === TRIAL.id ? readTopic(v) : undefined)), skills,
    focus: isSkill(raw.focus) && SKILL_IDS.includes(raw.focus) ? raw.focus : null, converted: raw.converted === true, running: readRunning(raw.running, 'piano'),
  }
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
