export type NameSystem = 'de' | 'int'

export interface Pitch {
  /** c d e f g a b */
  letter: string
  /** -2..2 */
  acc: number
  octave: number
  midi: number
}

const SEMI: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }
const LETTERS = 'cdefgab'

export function parsePitch(s: string): Pitch {
  const m = /^([a-g])(##|#|bb|b)?(-?\d)$/.exec(s)
  if (!m) throw new Error(`Ungültige Tonhöhe: "${s}"`)
  const acc = m[2] === '#' ? 1 : m[2] === '##' ? 2 : m[2] === 'b' ? -1 : m[2] === 'bb' ? -2 : 0
  const octave = +m[3]
  return { letter: m[1], acc, octave, midi: 12 * (octave + 1) + SEMI[m[1]] + acc }
}

export function accText(acc: number): string {
  return acc > 0 ? '#'.repeat(acc) : 'b'.repeat(-acc)
}

export function pitchKey(p: Pitch): string {
  return `${p.letter}${accText(p.acc)}${p.octave}`
}

/** Deutsche Namen: H statt B, B statt Bb, Fis statt F#, Es statt Eb */
export function letterName(letter: string, acc: number, sys: NameSystem): string {
  const L = letter.toUpperCase()
  if (sys === 'int') return L + (acc > 0 ? '♯'.repeat(acc) : '♭'.repeat(-acc))
  if (letter === 'b') return acc === -1 ? 'B' : acc === -2 ? 'Heses' : 'H' + 'is'.repeat(Math.max(0, acc))
  if (acc >= 0) return L + 'is'.repeat(acc)
  if (letter === 'e' || letter === 'a') return L + 's' + 'es'.repeat(-acc - 1)
  return L + 'es'.repeat(-acc)
}

export function pitchName(p: Pitch, sys: NameSystem): string {
  return letterName(p.letter, p.acc, sys)
}

const SHARP: [string, number][] = [['c', 0], ['c', 1], ['d', 0], ['d', 1], ['e', 0], ['f', 0], ['f', 1], ['g', 0], ['g', 1], ['a', 0], ['a', 1], ['b', 0]]
const FLAT: [string, number][] = [['c', 0], ['d', -1], ['d', 0], ['e', -1], ['e', 0], ['f', 0], ['g', -1], ['g', 0], ['a', -1], ['a', 0], ['b', -1], ['b', 0]]

export function midiPitch(midi: number, flats = false): Pitch {
  const [letter, acc] = (flats ? FLAT : SHARP)[((midi % 12) + 12) % 12]
  return { letter, acc, octave: Math.floor(midi / 12) - 1, midi }
}

export function midiName(midi: number, sys: NameSystem, flats = false): string {
  const p = midiPitch(midi, flats)
  return letterName(p.letter, p.acc, sys)
}

export const isBlack = (midi: number) => [1, 3, 6, 8, 10].includes(((midi % 12) + 12) % 12)

/** Anzahl Vorzeichen im Quintenzirkel: + Kreuze, − Bes */
const FIFTHS: Record<string, number> = {
  C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, 'F#': 6, F: -1, Bb: -2, Eb: -3, Ab: -4, Db: -5, Gb: -6,
  Am: 0, Em: 1, Bm: 2, 'F#m': 3, 'C#m': 4, 'G#m': 5, Dm: -1, Gm: -2, Cm: -3, Fm: -4, Bbm: -5,
}
export function keyFifths(key: string): number {
  const f = FIFTHS[key]
  if (f === undefined) throw new Error(`Unbekannte Tonart: ${key}`)
  return f
}

/** Vorzeichen je Stammton in einer Tonart */
export function keyAccidentals(key: string): Record<string, number> {
  const n = keyFifths(key)
  const r: Record<string, number> = { c: 0, d: 0, e: 0, f: 0, g: 0, a: 0, b: 0 }
  const order = n >= 0 ? 'fcgdaeb' : 'beadgcf'
  for (let i = 0; i < Math.abs(n); i++) r[order[i]] = Math.sign(n)
  return r
}

export function keyName(key: string, sys: NameSystem): string {
  const minor = key.endsWith('m')
  const root = minor ? key.slice(0, -1) : key
  const acc = root[1] === '#' ? 1 : root[1] === 'b' ? -1 : 0
  const n = letterName(root[0].toLowerCase(), acc, sys)
  return minor ? `${n.toLowerCase()}-Moll` : `${n}-Dur`
}

/** Stammton-Schritte auf- oder abwärts innerhalb einer Tonart */
export function scaleStep(p: Pitch, steps: number, key: string): Pitch {
  const idx = LETTERS.indexOf(p.letter) + p.octave * 7 + steps
  const letter = LETTERS[((idx % 7) + 7) % 7]
  const octave = Math.floor(idx / 7)
  const acc = keyAccidentals(key)[letter]
  return parsePitch(`${letter}${accText(acc)}${octave}`)
}
