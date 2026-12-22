import { beforeEach, describe, expect, it } from 'vitest'
import { LESSONS } from '../src/content/index.ts'
import { levelOf, levelStart, liveStreak, questsFor, recordPiece, streakAfter } from '../src/state/game.ts'
import { buildSession, currentUnit, expressRun, EXPRESS_LIMIT, lessonSteps, MODES, nextLesson, pickPiece } from '../src/state/session.ts'
import { addDays, dayDiff, initialState, normalize, store, type Mode, type SessionRecord } from '../src/state/store.ts'
import { pickNote } from '../src/ui/drills.tsx'
import { keyRange } from '../src/ui/keys.tsx'
import { nameChord } from '../src/ui/training.tsx'

const rec = (mode: Mode): SessionRecord => ({ at: 0, mode, seconds: 900, xp: 10 })
const upTo = (n: number, depth: 1 | 2 | 3 = 2) => ({ ...initialState(), lessons: Object.fromEntries(LESSONS.slice(0, n).map((l) => [l.id, { done: 1, depth, stars: 3 }])) })

describe('Einheiten', () => {
  it.each(['express', 'standard', 'deep'] as Mode[])('%s hält die Zeitvorgabe ein', (mode) => {
    for (const n of [1, 5, 14, 30, 45, 59, 60]) for (let seed = 0; seed < 8; seed++) for (const d of [1, 2] as const) {
      const sum = buildSession(upTo(n, d), mode, seed).reduce((a, b) => a + b.minutes, 0)
      expect(Math.abs(sum - MODES[mode].minutes), `${mode} ${n} ${seed}: ${sum}`).toBeLessThanOrEqual(mode === 'deep' ? 7 : 1)
    }
  })
  it('Express enthält nur den Kern, In-Depth auch die Vertiefung', () => {
    const l = (m: Mode) => buildSession(upTo(3), m).find((b) => b.type === 'lesson')!
    expect(l('express')).toMatchObject({ depths: [1] })
    expect(l('deep')).toMatchObject({ depths: [1, 2, 3] })
  })
  it('holt nur im Express bearbeitete Lektionen später nach', () => {
    const s = upTo(4, 1)
    expect(buildSession(s, 'standard').some((b) => b.type === 'lesson' && b.catchUp)).toBe(true)
    expect(buildSession(s, 'express').some((b) => b.type === 'lesson' && b.catchUp)).toBe(false)
    for (const l of LESSONS) expect(lessonSteps(l.id, [2]).length, l.id).toBeGreaterThan(0)
  })
  it('zählt Express-Einheiten in Folge', () => {
    expect(expressRun([rec('express'), rec('standard'), rec('express'), rec('express')])).toBe(2)
    expect(expressRun([rec('standard'), rec('express'), rec('express'), rec('express')])).toBe(EXPRESS_LIMIT)
    expect(expressRun([])).toBe(0)
  })
  it('findet nächste Lektion und Kapitel, auch nach Einstufung', () => {
    expect(nextLesson(initialState())!.id).toBe('u1-1')
    const s = { ...initialState(), skipped: ['u1', 'u2'] }
    expect(nextLesson(s)!.id).toBe('u3-1')
    expect(currentUnit(s)).toBe(3)
    expect(nextLesson(upTo(LESSONS.length))).toBeUndefined()
    expect(currentUnit(upTo(LESSONS.length))).toBe(10)
  })
  it('bevorzugt fällige Wiederholungen', () => {
    const s = { ...upTo(12), pieces: { entchen: { stars: 3, accuracy: 99, tempo: 100, plays: 1, last: 1, due: '2025-01-01', interval: 2 } } }
    expect(pickPiece(s, [], '2025-01-02')).toEqual({ id: 'entchen', review: true })
    expect(pickPiece(s, [], '2024-12-31').id).not.toBe('entchen')
  })
})

describe('Spielstand', () => {
  beforeEach(() => store.replace(initialState()))
  it('Serie wächst, reißt und wird vom Schutztag gerettet', () => {
    const a = { count: 3, best: 3, last: '2025-03-01', shields: 1 }
    expect(streakAfter(a, '2025-03-02')).toMatchObject({ count: 4, best: 4 })
    expect(streakAfter(a, '2025-03-03')).toMatchObject({ count: 4, shields: 0 })
    expect(streakAfter(a, '2025-03-05')).toMatchObject({ count: 1, best: 3 })
    expect(liveStreak(a, '2025-03-10')).toBe(0)
  })
  it('rechnet Tage über Monats- und Zeitumstellung', () => {
    expect(addDays('2025-03-29', 2)).toBe('2025-03-31')
    expect(dayDiff('2024-12-31', '2025-01-01')).toBe(1)
  })
  it('Level sind lückenlos', () => {
    for (let l = 1; l < 30; l++) { expect(levelOf(levelStart(l)).level).toBe(l); if (l > 1) expect(levelOf(levelStart(l) - 1).level).toBe(l - 1) }
  })
  it('Tagesaufgaben sind verschieden und stabil', () => {
    for (let i = 0; i < 60; i++) {
      const d = addDays('2025-01-01', i)
      const q = questsFor(d, 3).map((x) => x.id)
      expect(new Set(q).size).toBe(3)
      expect(q).not.toContain('chords')
      expect(questsFor(d, 3).map((x) => x.id)).toEqual(q)
    }
  })
  it('gute Stücke kommen in wachsenden Abständen wieder', () => {
    recordPiece('ode', { accuracy: 95, tempo: 100, stars: 3 })
    const a = store.get().pieces.ode.interval
    recordPiece('ode', { accuracy: 95, tempo: 100, stars: 3 })
    expect(store.get().pieces.ode.interval).toBeGreaterThan(a)
    recordPiece('ode', { accuracy: 40, tempo: 60, stars: 1 })
    expect(store.get().pieces.ode).toMatchObject({ interval: 1, stars: 3, accuracy: 95, tempo: 100 })
  })
  it('lädt nur gültige Sicherungen', () => {
    expect(() => normalize({ version: 7 })).toThrow()
    const s = normalize({ version: 1, xp: 'viel', settings: { a4: 442 }, lessons: [] })
    expect(s.xp).toBe(0)
    expect(s.lessons).toEqual({})
    expect(s.settings).toMatchObject({ a4: 442, names: 'de' })
  })
})

describe('Helfer', () => {
  it('Notenfragen bleiben im Bereich', () => {
    for (let i = 0; i < 300; i++) {
      const q = pickNote({ clef: 'both', from: 48, to: 67 }, {}, 60)
      expect(q.midi).not.toBe(60)
      expect(q.midi >= 48 && q.midi <= 67).toBe(true)
      expect([1, 3, 6, 8, 10]).not.toContain(q.midi % 12)
    }
  })
  it('Tastaturausschnitt beginnt und endet auf weißen Tasten', () => {
    for (let a = 21; a < 90; a++) { const [x, y] = keyRange(a, a + 12); expect(x <= a && y >= a + 12).toBe(true); expect([1, 3, 6, 8, 10]).not.toContain(x % 12); expect([1, 3, 6, 8, 10]).not.toContain(y % 12) }
  })
  it('benennt Akkorde', () => {
    expect([nameChord([48, 64, 67]), nameChord([64, 67, 72]), nameChord([57, 60, 64]), nameChord([55, 59, 62, 65]), nameChord([60, 61, 62])]).toEqual(['C', 'C/E', 'Am', 'G7', null])
  })
})
