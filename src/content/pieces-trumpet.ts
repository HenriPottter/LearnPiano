import { sliceDef, type PieceDef } from '../music/score.ts'
import type { LibraryItem } from './index.ts'
import { SONGS } from './pieces-songs.ts'

/** Lied vom Klavier übernehmen: rechte Hand = Trompete, linke Hand = Klavierbegleitung. Akkordsymbole braucht hier niemand. */
const song = (from: string, over: Pick<PieceDef, 'id' | 'title' | 'tempo'> & Partial<PieceDef>, bars?: [number, number]): PieceDef => {
  const def = SONGS.find((p) => p.id === from)
  if (!def) throw new Error(`Stück fehlt: ${from}`)
  return { ...(bars ? sliceDef(def, ...bars) : def), chords: undefined, ...over }
}
const own = (id: string, title: string, time: [number, number], tempo: number, rh: string, lh: string): PieceDef => ({ id, title, composer: 'Für die App geschrieben', key: 'C', time, tempo, rh, lh })

/** Was sich mit den ersten fünf Tönen spielen lässt, C bis G. Drei Melodien sind selbst geschrieben. */
export const HORN_SONGS: PieceDef[] = [
  own('t-stufen', 'Drei Stufen', [4, 4], 76,
    'c4/4 d4 e4/2 | e4/4 d4 c4/2 | d4/4 e4 d4 c4 | d4/1 | c4/4 d4 e4/2 | e4/4 d4 c4/2 | d4/4 e4 d4 d4 | c4/1',
    '[c3 g3]/1 | [a2 e3] | [b2 g3] | [g2 f3] | [c3 g3] | [a2 e3] | [g2 f3] | [c3 e3]'),
  own('t-schnee', 'Schnee im Hof', [4, 4], 72,
    'e4/2 d4 | c4/1 | d4/2 e4 | d4/1 | e4/4 e4 d4/2 | e4/4 d4 c4/2 | d4/4 e4 d4/2 | c4/1',
    '[c3 g3]/2 [b2 g3] | [a2 e3]/1 | [b2 g3]/2 [c3 g3] | [g2 f3]/1 | [c3 g3]/2 [b2 g3] | [a2 e3]/1 | [g2 f3] | [c3 e3]'),
  own('t-fluss', 'Abends am Fluss', [3, 4], 84,
    'c4/2 d4/4 | e4/2. | d4/2 e4/4 | d4/2. | e4/2 d4/4 | c4/2. | d4/2 d4/4 | c4/2.',
    '[c3 g3]/2. | [a2 e3] | [b2 g3] | [g2 f3] | [c3 g3] | [a2 e3] | [g2 f3] | [c3 e3]'),
  song('haenschen-2', { id: 't-haenschen', title: 'Hänschen klein', tempo: 84 }),
  // Die vereinfachte Melodie bekommt die Begleitung aus der ganzen Fassung
  song('ode-rh', { id: 't-ode-leicht', title: 'Ode an die Freude, leicht', tempo: 84, lh: sliceDef(SONGS.find((p) => p.id === 'ode')!, 0, 7).lh }),
  song('ode', { id: 't-ode', title: 'Ode an die Freude', tempo: 92 }, [0, 7]),
  song('winter-ade', { id: 't-winter-ade', title: 'Winter ade', tempo: 92 }),
  song('jingle', { id: 't-jingle', title: 'Jingle Bells, Refrain', tempo: 100 }),
  song('saints', { id: 't-saints', title: 'When the Saints Go Marching In', tempo: 108 }),
]

/** Schwierigkeit 1 und 2 gehören zu Stufe 1 im Repertoire, 3 und 4 zu Stufe 2 */
export const HORN_LIBRARY: LibraryItem[] = [
  { id: 't-stufen', genre: 'Lieder', level: 1, note: 'Drei Töne' },
  { id: 't-schnee', genre: 'Lieder', level: 1, note: 'Drei Töne, viele Halbe' },
  { id: 't-fluss', genre: 'Lieder', level: 1, note: 'Drei Töne im Dreiertakt' },
  { id: 't-haenschen', genre: 'Lieder', level: 2, note: 'Fünf Töne, Viertel und Halbe' },
  { id: 't-ode-leicht', genre: 'Klassik', level: 2, note: 'Fünf Töne, fast nur Nachbarn' },
  { id: 't-ode', genre: 'Klassik', level: 3, note: 'Punktierte Viertel' },
  { id: 't-winter-ade', genre: 'Lieder', level: 3, note: 'Dreiertakt mit Achteln' },
  { id: 't-jingle', genre: 'Lieder', level: 4, note: 'Viele gleiche Töne' },
  { id: 't-saints', genre: 'Blues & Jazz', level: 4, note: 'Auftakt und lange Töne' },
]

/** Nur die Melodie, ohne Klavier. Der Name bleibt, damit das Ergebnis beim Stück landet. */
export const solo = (id: string): PieceDef => ({ ...HORN_SONGS.find((p) => p.id === id)!, lh: undefined })
