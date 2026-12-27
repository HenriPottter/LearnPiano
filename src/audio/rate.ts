/** Auf diesen Takt sind die Zeitfenster der Tonerkennung abgestimmt */
export const RATE = 48000
/** Länge des Ausschnitts, den die Tonerkennung bekommt (171 ms) */
export const SPAN = 8192

/**
 * Bringt die Aufnahme auf den Takt der Tonerkennung. Bluetooth-Headsets liefern oft nur 16000 oder 24000 Werte
 * je Sekunde. Unverändert ausgewertet umfasste jeder Ausschnitt dann die zwei- bis dreifache Zeit, und Töne,
 * die kurz nacheinander kommen, verschwämmen.
 */
export class RateFit {
  /** Takt der Werte, die `fit` liefert */
  readonly rate: number
  /** So viele Rohwerte werden gebraucht (Zweierpotenz, wie sie der AnalyserNode verlangt) */
  readonly size: number
  private out: Float32Array | null = null
  private step = 1

  constructor(from: number) {
    // Kleine Abweichungen wie 44100 gleicht die Tonerkennung selbst aus
    if (Math.abs(from / RATE - 1) < 0.15) { this.rate = from; this.size = SPAN; return }
    this.rate = RATE
    this.step = from / RATE
    this.out = new Float32Array(SPAN)
    this.size = 2 ** Math.ceil(Math.log2((SPAN - 1) * this.step + 4))
  }

  /** raw: die letzten `size` Rohwerte, der neueste zuletzt */
  fit(raw: Float32Array): Float32Array {
    const { out, step } = this
    if (!out) return raw
    const end = raw.length - 3
    for (let i = 0; i < SPAN; i++) {
      const x = end - (SPAN - 1 - i) * step
      const k = Math.floor(x)
      const f = x - k
      const a = raw[k - 1]
      const b = raw[k]
      const c = raw[k + 1]
      const d = raw[k + 2]
      // Kubisch durch vier Nachbarn: glatt genug, dass im ausgewerteten Bereich keine Nebentöne entstehen
      out[i] = b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))
    }
    return out
  }
}
