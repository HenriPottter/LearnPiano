import { sounding } from '../music/trumpet.ts'

/** So lange (s) darf ein Ton aussetzen, ohne dass er als beendet gilt */
const GAP = 0.2
/** Ansetzen und Absetzen (s) schwanken immer und zählen nicht für die Ruhe */
const ATTACK = 0.25
const RELEASE = 0.12
/** Kürzere Fetzen (s) sind Geräusche, keine Versuche */
const NOISE = 0.08
/** So weit (Halbtöne) darf ein Ton neben der richtigen Höhe liegen: Der nächste Naturton ist weit weg, Anfänger liegen oft daneben */
const NEAR = 0.8

export interface Tone {
  /** Notierter Ton aus der Auswahl, null = ein anderer */
  note: number | null
  /** Gehörte Höhe, notiert, für den Hinweis bei einem anderen Ton */
  heard: number
  /** Abstand zur richtigen Höhe in Cent */
  cents: number
  secs: number
  /** Schwankung um die eigene Mitte in Cent: Vier von fünf Messwerten liegen näher */
  spread: number
}

/**
 * Teilt, was das Mikrofon misst, in einzelne Töne. Ein Ton endet mit der Stille danach oder wenn ein anderer
 * beginnt. Beurteilt werden nur Höhe und Dauer, mehr hört das Mikrofon nicht.
 */
export class ToneTracker {
  private notes: number[]
  private at: { t: number; p: number }[] = []
  private last = -1
  /** Der Rest eines Tons, der schon gezählt hat */
  private rest = false
  constructor(notes: number[]) { this.notes = notes }

  private noteAt(p: number) { return this.notes.find((n) => Math.abs(sounding(n) - p) <= NEAR) ?? null }
  /** Der klingende Ton, null bei Stille */
  get now(): Tone | null {
    if (!this.at.length || this.rest) return null
    const begin = this.at[0].t
    const p = this.at[this.at.length - 1].p
    const note = this.noteAt(p)
    const mid = this.at.filter((x) => x.t >= begin + ATTACK && x.t <= this.last - RELEASE).map((x) => x.p).sort((a, b) => a - b)
    const median = mid[mid.length >> 1] ?? p
    const off = mid.map((x) => Math.abs(x - median)).sort((a, b) => a - b)
    const heard = Math.round(p - sounding(0))
    return { note, heard, cents: Math.round((p - sounding(note ?? heard)) * 100), secs: this.last - begin, spread: Math.round((off[Math.floor(off.length * 0.8)] ?? 0) * 100) }
  }
  /** Ein Messwert: klingende Höhe in Halbtönen mit Nachkommastellen oder null. Liefert den Ton, der damit zu Ende ist. */
  feed(t: number, p: number | null): Tone | null {
    let done: Tone | null = null
    if (this.at.length && t - this.last > GAP) { done = this.now; this.at = []; this.rest = false }
    if (p === null) return done && done.secs >= NOISE ? done : null
    const head = this.at[0]
    // Ein anderer Ton beginnt, ohne dass es dazwischen still war
    if (head && this.noteAt(p) !== this.noteAt(this.at[this.at.length - 1].p) && Math.abs(p - this.at[this.at.length - 1].p) > NEAR) { done = this.now; this.at = []; this.rest = false }
    this.at.push({ t, p })
    this.last = t
    return done && done.secs >= NOISE ? done : null
  }
  /** Der klingende Ton hat gezählt. Der nächste beginnt erst nach dem Absetzen. */
  take(): Tone | null { const x = this.now; this.rest = true; return x }
}

/** Wie streng ein Ton beurteilt wird, alles außer `length` in Cent */
export interface Measure {
  /** Bis zu so viel Schwankung ist ein Ton ruhig */
  steady: number
  /** Ab so viel Schwankung ist er ganz unruhig */
  shaky: number
  /** Bis zu so viel neben der richtigen Höhe heißt „stimmt“ */
  fine: number
  /** Dieser Anteil der verlangten Zeit genügt für einen ganz gehaltenen Ton */
  length: number
}
/** Maßstab nach 0 bis 5 bestandenen Stufen in „Ton und Ansatz“. Am Anfang weit, denn erst mit der Zeit halten die Lippen die Höhe. */
const LADDER: Measure[] = [
  { steady: 35, shaky: 100, fine: 40, length: 0.85 },
  { steady: 26, shaky: 80, fine: 32, length: 0.88 },
  { steady: 19, shaky: 62, fine: 26, length: 0.91 },
  { steady: 15, shaky: 52, fine: 22, length: 0.93 },
  { steady: 12, shaky: 45, fine: 20, length: 0.95 },
  { steady: 10, shaky: 40, fine: 15, length: 0.95 },
]
/** Der Maßstab wächst mit der Stufe und dazwischen mit dem Kreis (0 bis 100), ohne Sprung beim Bestehen */
export function measureOf({ level, points }: { level: number; points: number }): Measure {
  const at = Math.max(0, Math.min(LADDER.length - 1, level + points / 100))
  const a = LADDER[Math.floor(at)]
  const b = LADDER[Math.ceil(at)]
  const mix = (k: keyof Measure) => a[k] + (b[k] - a[k]) * (at % 1)
  return { steady: Math.round(mix('steady')), shaky: mix('shaky'), fine: mix('fine'), length: mix('length') }
}
/** Wie viel Zeit ein Ton in einem Stück bekommt, in Sekunden */
export interface Grace {
  /** So viel zu spät darf ein richtiger Ton kommen und gilt noch als im Takt */
  late: number
  /** So lange darf er sich suchen: Ein falscher Ton kurz davor gehört zum Ansetzen */
  settle: number
}
/** Nach 0 bis 5 bestandenen Stufen in „Zunge und Bindung“. Die letzte Zeile ist so streng wie die feste Bewertung bis 2.8. */
const GRACE: Grace[] = [
  { late: 0.4, settle: 0.45 },
  { late: 0.32, settle: 0.36 },
  { late: 0.25, settle: 0.28 },
  { late: 0.2, settle: 0.2 },
  { late: 0.15, settle: 0.14 },
  { late: 0.11, settle: 0.1 },
]
/** Wächst wie der Maßstab für lange Töne ohne Sprung mit. „Locker“ bleibt beim Anfang, „Genau“ ist gleich beim Ende. */
export function graceOf({ level, points }: { level: number; points: number }, strict: 'locker' | 'normal' | 'genau'): Grace {
  const top = GRACE.length - 1
  const at = strict === 'locker' ? 0 : strict === 'genau' ? top : Math.max(0, Math.min(top, level + points / 100))
  const [a, b] = [GRACE[Math.floor(at)], GRACE[Math.ceil(at)]]
  return { late: a.late + (b.late - a.late) * (at % 1), settle: a.settle + (b.settle - a.settle) * (at % 1) }
}
/** Punkte für einen langen Ton: Die Länge zählt voll, eine unruhige Tonhöhe kostet höchstens 40 Prozent */
export function holdScore(secs: number, target: number, spread: number, m: Measure): number {
  const length = Math.min(1, secs / (target * m.length))
  const shake = Math.max(0, Math.min(1, (spread - m.steady) / (m.shaky - m.steady)))
  return Math.round(100 * length * (1 - 0.4 * shake))
}
/** Punkte fürs Ansetzen: wie viele der Versuche gleich ansprachen */
export const startScore = (good: number, tries: number) => (tries ? Math.round((100 * good) / tries) : 0)
