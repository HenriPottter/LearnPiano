import { describe, expect, it } from 'vitest'
import { HORN_IDS, SKILL_IDS, type SkillId } from '../src/content/skills.ts'
import type { Gained } from '../src/state/session.ts'
import type { Heard } from '../src/state/model.ts'
import { flight, frame, layout, staffStep } from '../src/ui/finale.tsx'
import { hornBadge, hornMini } from '../src/ui/rohr.ts'

const heard: Heard[] = [[60, 'R'], [64, 'R'], [48, 'L'], [67, 'n']]
const mk = (n: number, full: number[] = []): Gained[] => SKILL_IDS.slice(0, n).map((skill: SkillId, i) => ({ skill, level: i % 7, from: 10 + i * 9, to: full.includes(i) ? 100 : 10 + i * 9 + [6, 18, 0, 30][i % 4], heard: i % 3 === 2 ? [] : heard }))
const SIZES: [number, number][] = [[1180, 820], [1366, 1024], [1024, 768], [820, 1180], [768, 1024], [390, 844], [360, 640], [800, 480], [844, 390], [700, 360]]

describe('Notenflug am Ende einer Lektion', () => {
  it('klappt jede Tonhöhe in das Notensystem', () => {
    for (let m = 21; m <= 108; m++) { const s = staffStep(m); expect(s).toBeGreaterThanOrEqual(0); expect(s).toBeLessThanOrEqual(8) }
    expect(staffStep(64)).toBe(0) // e' liegt auf der untersten Linie
    expect(staffStep(71)).toBe(4) // h' auf der mittleren
    expect(staffStep(77)).toBe(8) // f'' auf der obersten
  })

  it('zeigt an der Trompete den notierten Ton, nicht den klingenden', () => {
    const one = (horn: boolean) => flight([{ skill: 'rhythmus', level: 1, from: 0, to: 5, heard: [[69, 'R']] }], horn)[0]
    expect(one(false).step).toBe(staffStep(69))
    expect(one(true).step).toBe(staffStep(71))
  })

  it('lässt mehr Noten fliegen, je größer der Zuwachs ist, und keine ohne Zuwachs', () => {
    const count = (from: number, to: number) => flight([{ skill: 'noten', level: 1, from, to, heard }]).length
    expect(count(90, 90)).toBe(0)
    expect(count(10, 12)).toBe(3)
    expect(count(10, 20)).toBeGreaterThan(count(10, 12))
    expect(count(0, 100)).toBe(14)
    // Mehrere Kompetenzen wechseln sich ab
    const order = flight(mk(2)).map((q) => q.s)
    expect(new Set(order.slice(0, 4)).size).toBe(2)
  })

  it('beginnt beim alten Stand und endet genau beim gutgeschriebenen', () => {
    for (let n = 1; n <= 7; n++) for (const [W, H] of SIZES) {
      const g = mk(n, [n - 1])
      const L = layout(W, H, g)
      frame(L, 0).rings.forEach((r, i) => expect(r).toBeCloseTo(g[i].from / 100, 9))
      for (const t of [L.end, L.end + 5, 1e6]) {
        const f = frame(L, t)
        expect(f.done).toBe(true)
        expect(f.notes).toHaveLength(0)
        f.rings.forEach((r, i) => expect(r).toBeCloseTo(g[i].to / 100, 9))
      }
      // Dazwischen nie zurück und nie über das Ziel hinaus
      let prev = frame(L, 0).rings
      for (let t = 0; t < L.end; t += 0.1) {
        const now = frame(L, t).rings
        now.forEach((r, i) => { expect(r).toBeGreaterThanOrEqual(prev[i] - 1e-9); expect(r).toBeLessThanOrEqual(g[i].to / 100 + 1e-9) })
        prev = now
      }
      expect(L.end).toBeLessThan(9)
    }
  })

  it('zeigt eine leere Lektion ohne Zuwachs sofort als fertig an', () => {
    const L = layout(1180, 820, [{ skill: 'repertoire', level: 3, from: 90, to: 90, heard: [] }])
    expect(L.notes).toHaveLength(0)
    expect(frame(L, L.end).rings[0]).toBeCloseTo(0.9, 9)
    expect(L.end).toBeLessThan(1)
  })

  it.each([['Klavier', false], ['Trompete', true]] as const)('%s: hält Kreise und Beschriftungen auseinander und vom Weiter-Knopf fern', (_, horn) => {
    for (const [W, H] of SIZES) for (let n = 1; n <= 6; n++) for (const full of [[], [0], [n - 1]]) {
      const L = layout(W, H, mk(n, full), horn)
      const wide = W > H
      const go = wide && H <= 700 ? { w: 150, h: 64 } : { w: 197, h: 86 }
      // Halbe Höhe der Beschriftung wie in styles.css: 3 oder 2 Zeilen, dazu der Testknopf
      const half = (i: number) => (L.bare ? 21 : L.tight ? 30 : 36) + (full.includes(i) && !L.beside ? (L.tight ? 11 : 26) : 0)
      const where = `${W}x${H}, ${n} Kompetenzen, voll: ${full}`
      L.pins.forEach((p, i) => {
        expect(p.y - half(i), where).toBeGreaterThanOrEqual(-1)
        expect(p.y + p.R + p.W, where).toBeLessThanOrEqual(H)
        expect(p.x - p.R - p.W, where).toBeGreaterThan(L.xb)
        if (i) {
          const q = L.pins[i - 1]
          expect(p.y - q.y, where).toBeGreaterThanOrEqual(half(i) + half(i - 1) - 1)
          expect(Math.hypot(p.x - q.x, p.y - q.y), where).toBeGreaterThan(p.R + p.W / 2 + q.R + q.W / 2)
        }
      })
      const z = L.pins[n - 1]
      const right = z.x + z.R + z.W + L.pad + (L.tight ? 125 : 150)
      expect(right <= W - go.w || z.y + half(n - 1) <= H - go.h, where).toBe(true)
    }
  })
})

describe('Abzeichen der Trompete', () => {
  it('lassen sich in jedem Zustand zeichnen', () => {
    for (const id of HORN_IDS) for (const level of [0, 1, 3, 5, 7]) for (const p of [0, 0.02, 0.4, 1]) for (const locked of [false, true]) for (const tail of [undefined, 300]) {
      for (const svg of [hornBadge({ id, level, p, tail, locked, uid: 'x' }), ...([undefined, 'past', 'now', 'next'] as const).map((stand) => hornMini({ id, level, p, tail, locked, uid: 'x', stand }))]) {
        expect(svg.length, `${id} ${level} ${p}`).toBeGreaterThan(100)
        expect(svg, `${id} ${level} ${p} ${locked} ${tail}`).not.toMatch(/NaN|undefined|Infinity/)
      }
    }
  })
})
