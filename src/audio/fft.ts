/** Radix-2-FFT für reelle Signale; liefert Beträge der ersten n/2 Bins. */
export class FFT {
  readonly n: number
  private cos: Float32Array
  private sin: Float32Array
  private rev: Uint32Array
  private re: Float32Array
  private im: Float32Array

  constructor(n: number) {
    if (n & (n - 1)) throw new Error('FFT-Länge muss eine Zweierpotenz sein')
    this.n = n
    this.cos = new Float32Array(n / 2)
    this.sin = new Float32Array(n / 2)
    for (let i = 0; i < n / 2; i++) {
      this.cos[i] = Math.cos((2 * Math.PI * i) / n)
      this.sin[i] = Math.sin((2 * Math.PI * i) / n)
    }
    this.rev = new Uint32Array(n)
    const bits = Math.log2(n)
    for (let i = 0; i < n; i++) {
      let r = 0
      for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b)
      this.rev[i] = r
    }
    this.re = new Float32Array(n)
    this.im = new Float32Array(n)
  }

  magnitudes(input: Float32Array, window: Float32Array, out: Float32Array): void {
    const { n, re, im, rev, cos, sin } = this
    for (let i = 0; i < n; i++) {
      const j = rev[i]
      re[i] = input[j] * window[j]
      im[i] = 0
    }
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1
      const step = n / size
      for (let i = 0; i < n; i += size) {
        for (let j = i, k = 0; j < i + half; j++, k += step) {
          const l = j + half
          const tr = re[l] * cos[k] + im[l] * sin[k]
          const ti = im[l] * cos[k] - re[l] * sin[k]
          re[l] = re[j] - tr
          im[l] = im[j] - ti
          re[j] += tr
          im[j] += ti
        }
      }
    }
    const m = Math.min(out.length, n / 2)
    for (let i = 0; i < m; i++) out[i] = Math.hypot(re[i], im[i])
  }
}

export function hann(n: number): Float32Array {
  const w = new Float32Array(n)
  for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)
  return w
}
