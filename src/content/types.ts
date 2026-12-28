import type { PieceDef } from '../music/score.ts'
import type { Grip } from '../music/trumpet.ts'

/** 1 = Kern (auch in Express), 2 = Standard, 3 = Vertiefung (nur In-Depth) */
export type Depth = 1 | 2 | 3

export interface KeyFig {
  from: number
  to: number
  keys: { m: number; label?: string; finger?: number; hand?: 'R' | 'L' }[]
}

export interface Question { q: string; a: string[]; c: number; why?: string }

export interface NotesCfg {
  clef: 'treble' | 'bass' | 'both'
  from: number
  to: number
  black?: boolean
  count?: number
  /** Bedenkzeit je Note in Sekunden, nur im Test */
  limit?: number
}
/** Gefragt wird nach notierten Tönen oder nach den Ventilen selbst */
export type GripsCfg = {
  count: number
  /** Bedenkzeit je Frage in Sekunden */
  limit?: number
} & ({ notes: number[]; /** Als Note im Notenbild fragen statt mit dem Namen */ read?: boolean } | { valves: Grip[] })
export interface RhythmCfg { time: [number, number]; tempo: number; patterns: string[]; swing?: boolean }
export type EarMode = 'direction' | 'steps' | 'majmin' | 'intervals' | 'sevenths' | 'function'
export interface EarCfg { mode: EarMode; count?: number }
export interface ChordsCfg { names: string[]; inversions?: boolean; count?: number }
/** Anschlag: laut gegen leise, anschwellen, drei Stärken */
export interface DynCfg { mode: 'contrast' | 'swell' | 'levels'; rounds?: number }
export interface JamDef {
  chords: string[]
  style: 'pop' | 'ballad' | 'blues' | 'swing'
  tempo: number
  /** Tonklassen, die gut klingen */
  scale: number[]
  scaleName: string
  root: number
}

export type FigName = 'posture' | 'fingers' | 'thumb' | 'pedal'

/** `reading`: Hilfe beim Notenlesen, entfällt an der Trompete für alle, die schon Noten lesen */
export type Step = { depth?: Depth; reading?: true } & (
  /** `tones`: Griffe zu diesen notierten Tönen zeigen */
  | { t: 'text'; title: string; body: string; kb?: KeyFig; score?: PieceDef; fig?: FigName; tones?: number[] }
  | { t: 'play'; title: string; body?: string; piece: PieceDef | string; bars?: [number, number]; hands?: 'R' | 'L' | 'both'; tempo?: number }
  | { t: 'quiz'; title: string; qs: Question[] }
  | { t: 'drill'; title: string; body?: string; kind: 'notes'; cfg: NotesCfg }
  | { t: 'drill'; title: string; body?: string; kind: 'rhythm'; cfg: RhythmCfg }
  | { t: 'drill'; title: string; body?: string; kind: 'ear'; cfg: EarCfg }
  | { t: 'drill'; title: string; body?: string; kind: 'chords'; cfg: ChordsCfg }
  | { t: 'drill'; title: string; body?: string; kind: 'dynamics'; cfg: DynCfg }
  | { t: 'pick'; title: string; body?: string; ids: string[]; tempo?: number }
  | { t: 'jam'; title: string; body: string; jam: JamDef }
  | { t: 'check'; title: string; body?: string; items: string[] }
  /** Trompete: Griffe auf den Ventilen antippen */
  | ({ t: 'grips'; title: string; body?: string } & GripsCfg)
  /** Trompete: einen Ton anblasen, mit Stimmanzeige; jeder aus `notes` zählt. Mit `times` so oft neu ansetzen, bewertet wird, wie oft er anspricht. */
  | { t: 'tone'; title: string; body: string; notes: number[]; times?: number }
  /** Trompete: einen Ton `beats` Schläge ruhig halten, `rounds` Mal */
  | { t: 'hold'; title: string; body: string; notes: number[]; beats: number; rounds: number; tempo: number }
  /** Trompete: im Takt ein- und ausatmen (Schläge); mit `buzz` summen die Lippen beim Ausatmen */
  | { t: 'breath'; title: string; body: string; inhale: number; out: number; rounds: number; tempo: number; buzz?: boolean }
  /** Trompete: absetzen und die Lippen ausruhen */
  | { t: 'pause'; title: string; body: string; seconds: number }
)

export interface Lesson { id: string; title: string; goal: string; steps: Step[] }
export interface Unit { id: string; title: string; sub: string; lessons: Lesson[] }

let n = 0
/** Kurze Übung im Notentext-Format */
export function ex(title: string, key: string, time: [number, number], tempo: number, rh: string, lh?: string, extra: Partial<PieceDef> = {}): PieceDef {
  return { id: `ex-${++n}`, title, key, time, tempo, rh, lh, ...extra }
}
/** Übung nur für die linke Hand */
export function exL(title: string, key: string, time: [number, number], tempo: number, lh: string, extra: Partial<PieceDef> = {}): PieceDef {
  const rest = time[0] === 3 && time[1] === 4 ? 'r/2.' : time[1] === 8 && time[0] === 6 ? 'r/2.' : time[0] === 2 ? 'r/2' : 'r/1'
  return ex(title, key, time, tempo, lh.split('|').map(() => rest).join(' | '), lh, extra)
}
