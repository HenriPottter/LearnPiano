import { FFT, hann } from './fft.ts'

export const LOW = 33 // A1
export const HIGH = 96 // C7
const NP = HIGH - LOW + 1
const MAX_HZ = 5200
/** So lange muss ein Anschlag bestehen bleiben, bevor er zählt */
const CONFIRM = 0.055
const MIN_STRENGTH = 0.14
/** Kurzes Fenster (43 ms) für die Anschlagsprüfung und die Abstände, mit denen verglichen wird */
const SHORT = 2048
const BACK = [2048, 3072, 4096, 5120]
/** So viel lauter (dB) muss der mittlere Teilton durch einen Anschlag werden. Nachklang und Schwebungen schaffen 1 bis 4. */
const STRIKE = 7
/** Eine Wiederholung erreicht mindestens diesen Anteil des vorigen Anschlags (gemessen: ab 0,45; Nachschwingen bis 0,28) */
const AGAIN = 0.36
/** So lange (s) gilt ein gesehener Anschlag */
const STRUCK = 0.12
/** Leiser als dieser Anteil der letzten Anschläge: Raumgeräusch oder Klopfen der Mechanik */
const QUIET = 0.17
/** [Abstand in Halbtönen, Faktor]: schwächer als Faktor × Nachbar = Artefakt */
const GHOSTS: [number, number][] = [
  [-1, 0.6], [1, 0.6], [-2, 0.2], [2, 0.2],
  [-12, 0.3], [12, 0.25], [-19, 0.3], [-24, 0.18], [-28, 0.3], [-31, 0.3], [24, 0.15],
]

export interface Onset {
  midi: number
  time: number
  /** 0..1, relativ zur lautesten Stimme im Moment des Anschlags */
  strength: number
  /** Nur Trompete: gemessene Abweichung von `midi` beim Ansetzen */
  cents?: number
}

export interface Frame {
  time: number
  /** Lautstärke in dBFS */
  level: number
  /** Aktivierung je Taste (Index 0 = LOW); leer, wenn die Trompete zuhört */
  act: Float32Array
  onsets: Onset[]
  /** Nur Trompete: der Ton, der gerade gehalten wird, mit Abweichung in Cent */
  pitch?: { midi: number; cents: number } | null
  /** Nur Trompete: Das Mikrofon ist übersteuert */
  clipped?: boolean
}

export interface DetectorOptions {
  a4?: number
  /** Unter diesem Pegel (dBFS) wird nichts erkannt */
  gate?: number
}

/**
 * Mehrstimmige Tonerkennung: Das Spektrum wird als nichtnegative Mischung
 * von Klavierton-Schablonen erklärt (NMF mit festen Schablonen). Ein Anschlag
 * gilt als erkannt, wenn die Aktivierung einer Taste deutlich ansteigt und
 * ihre Teiltöne dabei gemeinsam sprunghaft lauter werden. Ohne die zweite
 * Bedingung zählt ein gehaltener Ton mehrfach, weil sein Nachklang schwankt.
 */
export class Detector {
  readonly size = 8192
  readonly sampleRate: number
  a4: number
  gate: number
  private fft = new FFT(8192)
  private win = hann(8192)
  private bins: number
  private mag: Float32Array
  private fftS = new FFT(SHORT)
  private winS = hann(SHORT)
  /** Kurze Spektren des aktuellen Puffers: das neueste und die früheren, erst bei Bedarf berechnet */
  private late = new Float32Array(SHORT / 2)
  private early = BACK.map(() => new Float32Array(SHORT / 2))
  private fresh = false
  private floor = 0
  /** Stärke der letzten Anschläge, langsam vergessend */
  private ref = 0
  private refT = 0
  private spec: Float32Array
  private approx: Float32Array
  private ratio: Float32Array
  // Schablonen dünn besetzt: je Taste Bin-Bereiche mit Gewichten
  private tIdx: Int32Array[] = []
  private tVal: Float32Array[] = []
  private tSum = new Float32Array(NP)
  private h = new Float32Array(NP)
  private hist: Float32Array[] = []
  private histT: number[] = []
  private last = new Float64Array(NP).fill(-1)
  /** Stärke des letzten Anschlags jeder Taste */
  private top = new Float32Array(NP)
  /** Zeitpunkt, zu dem zuletzt ein Anschlag dieser Taste zu sehen war */
  private hit = new Float64Array(NP).fill(-1)
  private cand = new Map<number, { time: number; top: number }>()

  constructor(sampleRate: number, opts: DetectorOptions = {}) {
    this.sampleRate = sampleRate
    this.a4 = opts.a4 ?? 440
    this.gate = opts.gate ?? -58
    this.bins = Math.min(4096, Math.ceil((MAX_HZ * 8192) / sampleRate))
    this.mag = new Float32Array(this.bins)
    this.spec = new Float32Array(this.bins)
    this.approx = new Float32Array(this.bins)
    this.ratio = new Float32Array(this.bins)
    this.buildTemplates()
  }

  setTuning(a4: number) {
    this.a4 = a4
    this.buildTemplates()
  }

  reset() {
    this.hist = []
    this.histT = []
    this.last.fill(-1)
    this.hit.fill(-1)
    this.h.fill(0)
    this.cand.clear()
    this.ref = 0
  }

  private buildTemplates() {
    const binHz = this.sampleRate / this.size
    this.tIdx = []
    this.tVal = []
    for (let p = 0; p < NP; p++) {
      const midi = LOW + p
      const f0 = this.a4 * 2 ** ((midi - 69) / 12)
      // Inharmonizität steifer Saiten, grobe Werte für Klaviere
      const B = 0.00018 * 2 ** (Math.max(0, midi - 45) / 11)
      const acc = new Map<number, number>()
      const decay = midi < 48 ? 0.86 : midi < 60 ? 0.74 : midi < 72 ? 0.6 : 0.45
      for (let k = 1; k <= 14; k++) {
        const f = k * f0 * Math.sqrt(1 + B * k * k)
        if (f > MAX_HZ - 40) break
        let a = decay ** (k - 1)
        if (midi < 45 && k === 1) a = 0.45 // Grundton tiefer Saiten ist schwach
        const c = f / binHz
        const width = 1.25 + f * 0.0035 / binHz
        for (let b = Math.max(1, Math.floor(c - 3 * width)); b <= Math.min(this.bins - 1, Math.ceil(c + 3 * width)); b++) {
          const v = a * Math.exp(-0.5 * ((b - c) / width) ** 2)
          if (v > 0.004) acc.set(b, (acc.get(b) ?? 0) + v)
        }
      }
      const keys = [...acc.keys()].sort((x, y) => x - y)
      const val = new Float32Array(keys.map((k) => acc.get(k)!))
      let norm = 0
      for (const v of val) norm += v
      for (let i = 0; i < val.length; i++) val[i] /= norm
      this.tIdx.push(new Int32Array(keys))
      this.tVal.push(val)
      this.tSum[p] = 1
    }
  }

  /** buf: die letzten 8192 Samples, time in Sekunden */
  process(buf: Float32Array, time: number): Frame {
    let e = 0
    for (let i = 4096; i < 8192; i++) e += buf[i] * buf[i]
    const level = 10 * Math.log10(e / 4096 + 1e-12)
    this.fft.magnitudes(buf, this.win, this.mag)
    const { spec, mag, bins, h, approx, ratio } = this
    // Grundrauschen abziehen (gleitendes Mittel) und dynamisch stauchen
    let run = 0
    const R = 40
    for (let i = 0; i < Math.min(R, bins); i++) run += mag[i]
    for (let i = 0; i < bins; i++) {
      if (i + R < bins) run += mag[i + R]
      if (i - R - 1 >= 0) run -= mag[i - R - 1]
      const n = Math.min(bins - 1, i + R) - Math.max(0, i - R) + 1
      const v = mag[i] - 0.55 * (run / n)
      spec[i] = v > 0 ? v ** 0.6 : 0
    }
    if (level < this.gate) {
      h.fill(0)
    } else {
      let total = 0
      for (let i = 0; i < bins; i++) total += spec[i]
      h.fill(total / NP + 1e-6)
      for (let it = 0; it < 22; it++) {
        approx.fill(1e-4)
        for (let p = 0; p < NP; p++) {
          const g = h[p]
          if (g < 1e-7) continue
          const idx = this.tIdx[p]
          const val = this.tVal[p]
          for (let j = 0; j < idx.length; j++) approx[idx[j]] += g * val[j]
        }
        for (let i = 0; i < bins; i++) ratio[i] = spec[i] / approx[i]
        for (let p = 0; p < NP; p++) {
          const idx = this.tIdx[p]
          const val = this.tVal[p]
          let s = 0
          for (let j = 0; j < idx.length; j++) s += val[j] * ratio[idx[j]]
          h[p] *= s
        }
      }
    }
    const act = h.slice()
    const onsets = this.findOnsets(act, time, buf)
    return { time, level, act, onsets }
  }

  private findOnsets(act: Float32Array, time: number, buf: Float32Array): Onset[] {
    this.fresh = false
    this.ref *= Math.exp((this.refT - time) / 15)
    this.refT = time
    this.hist.push(act)
    this.histT.push(time)
    while (this.histT.length > 2 && this.histT[0] < time - 0.26) {
      this.hist.shift()
      this.histT.shift()
    }
    let max = 0
    for (const v of act) if (v > max) max = v
    const out: Onset[] = []
    if (max <= 0 || this.hist.length < 3) {
      this.cand.clear()
      return out
    }
    for (let p = 0; p < NP; p++) {
      const v = act[p]
      const c = this.cand.get(p)
      if (c) {
        if (v > c.top) c.top = v
        if (time - c.time < CONFIRM) continue
        this.cand.delete(p)
        const s = v / max
        if (s < MIN_STRENGTH || v < 0.55 * c.top) continue
        if (this.isGhost(act, p) || v < QUIET * this.ref) continue
        // Schwebende Saiten schwellen beim Halten noch einmal an, bleiben aber viel leiser als der Anschlag davor
        const since = c.time - this.last[p]
        if (this.last[p] >= 0 && v < AGAIN * this.top[p] * Math.exp(-since / 6)) continue
        this.top[p] = v
        if (v > this.ref) this.ref = v
        this.last[p] = c.time
        out.push({ midi: LOW + p, time: c.time, strength: s })
        continue
      }
      if (v < 0.12 * max || v < 0.8 || v < 0.5 * QUIET * this.ref || time - this.last[p] < 0.11) continue
      // Der Sprung der Teiltöne ist oft einige Bilder vor dem Anstieg der Aktivierung zu sehen
      if (this.struck(p, buf, time)) this.hit[p] = time
      const struck = this.hit[p] > this.last[p] && time - this.hit[p] < STRUCK
      let min = Infinity
      let peak = 0
      const fresh = this.last[p] > this.histT[0] - 0.04
      for (let i = 0; i < this.hist.length - 1; i++) {
        if (this.histT[i] <= this.last[p] + 0.04) continue
        const x = this.hist[i][p]
        // Kurz nach einem Anschlag wächst die Aktivierung noch: erst ab dem Gipfel zählen
        if (fresh && x >= peak) { peak = x; min = x } else if (x < min) min = x
      }
      if (min < Infinity && (struck ? v > 1.2 * min + 0.05 * max : v > 4 * min + 0.5 * max)) this.cand.set(p, { time, top: v })
    }
    return out
  }

  /**
   * Wurde die Taste wirklich angeschlagen? Der Hammer macht alle Teiltöne auf
   * einmal lauter. Schwebungen heben nur einzelne an, und das langsam. Neue
   * Töne daneben treffen nur die Teiltöne, die sie gemeinsam haben.
   */
  private struck(p: number, buf: Float32Array, time: number): boolean {
    const { late, early } = this
    if (!this.fresh) {
      this.fresh = true
      const at = this.size - SHORT
      this.fftS.magnitudes(buf.subarray(at), this.winS, late)
      BACK.forEach((d, i) => this.fftS.magnitudes(buf.subarray(at - d, at - d + SHORT), this.winS, early[i]))
      let top = 0
      for (let i = 3; i < late.length; i++) if (late[i] > top) top = late[i]
      this.floor = (top * 0.004) ** 2
    }
    const midi = LOW + p
    const f0 = this.a4 * 2 ** ((midi - 69) / 12)
    const B = 0.00018 * 2 ** (Math.max(0, midi - 45) / 11)
    const bin = this.sampleRate / SHORT
    const energy = (m: Float32Array, b: number) => m[b - 1] ** 2 + m[b] ** 2 + m[b + 1] ** 2 + this.floor
    // Der vorige Anschlag derselben Taste darf nicht noch einmal zählen
    const since = this.last[p] < 0 ? Infinity : (time - this.last[p]) * this.sampleRate
    for (let i = 0; i < BACK.length; i++) {
      if (BACK[i] + SHORT > since) break
      const d: number[] = []
      for (let k = 1; k <= 8; k++) {
        const f = k * f0 * Math.sqrt(1 + B * k * k)
        if (f > MAX_HZ - 40) break
        const b = Math.max(1, Math.round(f / bin))
        d.push(10 * Math.log10(energy(late, b) / energy(early[i], b)))
      }
      d.sort((x, y) => x - y)
      if (d[d.length >> 1] >= STRIKE) return true
    }
    return false
  }

  /** Obertöne und Nachbartöne eines viel stärkeren Tons aussortieren */
  private isGhost(act: Float32Array, p: number): boolean {
    const v = act[p]
    for (const [d, f] of GHOSTS) {
      const q = p + d
      if (q >= 0 && q < NP && act[q] * f > v) return true
    }
    return false
  }
}
