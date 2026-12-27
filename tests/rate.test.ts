import { describe, expect, it } from 'vitest'
import { RATE, RateFit, SPAN } from '../src/audio/rate.ts'
import { Detector } from '../src/audio/detector.ts'

/** Klavierähnliche Töne im Abstand `gap`, aufgenommen mit `sr` Werten je Sekunde */
function take(sr: number, tune: number[], gap: number): Float32Array {
  const out = new Float32Array(Math.ceil(sr * (tune.length * gap + 1)))
  tune.forEach((m, n) => {
    const f = 440 * 2 ** ((m - 69) / 12)
    const from = Math.round((0.3 + n * gap) * sr)
    for (let i = 0; i < sr * (gap + 0.2) && from + i < out.length; i++) {
      const t = i / sr
      const env = Math.min(1, t / 0.004) * Math.exp(-t * 2.5) * (t < gap - 0.03 ? 1 : Math.exp(-(t - gap + 0.03) / 0.03))
      for (let k = 1; k <= 8 && k * f < sr * 0.45; k++) out[from + i] += 0.12 * 0.6 ** (k - 1) * env * Math.sin(2 * Math.PI * k * f * t)
    }
  })
  for (let i = 0; i < out.length; i++) out[i] += (((i * 7919) % 1000) / 1000 - 0.5) * 0.0004
  return out
}
function hear(sr: number, tune: number[], gap: number, fit: Pick<RateFit, 'rate' | 'size' | 'fit'> = new RateFit(sr)): number[] {
  const wave = take(sr, tune, gap)
  const d = new Detector(fit.rate, { gate: -58 })
  const raw = new Float32Array(fit.size)
  const got: number[] = []
  for (let t = 0.1; t * sr < wave.length; t += 0.022) {
    const end = Math.floor(t * sr)
    raw.fill(0)
    raw.set(wave.subarray(Math.max(0, end - fit.size), end), fit.size - Math.min(end, fit.size))
    for (const o of d.process(fit.fit(raw), t).onsets) got.push(o.midi)
  }
  return got
}

describe('Tonqualität des Mikrofons', () => {
  it('lässt übliche Werte unverändert', () => {
    for (const sr of [44100, 48000]) {
      const f = new RateFit(sr)
      const raw = new Float32Array(SPAN)
      expect([f.rate, f.size, f.fit(raw) === raw]).toEqual([sr, SPAN, true])
    }
  })
  it('verlangt eine Größe, die der Browser annimmt, und genug Rohwerte', () => {
    for (const sr of [8000, 11025, 16000, 22050, 24000, 32000, 88200, 96000, 192000]) {
      const f = new RateFit(sr)
      expect(Number.isInteger(Math.log2(f.size)) && f.size <= 32768, String(sr)).toBe(true)
      expect(f.size).toBeGreaterThanOrEqual(((SPAN - 1) * sr) / RATE + 4)
      const out = f.fit(new Float32Array(f.size).fill(0.5))
      expect([out.length, Math.min(...out), Math.max(...out)]).toEqual([SPAN, 0.5, 0.5])
    }
  })
  it('hört mit Headset-Qualität dieselben Töne wie mit dem eingebauten Mikrofon', () => {
    const same = [64, 64, 64, 64]
    const low = [48, 50, 52, 53, 55]
    for (const sr of [48000, 24000, 16000]) {
      expect(hear(sr, same, 0.3), `${sr}, gleicher Ton`).toEqual(same)
      expect(hear(sr, low, 0.16), `${sr}, tiefer Lauf`).toEqual(low)
      if (sr === 48000) continue
      // Gegenprobe: Ohne Umrechnung gehen Wiederholungen unter, und es kommen erfundene Töne dazu
      const plain = { rate: sr, size: SPAN, fit: (b: Float32Array) => b }
      expect(hear(sr, same, 0.3, plain).filter((m) => m === 64)).toHaveLength(1)
      expect(hear(sr, low, 0.16, plain).length).toBeGreaterThan(low.length)
    }
  })
})
