import { describe, expect, it } from 'vitest'
import { Detector, type Onset } from '../src/audio/detector.ts'
import { estimateHz } from '../src/audio/mic.ts'

const SR = 48000
/** Einfacher Klavierton: Teiltöne mit leichter Inharmonizität und Abklingen */
function tone(out: Float32Array, midi: number, at: number, dur: number, gain = 0.2, a4 = 440) {
  const f = a4 * 2 ** ((midi - 69) / 12)
  const n0 = Math.floor(at * SR)
  for (let k = 1; k <= 12; k++) {
    const fk = f * k * Math.sqrt(1 + 0.0003 * k * k)
    if (fk > 8000) break
    const a = gain / k ** 1.3
    for (let i = 0; i < dur * SR && n0 + i < out.length; i++) {
      const t = i / SR
      out[n0 + i] += a * Math.min(1, t / 0.004) * Math.exp(-t * (1.2 + k * 0.35)) * Math.sin(2 * Math.PI * fk * t + k)
    }
  }
}
function detect(sig: Float32Array, o = {}): Onset[] {
  const d = new Detector(SR, o)
  const all: Onset[] = []
  const buf = new Float32Array(8192)
  for (let end = 8192; end < sig.length; end += Math.round(SR * 0.022)) { buf.set(sig.subarray(end - 8192, end)); all.push(...d.process(buf, end / SR).onsets) }
  return all
}
const noise = (sec: number, lvl: number) => { let s = 1; return Float32Array.from({ length: sec * SR }, () => { s = (s * 16807) % 2147483647; return (s / 1073741823 - 1) * lvl }) }

describe('Tonerkennung', () => {
  it('erkennt eine Melodie mit Wiederholungen', () => {
    const m = [60, 62, 64, 65, 67, 67, 69, 55, 48, 72]
    const sig = noise(6, 0.0015)
    m.forEach((x, i) => tone(sig, x, 0.4 + i * 0.5, 0.48))
    const o = detect(sig)
    expect(o.filter((x) => x.strength > 0.4).map((x) => x.midi)).toEqual(m)
  })
  /** Drei Saiten je Ton, leicht gegeneinander verstimmt: Der Klang schwebt und schwillt beim Halten wieder an */
  const strings = (out: Float32Array, midi: number, at: number, dur: number) => [0, 1.1, 2.3].forEach((c) => tone(out, midi, at, dur, 0.08, 440 * 2 ** (c / 1200)))
  it('meldet eine gehaltene Taste nur einmal', () => {
    for (const m of [48, 55, 60, 64, 67, 72, 76]) {
      const sig = noise(4.5, 0.0015)
      strings(sig, m, 0.4, 4)
      expect(detect(sig).filter((x) => x.midi === m && x.strength > 0.3), `Ton ${m}`).toHaveLength(1)
    }
  })
  it('zählt jeden Anschlag, wenn dieselbe Taste wiederholt wird', () => {
    for (const m of [48, 60, 67, 76]) {
      const sig = noise(4, 0.0015)
      for (let i = 0; i < 6; i++) strings(sig, m, 0.4 + i * 0.5, 0.42)
      expect(detect(sig).filter((x) => x.midi === m && x.strength > 0.3), `Ton ${m}`).toHaveLength(6)
    }
  })
  it('erkennt Akkorde', () => {
    for (const ch of [[60, 64, 67], [48, 60, 65, 69], [57, 60, 64]]) {
      const sig = noise(1.6, 0.0015)
      ch.forEach((x) => tone(sig, x, 0.4, 1.1, 0.13))
      const got = new Set(detect(sig).map((x) => x.midi))
      for (const x of ch) expect(got.has(x), `${x} in ${ch}`).toBe(true)
    }
  })
  it('hört auch leises Spiel, wenn die Schwelle passt', () => {
    const sig = noise(3, 0.0002)
    ;[60, 64, 67].forEach((x, i) => tone(sig, x, 0.4 + i * 0.7, 0.65, 0.012))
    expect(detect(sig, { gate: -66 }).filter((x) => x.strength > 0.4).map((x) => x.midi)).toEqual([60, 64, 67])
  })
  it('bleibt bei Stille und Rauschen still', () => {
    expect(detect(new Float32Array(3 * SR))).toEqual([])
    expect(detect(noise(4, 0.001))).toEqual([])
  })
  it('folgt der gemessenen Stimmung', () => {
    const sig = noise(1.5, 0.0005)
    tone(sig, 69, 0.3, 1.1, 0.2, 428)
    const hz = estimateHz(sig.slice(Math.floor(0.6 * SR), Math.floor(0.6 * SR) + 8192), SR, 69)!
    expect(Math.abs(hz - 428)).toBeLessThan(1.2)
    expect(detect(sig, { a4: hz })[0]?.midi).toBe(69)
  })
})
