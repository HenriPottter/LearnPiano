import { progression, scaleExercise, arpeggioExercise, seeded, sightReading } from '../music/generate.ts'
import type { PieceDef } from '../music/score.ts'
import { ex, type ChordsCfg, type EarCfg, type EarMode, type JamDef, type NotesCfg, type RhythmCfg } from './types.ts'

/** Alle Trainingsinhalte richten sich nach dem Kapitel (1–10) */
export function notesFor(unit: number, count?: number): NotesCfg {
  const t: NotesCfg[] = [
    { clef: 'treble', from: 60, to: 67 },
    { clef: 'both', from: 48, to: 67 },
    { clef: 'both', from: 48, to: 72 },
    { clef: 'both', from: 48, to: 74, black: true },
    { clef: 'both', from: 43, to: 77, black: true },
    { clef: 'both', from: 43, to: 79, black: true },
    { clef: 'both', from: 40, to: 81, black: true },
    { clef: 'both', from: 40, to: 81, black: true },
    { clef: 'both', from: 36, to: 84, black: true },
    { clef: 'both', from: 36, to: 88, black: true },
  ]
  return { ...t[clamp(unit) - 1], count }
}
const clamp = (u: number) => Math.max(1, Math.min(10, u))

const RHYTHMS: { min: number; time: [number, number]; tempo: number; swing?: boolean; p: string[] }[] = [
  { min: 1, time: [4, 4], tempo: 76, p: ['4 4 4 4', '2 4 4', '4 4 2', '4 2 4', '2. 4', '2 2'] },
  { min: 1, time: [3, 4], tempo: 88, p: ['4 4 4', '2 4', '4 2', '4 r4 4'] },
  { min: 3, time: [4, 4], tempo: 80, p: ['4 8 8 4 4', '8 8 4 8 8 4', '4. 8 2', '4. 8 4 4', '8 8 8 8 2', '4 r8 8 4 4'] },
  { min: 4, time: [3, 4], tempo: 92, p: ['4. 8 4', '8 8 4 4', '2 8 8', '4 8 8 8 8', '4 4. 8'] },
  { min: 5, time: [6, 8], tempo: 54, p: ['8 8 8 8 8 8', '4 8 4 8', '4. 8 8 8', '8. 16 8 4.', '4 8 4.'] },
  { min: 7, time: [4, 4], tempo: 88, p: ['4. 8~4 4', '8 4 8 4 4', '4. 4. 4', 'r8 4. 4 4', '8 4 4 4 8'] },
  { min: 8, time: [4, 4], tempo: 96, swing: true, p: ['8 8 8 8 4 4', '4 8 8 4 8 8', '4. 8~2', 'r8 8 4 r8 8 4'] },
  { min: 9, time: [2, 4], tempo: 66, p: ['4 16 16 16 16', '8 16 16 8 8', '8. 16 4', '16 16 8 16 16 8', '8t 8t 8t 4'] },
]
export function rhythmFor(unit: number, seed: number): RhythmCfg {
  const ok = RHYTHMS.filter((r) => r.min <= unit)
  // neuere Taktarten häufiger
  const pool = [...ok, ...ok.slice(-2), ...ok.slice(-1)]
  const r = pool[seed % pool.length]
  const rnd = seeded(seed + 11)
  const patterns = r.p.slice().sort(() => rnd() - 0.5).slice(0, 4)
  return { time: r.time, tempo: r.tempo, swing: r.swing, patterns }
}

const EAR: { mode: EarMode; min: number }[] = [
  { mode: 'direction', min: 1 }, { mode: 'steps', min: 1 }, { mode: 'intervals', min: 3 }, { mode: 'majmin', min: 4 }, { mode: 'function', min: 5 }, { mode: 'sevenths', min: 8 },
]
export function earFor(unit: number, seed: number): EarCfg {
  const ok = EAR.filter((e) => e.min <= unit).slice(-3)
  return { mode: ok[seed % ok.length].mode, count: 8 }
}
export const EAR_MODES: { mode: EarMode; title: string; text: string; min: number }[] = [
  { mode: 'direction', title: 'Höher oder tiefer', text: 'Zwei Töne vergleichen', min: 1 },
  { mode: 'steps', title: 'Schritt oder Sprung', text: 'Benachbart oder weiter weg?', min: 1 },
  { mode: 'intervals', title: 'Intervalle', text: 'Terz, Quinte, Oktave und mehr', min: 3 },
  { mode: 'majmin', title: 'Dur oder Moll', text: 'Hell und dunkel unterscheiden', min: 4 },
  { mode: 'function', title: 'Stufen', text: 'Eins, Vier oder Fünf?', min: 5 },
  { mode: 'sevenths', title: 'Septakkorde', text: 'Dominant, Moll, Major', min: 8 },
]

const CHORDS: string[][] = [
  ['C', 'F', 'G'], ['C', 'F', 'G'], ['C', 'F', 'G', 'Am'],
  ['C', 'Dm', 'Em', 'F', 'G', 'Am'],
  ['C', 'Dm', 'Em', 'F', 'G', 'Am', 'D', 'A', 'G7'],
  ['Am', 'Dm', 'E', 'Gm', 'Bb', 'C7', 'D7', 'E7', 'F', 'A'],
  ['D', 'Bm', 'A', 'E', 'Bb', 'Gm', 'Csus4', 'Gsus4', 'Dsus2', 'Em', 'F'],
  ['C7', 'F7', 'G7', 'Dm7', 'Am7', 'Cmaj7', 'Fmaj7', 'Em7', 'Bb7', 'D7'],
  ['Eb', 'Ab', 'Cm', 'Fm', 'B', 'F#m', 'C#m', 'D7', 'A7', 'E7', 'Bdim'],
  ['Eb', 'Ab', 'Cm', 'Fm7', 'Bb7', 'Ebmaj7', 'F#m7', 'B7', 'Emaj7', 'Bm7b5', 'Adim7', 'Caug'],
]
export const chordsFor = (unit: number, count = 10): ChordsCfg => ({ names: CHORDS[clamp(unit) - 1], inversions: unit >= 4, count })

const FIVE = [
  'c4/8@1 d4@2 e4@3 f4@4 g4/4@5 f4/8@4 e4@3 | d4@2 e4@3 f4@4 d4@2 c4/2@1',
  'c4/4@1 e4@3 d4@2 f4@4 | e4@3 g4@5 f4@4 d4@2 | c4/1@1',
  'c4/8@1 e4@3 d4@2 f4@4 e4@3 g4@5 f4@4 d4@2 | c4/8@1 e4@3 d4@2 f4@4 e4@3 d4@2 c4/4@1',
  'g4/4@5 e4@3 f4@4 d4@2 | e4@3 c4@1 d4/2@2 | g4/4@5 e4@3 f4@4 d4@2 | c4/1@1',
]
const FIVE_L = [
  'c3/8@5 d3@4 e3@3 f3@2 g3/4@1 f3/8@2 e3@3 | d3@4 e3@3 f3@2 d3@4 c3/2@5',
  'c3/4@5 e3@3 d3@4 f3@2 | e3@3 g3@1 f3@2 d3@4 | c3/1@5',
  'c3/8@5 e3@3 d3@4 f3@2 e3@3 g3@1 f3@2 d3@4 | c3/8@5 e3@3 d3@4 f3@2 e3@3 d3@4 c3/4@5',
  'g3/4@1 e3@3 f3@2 d3@4 | e3@3 c3@5 d3/2@4 | g3/4@1 e3@3 f3@2 d3@4 | c3/1@5',
]
export function warmups(unit: number, seed: number, n: number): PieceDef[] {
  const u = clamp(unit)
  if (u <= 2) {
    const plain = [1, 3]
    const i = plain[seed % 2]
    const j = plain[(seed + 1) % 2]
    const r = ex('Fünf Finger, rechts', 'C', [4, 4], 72, FIVE[i])
    const l = ex('Fünf Finger, links', 'C', [4, 4], 66, FIVE_L[j].split('|').map(() => 'r/1').join('|'), FIVE_L[j])
    const b = ex('Fünf Finger, beide Hände', 'C', [4, 4], 60, FIVE[j], FIVE_L[j])
    return (u === 1 ? [r, ex('Fünf Finger, Variante', 'C', [4, 4], 72, FIVE[j]), l] : [l, b, r]).slice(0, n)
  }
  const five = ex('Fünf Finger, beide Hände', 'C', [4, 4], 66, FIVE[seed % 4], FIVE_L[seed % 4])
  if (u <= 4) {
    return [five, scaleExercise('C', { contrary: true, tempo: 60 }), progression('warm-kad', 'Akkorde wechseln', 'C', ['C', 'F', 'G7', 'C'], 'half', 66)].slice(0, n)
  }
  const keys = u === 5 ? ['C', 'G', 'F'] : u === 6 ? ['Am', 'Dm', 'G', 'F'] : u === 7 ? ['D', 'Em', 'G', 'C', 'Am'] : u === 8 ? ['Bb', 'D', 'F', 'Gm'] : ['A', 'D', 'Bb', 'E', 'Cm', 'Am', 'Eb', 'G']
  const k = keys[seed % keys.length]
  const k2 = keys[(seed + 1) % keys.length]
  const minor = k.endsWith('m')
  const tempo = u >= 9 ? 72 : 60 + u * 3
  return [
    scaleExercise(k, { harmonic: minor, octaves: u >= 9 ? 2 : 1, tempo }),
    arpeggioExercise(k, 'both', 72 + u * 2),
    u >= 7 ? scaleExercise(k2, { harmonic: k2.endsWith('m'), contrary: !k2.endsWith('m'), tempo }) : five,
  ].slice(0, n)
}

export const SCALE_KEYS = ['C', 'G', 'D', 'A', 'E', 'F', 'Bb', 'Eb', 'Am', 'Em', 'Bm', 'Dm', 'Gm', 'Cm']

export const sightFor = (unit: number, seed: number) =>
  sightReading(seeded(seed * 7919 + 13), { level: Math.max(1, Math.min(6, Math.ceil(unit * 0.62))), hand: unit <= 1 ? 'R' : 'both' })

const BLUES = [0, 3, 5, 6, 7, 10]
export const JAMS: (JamDef & { id: string; title: string; min: number })[] = [
  { id: 'white', title: 'Weiße Tasten in a-Moll', min: 1, chords: ['Am', 'F', 'C', 'G'], style: 'ballad', tempo: 72, scale: [9, 0, 2, 4, 7], scaleName: 'a-Moll-Pentatonik', root: 9 },
  { id: 'pop', title: 'Vier-Akkorde-Pop', min: 4, chords: ['C', 'G', 'Am', 'F'], style: 'pop', tempo: 88, scale: [0, 2, 4, 7, 9], scaleName: 'C-Dur-Pentatonik', root: 0 },
  { id: 'popg', title: 'Roadtrip in G', min: 5, chords: ['G', 'D', 'Em', 'C'], style: 'pop', tempo: 96, scale: [7, 9, 11, 2, 4], scaleName: 'G-Dur-Pentatonik', root: 7 },
  { id: 'dorian', title: 'Nachtfahrt in d-Moll', min: 6, chords: ['Dm', 'Bb', 'F', 'C'], style: 'pop', tempo: 84, scale: [2, 5, 7, 9, 0], scaleName: 'd-Moll-Pentatonik', root: 2 },
  { id: 'blues', title: 'Blues in C', min: 8, chords: ['C7', 'F7', 'C7', 'C7', 'F7', 'F7', 'C7', 'C7', 'G7', 'F7', 'C7', 'G7'], style: 'blues', tempo: 96, scale: BLUES, scaleName: 'C-Blues', root: 0 },
  { id: 'bluesg', title: 'Blues in G', min: 8, chords: ['G7', 'C7', 'G7', 'G7', 'C7', 'C7', 'G7', 'G7', 'D7', 'C7', 'G7', 'D7'], style: 'blues', tempo: 104, scale: BLUES.map((x) => (x + 7) % 12), scaleName: 'G-Blues', root: 7 },
  { id: 'jazz', title: 'Zwei – fünf – eins', min: 8, chords: ['Dm7', 'G7', 'Cmaj7', 'Am7'], style: 'swing', tempo: 108, scale: [0, 2, 4, 5, 7, 9, 11], scaleName: 'C-Dur', root: 0 },
]
