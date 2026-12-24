import { describe, expect, it } from 'vitest'
import { LESSONS, scoreOf, type Step } from '../src/content/index.ts'
import { SKILL_IDS, SKILLS, TOP, topicById, TOPICS, topicsOf, type SkillId } from '../src/content/skills.ts'
import { piecesFor, planTasks, TASKS, taskSteps, testMinutes, testSteps } from '../src/content/tasks.ts'
import { parseChord } from '../src/music/chords.ts'
import { barTicks, parseScore, stepsOf } from '../src/music/score.ts'
import { rhythmDef } from '../src/ui/drills.tsx'

/** Jeder Schritt muss sich ohne Fehler zeigen und spielen lassen */
export function checkStep(s: Step, where = '') {
  const at = `${where} ${s.title}`
  if (s.t === 'play') {
    const sc = scoreOf(s.piece, s.bars)
    const hands = !s.hands || s.hands === 'both' ? sc.hands : [s.hands]
    expect(stepsOf(sc, hands).length, at).toBeGreaterThan(1)
    for (const st of stepsOf(sc)) for (const h of ['R', 'L'] as const) {
      const m = st.notes.filter((n) => n.hand === h).map((n) => n.midi)
      if (m.length > 1 && typeof s.piece !== 'string') expect(Math.max(...m) - Math.min(...m), `${at}: Griff zu weit`).toBeLessThanOrEqual(12)
    }
    if (typeof s.piece !== 'string') {
      const m = sc.events.map((e) => e.midi)
      expect(Math.min(...m), at).toBeGreaterThanOrEqual(28)
      expect(Math.max(...m), at).toBeLessThanOrEqual(100)
    }
    expect(s.tempo ?? 100, at).toBeGreaterThanOrEqual(50)
    expect(s.tempo ?? 100, at).toBeLessThanOrEqual(120)
  }
  if (s.t === 'text' && s.score) scoreOf(s.score)
  if (s.t === 'quiz') { expect(s.qs.length, at).toBeGreaterThan(0); for (const q of s.qs) expect(q.a[q.c], q.q).toBeTruthy() }
  if (s.t === 'jam') { expect(s.jam.chords.length).toBeGreaterThanOrEqual(2); s.jam.chords.forEach(parseChord) }
  if (s.t === 'check') expect(s.items.length, at).toBeGreaterThanOrEqual(2)
  if (s.t === 'pick') { expect(s.ids.length, at).toBeGreaterThan(1); s.ids.forEach((id) => scoreOf(id)) }
  if (s.t === 'drill' && s.kind === 'notes') expect(s.cfg.to - s.cfg.from, at).toBeGreaterThanOrEqual(5)
  if (s.t === 'drill' && s.kind === 'chords') s.cfg.names.forEach(parseChord)
  if (s.t === 'drill' && s.kind === 'rhythm') {
    expect(s.cfg.patterns.length, at).toBeGreaterThan(0)
    for (const p of s.cfg.patterns) expect(parseScore(rhythmDef(p, s.cfg)).bars.map((b) => Math.round(b.len)), `${at}: ${p}`).toEqual([barTicks(s.cfg.time), barTicks(s.cfg.time)])
  }
}

describe('Kompetenzen', () => {
  it('sind zwölf mit je fünf Stufen', () => {
    expect(SKILLS).toHaveLength(12)
    for (const s of SKILLS) {
      expect([s.topics.length, s.can.length, s.grades.length], s.id).toEqual([TOP, TOP, TOP])
      expect([...s.grades].sort((a, b) => a - b), s.id).toEqual(s.grades)
      for (let k = 1; k <= TOP; k++) expect(topicsOf(s.id, k).length, `${s.id} ${k}`).toBeGreaterThanOrEqual(1)
    }
  })
  it('übernehmen jede alte Lektion genau einmal', () => {
    const ids = SKILLS.flatMap((s) => s.topics.flat())
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.filter((id) => LESSONS.some((l) => l.id === id)).sort()).toEqual(LESSONS.map((l) => l.id).sort())
    expect(TOPICS).toHaveLength(81)
    expect(new Set(TOPICS.map((t) => t.order)).size).toBe(TOPICS.length)
  })
  it('lassen sich alle bis zur obersten Stufe öffnen', () => {
    const lv = Object.fromEntries(SKILL_IDS.map((id) => [id, 0])) as Record<SkillId, number>
    for (let moved = true; moved;) {
      moved = false
      for (const s of SKILLS) if (lv[s.id] < TOP) {
        if ((s.needs?.[lv[s.id] + 1] ?? []).every(([o, k]) => lv[o] >= k)) { lv[s.id]++; moved = true }
      }
    }
    expect(Object.values(lv).every((x) => x === TOP)).toBe(true)
  })
  it('verlangen nichts, was in der Reihenfolge erst später kommt', () => {
    for (const s of SKILLS) for (const [k, list] of Object.entries(s.needs ?? {})) for (const [o, level] of list!) {
      const first = Math.min(...topicsOf(s.id, +k).map((t) => t.order))
      expect(Math.max(...topicsOf(o, level).map((t) => t.order)), `${s.id} ${k} braucht ${o} ${level}`).toBeLessThan(first)
    }
  })
})

describe('Übungen und Tests', () => {
  const SEEDS = 40
  const levels = [1, 2, 3, 4, 5, 6, 7]
  it.each(SKILL_IDS.filter((x) => x !== 'repertoire'))('%s: Übungen jeder Stufe sind gültig', (skill) => {
    for (const lv of levels) for (let seed = 0; seed < SEEDS; seed++) for (const min of [4, 6, 8, 10]) {
      const refs = planTasks(skill, lv, seed, min, () => true)
      const steps = taskSteps(refs, seed)
      expect(refs.length, `${skill} ${lv}`).toBeGreaterThan(0)
      steps.forEach((s) => checkStep(s, `${skill} ${lv}/${seed}`))
      const dur = refs.reduce((a, r) => { const [k, l, tag] = r.split('.'); return a + TASKS[k as SkillId][+l - 1].find((t) => t.tag === tag)!.min }, 0)
      expect(dur, `${skill} ${lv}: ${min} Minuten`).toBeGreaterThanOrEqual(min - 1.5)
      expect(dur, `${skill} ${lv}: ${min} Minuten`).toBeLessThanOrEqual(min + 3)
    }
  })
  it('üben nur, was schon dran war', () => {
    for (const s of SKILLS) if (s.id !== 'repertoire') for (let k = 1; k <= TOP; k++) {
      const known = new Set(s.topics.slice(0, k - 1).flat())
      s.topics[k - 1].forEach((id) => {
        known.add(id)
        for (let seed = 0; seed < 12; seed++) for (const ref of planTasks(s.id, k, seed, 14, (t) => known.has(t))) {
          const [, l, tag] = ref.split('.')
          expect(known.has(TASKS[s.id][+l - 1].find((t) => t.tag === tag)!.from), ref).toBe(true)
        }
        expect(planTasks(s.id, k, 1, 4, (t) => known.has(t)).length, `${s.id} ${k} nach ${id}`).toBeGreaterThan(0)
      })
      expect(planTasks(s.id, 1, 1, 4, () => false)).toEqual([])
    }
  })
  it('nehmen das Schwache zuerst', () => {
    for (let seed = 0; seed < 20; seed++) expect(planTasks('rhythmus', 1, seed, 8, () => true, ['drei'])[0]).toBe('rhythmus.1.drei')
  })
  it('bleiben bei gleicher Zahl gleich', () => {
    const a = planTasks('technik', 3, 5, 8, () => true)
    expect(planTasks('technik', 3, 5, 8, () => true)).toEqual(a)
    expect(taskSteps(a, 5)).toEqual(taskSteps(a, 5))
    expect(JSON.stringify(taskSteps(a, 6))).not.toBe(JSON.stringify(taskSteps(a, 5)))
  })
  it.each(SKILL_IDS)('%s: Tests jeder Stufe sind gültig', (skill) => {
    for (const lv of levels) for (let seed = 0; seed < SEEDS; seed++) {
      const t = testSteps(skill, lv, seed)
      expect(t.length, `${skill} ${lv}`).toBeGreaterThanOrEqual(2)
      expect(t.length, `${skill} ${lv}`).toBeLessThanOrEqual(5)
      t.forEach((x) => checkStep(x.step, `Test ${skill} ${lv}/${seed}`))
      expect(testMinutes(skill, lv)).toBeGreaterThanOrEqual(3)
      expect(testMinutes(skill, lv)).toBeLessThanOrEqual(10)
    }
  })
  it('jedes Thema einer Stufe kommt in den Übungen vor', () => {
    for (const s of SKILLS) if (s.id !== 'repertoire') for (let k = 1; k <= TOP; k++) for (const id of s.topics[k - 1]) expect(TASKS[s.id][k - 1].some((t) => t.from === id), `${id}`).toBe(true)
  })
  it('jede Repertoire-Stufe hat Stücke zur Wahl', () => {
    for (let k = 1; k <= TOP; k++) expect(piecesFor(k).length, `${k}`).toBeGreaterThanOrEqual(3)
  })
})
describe('Themen', () => {
  it.each(TOPICS.map((t) => [t.id, t] as const))('%s ist vollständig', (id, t) => {
    const n = [1, 2, 3].map((d) => t.steps.filter((s) => (s.depth ?? 1) <= d).length)
    expect(n[0]).toBeGreaterThanOrEqual(2)
    expect(n[1]).toBeGreaterThan(n[0])
    expect(n[2]).toBeGreaterThan(n[1])
    t.steps.forEach((s) => checkStep(s, id))
    expect(topicById(id)).toBe(t)
    expect(t.goal.length).toBeGreaterThan(10)
  })
})
