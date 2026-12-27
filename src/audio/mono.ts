import type { DetectorOptions, Frame, Onset } from './detector.ts'

/** Klingende Töne, die eine B-Trompete in dieser App hergibt, mit etwas Luft: d bis d''' */
export const HORN_LOW = 50
export const HORN_HIGH = 86

/** Erst glätten, dann nur jeden zweiten Wert nehmen: Das Metronom (6 und 8 kHz) fällt dabei fast ganz weg */
const SMOOTH = 7
const STEP = 2
/** Vergleichsstrecke für die Tonhöhe (s): lang genug für den tiefsten Ton, kurz genug für Achtel */
const SPAN = 0.024
/** So deutlich muss sich die Schwingung wiederholen, damit sie als Ton gilt */
const CLEAR = 0.7
/** Die kürzeste Periode, die fast so gut passt wie die beste, ist die richtige; längere sind Vielfache davon */
const FIRST = 0.9
/** So lange (s) muss eine Tonhöhe stehen, bevor sie zählt. Kiekser beim Ansetzen sind kürzer. */
const HOLD = 0.06
/** Schiefe Töne länger abwarten: Trompetentöne beginnen oft daneben und stehen meist erst nach 0,1 s, einzelne nach 0,3 s */
const HOLD_BENT = 0.2
const BENT = 0.15
/** „Steht“ heißt: Alle Werte liegen so dicht (Halbtöne) beieinander */
const STEADY = 0.2
/** Springt die Tonhöhe so weit (Halbtöne), ist es ein anderer Ton. Langsames Wandern zählt nicht. */
const JUMP = 0.6
/** So schnell (s) folgt der Vergleichswert einem wandernden Ton */
const FOLLOW = 0.2
/** So lange (s) darf ein Ton aussetzen, ohne dass danach ein neuer beginnt */
const GAP = 0.05
/** Zungenstoß: Der Ton fällt kurz um so viel dB ab und kommt mindestens so schnell (s) wieder */
const DIP = 6
const RISE = 0.05
/** So lange (s) schwankt die Lautstärke nach dem Ansetzen, ohne dass neu angestoßen wurde */
const AGAIN = 0.17
/** Raster der Lautstärkekurve (s) und Länge ihres Fensters */
const TICK = 0.004
const LOUD = 0.012

/**
 * Tonerkennung für die Trompete. Sie spielt immer nur einen Ton, deshalb genügt es, die Schwingung mit sich
 * selbst zu vergleichen. Ein neuer Ton ist eine neue, stehende Tonhöhe oder derselbe Ton nach einem Zungenstoß.
 * Die Klaviererkennung taugt hier nicht: Sie wartet auf den Hammerschlag und meldet beim Vibrato immer neue Töne.
 */
export class HornDetector {
  readonly sampleRate: number
  a4: number
  gate: number
  private low: Float32Array
  private corr: Float32Array
  /** Der Ton, der gerade gilt, seine wandernde Tonhöhe und wann er zuletzt zu hören war */
  private cur: number | null = null
  private ref = 0
  private seen = -1
  private lastOnset = -1
  /** Tonhöhen seit dem letzten Aussetzer, die noch keinen Ton ergeben haben */
  private run: { t: number; p: number }[] = []
  /** Wann dieser Anwärter begann */
  private begin = -1
  /** Zeitpunkt, zu dem ein Zungenstoß wieder laut wurde und noch keinen Ton ergeben hat */
  private struck = -1
  /** Lautstärkekurve der letzten Zeit (dB), der jüngste Wert zuletzt */
  private loud: { t: number; db: number }[] = []
  private recent: number[] = []

  constructor(sampleRate: number, opts: DetectorOptions = {}) {
    this.sampleRate = sampleRate
    this.a4 = opts.a4 ?? 440
    this.gate = opts.gate ?? -50
    this.low = new Float32Array(8192 / STEP)
    this.corr = new Float32Array(Math.ceil(this.lagOf(HORN_LOW - 1)) + 2)
  }

  setTuning(a4: number) { this.a4 = a4 }

  reset() {
    this.cur = null
    this.run = []
    this.seen = this.lastOnset = this.struck = -1
    this.loud = []
    this.recent = []
  }

  private lagOf(midi: number) { return this.sampleRate / STEP / (440 * 2 ** ((midi - 69) / 12)) }

  /** buf: die letzten 8192 Werte, time in Sekunden */
  process(buf: Float32Array, time: number): Frame {
    let peak = 0
    for (let i = 4096; i < 8192; i++) { const a = Math.abs(buf[i]); if (a > peak) peak = a }
    this.soften(buf)
    this.listen(time)
    const level = this.loud.at(-1)?.db ?? -120
    const onsets: Onset[] = []
    const p = level < this.gate ? null : this.measure()
    this.follow(p, time, onsets)
    let pitch: Frame['pitch'] = null
    if (p !== null && this.cur !== null && Math.abs(p - this.ref) <= JUMP) {
      // Mittlerer Wert der letzten Bilder, damit die Anzeige nicht zittert
      this.recent = [...this.recent, p].slice(-7)
      const mid = median(this.recent.slice())
      if (Math.abs(mid - this.cur) > JUMP) this.cur = Math.round(mid)
      pitch = { midi: this.cur, cents: Math.round((mid - this.cur) * 100) }
    } else this.recent = []
    return { time, level, act: NONE, onsets, pitch, clipped: peak > 0.98 }
  }

  private soften(buf: Float32Array) {
    const { low } = this
    let sum = 0
    for (let i = 0; i < SMOOTH; i++) sum += buf[i]
    for (let k = 0; k < low.length; k++) {
      const i = k * STEP
      low[k] = sum / SMOOTH
      for (let j = 0; j < STEP; j++) if (i + j + SMOOTH < buf.length) sum += buf[i + j + SMOOTH] - buf[i + j]
    }
    // Ein Gleichanteil sähe wie eine perfekte Schwingung aus
    const mean = low.reduce((a, x) => a + x, 0) / low.length
    for (let k = 0; k < low.length; k++) low[k] -= mean
  }

  /** Lautstärkekurve lückenlos fortschreiben, gleich wie viel Zeit seit dem letzten Bild vergangen ist */
  private listen(time: number) {
    const { low, loud } = this
    const rate = this.sampleRate / STEP
    const n = Math.round(LOUD * rate)
    const from = Math.max(loud.at(-1)?.t ?? time - TICK, time - (low.length - n) / rate)
    for (let k = 1; from + k * TICK <= time + 1e-9; k++) {
      const t = from + k * TICK
      const end = low.length - Math.round((time - t) * rate)
      let e = 0
      for (let i = end - n; i < end; i++) e += low[i] * low[i]
      const db = 10 * Math.log10(e / n + 1e-12)
      loud.push({ t, db })
      this.tongue(t, db)
    }
    while (loud.length && loud[0].t < time - 0.3) loud.shift()
  }

  /** Kurzer Einbruch der Lautstärke mit schnellem Wiederanstieg: Die Zunge hat neu angestoßen */
  private tongue(t: number, db: number) {
    if (t - Math.max(this.lastOnset, this.struck, this.run.length ? this.begin : -1) < AGAIN || db < this.gate) return
    const { loud } = this
    let low = Infinity
    let at = 0
    for (let i = loud.length - 1; i >= 0 && loud[i].t >= t - RISE; i--) if (loud[i].db < low) { low = loud[i].db; at = i }
    if (db - low < DIP) return
    let before = -Infinity
    for (let i = at; i >= 0 && loud[i].t >= loud[at].t - 0.2; i--) if (loud[i].db > before) before = loud[i].db
    if (before - low >= DIP) this.struck = t
  }

  /** Tonhöhe als Midi-Nummer mit Nachkommastellen, null ohne klaren Ton */
  private measure(): number | null {
    const { low, corr } = this
    const n = Math.round((SPAN * this.sampleRate) / STEP)
    const from = Math.floor(this.lagOf(HORN_HIGH + 1))
    const to = corr.length - 1
    // Die verglichenen Strecken liegen um die Verschiebung auseinander, beide enden möglichst spät
    const a = low.length - n
    let ea = 0
    for (let i = a; i < a + n; i++) ea += low[i] * low[i]
    let eb = 0
    for (let i = a - from + 1; i < a - from + 1 + n; i++) eb += low[i] * low[i]
    let best = 0
    for (let lag = from; lag <= to; lag++) {
      const b = a - lag
      eb += low[b] * low[b] - low[b + n] * low[b + n]
      let s = 0
      for (let i = 0; i < n; i++) s += low[a + i] * low[b + i]
      const v = (2 * s) / (ea + eb + 1e-12)
      corr[lag] = v
      if (v > best) best = v
    }
    if (best < CLEAR) return null
    for (let lag = from + 1; lag < to; lag++) {
      if (corr[lag] < best * FIRST || corr[lag] < corr[lag - 1] || corr[lag] < corr[lag + 1]) continue
      return this.fine(lag, a, n)
    }
    return null
  }

  /** Genaue Periode: über mehrere Schwingungen gemessen, mit Parabel zwischen den Werten */
  private fine(lag: number, a: number, n: number): number {
    const { low } = this
    const at = (d: number) => {
      let s = 0
      let ea = 0
      let eb = 0
      for (let i = a; i < a + n; i++) { s += low[i] * low[i - d]; ea += low[i] ** 2; eb += low[i - d] ** 2 }
      return (2 * s) / (ea + eb + 1e-12)
    }
    const peak = (d: number) => {
      const [x, y, z] = [at(d - 1), at(d), at(d + 1)]
      const c = x - 2 * y + z
      return c < 0 ? d + Math.max(-1, Math.min(1, (x - z) / (2 * c))) : d
    }
    let period = peak(lag)
    for (let k = 2; k * period < 0.02 * this.sampleRate / STEP; k++) period = peak(Math.round(k * period)) / k
    return 69 + 12 * Math.log2(this.sampleRate / STEP / period / this.a4)
  }

  private follow(p: number | null, time: number, out: Onset[]) {
    if (p === null) {
      this.settle(HOLD, out)
      this.run = []
      if (this.cur !== null && time - this.seen > GAP) this.cur = null
      return
    }
    if (this.cur !== null && Math.abs(p - this.ref) <= JUMP) {
      this.ref += (p - this.ref) * Math.min(1, (time - this.seen) / FOLLOW)
      this.seen = time
      if (this.struck <= this.lastOnset) { this.run = []; return }
    }
    // Kurze Töne enden, bevor die lange Wartezeit um ist: dann zählt, was bis zum Sprung stand
    const last = this.run.at(-1)
    if (last && (Math.abs(p - last.p) > JUMP || this.struck > this.begin + 0.05) && this.settle(HOLD, out)) this.run = []
    // Er begann, als es laut wurde; ohne Zungenstoß etwa eine halbe Vergleichsstrecke vor dem ersten Bild
    if (!this.run.length) this.begin = this.struck > this.lastOnset && time - this.struck < 0.12 ? this.struck : time - SPAN / 2
    this.run.push({ t: time, p })
    if (this.settle(HOLD_BENT, out)) this.run = []
  }

  /** Steht die Tonhöhe am Ende von `run` ruhig, beginnt damit ein neuer Ton. Schiefe Töne brauchen dafür `bent` Sekunden. */
  private settle(bent: number, out: Onset[]): boolean {
    const { run } = this
    if (run.length < 3) return false
    const end = run.at(-1)!.t
    const mid = median(run.filter((x) => end - x.t <= HOLD).map((x) => x.p))
    let i = run.length
    while (i > 0 && Math.abs(run[i - 1].p - mid) <= STEADY) i--
    const midi = Math.round(mid)
    if (run.length - i < 3 || end - run[i].t < (Math.abs(mid - midi) > BENT ? bent : HOLD) || midi < HORN_LOW || midi > HORN_HIGH) return false
    this.cur = midi
    this.ref = mid
    this.seen = end
    this.lastOnset = Math.max(this.begin, this.lastOnset + 1e-3)
    this.recent = []
    out.push({ midi, time: this.lastOnset, strength: 1, cents: Math.round((mid - midi) * 100) })
    return true
  }
}
const median = (x: number[]) => x.sort((a, b) => a - b)[x.length >> 1]
const NONE = new Float32Array(0)
