import { describe, expect, it } from 'vitest'
import { libraryOn, scoreOf, type Step } from '../src/content/index.ts'
import { HORN_IDS, HORN_TOPICS, lastLevel, SKILL_IDS, topicSteps, type SkillId } from '../src/content/skills.ts'
import { TASKS } from '../src/content/tasks.ts'
import { BLOW_MAX, blows, FIVE, lips, minutesOf, TRIAL, withRests } from '../src/content/trumpet.ts'
import { ownNotes } from '../src/practice/hands.ts'
import { sounding } from '../src/music/trumpet.ts'
import { holdScore, measureOf, startScore, ToneTracker, type Tone } from '../src/practice/tones.ts'
import { questsFor, questsOn } from '../src/state/game.ts'
import { readState } from '../src/state/migrate.ts'
import { focusOf, initialState, runOf, sessionsOf, withFocus, withRun, type AppState, type Mode } from '../src/state/model.ts'
import { beginSession, blockSteps, buildSession, closeBlock, creditSession, expressRun, MODES, type Block } from '../src/state/session.ts'
import { applyTest, isEnd, isOpen, isReady, nextTopic, stagesOf, topicDone } from '../src/state/skills.ts'

const MODE_IDS = ['express', 'standard', 'deep'] as Mode[]
const DAY = 86400000
const T0 = Date.UTC(2026, 0, 1)
const horn = (more: Partial<AppState> = {}): AppState => {
  const s = initialState()
  return { ...s, instrument: 'trumpet', topics: { [TRIAL.id]: { done: 1, depth: 1, stars: 3 } }, trumpet: { ...s.trumpet, reads: false }, ...more }
}
/** Eine Lektion vollständig durchspielen */
function play(s: AppState, mode: Mode, now: number): AppState {
  s = beginSession(s, mode, now)
  const { blocks } = runOf(s)!
  blocks.forEach((b, i) => {
    s = withRun(s, { ...runOf(s)!, seconds: runOf(s)!.seconds + b.minutes * 54, part: { sum: 80, n: 1, done: 1, skipped: 0 } })
    if (b.type === 'topic') s = { ...s, topics: { ...s.topics, [b.topic]: { done: now, depth: Math.max(...b.depths, s.topics[b.topic]?.depth ?? 1) as 1, stars: 3 } } }
    if (i < blocks.length - 1) s = closeBlock(s)
  })
  return { ...withRun(creditSession(s, true, now).state, null), sessions: [...s.sessions, { at: now, mode, seconds: 60, xp: 1, on: 'trumpet' }] }
}
function learn(mode: Mode, n: number, each?: (s: AppState, blocks: Block[]) => void, s = horn()): AppState {
  for (let i = 0; i < n; i++) {
    const now = T0 + i * DAY
    each?.(s, buildSession(s, mode, undefined, undefined, now))
    s = play(s, mode, now)
    for (const id of HORN_IDS) if (isReady(s, id)) s = applyTest(s, id, [{ tag: 'x', score: 95 }])
  }
  return s
}
/** Töne einer Übung oder eines Stücks, ohne die Klavierbegleitung */
const tones = (x: Extract<Step, { t: 'play' }>) => new Set(ownNotes(scoreOf(x.piece, x.bars, 'trumpet')).map((e) => e.pitch.midi))
/** Was für jede geplante Lektion gilt: Zeit, Pausen, nur Trompete, nur Bekanntes */
function checkPlan(s: AppState, mode: Mode, blocks: Block[]) {
  const at = `${mode} ${s.sessions.length}: ${blocks.map((b) => `${b.id}(${b.minutes})`).join(' ')}`
  expect(blocks.reduce((a, b) => a + b.minutes, 0), at).toBe(MODES[mode].minutes)
  expect(new Set(blocks.map((b) => b.id)).size, at).toBe(blocks.length)
  const steps = blocks.flatMap((b) => blockSteps(b, 'trumpet'))
  let tired = 0
  for (const b of blocks) {
    // Ein Stück ist am Stück geblasen, es zählt mit seiner ganzen Zeit
    const l = b.type === 'piece' ? { now: tired + b.minutes, most: tired + b.minutes } : lips(blockSteps(b, 'trumpet'), tired)
    expect(l.most, `${at} ${b.id}: zu lange am Stück geblasen`).toBeLessThanOrEqual(BLOW_MAX)
    tired = l.now
  }
  const now = new Set(blocks.flatMap((b) => (b.type === 'topic' ? [b.topic] : [])))
  expect(now.size, at).toBe(blocks.filter((b) => b.type === 'topic').length)
  for (const b of blocks) {
    expect(HORN_IDS, at).toContain(b.skill)
    expect(b.minutes, at).toBeGreaterThan(0)
    if (b.type === 'piece') {
      expect(b.skill, at).toBe('t-repertoire')
      expect(b.also, at).toBeUndefined()
      expect(libraryOn('trumpet').map((l) => l.id), at).toContain(b.piece)
      expect(topicDone(s, 't-melodien') || now.has('t-melodien'), at).toBe(true)
    } else expect(blockSteps(b, 'trumpet').length, `${at} ${b.id}`).toBeGreaterThan(0)
    if (b.type === 'topic') {
      expect(HORN_TOPICS.map((t) => t.id), at).toContain(b.topic)
      expect(isOpen(s, b.skill) || topicDone(s, b.topic), b.topic).toBe(true)
    }
    if (b.type === 'train') for (const ref of b.tasks) {
      const [k, l, tag] = ref.split('.')
      const { from } = TASKS[k as SkillId][+l - 1].find((t) => t.tag === tag)!
      expect(topicDone(s, from) || now.has(from), `${at} ${ref}`).toBe(true)
    }
  }
  // C, D, E und das G ohne Ventil gab es schon in der Probelektion, das F kommt mit „F und G“
  const known = new Set(topicDone(s, 't-fg') ? FIVE : FIVE.filter((n) => n !== 65))
  for (const b of blocks) {
    if (b.type === 'topic' && b.topic === 't-fg') known.add(65)
    const list: Step[] = b.type === 'piece' ? [{ t: 'play', title: b.piece, piece: b.piece }] : blockSteps(b, 'trumpet')
    for (const x of list) if (x.t === 'play') for (const n of tones(x)) expect(known.has(n), `${at}: ${x.title} braucht ${n}`).toBe(true)
  }
  for (const x of steps) expect((x.t !== 'drill' || x.kind === 'rhythm' || x.kind === 'ear') && !(x.t === 'text' && x.kb), `${at}: ${x.t} ${x.title}`).toBe(true)
}

describe('Lektionen an der Trompete', () => {
  it.each(MODE_IDS)('%s: hält Zeit und Pausen ein und bleibt an der Trompete', (mode) => {
    const s = learn(mode, 60, (x, blocks) => checkPlan(x, mode, blocks))
    // Station 1 bis 3 sind am Ende ganz gelernt und jede Stufe mit Inhalten bestanden
    expect(HORN_TOPICS.filter((t) => !s.topics[t.id]).map((t) => t.id)).toEqual([])
    for (const id of HORN_IDS) if (lastLevel(id, 'trumpet')) expect(isEnd(s, id), `${id} ${s.skills[id].level}`).toBe(true)
    expect(stagesOf(s)).toEqual({ have: 12, all: 12 })
  })
  it('gilt auch für alle, die am Klavier schon weiter sind', () => {
    for (const level of [1, 2, 3, 5, 7]) for (const points of [0, 60, 100]) {
      const skills = { ...initialState().skills, ...Object.fromEntries(SKILL_IDS.map((id) => [id, { level, points, last: 0, tries: 0 }])) }
      for (const mode of MODE_IDS) learn(mode, 12, (x, blocks) => checkPlan(x, mode, blocks), horn({ skills }))
    }
  })
  it('gilt mit jedem Schwerpunkt, mit Vorgemerktem und an jedem Punkt eines Kreises', () => {
    for (const mode of MODE_IDS) for (const focus of ['t-ton', 't-griffe', 't-zunge', 'rhythmus', 'gehoer', 't-repertoire'] as SkillId[]) learn(mode, 25, (x, blocks) => checkPlan(x, mode, blocks), withFocus(horn(), focus))
    const s = learn('standard', 6)
    for (const t of HORN_TOPICS.filter((x) => s.topics[x.id])) {
      const x = { ...s, topics: { ...s.topics, [t.id]: { ...s.topics[t.id], repeat: true } } }
      const plan = buildSession(x, 'standard')
      checkPlan(x, 'standard', plan)
      expect(plan.some((b) => b.type === 'topic' && b.topic === t.id), t.id).toBe(true)
    }
  })
  it('gilt auch ohne Lesehilfen, und dann fehlen sie überall', () => {
    const s0 = horn()
    const s = learn('standard', 20, (x, blocks) => {
      checkPlan(x, 'standard', blocks)
      expect(blocks.flatMap((b) => blockSteps(b, 'trumpet')).filter((y) => y.reading), `${x.sessions.length}`).toEqual([])
    }, { ...s0, trumpet: { ...s0.trumpet, reads: true } })
    // Die Griffe bleiben: Wer Noten liest, übt sie genauso
    expect(s.skills['t-griffe'].level).toBeGreaterThan(0)
    for (const id of ['t-cde', 't-fg', 't-noten', 'u1-3']) {
      expect(topicSteps(id, [1, 2, 3], 'trumpet').some((x) => x.reading), id).toBe(true)
      expect(topicSteps(id, [1, 2, 3], 'trumpet', true).length, id).toBeGreaterThan(2)
    }
    expect(topicSteps('u1-3', [1, 2, 3]).some((x) => x.reading), 'am Klavier').toBe(false)
  })
  it('eine angefangene Lektion behält ihre Schritte, auch wenn sich die Antwort zum Notenlesen ändert', () => {
    const block: Block = { id: 'topic-u1-3', type: 'topic', skill: 'rhythmus', topic: 'u1-3', depths: [1], minutes: 7, title: 'Notenwerte' }
    const before = blockSteps(block, 'trumpet').map((x) => x.title)
    expect(before).toContain('Notenwerte')
    expect(blockSteps({ ...block, reads: true }, 'trumpet').map((x) => x.title)).toEqual(before.filter((x) => x !== 'Notenwerte'))
  })
  it('bietet „Gleicher Griff, anderer Ton“ auch an, wenn die Stufe schon bestanden ist', () => {
    // Stand aus 2.6.0: „Ton und Ansatz“ auf Stufe 2, das Thema gab es noch nicht
    const s0 = horn()
    const old = { ...s0, skills: { ...s0.skills, 't-ton': { level: 2, points: 0, last: T0, tries: 0 } } }
    for (const id of ['t-haltung', 't-summen', 't-erster-ton', 't-halten']) old.topics[id] = { done: T0, depth: 2, stars: 3 }
    expect(topicDone(old, 't-wechsel')).toBe(false)
    expect(nextTopic(old, 't-ton')?.id).toBe('t-wechsel')
    for (const mode of MODE_IDS) expect(learn(mode, 8, (x, blocks) => checkPlan(x, mode, blocks), old).topics['t-wechsel'], mode).toBeTruthy()
    // Ein altes Thema der Stufe gilt dagegen weiter als erledigt, und eine Stufe höher rückt nichts nach
    expect(topicDone({ ...old, topics: {} }, 't-halten')).toBe(true)
    expect(nextTopic({ ...old, topics: { ...old.topics, 't-wechsel': { done: 1, depth: 1, stars: 3 } } }, 't-ton')).toBeUndefined()
  })
  it('bietet „Fünf Töne auf und ab“ auch an, wenn „Griffe und Noten“ schon auf Stufe 2 steht', () => {
    // Stand aus 2.7.0
    const s0 = horn()
    const old = { ...s0, skills: { ...s0.skills, 't-griffe': { level: 2, points: 0, last: T0, tries: 0 } } }
    for (const id of ['t-ventile', 't-cde', 't-fg', 't-noten']) old.topics[id] = { done: T0, depth: 2, stars: 3 }
    expect(nextTopic(old, 't-griffe')?.id).toBe('t-lauf')
    expect(topicDone({ ...old, topics: {} }, 't-noten')).toBe(true)
  })
  it('legt ein Stück in die Lektion, sobald es die ersten Melodien gab', () => {
    for (const mode of MODE_IDS) {
      let room = 0, with_ = 0
      learn(mode, 40, (s, blocks) => {
        const main = blocks.find((b) => b.type === 'topic')
        // In der kurzen Lektion füllt ein neues Thema fast alles, und solange „Repertoire“ gesperrt ist, kommt ein Stück nur jedes zweite Mal
        if (!topicDone(s, 't-melodien') || (mode === 'express' && (main || (!isOpen(s, 't-repertoire') && s.sessions.length % 2)))) return
        room++
        if (blocks.some((b) => b.type === 'piece')) with_++
        const ids = blocks.flatMap((b) => (b.type === 'piece' ? [b.piece] : []))
        expect(new Set(ids).size, `${mode}: ${ids}`).toBe(ids.length)
      })
      expect(room, mode).toBeGreaterThan(5)
      expect(with_ / room, mode).toBeGreaterThan(0.9)
    }
  })
  it('erst nach „Griffe und Noten“ Stufe 1 kommen Zunge und Repertoire, erst nach „Zunge“ Stufe 2 das Klavier', () => {
    for (const mode of MODE_IDS) for (const focus of [null, 't-zunge', 't-repertoire'] as (SkillId | null)[]) learn(mode, 40, (s, blocks) => {
      for (const b of blocks) if (b.type === 'topic') {
        if (['t-stoss', 't-laengen', 't-melodien'].includes(b.topic)) expect(s.skills['t-griffe'].level, b.topic).toBeGreaterThan(0)
        if (b.topic === 't-klavier') expect(s.skills['t-zunge'].level).toBeGreaterThan(1)
      }
    }, withFocus(horn(), focus))
  })
  it('gemeinsame Themen: neben dem Blasen kommt nur ihr Kern, der Rest wird nachgeholt', () => {
    let core = 0, rest = 0
    learn('standard', 30, (_, blocks) => {
      for (const b of blocks) if (b.type === 'topic' && SKILL_IDS.includes(b.skill)) {
        if (b.depths.join() === '1') { core++; expect(blockSteps(b, 'trumpet').some(blows), b.topic).toBe(false) }
        if (b.catchUp) { rest++; expect(blockSteps(b, 'trumpet').some(blows), b.topic).toBe(true) }
      }
    })
    expect(core).toBeGreaterThan(0)
    expect(rest).toBe(core)
  })
  it('ein ausgelernter Schwerpunkt hält neue Themen nicht auf', () => {
    const s0 = horn()
    const s = withFocus({ ...s0, skills: { ...s0.skills, gehoer: { level: 2, points: 0, last: T0, tries: 0 } } }, 'gehoer')
    const done = learn('express', 20, undefined, s)
    expect(HORN_TOPICS.filter((t) => t.skill === 't-griffe' && !done.topics[t.id]).map((t) => t.id)).toEqual([])
  })
  it('übt Griffe in der Lippenpause und beim Spielen, und der Griff-Trainer kommt fast immer mit', () => {
    const all: Step[][] = []
    const each = (_: AppState, blocks: Block[]) => { for (const b of blocks) if (b.type === 'train' && b.skill === 't-griffe') all.push(blockSteps(b, 'trumpet')) }
    for (const mode of MODE_IDS) { learn(mode, 25, each); learn(mode, 25, each, withFocus(horn(), 't-griffe')) }
    expect(all.some((x) => x.some(blows))).toBe(true)
    expect(all.some((x) => !x.some(blows))).toBe(true)
    expect(all.filter((x) => x.some((y) => y.t === 'grips')).length / all.length).toBeGreaterThan(0.9)
  })
  it('beginnt nach der Probelektion mit Haltung und Atmung', () => {
    for (const mode of MODE_IDS) expect(buildSession(horn(), mode)[0], mode).toMatchObject({ type: 'topic', topic: 't-haltung' })
    expect(buildSession(learn('standard', 1), 'standard')[0]).toMatchObject({ type: 'train', warm: true, skill: 't-ton' })
  })
  it('stellt den Schwerpunkt nach vorn, ohne den am Klavier anzutasten', () => {
    const s = withFocus({ ...horn(), focus: 'akkorde' }, 'gehoer')
    expect(s.focus).toBe('akkorde')
    expect(focusOf(s)).toBe('gehoer')
    expect(focusOf({ ...s, instrument: 'piano' })).toBe('akkorde')
    expect(buildSession(s, 'standard').find((b) => !(b.type === 'train' && b.warm))).toMatchObject({ skill: 'gehoer' })
  })
})

describe('Blasen und Ausruhen', () => {
  const tone = (title: string): Step => ({ t: 'tone', title, body: '', notes: [60], times: 4 })
  it('fügt Pausen ein, bevor die Lippen müde werden, und keine unnötigen', () => {
    const many = withRests(Array.from({ length: 6 }, (_, i) => tone(`${i}`)))
    expect(lips(many).most).toBeLessThanOrEqual(BLOW_MAX)
    expect(many.filter((x) => x.t === 'pause').length).toBeGreaterThan(0)
    expect(many[0].t).toBe('tone')
    // Nach einer Übung ohne Blasen sind die Lippen schon ausgeruht
    const rhythm: Step = { t: 'drill', kind: 'rhythm', title: 'r', cfg: { time: [4, 4], tempo: 80, patterns: ['1', '1'] } }
    expect(withRests([tone('a'), rhythm, { t: 'pause', title: 'p', body: '', seconds: 45 }, tone('b')]).map((x) => x.t)).toEqual(['tone', 'drill', 'tone'])
  })
  it('zählt Summen als Blasen, Atmen nicht', () => {
    const breath = { t: 'breath', title: '', body: '', inhale: 2, out: 4, rounds: 3, tempo: 60 } as const
    expect(blows(breath)).toBe(false)
    expect(blows({ ...breath, buzz: true })).toBe(true)
    expect(minutesOf(breath)).toBeGreaterThan(0.3)
  })
})

describe('Beide Instrumente nebeneinander', () => {
  it('ein Wechsel lässt beide angefangenen Lektionen stehen', () => {
    let s = beginSession({ ...horn(), instrument: 'piano' }, 'standard')
    const piano = s.running!
    s = beginSession({ ...s, instrument: 'trumpet' }, 'express')
    s = withRun(s, { ...runOf(s)!, index: 1, seconds: 300 })
    expect(s.running).toEqual(piano)
    const back = readState(JSON.parse(JSON.stringify({ ...s, instrument: 'piano' })))
    expect(runOf(back)).toEqual(piano)
    expect(runOf({ ...back, instrument: 'trumpet' })).toMatchObject({ mode: 'express', index: 1, seconds: 300 })
    // Die eine beenden rührt die andere nicht an
    expect(withRun(back, null).trumpet.running).toEqual(back.trumpet.running)
    expect(withRun({ ...back, instrument: 'trumpet' }, null).running).toEqual(piano)
  })
  it('zählt Express-Lektionen je Instrument', () => {
    const one = { at: 0, mode: 'express' as const, seconds: 1, xp: 1 }
    const s = { ...horn(), sessions: [one, { ...one, on: 'trumpet' as const }, one] }
    expect(expressRun(sessionsOf(s))).toBe(1)
    expect(expressRun(sessionsOf({ ...s, instrument: 'piano' }))).toBe(2)
  })
  it('Rhythmus und Gehör haben einen gemeinsamen Stand, ein erledigtes Thema zählt an beiden', () => {
    const s = learn('standard', 8)
    expect(s.skills.rhythmus.level).toBeGreaterThan(0)
    const piano = { ...s, instrument: 'piano' as const }
    expect(topicDone(piano, 'u1-3')).toBe(true)
    expect(buildSession(piano, 'standard').some((b) => b.type === 'topic' && b.topic === 'u1-3')).toBe(false)
  })
  it('Tagesaufgaben sind an der Trompete alle zu schaffen, Angefangenes bleibt', () => {
    for (let d = 1; d <= 28; d++) {
      const day = `2026-02-${String(d).padStart(2, '0')}`
      const list = questsFor(day, { chords: true, scale: true })
      expect(questsOn('piano', list)).toBe(list)
      const mine = questsOn('trumpet', list)
      expect(mine).toHaveLength(list.length)
      expect(new Set(mine.map((q) => q.id)).size).toBe(mine.length)
      for (const q of mine) expect(['lesson', 'minutes', 'rhythm', 'ear'], day).toContain(q.id)
      for (const q of questsOn('trumpet', list, true)) expect(['lesson', 'minutes', 'rhythm', 'ear', 'piece'], day).toContain(q.id)
      const begun = list.map((q) => ({ ...q, have: 1 }))
      expect(questsOn('trumpet', begun)).toEqual(begun)
    }
  })
  it('die Kreise der Trompete ruhen nach ihrer letzten Stufe', () => {
    const s = learn('standard', 60)
    expect(s.skills['t-ton']).toMatchObject({ level: 2, points: 0 })
    expect(isReady({ ...s, skills: { ...s.skills, 't-ton': { ...s.skills['t-ton'], points: 100 } } }, 't-ton')).toBe(false)
    expect(isReady({ ...s, skills: { ...s.skills, rhythmus: { ...s.skills.rhythmus, points: 100 } } }, 'rhythmus')).toBe(false)
  })
})

describe('Einzelne Töne', () => {
  /** Der frühere feste Maßstab, jetzt der nach vier Stufen */
  const NOW = measureOf({ level: 4, points: 0 })
  it('der Maßstab beginnt weit und wird nur strenger', () => {
    let last = measureOf({ level: 0, points: 0 })
    // Derselbe wacklige, etwas zu kurze Anfängerton: früher zu wenig, am Anfang jetzt gut
    expect(holdScore(3.3, 3.64, 35, NOW)).toBeLessThan(80)
    expect(holdScore(3.3, 3.64, 35, last)).toBe(100)
    for (let level = 0; level <= 8; level++) for (let points = 0; points <= 100; points += 5) {
      const m = measureOf({ level, points })
      for (const k of ['steady', 'shaky', 'fine'] as const) expect(m[k], `${k} ${level}/${points}`).toBeLessThanOrEqual(last[k])
      expect(m.length).toBeGreaterThanOrEqual(last.length)
      // Kein Sprung, auch nicht beim Bestehen eines Tests
      expect(last.steady - m.steady, `${level}/${points}`).toBeLessThanOrEqual(1)
      last = m
    }
    expect(measureOf({ level: 1, points: 100 })).toEqual(measureOf({ level: 2, points: 0 }))
    expect(last.steady).toBeLessThan(NOW.steady)
  })
  /** Messwerte alle 20 ms: [notierter Ton oder null, Sekunden, Verstimmung in Cent, Schwankung in Cent] */
  function hear(notes: number[], parts: [number | null, number, number?, number?][]) {
    const t = new ToneTracker(notes)
    const out: Tone[] = []
    let at = 0
    for (const [n, secs, cents = 0, wave = 0] of parts) for (let k = 0; k < Math.round(secs * 50); k++) {
      at += 0.02
      const x = t.feed(at, n === null ? null : sounding(n) + (cents + wave * Math.sin(k / 3)) / 100)
      if (x) out.push(x)
    }
    return { out, t }
  }
  it('trennt sie an der Stille und nennt Ton, Dauer und Höhe', () => {
    const { out } = hear([60, 67], [[60, 1], [null, 0.5], [67, 2, -30], [null, 0.5]])
    expect(out.map((x) => x.note)).toEqual([60, 67])
    expect(out[0].secs).toBeCloseTo(1, 1)
    expect(out[1].secs).toBeCloseTo(2, 1)
    expect(out[1].cents).toBe(-30)
  })
  it('überbrückt kurze Aussetzer, denn Anfängertöne flackern', () => {
    const { out } = hear([60], [[60, 1], [null, 0.1], [60, 1], [null, 0.5]])
    expect(out).toHaveLength(1)
    expect(out[0].secs).toBeCloseTo(2.1, 1)
  })
  it('meldet einen anderen Ton als anderen, auch ohne Pause dazwischen', () => {
    const { out } = hear([60], [[60, 1], [67, 1], [null, 0.5]])
    expect(out.map((x) => [x.note, x.heard])).toEqual([[60, 60], [null, 67]])
  })
  it('zählt einen weit verstimmten Ton noch als denselben', () => {
    expect(hear([60, 67], [[60, 1, 60], [null, 0.5]]).out[0].note).toBe(60)
  })
  it('Geräusche sind keine Töne', () => {
    expect(hear([60], [[70, 0.04], [null, 0.5]]).out).toEqual([])
  })
  it('ein gezählter Ton zählt erst nach dem Absetzen wieder', () => {
    const { t } = hear([60], [[60, 1]])
    expect(t.take()).toMatchObject({ note: 60 })
    expect(t.now).toBeNull()
    expect(t.feed(1.5, sounding(60))).toBeNull()
    expect(t.now).toMatchObject({ note: 60 })
  })
  it('misst die Schwankung um die eigene Mitte, Verstimmung stört die Ruhe nicht', () => {
    const calm = hear([60], [[60, 3, 40, 4], [null, 0.5]]).out[0]
    const shaky = hear([60], [[60, 3, 0, 45], [null, 0.5]]).out[0]
    expect(calm.spread).toBeLessThanOrEqual(NOW.steady)
    expect(shaky.spread).toBeGreaterThan(30)
    expect(holdScore(calm.secs, 3, calm.spread, NOW)).toBe(100)
    expect(holdScore(shaky.secs, 3, shaky.spread, NOW)).toBeLessThan(80)
  })
  it('bewertet Länge voll und Unruhe milder', () => {
    expect(holdScore(4, 4, 0, NOW)).toBe(100)
    expect(holdScore(2, 4, 0, NOW)).toBeLessThan(60)
    expect(holdScore(4, 4, 200, NOW)).toBe(60)
    expect(startScore(3, 3)).toBe(100)
    expect(startScore(3, 4)).toBe(75)
    expect(startScore(0, 0)).toBe(0)
  })
  it('nicht mehr als eine leere Messung vor dem ersten Ton', () => {
    const { out, t } = hear([60], [[null, 1]])
    expect(out).toEqual([])
    expect(t.now).toBeNull()
    expect(t.take()).toBeNull()
  })
})
