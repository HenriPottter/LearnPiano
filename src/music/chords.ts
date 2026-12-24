import { accText, letterName, midiPitch, parsePitch, pitchKey, type NameSystem } from './pitch.ts'

export interface Chord {
  root: number
  quality: string
  intervals: number[]
  bass: number
  flats: boolean
}

export const QUALITIES: Record<string, { iv: number[]; label: string }> = {
  '': { iv: [0, 4, 7], label: 'Dur' },
  m: { iv: [0, 3, 7], label: 'Moll' },
  '7': { iv: [0, 4, 7, 10], label: 'Dominantseptakkord' },
  m7: { iv: [0, 3, 7, 10], label: 'Mollseptakkord' },
  maj7: { iv: [0, 4, 7, 11], label: 'großer Septakkord' },
  dim: { iv: [0, 3, 6], label: 'vermindert' },
  m7b5: { iv: [0, 3, 6, 10], label: 'halbvermindert' },
  dim7: { iv: [0, 3, 6, 9], label: 'vermindert mit Septime' },
  aug: { iv: [0, 4, 8], label: 'übermäßig' },
  sus4: { iv: [0, 5, 7], label: 'Quartvorhalt' },
  sus2: { iv: [0, 2, 7], label: 'Sekundvorhalt' },
  '6': { iv: [0, 4, 7, 9], label: 'Sextakkord' },
  add9: { iv: [0, 4, 7, 14], label: 'mit None' },
  '9': { iv: [0, 4, 7, 10, 14], label: 'Nonenakkord' },
}

const RE = /^([A-G])(#|b)?(maj7|m7b5|m7|dim7|dim|aug|sus4|sus2|add9|m|6|7|9)?(?:\/([A-G])(#|b)?)?$/

export function parseChord(name: string): Chord {
  const m = RE.exec(name)
  if (!m) throw new Error(`Unbekannter Akkord: ${name}`)
  const pc = (l: string, a?: string) => parsePitch(`${l.toLowerCase()}${a ?? ''}4`).midi % 12
  const root = pc(m[1], m[2])
  const quality = m[3] ?? ''
  const flatKeys = [5, 10, 3, 8, 1]
  return {
    root, quality, intervals: QUALITIES[quality].iv,
    bass: m[4] ? pc(m[4], m[5]) : root,
    flats: m[2] === 'b' || (!m[2] && flatKeys.includes(root)) || ['m', 'm7', '7', 'dim', 'm7b5'].includes(quality) && [0, 2, 5, 7].includes(root),
  }
}

/** "Bb7" → "B7" in deutscher Schreibweise, "Bm" → "Hm" */
export function chordLabel(name: string, sys: NameSystem): string {
  if (sys === 'int') return name.replace(/b(?=\W|$|m|7|\d|s|a)/, (x, i) => (i === 1 ? '♭' : x)).replace('#', '♯')
  return name
    .replace(/^([A-G])(#|b)?/, (_, l: string, a?: string) => letterName(l.toLowerCase(), a === '#' ? 1 : a === 'b' ? -1 : 0, 'de'))
    .replace(/\/([A-G])(#|b)?$/, (_, l: string, a?: string) => '/' + letterName(l.toLowerCase(), a === '#' ? 1 : a === 'b' ? -1 : 0, 'de'))
}

/** Töne in enger Lage; inv = Umkehrung, der tiefste Ton liegt bei oder über `low` */
export function voicing(name: string, inv = 0, low = 60): number[] {
  const c = parseChord(name)
  let ns = c.intervals.map((i) => c.root + i)
  for (let i = 0; i < inv; i++) ns = [...ns.slice(1), ns[0] + 12]
  while (ns[0] < low) ns = ns.map((n) => n + 12)
  while (ns[0] >= low + 12) ns = ns.map((n) => n - 12)
  return ns.sort((a, b) => a - b)
}

/** Umkehrung mit kleinster Bewegung zum vorigen Akkord */
export function nearestVoicing(name: string, prev: number[] | null, low = 55): number[] {
  const n = parseChord(name).intervals.length
  const all: number[][] = []
  for (let i = 0; i < n; i++) all.push(voicing(name, i, low), voicing(name, i, low - 5))
  if (!prev) return voicing(name, 0, low)
  const mid = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length
  return all.sort((a, b) => Math.abs(mid(a) - mid(prev)) - Math.abs(mid(b) - mid(prev)))[0]
}

/** Töne eines Akkords als Buchstabe und Vorzeichen, in Terzen geschrieben: D7 hat Fis, nicht Ges */
function spelled(name: string): { pc: number; letter: string; acc: number }[] {
  const c = parseChord(name)
  const root = parsePitch(`${name[0].toLowerCase()}${/^[A-G](#|b)/.test(name) ? name[1] : ''}4`)
  const steps: Record<number, number> = { 0: 0, 2: 1, 3: 2, 4: 2, 5: 3, 6: 4, 7: 4, 8: 4, 9: 5, 10: 6, 11: 6, 14: 1 }
  const letters = 'cdefgab'
  const out = c.intervals.map((iv) => {
    const st = c.quality === 'dim7' && iv === 9 ? 6 : steps[iv]
    const letter = letters[(letters.indexOf(root.letter) + st) % 7]
    let acc = (((root.midi + iv - parsePitch(letter + '4').midi) % 12) + 12) % 12
    if (acc > 6) acc -= 12
    const plain = midiPitch(root.midi + iv)
    return { pc: (c.root + iv) % 12, ...(Math.abs(acc) > 2 ? { letter: plain.letter, acc: plain.acc } : { letter, acc }) }
  })
  const b = /\/([A-G])(#|b)?$/.exec(name)
  if (b && !out.some((x) => x.pc === c.bass)) out.push({ pc: c.bass, letter: b[1].toLowerCase(), acc: b[2] === '#' ? 1 : b[2] === 'b' ? -1 : 0 })
  return out
}
export const chordNoteNames = (name: string, sys: NameSystem): string[] => spelled(name).slice(0, parseChord(name).intervals.length).map((x) => letterName(x.letter, x.acc, sys))

/** Schreibweise eines Tons im Akkord, als Notentext wie „f#4“ */
export function chordSpeller(name: string): (midi: number) => string {
  const tones = spelled(name)
  return (midi) => {
    const t = tones.find((x) => x.pc === midi % 12)
    if (!t) return pitchKey(midiPitch(midi))
    const base = parsePitch(`${t.letter}0`).midi + t.acc
    return `${t.letter}${accText(t.acc)}${Math.round((midi - base) / 12)}`
  }
}
