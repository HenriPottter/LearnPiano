import { describe, expect, it } from 'vitest'
import { LIBRARY, defOf, scoreOf, type Step } from '../src/content/index.ts'
import { TOPICS, topicSteps } from '../src/content/skills.ts'
import { secondsPerTick } from '../src/music/score.ts'
import { handPart, handParts, handPath, twoHands } from '../src/practice/hands.ts'
import { gateTempo } from '../src/ui/practice.tsx'
import { smoothPath } from '../src/ui/sheet.ts'

const play = (piece: string, o: object = {}): Step => ({ t: 'play', title: 'x', piece, ...o })

describe('Hände einzeln', () => {
  it('stellt vor jedes zweihändige Stück erst rechts, dann links', () => {
    expect(handPath([play('ode')], 0)).toEqual(['R', 'L', 'both'])
    expect(handPath([play('ode', { bars: [8, 11] })], 0)).toEqual(['R', 'L', 'both'])
  })
  it('wiederholt nicht, was in derselben Folge schon einzeln dran war', () => {
    expect(handPath([play('haenschen-2', { hands: 'L' }), play('haenschen-2')], 1)).toEqual(['R', 'both'])
    expect(handPath([play('ode'), play('ode', { bars: [8, 11] })], 1)).toEqual(['both'])
    // Ein Ausschnitt ersetzt das ganze Stück nicht
    expect(handPath([play('ode', { bars: [8, 11] }), play('ode')], 1)).toEqual(['R', 'L', 'both'])
  })
  it('lässt einhändige Stücke und Übungen, wie sie sind', () => {
    expect(handPath([play('entchen')], 0)).toEqual(['both'])
    expect(handPath([play('ode', { hands: 'L' })], 0)).toEqual(['L'])
    expect(handPath([{ t: 'play', title: 'x', piece: { id: 'u', title: 'u', key: 'C', time: [4, 4], tempo: 80, rh: 'c4/1', lh: 'c3/1' } }], 0)).toEqual(['both'])
  })
  it('gilt in allen Themen: kein Stück ohne beide Einzelhände davor', () => {
    for (const t of TOPICS) {
      const steps = topicSteps(t.id, [1, 2, 3])
      steps.forEach((s, i) => {
        if (s.t !== 'play' || typeof s.piece !== 'string' || (s.hands && s.hands !== 'both') || !twoHands(scoreOf(s.piece, s.bars))) return
        const seen = steps.slice(0, i + 1).flatMap((x, k) => (x.t === 'play' && x.piece === s.piece ? handPath(steps, k) : []))
        expect(seen, `${t.id} ${s.title}`).toEqual(expect.arrayContaining(['R', 'L', 'both']))
      })
    }
  })
  it('teilt lange Stücke lückenlos in spielbare Abschnitte', () => {
    let long = 0
    for (const { id } of LIBRARY) {
      const s = scoreOf(id)
      const parts = handParts(id)
      if (!parts.length) { expect(!defOf(id).lh || s.length * secondsPerTick(s.def) <= 45, `${id} ist lang und ungeteilt`).toBe(true); continue }
      long++
      expect(parts.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, k) => a + k)), id).toEqual(s.bars.map((_, k) => k))
      const notes = parts.map((_, k) => handPart(id, undefined, k)!)
      notes.forEach((x) => { expect(twoHands(x), id).toBe(true); expect(x.length * secondsPerTick(x.def), id).toBeLessThan(45) })
      // Jeder Abschnitt kommt reihum dran, und zusammen ergeben sie wieder das Stück
      expect(notes.flatMap((x) => x.events).length, id).toBeGreaterThanOrEqual(s.events.length)
      expect(handPart(id, undefined, parts.length)).toBe(notes[0])
    }
    expect(long).toBeGreaterThan(8)
  })
})

describe('Vorspielen', () => {
  it('verlangt das Tempo der Übung, höchstens aber 80 Prozent', () => {
    expect([gateTempo(100), gateTempo(120), gateTempo(80), gateTempo(65)]).toEqual([80, 80, 80, 65])
  })
})

describe('Laufende Zeile', () => {
  it('trifft jeden Taktanfang, läuft nie zurück und ruckelt nicht', () => {
    const w = [220, 260, 240, 420, 200, 230, 230, 300]
    let x = 0
    const pts = [0, ...w].map((d, i) => ({ t: i * 960, x: (x += d) }))
    const f = smoothPath(pts)
    pts.forEach((p) => expect(f(p.t)).toBeCloseTo(p.x, 6))
    const at = Array.from({ length: 8 * 60 + 1 }, (_, i) => f(i * 16))
    const v = at.slice(1).map((y, i) => y - at[i])
    expect(Math.min(...v)).toBeGreaterThan(0)
    // Geschwindigkeit ändert sich von Bild zu Bild nur um wenige Prozent
    expect(Math.max(...v.slice(1).map((y, i) => Math.abs(y - v[i])))).toBeLessThan((x / at.length) * 0.12)
  })
})
