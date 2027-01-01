import { beforeEach, describe, expect, it } from 'vitest'
import { LESSONS, UNITS } from '../src/content/index.ts'
import { ALL_IDS, SKILL_IDS, TOPICS, topicsOf, topicSteps, type SkillId } from '../src/content/skills.ts'
import { TASKS } from '../src/content/tasks.ts'
import { addXp, announce, creditFree, hold, levelOf, levelStart, liveStreak, onGame, questsFor, recordPiece, recordTest, streakAfter, type GameEvent } from '../src/state/game.ts'
import { place, readState } from '../src/state/migrate.ts'
import { beginSession, blockSteps, buildSession, closeBlock, collect, creditSession, expressRun, EXPRESS_LIMIT, hear, MODES, noteStep, openDepth, pickPiece, type Block } from '../src/state/session.ts'
import { addPoints, AFTER_FAIL, applyTest, average, CAP_OPEN, gainOf, gradeOf, isOpen, isReady, lockOf, nextTopic, openTopics, passed, topicDone } from '../src/state/skills.ts'
import { addDays, dayDiff, emptyPart, initialState, store, type AppState, type Mode, type SessionRecord } from '../src/state/store.ts'
import { touchScore } from '../src/ui/drills/dynamics.tsx'
import { pickNote } from '../src/ui/drills/notes.tsx'
import { keyRange } from '../src/ui/keys.tsx'
import { examScore } from '../src/ui/practice.tsx'
import { whyNot } from '../src/ui/skills.tsx'
import { nameChord } from '../src/ui/training.tsx'

const MODE_IDS = ['express', 'standard', 'deep'] as Mode[]
const rec = (mode: Mode): SessionRecord => ({ at: 0, mode, seconds: 900, xp: 10 })
const DAY = 86400000
const T0 = Date.UTC(2026, 0, 1)
const run = (mode: Mode, blocks: Block[]) => ({ mode, startedAt: T0, seconds: 0, xpStart: 0, index: 0, step: 0, blocks, mark: 0, part: emptyPart(), gain: {}, heard: {} })
/** Eine Lektion vollständig durchspielen */
function play(s: AppState, mode: Mode, now = T0, score = 80, pace = 0.9): AppState {
  const blocks = buildSession(s, mode, s.sessions.length, '2026-01-01', now)
  s = { ...s, running: run(mode, blocks) }
  blocks.forEach((b, i) => {
    s = { ...s, running: { ...s.running!, seconds: s.running!.seconds + b.minutes * 60 * pace, part: { sum: score, n: 1, done: 1, skipped: 0 } } }
    if (b.type === 'topic') s = { ...s, topics: { ...s.topics, [b.topic]: { done: now, depth: Math.max(...b.depths, s.topics[b.topic]?.depth ?? 1) as 1, stars: 3 } } }
    if (i < blocks.length - 1) s = closeBlock(s)
  })
  return { ...creditSession(s, true, now).state, sessions: [...s.sessions, { at: now, mode, seconds: 60, xp: 1 }] }
}
const pass = (s: AppState, id: SkillId) => applyTest(s, id, [{ tag: 'x', score: 95 }])
/** Lernende, die jeden Test bestehen, sobald er möglich ist */
function learn(mode: Mode, n: number, each?: (s: AppState, blocks: Block[]) => void): AppState {
  let s: AppState = { ...initialState(), onboarded: true }
  for (let i = 0; i < n; i++) {
    each?.(s, buildSession(s, mode, i, '2026-01-01', T0 + i * DAY))
    s = play(s, mode, T0 + i * DAY)
    for (const id of SKILL_IDS) if (isReady(s, id)) s = pass(s, id)
  }
  return s
}
const all = (level: number, points = 0): AppState => {
  const s = initialState()
  return { ...s, skills: Object.fromEntries(SKILL_IDS.map((id) => [id, { level, points, last: 0, tries: 0 }])) as AppState['skills'] }
}

describe('Lektionen', () => {
  it.each(MODE_IDS)('%s: hält die Zeit ein und übt nur, was schon dran war', (mode) => {
    learn(mode, { express: 120, standard: 90, deep: 60 }[mode], (s, blocks) => {
      const sum = blocks.reduce((a, b) => a + b.minutes, 0)
      expect(Math.abs(sum - MODES[mode].minutes), `${mode} ${s.sessions.length}: ${sum}`).toBeLessThanOrEqual(1)
      expect(new Set(blocks.map((b) => b.id)).size).toBe(blocks.length)
      const now = new Set(blocks.flatMap((b) => (b.type === 'topic' ? [b.topic] : [])))
      expect(now.size).toBe(blocks.filter((b) => b.type === 'topic').length)
      for (const b of blocks) {
        if (b.type !== 'piece') expect(blockSteps(b).length, `${b.type} ${b.skill}`).toBeGreaterThan(0)
        if (b.type === 'topic') expect(isOpen(s, b.skill) || topicDone(s, b.topic), b.topic).toBe(true)
        if (b.type === 'train') for (const ref of b.tasks) {
          const [k, l, tag] = ref.split('.')
          const from = TASKS[k as SkillId][+l - 1].find((t) => t.tag === tag)!.from
          expect(topicDone(s, from) || now.has(from), ref).toBe(true)
        }
      }
    })
  })
  it.each([['express', 420], ['standard', 200], ['deep', 120]] as [Mode, number][])('%s: führt durch alle Themen bis Stufe 5', (mode, n) => {
    const s = learn(mode, n)
    for (const id of SKILL_IDS) expect(s.skills[id].level, id).toBeGreaterThanOrEqual(5)
    expect(TOPICS.filter((t) => !s.topics[t.id]).map((t) => t.id)).toEqual([])
  })
  it('beginnt mit der Haltung und ohne Aufwärmen', () => {
    const b = buildSession(initialState(), 'standard', 0)
    expect(b[0]).toMatchObject({ type: 'topic', topic: 'u1-1' })
    expect(b.some((x) => x.type === 'train' && x.warm)).toBe(false)
    const next = play(initialState(), 'standard')
    expect(buildSession(next, 'standard', 1)[0]).toMatchObject({ type: 'train', warm: true, skill: 'technik' })
  })
  it('Express enthält nur den Kern, In-Depth auch die Vertiefung', () => {
    const s = learn('standard', 3)
    const l = (m: Mode) => buildSession(s, m).find((b) => b.type === 'topic')!
    expect(l('express')).toMatchObject({ depths: [1] })
    expect(l('standard')).toMatchObject({ depths: [1, 2] })
    expect(l('deep')).toMatchObject({ depths: [1, 2, 3] })
  })
  it('holt nur im Express bearbeitete Themen später nach', () => {
    const s = learn('express', 4)
    expect(openDepth(s).length).toBeGreaterThan(0)
    expect(buildSession(s, 'standard').some((b) => b.type === 'topic' && b.catchUp)).toBe(true)
    expect(buildSession(s, 'express').some((b) => b.type === 'topic' && b.catchUp)).toBe(false)
    for (const t of TOPICS) expect(topicSteps(t.id, [2]).length, t.id).toBeGreaterThan(0)
  })
  it('stellt vorgemerkte Themen und den Schwerpunkt nach vorn', () => {
    const s = learn('standard', 14)
    const main = (x: AppState) => buildSession(x, 'standard', 14).find((b) => !(b.type === 'train' && b.warm))!
    for (const id of SKILL_IDS) if (isOpen(s, id) && s.skills[id].points < 100) expect(main({ ...s, focus: id }).skill, id).toBe(id)
    expect(main({ ...s, focus: 'rhythmus', topics: { ...s.topics, 'u1-2': { ...s.topics['u1-2'], repeat: true } } })).toMatchObject({ topic: 'u1-2' })
    // Ein voller Kreis oder eine gesperrte Stufe hält die Lektion nicht auf
    const locked = SKILL_IDS.find((id) => lockOf(s, id))!
    expect(buildSession({ ...s, focus: locked }, 'standard').length).toBeGreaterThan(2)
  })
  it('funktioniert auch, wenn alle Kreise voll sind', () => {
    for (const mode of MODE_IDS) for (const level of [0, 1, 4, 5, 9]) expect(buildSession(all(level, 100), mode).length, `${mode} ${level}`).toBeGreaterThanOrEqual(2)
  })
  it('zählt Express-Lektionen in Folge', () => {
    expect(expressRun([rec('express'), rec('standard'), rec('express'), rec('express')])).toBe(2)
    expect(expressRun([rec('standard'), rec('express'), rec('express'), rec('express')])).toBe(EXPRESS_LIMIT)
    expect(expressRun([])).toBe(0)
  })
  it('bevorzugt fällige Wiederholungen', () => {
    const s = { ...all(2), pieces: { entchen: { stars: 3, accuracy: 99, tempo: 100, plays: 1, last: 1, due: '2025-01-01', interval: 2 } } }
    expect(pickPiece(s, [], '2025-01-02')).toEqual({ id: 'entchen', review: true })
    expect(pickPiece(s, [], '2024-12-31').id).not.toBe('entchen')
  })
})

describe('Kreise', () => {
  const part = (score: number | null, done = 1, skipped = 0) => ({ sum: score ?? 0, n: score === null ? 0 : done, done, skipped })
  it('füllen sich nach Zeit und Qualität, je Stufe langsamer', () => {
    expect(gainOf(1, 10, 600, { ...part(100) }, true)).toBeGreaterThan(gainOf(1, 10, 600, part(40), true))
    expect(gainOf(1, 10, 600, part(100), true)).toBeGreaterThan(gainOf(5, 10, 600, part(100), true) * 2.5)
    expect(100 / gainOf(1, 1, 60, part(80), true)).toBeCloseTo(28.6, 0)
    expect(100 / gainOf(5, 1, 60, part(80), true)).toBeGreaterThan(80)
  })
  it('zählen zügig Geschafftes mindestens zu einem Drittel, Liegengelassenes höchstens etwas über Plan', () => {
    expect(gainOf(6, 10, 30, part(80), true)).toBeCloseTo(3.5)
    expect(gainOf(6, 10, 7200, part(80), true)).toBeCloseTo(13)
    expect(gainOf(6, 10, 120, part(80), false)).toBeCloseTo(2)
    expect(gainOf(6, 10, 0, { sum: 0, n: 0, done: 0, skipped: 5 }, true)).toBe(0)
  })
  it('werden erst voll, wenn jedes Thema der Stufe dran war', () => {
    let s = addPoints(initialState(), 'rhythmus', 500)
    expect(s.skills.rhythmus.points).toBe(CAP_OPEN)
    expect(isReady(s, 'rhythmus')).toBe(false)
    s = { ...s, topics: { 'u1-3': { done: 1, depth: 2, stars: 3 }, 'u1-4': { done: 1, depth: 1, stars: 3 } } }
    expect(isReady(addPoints(s, 'rhythmus', 50), 'rhythmus')).toBe(true)
  })
  it('steigen nach bestandenem Test auf und fallen sonst auf 75 %', () => {
    const s = all(1, 100)
    expect(passed([{ tag: 'a', score: 100 }, { tag: 'b', score: 62 }])).toBe(true)
    expect(passed([{ tag: 'a', score: 100 }, { tag: 'b', score: 100 }, { tag: 'c', score: 59 }])).toBe(false)
    expect(passed([{ tag: 'a', score: 79 }, { tag: 'b', score: 79 }])).toBe(false)
    expect(passed([])).toBe(false)
    const up = applyTest(s, 'noten', [{ tag: 'hoch', score: 90 }, { tag: 'tief', score: 80 }])
    expect(up.skills.noten).toMatchObject({ level: 2, points: 0, tries: 0 })
    const no = applyTest(s, 'noten', [{ tag: 'hoch', score: 95 }, { tag: 'tief', score: 40 }])
    expect(no.skills.noten).toMatchObject({ level: 1, points: AFTER_FAIL, tries: 1, weak: ['tief'] })
    // Die nächste Übung beginnt mit dem, was nicht saß
    const b = buildSession({ ...no, focus: 'noten', topics: Object.fromEntries(topicsOf('noten', 2).map((t) => [t.id, { done: 1, depth: 2 as const, stars: 3 }])) }, 'standard', 3).find((x) => x.type === 'train' && x.skill === 'noten')
    expect(b).toMatchObject({ tasks: expect.arrayContaining(['noten.2.tief']) })
  })
  it('Abbruch und Wiederholung lassen Stufen nie sinken', () => {
    const s = all(3, 80)
    for (const id of SKILL_IDS) expect(applyTest(s, id, [{ tag: 'x', score: 0 }]).skills[id]).toMatchObject({ level: 3, points: 75 })
    expect(place(s, 1).skills.noten.level).toBe(3)
  })
  it('öffnen der Reihe nach', () => {
    const s = initialState()
    expect(SKILL_IDS.filter((id) => isOpen(s, id)).sort()).toEqual(['gehoer', 'noten', 'repertoire', 'rhythmus', 'technik'])
    expect(lockOf(s, 'haende')).toEqual(['noten', 1])
    expect(isOpen(pass({ ...s, skills: { ...s.skills, noten: { ...s.skills.noten, points: 100 } } }, 'noten'), 'haende')).toBe(true)
  })
  it('geben eine Schwierigkeit von 1 bis 10', () => {
    for (const id of SKILL_IDS) {
      let last = 0
      for (let l = 0; l < 7; l++) for (const p of [0, 50, 100]) { const g = gradeOf(all(l, p), id); expect(g).toBeGreaterThanOrEqual(last); expect(g).toBeLessThanOrEqual(10); last = g }
      expect(gradeOf(all(5), id)).toBe(10)
    }
    expect(gradeOf(initialState(), 'noten')).toBe(1)
  })
})

describe('Laufende Lektion', () => {
  beforeEach(() => { store.replace(initialState()); collect(false) })
  it.each(MODE_IDS)('%s: beginnt bei null und übersteht Speichern und Laden', (mode) => {
    const before = { ...initialState(), onboarded: true, xp: 50 }
    const s = beginSession(before, mode, T0)
    expect(s.running).toMatchObject({ mode, startedAt: T0, seconds: 0, xpStart: 50, index: 0, step: 0, mark: 0, part: emptyPart(), gain: {}, heard: {} })
    expect(s.running!.blocks.length).toBeGreaterThan(1)
    expect(before.running).toBeNull()
    expect(readState(JSON.parse(JSON.stringify(s))).running).toEqual(s.running)
  })
  it('sammelt Punkte und Töne, schreibt sie aber erst am Ende gut', () => {
    const blocks = buildSession(initialState(), 'standard', 0)
    store.set((s) => ({ ...s, running: run('standard', blocks) }))
    collect(true)
    for (let i = 0; i < 60; i++) hear(60 + (i % 5), i % 2 ? 'L' : 'R')
    noteStep(100)
    noteStep(null)
    noteStep(null, true)
    expect(store.get().running!.part).toEqual({ sum: 100, n: 1, done: 2, skipped: 1 })
    expect(store.get().running!.heard.technik).toHaveLength(24)
    store.set((s) => ({ ...s, running: { ...s.running!, seconds: 600 } }))
    store.set((s) => closeBlock(s))
    expect(store.get().skills.technik.points).toBe(0)
    expect(store.get().running).toMatchObject({ index: 1, step: 0, mark: 600, part: emptyPart() })
    const { state, gained } = creditSession(store.get(), false)
    expect(gained.map((g) => g.skill)).toEqual(['technik'])
    expect(gained[0]).toMatchObject({ level: 0, from: 0, to: state.skills.technik.points })
    expect(gained[0].to).toBeCloseTo(38.5, 0)
    expect(state.running).toBeNull()
  })
  it('zählt nur auf dem Lektionsbildschirm mit', () => {
    store.set((s) => ({ ...s, running: run('express', buildSession(s, 'express', 0)) }))
    hear(60, 'R')
    noteStep(100)
    expect(store.get().running!.part.done).toBe(0)
  })
  it('Stücke mit beiden Händen zählen auch für Beide Hände', () => {
    const s = { ...all(1), running: { ...run('express', [{ id: 'p', type: 'piece' as const, piece: 'ode', review: false, minutes: 10, title: '', skill: 'repertoire' as const, also: 'haende' as const }]), seconds: 600 } }
    const { gained } = creditSession(s, true)
    expect(gained.map((g) => g.skill)).toEqual(['repertoire', 'haende'])
    expect(gained[0].to).toBeGreaterThan(gained[1].to)
  })
  it('freies Üben füllt sofort, ein bestandener Test gibt Punkte', () => {
    creditFree('gehoer', 240, 90)
    expect(store.get().skills.gehoer.points).toBeGreaterThan(10)
    const xp = store.get().xp
    expect(recordTest('gehoer', [{ tag: 'a', score: 100 }])).toBe(true)
    expect(store.get()).toMatchObject({ counters: { tests: 1 } })
    expect(store.get().skills.gehoer.level).toBe(1)
    expect(store.get().xp).toBeGreaterThan(xp)
  })
})

describe('Alte Spielstände', () => {
  const old = (n: number, o: object = {}) => ({
    version: 1, onboarded: true, settings: { a4: 442, theme: 'dark' }, skipped: [], xp: 777, sessions: [rec('standard'), rec('deep')], badges: { first: 5 }, highscores: {}, counters: {}, noteStats: {}, activity: { '2026-01-01': 1800 },
    streak: { count: 4, best: 9, last: '2026-01-01', shields: 2 }, quests: { day: '', list: [] }, pieces: { ode: { stars: 3, accuracy: 95, tempo: 100, plays: 4, last: 5, due: '2026-02-01', interval: 4 } },
    lessons: Object.fromEntries(LESSONS.slice(0, n).map((l) => [l.id, { done: T0, depth: 2, stars: 3 }])), running: null, ...o,
  })
  const levels = (s: AppState) => Object.fromEntries(SKILL_IDS.map((id) => [id, s.skills[id].level]))
  const upToChapter = (c: number) => LESSONS.filter((l) => UNITS.indexOf(l.unit) < c).length
  it('Kapitel 1 bis 3 ergeben die zugesagten Stufen', () => {
    const s = readState(old(upToChapter(3)))
    expect(levels(s)).toEqual({ noten: 2, blatt: 1, rhythmus: 2, gehoer: 2, technik: 1, tonleitern: 0, haende: 2, akkorde: 0, begleiten: 0, impro: 0, ausdruck: 1, repertoire: 1 })
    expect(s).toMatchObject({ version: 3, converted: true, xp: 777, badges: { first: 5 }, settings: { a4: 442, theme: 'dark', names: 'de' }, streak: { count: 4, best: 9 }, activity: { '2026-01-01': 1800 } })
    expect(s.pieces.ode.stars).toBe(3)
    expect(s.sessions).toHaveLength(2)
    expect(s.topics['u3-6']).toMatchObject({ depth: 2, stars: 3 })
  })
  it('alles geschafft heißt überall Stufe 5, nichts heißt überall 0', () => {
    expect(new Set(Object.values(levels(readState(old(60)))))).toEqual(new Set([5]))
    expect(new Set(Object.values(levels(readState(old(0)))))).toEqual(new Set([0]))
    expect(readState({ version: 1 })).toMatchObject({ onboarded: false, converted: false })
  })
  it('jeder Zwischenstand ergibt eine spielbare Fortsetzung ohne Rückschritt', () => {
    let last = levels(initialState())
    for (let n = 0; n <= 60; n++) {
      const s = readState(old(n))
      for (const id of SKILL_IDS) {
        expect(s.skills[id].level, `${id} nach ${n}`).toBeGreaterThanOrEqual(last[id])
        expect(s.skills[id].points).toBeLessThanOrEqual(CAP_OPEN)
        // Ein Test fragt nie Ungelerntes: Offene Stufen haben noch Themen
        if (s.skills[id].level < 5) expect(openTopics(s, id).length, `${id} nach ${n}`).toBeGreaterThan(0)
      }
      last = levels(s)
      const t = nextTopic(s)
      if (n < 60) expect(t, `${n}`).toBeTruthy()
      for (const m of MODE_IDS) expect(buildSession(s, m).length).toBeGreaterThanOrEqual(2)
    }
  })
  it('übersprungene Kapitel gelten als bekannt', () => {
    const s = readState(old(0, { skipped: ['u1', 'u2'], pieces: {} }))
    expect(s.skills).toMatchObject({ noten: { level: 1 }, haende: { level: 1 }, technik: { level: 1 } })
    expect(s.topics['u1-2']).toMatchObject({ known: true })
    expect(openDepth(s)).toEqual([])
    expect(place(initialState(), 2).skills).toEqual(s.skills)
  })
  it('Rekorde und Zähler füllen angefangene Kreise', () => {
    const bare = readState(old(20)), rich = readState(old(20, { highscores: { ear: 9, rhythm: 95, notes: 40 }, counters: { chords: 60, jams: 5 }, noteStats: { treble60: { ok: 200, bad: 1, streak: 9 } } }))
    for (const id of ['noten', 'rhythmus', 'gehoer', 'akkorde'] as SkillId[]) expect(rich.skills[id].points, id).toBeGreaterThan(bare.skills[id].points)
    expect(readState(old(3, { counters: { chords: 60 } })).skills.akkorde.points).toBe(0)
  })
  it('behält „noch einmal üben“ und die angefangene Einheit', () => {
    const lessons = { 'u1-1': { done: T0, depth: 2, stars: 3 }, 'u1-2': { done: T0, depth: 2, stars: 2, repeat: true }, 'u1-3': { done: T0, depth: 1, stars: 3 } }
    const running = {
      mode: 'standard', startedAt: T0, seconds: 500, xpStart: 700, index: 1, step: 2, blocks: [
        { id: 'warmup', type: 'warmup', unit: 1, seed: 3, n: 2, title: 'Aufwärmen', minutes: 4 },
        { id: 'lesson-u1-2', type: 'lesson', lesson: 'u1-2', depths: [1, 2], title: 'Das C und seine Nachbarn', minutes: 14 },
        { id: 'chords', type: 'chords', unit: 1, seed: 3, title: 'Akkorde greifen', minutes: 4 },
        { id: 'rhythm', type: 'rhythm', unit: 1, seed: 3, title: 'Rhythmus', minutes: 4 },
        { id: 'piece-ode', type: 'piece', piece: 'ode', review: true, title: 'Wiederholung', minutes: 8 }],
    }
    const s = readState(old(0, { lessons, running }))
    expect(buildSession(s, 'standard').find((b) => b.type === 'topic')).toMatchObject({ topic: 'u1-2' })
    expect(s.running).toMatchObject({ mode: 'standard', seconds: 500, index: 1, step: 2, mark: 500 })
    // Akkorde waren noch nicht dran und fallen weg
    expect(s.running!.blocks.map((b) => [b.type, b.skill])).toEqual([['train', 'technik'], ['topic', 'noten'], ['train', 'rhythmus'], ['piece', 'repertoire']])
    expect(readState(JSON.parse(JSON.stringify(s)))).toEqual(s)
  })
  it('ein umgerechneter Stand übersteht Speichern und Laden unverändert', () => {
    for (const n of [0, 7, 33, 60]) { const s = readState(old(n)); expect(readState(JSON.parse(JSON.stringify(s)))).toEqual(s) }
  })
  it('lehnt Fremdes ab und rettet, was lesbar ist', () => {
    for (const bad of [null, 5, 'x', [], {}, { version: 7 }, { version: '1' }]) expect(() => readState(bad), JSON.stringify(bad)).toThrow()
    const s = readState({ version: 1, xp: 'viel', settings: { a4: 442, zoom: 'groß' }, lessons: { 'u1-1': 'kaputt', 'u1-2': { done: 'x' }, 'x-9': { done: 1 } }, pieces: { ode: 3, quatsch: {} }, running: { mode: 'x' }, sessions: 'nein' })
    expect(s).toMatchObject({ xp: 0, settings: { a4: 442, zoom: 1.2 }, pieces: {}, running: null, sessions: [] })
    expect(Object.keys(s.topics)).toEqual(['u1-2'])
    const v2 = readState({ version: 2, skills: { noten: { level: 3.7, points: 400 }, foo: {} }, focus: 'foo', running: { mode: 'express', blocks: [{ type: 'lesson' }] } })
    expect(v2).toMatchObject({ focus: null, running: null })
    expect(v2.skills.noten).toMatchObject({ level: 3, points: 100 })
    expect(Object.keys(v2.skills)).toEqual(ALL_IDS)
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
      const none = { chords: false, scale: false }
      const q = questsFor(d, none).map((x) => x.id)
      expect(new Set(q).size).toBe(3)
      expect(q).not.toContain('chords')
      expect(q).not.toContain('scale')
      expect(questsFor(d, none).map((x) => x.id)).toEqual(q)
    }
  })
  it('jeder Tag hat drei gültige Tagesaufgaben', () => {
    // An manchen Tagen war die Auswahl leer. Das brach auch das Verbuchen ab: kein Weiter nach dem Vorspielen, kein Lektionsende.
    for (const chords of [false, true]) for (const scale of [false, true]) for (let i = 0; i < 1500; i++) {
      const d = addDays('2026-01-01', i)
      let q: { id: string; need: number }[] = []
      expect(() => { q = questsFor(d, { chords, scale }) }, d).not.toThrow()
      expect(new Set(q.map((x) => x.id)).size, d).toBe(3)
      expect(q.every((x) => x.need > 0), d).toBe(true)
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
})

describe('Meldungen', () => {
  beforeEach(() => store.replace(initialState()))
  it('werden am Ende von Lektion und Test gesammelt statt gezeigt', () => {
    const seen: GameEvent[] = []
    const off = onGame((e) => seen.push(e))
    const news = hold(() => addXp(levelStart(3)))
    expect(news).toEqual([{ kind: 'level', level: 3 }])
    expect(seen).toEqual([])
    // Auch nach einem Fehler kommen spätere Meldungen wieder an
    expect(() => hold(() => { throw new Error('x') })).toThrow('x')
    news.forEach(announce)
    expect(seen).toEqual(news)
    off()
  })
})

describe('Testpunkte', () => {
  const r = (accuracy: number, timing: number, stars: 0 | 1 | 2 | 3) => ({ accuracy, timing, stars, selfRate: false })
  const list = (...a: number[]) => a.map((score) => ({ tag: 'x', score }))
  it('Vorspielen: Treffer zählen mehr als Takt, zwei Sterne reichen immer', () => {
    expect(examScore(r(100, 100, 3), 0)).toBe(100)
    expect(examScore(r(90, 50, 1), 0)).toBe(78)
    expect(examScore(r(80, 40, 2), 0)).toBe(80)
    expect(examScore(r(90, 80, 3), 0)).toBe(92)
    expect(examScore(r(0, 0, 0), 0)).toBe(0)
  })
  it('Selbsteinschätzung: „Sitzt“ besteht, „Geht so“ allein nicht, „Holprig“ nie', () => {
    const [bad, soso, good] = [1, 2, 3].map((n) => examScore({ ...r(0, 0, 0), selfRate: true }, n))
    expect([passed(list(good)), passed(list(soso, good)), passed(list(soso, soso)), passed(list(bad, good, good, good))]).toEqual([true, true, false, false])
  })
  it('Nicht bestanden: nennt den Schnitt oder die eine zu schwache Aufgabe', () => {
    expect(whyNot(list(45, 45), 1)).toBe('Für Stufe 1 fehlen im Schnitt 35 Punkte.')
    // 79,7 darf nicht als 80 dastehen
    expect(average(list(79, 80, 80))).toBe(79)
    expect(whyNot(list(79, 80, 80), 2)).toBe('Für Stufe 2 fehlt im Schnitt 1 Punkt.')
    expect(whyNot(list(100, 100, 50, 100), 3)).toBe('Der Schnitt reicht, aber jede Aufgabe braucht mindestens 60 Punkte.')
  })
  it('Anschlag: zählt den Abstand zwischen leise und laut', () => {
    const at = (db: number) => Array<number>(5).fill(db)
    expect(touchScore('contrast', [at(-40), at(-30)])).toBe(100)
    expect(touchScore('contrast', [at(-40), at(-35)])).toBe(50)
    expect(touchScore('contrast', [at(-30), at(-40)])).toBe(0)
    expect(touchScore('levels', [at(-40), at(-36), at(-32)])).toBe(100)
    expect(touchScore('levels', [at(-40), at(-40), at(-30)])).toBe(50)
    expect(touchScore('swell', [[-44, -41, -38, -35, -32]])).toBe(100)
    expect(touchScore('swell', [[-32, -35, -38, -41, -44]])).toBe(0)
    expect(touchScore('swell', [at(-35)])).toBeLessThan(60)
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
