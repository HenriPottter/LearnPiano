import { describe, expect, it } from 'vitest'
import { FIVE } from '../src/content/trumpet.ts'
import { seeded } from '../src/music/generate.ts'
import { fingersOf, gripOf, HIGHEST, LOWEST, valvesOf, type Grip } from '../src/music/trumpet.ts'
import { gripRound, nextGrip, type GripAsk } from '../src/practice/grips.ts'
import { readState } from '../src/state/migrate.ts'
import { initialState, type NoteStats } from '../src/state/model.ts'
import { recordGrip } from '../src/state/game.ts'
import { store } from '../src/state/store.ts'

const ALL = Array.from({ length: HIGHEST - LOWEST + 1 }, (_, i) => LOWEST + i)
const VALVES: Grip[] = ['1', '2', '3', '12', '13', '23', '123']
const many = (n: number, f: (last?: GripAsk) => GripAsk) => { const out: GripAsk[] = []; for (let i = 0; i < n; i++) out.push(f(out.at(-1))); return out }

describe('Griff-Trainer', () => {
  it('verlangt zu jedem der 31 Töne den Griff aus der Tabelle', () => {
    const r = seeded(3)
    const got = many(2000, (last) => nextGrip({ notes: ALL, count: 1 }, {}, last, r))
    expect(new Set(got.map((q) => q.note)).size).toBe(ALL.length)
    for (const q of got) expect(q.grip, `${q.note}`).toBe(gripOf(q.note!))
  })
  it('fragt alle Ventile nach Fingern und nach Nummern, nie zweimal dasselbe hintereinander', () => {
    const r = seeded(5)
    const got = many(400, (last) => nextGrip({ valves: VALVES, count: 1 }, {}, last, r))
    for (const v of VALVES) expect(new Set(got.filter((q) => q.grip === v).map((q) => q.finger)), v).toEqual(new Set([true, false]))
    for (let i = 1; i < got.length; i++) expect(got[i].grip).not.toBe(got[i - 1].grip)
  })
  it('bringt Unsicheres öfter', () => {
    const stats: NoteStats = Object.fromEntries(FIVE.map((n) => [n, n === 62 ? { ok: 2, bad: 8, streak: 0 } : { ok: 10, bad: 0, streak: 10 }]))
    const r = seeded(7)
    const got = many(1000, (last) => nextGrip({ notes: FIVE, count: 1 }, stats, last, r))
    const share = (n: number) => got.filter((q) => q.note === n).length
    for (const n of FIVE) if (n !== 62) expect(share(62), `${n}`).toBeGreaterThan(share(n) * 1.4)
  })
  it('zeigt vorweg nur, was neu ist oder zuletzt nicht saß', () => {
    const cfg = { notes: FIVE, count: 8 }
    const learned = (stats: NoteStats) => gripRound(cfg, stats, true, seeded(1)).filter((q) => q.learn).map((q) => q.note)
    expect(learned({})).toEqual(FIVE)
    expect(learned({ 60: { ok: 1, bad: 0, streak: 1 }, 62: { ok: 5, bad: 1, streak: 0 } })).toEqual([62, 64, 65, 67])
    for (const learn of [true, false]) expect(gripRound(cfg, {}, learn, seeded(2)).filter((q) => !q.learn)).toHaveLength(8)
    expect(gripRound({ valves: ['1', '2'], count: 3 }, {}, true, seeded(1)).filter((q) => q.learn)).toHaveLength(2)
  })
  it('nennt Finger und Nummern richtig', () => {
    expect(['', ...VALVES].map((g) => [fingersOf(g as Grip), valvesOf(g as Grip)])).toEqual([
      ['Kein Finger', 'Kein Ventil'], ['Zeigefinger', 'Ventil 1'], ['Mittelfinger', 'Ventil 2'], ['Ringfinger', 'Ventil 3'],
      ['Zeige- und Mittelfinger', 'Ventile 1 und 2'], ['Zeige- und Ringfinger', 'Ventile 1 und 3'], ['Mittel- und Ringfinger', 'Ventile 2 und 3'], ['Alle drei Finger', 'Ventile 1, 2 und 3'],
    ])
  })
  it('merkt sich Griffe getrennt von der Notenstatistik des Klaviers, auch über Speichern und Laden', () => {
    store.set((s) => ({ ...s, noteStats: { 60: { ok: 4, bad: 0, streak: 4 } } }))
    for (const ok of [true, false, true]) recordGrip(60, ok)
    const s = readState(JSON.parse(JSON.stringify(store.get())))
    expect(s.trumpet.noteStats).toEqual({ 60: { ok: 2, bad: 1, streak: 1 } })
    expect(s.noteStats).toEqual({ 60: { ok: 4, bad: 0, streak: 4 } })
  })
  it('ein Stand von vor dem Griff-Trainer bekommt nur eine leere Statistik dazu', () => {
    const s = initialState()
    const { noteStats: _, ...trumpet } = { ...s.trumpet, begun: '2026-12-01', reads: true, a4: 442 }
    expect(readState(JSON.parse(JSON.stringify({ ...s, trumpet }))).trumpet).toEqual({ ...trumpet, noteStats: {} })
  })
})
