import { describe, expect, it } from 'vitest'
import { BADGES, levelTitle, restedOther, timeOn } from '../src/state/game.ts'
import { initialState, type AppState, type PieceRecord } from '../src/state/model.ts'
import { readState } from '../src/state/store.ts'

const at = (instrument: 'piano' | 'trumpet', activity: Record<string, number>, blown: Record<string, number> = {}): AppState => {
  const s = initialState()
  return { ...s, instrument, activity, trumpet: { ...s.trumpet, begun: Object.keys(blown)[0] ?? '', activity: blown } }
}

describe('Übungszeit je Instrument', () => {
  it('teilt die gemeinsame Zeit auf', () => {
    const s = at('piano', { '2026-03-01': 900, '2026-03-02': 600, '2026-03-03': 300 }, { '2026-03-01': 300, '2026-03-02': 600 })
    expect(timeOn(s, 'piano')).toEqual({ '2026-03-01': 600, '2026-03-03': 300 })
    expect(timeOn(s, 'trumpet')).toEqual({ '2026-03-01': 300, '2026-03-02': 600 })
  })
})
describe('Hinweis auf das andere Instrument', () => {
  const day = (n: number) => `2026-03-${String(n).padStart(2, '0')}`
  it('kommt am vierten Tag, nicht am dritten, und geht nach dem Üben', () => {
    const s = at('piano', { [day(1)]: 1200, [day(4)]: 600 }, { [day(1)]: 600 })
    expect(restedOther(s, day(4))).toBeNull()
    expect(restedOther(s, day(5))).toEqual({ on: 'trumpet', days: 4 })
    const again = at('piano', { ...s.activity, [day(5)]: 300 }, { ...s.trumpet.activity, [day(5)]: 300 })
    expect(restedOther(again, day(5))).toBeNull()
  })
  it('gilt auch umgekehrt', () => {
    const s = at('trumpet', { [day(1)]: 600, [day(6)]: 600 }, { [day(6)]: 600 })
    expect(restedOther(s, day(6))).toEqual({ on: 'piano', days: 5 })
  })
  it('schweigt, solange nicht beide Instrumente begonnen sind', () => {
    expect(restedOther(at('piano', { [day(1)]: 600 }), day(20))).toBeNull()
    expect(restedOther(at('piano', { [day(1)]: 600 }, { [day(1)]: 10 }), day(20))).toBeNull()
    expect(restedOther(at('trumpet', { [day(1)]: 600 }, { [day(1)]: 600 }), day(20))).toBeNull()
    expect(restedOther(at('piano', { [day(1)]: 600 }, { [day(1)]: 600 }), day(20))).toBeNull()
    expect(restedOther(at('trumpet', { [day(1)]: 600 }), day(20))).toBeNull()
  })
  it('rechnet über den Monatswechsel', () => {
    expect(restedOther(at('piano', { '2026-02-27': 900 }, { '2026-02-27': 600 }), '2026-03-03')).toEqual({ on: 'trumpet', days: 4 })
  })
})
describe('Erfolge und Level für beide Instrumente', () => {
  const rec = (stars: number): PieceRecord => ({ stars, accuracy: 95, tempo: 100, plays: 1, last: 5, due: '2026-01-02', interval: 1 })
  const has = (id: string, s: AppState) => BADGES.find((b) => b.id === id)!.test(s)
  it('zählt Stücke von Klavier und Trompete zusammen', () => {
    const s = initialState()
    s.pieces = { a: rec(2), b: rec(2), c: rec(1) }
    s.trumpet.pieces = { 't-a': rec(2), 't-b': rec(2) }
    expect([has('rep5', s), has('perfect', s)]).toEqual([false, false])
    s.trumpet.pieces['t-c'] = rec(3)
    expect([has('rep5', s), has('perfect', s)]).toEqual([true, true])
  })
  it('nennt in keinem Titel nur das Klavier', () => {
    for (let l = 1; l <= 40; l++) expect(levelTitle(l)).not.toMatch(/Tast|Pedal|Pianist|Händ|Akkord|Sonatine/i)
  })
})
describe('Sichern und Laden mit beiden Instrumenten', () => {
  it('ergibt denselben Stand', () => {
    const s = at('trumpet', { '2026-03-01': 900 }, { '2026-03-01': 300 })
    s.pieces = { ode: { stars: 3, accuracy: 97, tempo: 100, plays: 4, last: 5, due: '2026-01-02', interval: 4 } }
    s.trumpet = { ...s.trumpet, reads: false, focus: 't-ton', pieces: { 't-ode': { stars: 2, accuracy: 80, tempo: 90, plays: 1, last: 5, due: '2026-01-02', interval: 1 } }, noteStats: { 60: { ok: 4, bad: 1, streak: 3 } } }
    s.sessions = [{ at: 1, mode: 'standard', seconds: 1800, xp: 90 }, { at: 2, mode: 'express', seconds: 900, xp: 60, on: 'trumpet' }]
    expect(readState(JSON.parse(JSON.stringify(s, null, 1)))).toEqual(s)
  })
})
