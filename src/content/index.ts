import { parseScore, sliceDef, type PieceDef, type Score } from '../music/score.ts'
import { OFFSET } from '../music/trumpet.ts'
import type { Instrument } from '../state/model.ts'
import { CLASSICS } from './pieces-classic.ts'
import { SONGS } from './pieces-songs.ts'
import { HORN_LIBRARY, HORN_SONGS } from './pieces-trumpet.ts'
import type { Lesson, Step, Unit } from './types.ts'
import { UNITS_1 } from './units-1.ts'
import { UNITS_2 } from './units-2.ts'

export * from './types.ts'

export const UNITS: Unit[] = [...UNITS_1, ...UNITS_2]
export const LESSONS: (Lesson & { unit: Unit; no: number })[] = UNITS.flatMap((unit) => unit.lessons.map((l, i) => ({ ...l, unit, no: i + 1 })))

export const PIECES = new Map<string, PieceDef>([...SONGS, ...CLASSICS].map((p) => [p.id, p]))

export type Genre = 'Lieder' | 'Klassik' | 'Pop' | 'Blues & Jazz'
export interface LibraryItem { id: string; genre: Genre; /** 1–10, entspricht dem Kapitel */ level: number; note: string }

export const LIBRARY: LibraryItem[] = [
  { id: 'entchen', genre: 'Lieder', level: 1, note: 'Rechte Hand, Fünftonraum' },
  { id: 'haenschen', genre: 'Lieder', level: 1, note: 'Rechte Hand, Viertel und Halbe' },
  { id: 'ode-rh', genre: 'Klassik', level: 1, note: 'Nur die Melodie' },
  { id: 'winter-ade', genre: 'Lieder', level: 2, note: 'Dreiertakt, liegende Bässe' },
  { id: 'haenschen-2', genre: 'Lieder', level: 2, note: 'Erstes Lied mit beiden Händen' },
  { id: 'bruder-jakob', genre: 'Lieder', level: 2, note: 'Kanon zwischen den Händen' },
  { id: 'ode', genre: 'Klassik', level: 3, note: 'Punktierte Viertel, beide Hände' },
  { id: 'jingle', genre: 'Lieder', level: 3, note: 'Doppelgriffe links' },
  { id: 'saints', genre: 'Blues & Jazz', level: 4, note: 'Dreiklänge und Auftakt' },
  { id: 'gedanken', genre: 'Lieder', level: 4, note: 'Walzerbass' },
  { id: 'stille-nacht', genre: 'Lieder', level: 4, note: '6/8-Takt, gebrochene Akkorde' },
  { id: 'amazing-grace', genre: 'Lieder', level: 5, note: 'G-Dur, weite Begleitung' },
  { id: 'mond', genre: 'Lieder', level: 5, note: 'F-Dur, eigenständiger Bass' },
  { id: 'tannenbaum', genre: 'Lieder', level: 5, note: 'F-Dur, Walzerbass' },
  { id: 'auld-lang', genre: 'Lieder', level: 5, note: 'F-Dur, Arpeggien' },
  { id: 'ah-vous', genre: 'Klassik', level: 5, note: 'Mozarts wandernder Bass' },
  { id: 'wiegenlied', genre: 'Klassik', level: 5, note: 'Zarter Dreiertakt' },
  { id: 'petzold-g', genre: 'Klassik', level: 5, note: 'Original, zwei gleichwertige Hände' },
  { id: 'largo', genre: 'Klassik', level: 6, note: 'Pedal und langer Atem' },
  { id: 'rising-sun', genre: 'Pop', level: 6, note: 'Arpeggien und Oktaven' },
  { id: 'greensleeves', genre: 'Lieder', level: 6, note: 'a-Moll, weite Begleitung' },
  { id: 'petzold-gm', genre: 'Klassik', level: 6, note: 'Original in g-Moll' },
  { id: 'tschaikowski-lied', genre: 'Klassik', level: 6, note: 'Original, zweistimmige linke Hand' },
  { id: 'pop-regenlichter', genre: 'Pop', level: 7, note: 'Ballade mit fließenden Achteln' },
  { id: 'pop-fahrtwind', genre: 'Pop', level: 7, note: 'Synkopen und Oktavbass' },
  { id: 'canon', genre: 'Klassik', level: 7, note: 'Variationen über einen Bass' },
  { id: 'blues-1', genre: 'Blues & Jazz', level: 8, note: '12-Takt-Schema, Swing' },
  { id: 'boogie', genre: 'Blues & Jazz', level: 8, note: 'Shuffle-Bass' },
  { id: 'walking', genre: 'Blues & Jazz', level: 8, note: 'Walking Bass und Shells' },
  { id: 'nachtlicht', genre: 'Blues & Jazz', level: 8, note: 'Jazzballade mit Septimen' },
  { id: 'entertainer', genre: 'Blues & Jazz', level: 8, note: 'Ragtime, Sprünge links' },
  { id: 'kv2', genre: 'Klassik', level: 9, note: 'Original, ein Motiv in allen Farben' },
  { id: 'elise-a', genre: 'Klassik', level: 9, note: 'Original, das Hauptthema' },
  { id: 'bach-prelude', genre: 'Klassik', level: 9, note: 'Original, gebrochene Akkorde' },
  { id: 'musette', genre: 'Klassik', level: 9, note: 'Original, Oktavsprünge links' },
  { id: 'clementi', genre: 'Klassik', level: 9, note: 'Original, Sonatinensatz' },
  { id: 'burg-arabesque', genre: 'Klassik', level: 10, note: 'Original, schnelle Wirbel' },
  { id: 'burg-candeur', genre: 'Klassik', level: 10, note: 'Original, gesangliche Achtel' },
  { id: 'burg-pastorale', genre: 'Klassik', level: 10, note: 'Original, wiegender 6/8-Takt' },
  { id: 'burg-innocence', genre: 'Klassik', level: 10, note: 'Original, perlende Sechzehntel' },
  { id: 'chopin-7', genre: 'Klassik', level: 10, note: 'Original, Pedal und weite Griffe' },
  { id: 'chopin-4', genre: 'Klassik', level: 10, note: 'Original, leise Akkordrepetitionen' },
  { id: 'chopin-20', genre: 'Klassik', level: 10, note: 'Original, große Akkorde' },
  { id: 'gymnopedie', genre: 'Klassik', level: 10, note: 'Original, langsame Sprünge' },
  { id: 'elise', genre: 'Klassik', level: 10, note: 'Original, alle Teile – anspruchsvoll' },
]

const HORN_PIECES = new Map(HORN_SONGS.map((p) => [p.id, p]))
/** Jedes Instrument hat seine eigenen Stücke */
export const piecesOn = (on: Instrument) => (on === 'trumpet' ? HORN_PIECES : PIECES)
export const libraryOn = (on: Instrument) => (on === 'trumpet' ? HORN_LIBRARY : LIBRARY)

/** Partituren sind teuer zu lesen: einmal je Definition, Ausschnitt und Instrument */
const cache = new WeakMap<PieceDef, Map<string, Score>>()
export function defOf(piece: PieceDef | string): PieceDef {
  const def = typeof piece === 'string' ? PIECES.get(piece) ?? HORN_PIECES.get(piece) : piece
  if (!def) throw new Error(`Stück fehlt: ${piece}`)
  return def
}
export function scoreOf(piece: PieceDef | string, bars?: [number, number], on: Instrument = 'piano'): Score {
  const def = defOf(piece)
  let m = cache.get(def)
  if (!m) cache.set(def, (m = new Map()))
  const key = `${on} ${bars?.join('-') ?? ''}`
  let s = m.get(key)
  if (!s) {
    s = parseScore(bars ? sliceDef(def, bars[0], bars[1]) : def, on === 'trumpet' ? OFFSET : 0)
    // Die Trompete spielt und liest nur die Melodie. Was in der linken Hand steht, begleitet die App am Klavier.
    if (on === 'trumpet') s.hands = ['R']
    m.set(key, s)
  }
  return s
}

export const stepDepth = (s: Step) => s.depth ?? 1
/** Schritte einer Lektion je nach Tiefe: 1 Express, 2 Standard, 3 In-Depth */
export const stepsFor = (l: Lesson, depth: 1 | 2 | 3) => l.steps.filter((s) => stepDepth(s) <= depth)
