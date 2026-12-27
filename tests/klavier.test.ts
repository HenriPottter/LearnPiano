/*
 * Hält fest, wie sich der Klavierteil in Version 2.3.1 verhält, bevor die Trompete dazukommt.
 * Die Vergleichsdateien liegen in tests/fixtures. Ändert sich eine, hat sich für Klavierübende etwas geändert:
 * nur dann mit `npx vitest run tests/klavier.test.ts -u` erneuern, wenn genau das gewollt ist.
 */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { Detector, type Onset } from '../src/audio/detector.ts'
import { LIBRARY, PIECES, scoreOf, type Step } from '../src/content/index.ts'
import { TOPICS, topicById, topicSteps, type SkillId } from '../src/content/skills.ts'
import { planTasks, taskSteps, testSteps } from '../src/content/tasks.ts'
import { barTicks, beatTicks, secondsPerTick, swingTick, type Score } from '../src/music/score.ts'
import { Player, type Result, type StartOptions } from '../src/practice/player.ts'
import { readState } from '../src/state/migrate.ts'
import { buildSession, creditSession, type Block } from '../src/state/session.ts'
import { addPoints, applyTest, gainOf, gradeOf, isOpen } from '../src/state/skills.ts'
import { initialState, type AppState, type Mode } from '../src/state/model.ts'

const file = (name: string) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8'))
const same = (lines: string[], name: string) => expect(lines.join('\n') + '\n').toMatchFileSnapshot(`./fixtures/klavier-${name}.txt`)
const hash = (x: unknown) => createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 12)

/** Fest eingetragen statt aus der App gelesen: Neue Kompetenzen dürfen dazukommen, diese zwölf müssen bleiben */
const SKILLS: SkillId[] = ['noten', 'blatt', 'rhythmus', 'gehoer', 'technik', 'tonleitern', 'haende', 'akkorde', 'begleiten', 'impro', 'ausdruck', 'repertoire']
const FIELDS = ['onboarded', 'settings', 'topics', 'focus', 'converted', 'pieces', 'noteStats', 'sessions', 'xp', 'badges', 'streak', 'quests', 'highscores', 'activity', 'counters', 'running'] as const
/** Alles, was zum Klavier gehört. Was für die Trompete dazukommt, bleibt außen vor. */
const piano = (s: AppState) => ({ ...Object.fromEntries(FIELDS.map((k) => [k, s[k]])), skills: Object.fromEntries(SKILLS.map((id) => [id, s.skills[id]])) })

const notes = (s: Score) => s.events.map((e) => [e.hand, e.start, e.dur, e.midi, e.pitch, e.finger, e.staccato, e.accent])
/** Ein Schritt ohne laufende Nummern und Texte: was geübt wird und mit welchen Tönen */
function step(x: Step): string {
  const what = x.t === 'play' ? [notes(scoreOf(x.piece, x.bars)), scoreOf(x.piece, x.bars).def.tempo, x.hands, x.tempo]
    : x.t === 'drill' ? x.cfg : x.t === 'pick' ? [x.ids, x.tempo] : x.t === 'jam' ? x.jam : x.t === 'quiz' ? x.qs.map((q) => q.c) : x.t === 'text' && x.score ? notes(scoreOf(x.score)) : 0
  return `${x.t}${x.t === 'drill' ? `-${x.kind}` : ''}${x.depth ?? 1}:${hash(what).slice(0, 6)}`
}

const TODAY = '2026-11-20'
const NOW = Date.UTC(2026, 10, 20, 15)
const MODES: Mode[] = ['express', 'standard', 'deep']
const STATES: [string, () => AppState][] = [['neu', () => ({ ...initialState(), onboarded: true })], ['v1', () => readState(file('stand-v1'))], ['v2', () => readState(file('stand-v2'))]]
const block = (b: Block) => `${b.type} ${b.skill} ${b.minutes} ${b.type === 'topic' ? `${b.topic} ${b.depths.join('')}` : b.type === 'piece' ? `${b.piece} ${b.review} ${b.also ?? '-'}` : `${b.level} ${b.tasks.join(',')}`}`

describe('Klavier bleibt gleich: Inhalte', () => {
  it('Töne aller 45 Stücke', async () => {
    expect(PIECES.size).toBe(45)
    expect(LIBRARY).toHaveLength(45)
    await same([...PIECES.keys()].map((id) => {
      const s = scoreOf(id)
      const m = s.events.map((e) => e.midi)
      return `${id} ${s.hands.join('')} ${s.bars.length} Takte ${m.length} Töne ${Math.min(...m)}-${Math.max(...m)} ${hash([notes(s), s.def.tempo, s.def.time, s.def.chords])}`
    }), 'stuecke')
  })
  it('Schritte aller 81 Themen', async () => {
    const own = TOPICS.filter((t) => SKILLS.includes(t.skill) && !t.id.startsWith('t-'))
    expect(own).toHaveLength(81)
    await same(own.map((t) => `${t.id} ${t.skill} ${t.level} ${topicSteps(t.id, [1, 2, 3]).map(step).join(' ')}`), 'themen')
  })
  it('Übungen und Tests aller Stufen', async () => {
    await same(SKILLS.flatMap((id) => [1, 2, 3, 4, 5, 6].flatMap((lv) => {
      const refs = planTasks(id, lv, 3, 8, () => true)
      return [`${id} ${lv} übt ${refs.join(',')} ${taskSteps(refs, 3).map(step).join(' ')}`, `${id} ${lv} prüft ${testSteps(id, lv, 2).map((x) => `${x.tag}=${step(x.step)}`).join(' ')}`]
    })), 'aufgaben')
  })
})

describe('Klavier bleibt gleich: Spielstand', () => {
  it('ein Stand aus Version 2 kommt vollständig und unverändert an', () => {
    const raw = file('stand-v2')
    const { version: _, ...rest } = raw
    expect(JSON.parse(JSON.stringify(piano(readState(raw))))).toEqual(rest)
  })
  it('ein Stand aus Version 1 wird genauso umgerechnet wie bisher', async () => {
    const s = readState(file('stand-v1'))
    expect(s.running?.blocks.length).toBeGreaterThan(2)
    await same([JSON.stringify(piano(s), null, 1)], 'umrechnung')
  })
  it('Lektionen für feste Stände', async () => {
    await same(STATES.flatMap(([name, make]) => MODES.flatMap((mode) => [0, 1, 2, 3].flatMap((seed) => [
      `${name} ${mode} ${seed}`, ...buildSession(make(), mode, seed, TODAY, NOW).map((b) => `  ${block(b)}`),
    ]))), 'lektionen')
  })
  it('Gutschrift am Ende einer Lektion', async () => {
    const { state, gained } = creditSession(readState(file('stand-v2')), true, NOW)
    expect(gained.length).toBeGreaterThan(0)
    await same([JSON.stringify(gained), ...SKILLS.map((id) => `${id} ${JSON.stringify(state.skills[id])}`)], 'gutschrift')
  })
  it('Kreise, Obergrenzen und Testfolgen', async () => {
    const s = readState(file('stand-v2'))
    await same(SKILLS.flatMap((id) => [
      // In v1 fehlen noch Themen der Stufe, dort greift die Obergrenze
      ...STATES.map(([name, make]) => `${id} ${name} offen ${isOpen(make(), id)} Schwierigkeit ${gradeOf(make(), id)} aufgefüllt ${addPoints(make(), id, 100, NOW).skills[id].points}`),
      `${id} bestanden ${JSON.stringify(applyTest(s, id, [{ tag: 'a', score: 80 }], NOW).skills[id])} nicht bestanden ${JSON.stringify(applyTest(s, id, [{ tag: 'a', score: 100 }, { tag: 'b', score: 59 }], NOW).skills[id])}`,
    ]).concat([1, 2, 3, 4, 5, 6].map((lv) => `Stufe ${lv}: ${[40, 80, 100].map((q) => gainOf(lv, 10, 540, { sum: q, n: 1, done: 1, skipped: 0 }, true).toFixed(2)).join(' ')}`)), 'kreise')
  })
  it('alle Themen der Beispielstände gibt es noch', () => {
    for (const [, make] of STATES) for (const id of Object.keys(make().topics)) expect(topicById(id), id).toBeTruthy()
  })
})

/** Spielt ein Stück mit festen Fehlern vor: jeder 7. Ton falsch, jeder 11. fehlt, dazu Obertöne und Schwankungen.
    Im Übungsmodus folgt auf den falschen Ton der richtige, und keiner fehlt, sonst ginge es nie weiter. */
function perform(id: string, clean: boolean, o: Partial<StartOptions>) {
  const score = scoreOf(id)
  let t = 10
  let res: Result | null = null
  const wrong: number[] = []
  let played = 0
  const p = new Player(score, { now: () => t, play: () => { played++ }, click: () => {} }, { mark: () => {}, keys: () => {}, wrong: (m) => { wrong.push(m) }, right: () => {}, count: () => {}, end: (r) => { res = r } })
  p.start({ mode: 'wait', hands: score.hands, from: 0, to: score.bars.length - 1, bpm: score.def.tempo, strict: 'normal', listening: true, metronome: false, accompany: false, countIn: true, ...o })
  const wait = (o.mode ?? 'wait') === 'wait'
  const spt = secondsPerTick(score.def)
  // Vorzähler wie in der App: ein Takt, bei Auftakt nur dessen fehlender Teil
  const full = barTicks(score.def.time)
  const gap = full - score.bars[0].len
  const count = gap > 1 ? (gap / beatTicks(score.def.time) < 2 ? gap + full : gap) : full
  const lead = 10.25 + count * spt
  const mine = score.events.filter((e) => (o.hands ?? score.hands).includes(e.hand))
  const ev = mine.flatMap((e, i) => {
    const at = lead + swingTick(e.start, score.def.swing) * spt + (clean ? 0 : ((i * 37) % 11 - 5) / 60)
    if (!clean && !wait && i % 11 === 10) return []
    const bad = !clean && i % 7 === 6
    return [{ m: bad ? e.midi + 1 : e.midi, t: at, v: 0.8 }, { m: e.midi + 12, t: at + 0.02, v: 0.5 }, ...(bad && wait ? [{ m: e.midi, t: at + 0.26, v: 0.8 }] : [])]
  }).sort((a, b) => a.t - b.t)
  let k = 0
  for (const end = lead + score.bars.length * 4 * 960 * spt + 8; t < end && p.running;) {
    t += 0.01
    while (k < ev.length && ev[k].t <= t) { p.note(ev[k].m, ev[k].v, ev[k].t); k++ }
    p.tick()
  }
  return `${id} ${clean ? 'sauber' : 'mit Fehlern'} ${JSON.stringify(o)} ${JSON.stringify(res)} falsch ${wrong.length} begleitet ${played} bei Schritt ${p.step?.index ?? '-'}`
}
describe('Klavier bleibt gleich: Bewertung', () => {
  it('beim Üben und im Tempo, einzeln und mit beiden Händen', async () => {
    const out: string[] = []
    for (const id of ['haenschen-2', 'ode', 'winter-ade', 'saints', 'chopin-7']) for (const clean of [true, false]) {
      for (const mode of ['wait', 'tempo'] as const) out.push(perform(id, clean, { mode }))
      out.push(perform(id, clean, { mode: 'tempo', hands: ['R'], accompany: true, strict: 'genau' }))
    }
    await same(out, 'bewertung')
  })
})

const SR = 48000
/** Saitenton wie in detector.test.ts, mit drei leicht verstimmten Saiten */
function tone(out: Float32Array, midi: number, at: number, dur: number, gain: number) {
  for (const cents of [0, 1.1, 2.3]) {
    const f = 440 * 2 ** ((midi - 69) / 12 + cents / 1200)
    for (let k = 1; k <= 10; k++) {
      const fk = f * k * Math.sqrt(1 + 0.0003 * k * k)
      if (fk > 8000) break
      for (let i = 0, n0 = Math.floor(at * SR); i < dur * SR && n0 + i < out.length; i++) {
        const t = i / SR
        out[n0 + i] += (gain / 3 / k ** 1.3) * Math.min(1, t / 0.004) * Math.exp(-t * (1.2 + k * 0.35)) * Math.sin(2 * Math.PI * fk * t + k)
      }
    }
  }
}
function listen(list: { m: number[]; t: number; d: number }[], gain = 0.2): Onset[] {
  const len = Math.max(...list.map((x) => x.t + x.d)) + 0.6
  let s = 1
  const sig = Float32Array.from({ length: Math.ceil(len * SR) }, () => { s = (s * 16807) % 2147483647; return (s / 1073741823 - 1) * 0.0015 })
  for (const x of list) for (const m of x.m) tone(sig, m, x.t, x.d, gain / Math.sqrt(x.m.length))
  const d = new Detector(SR, {})
  const buf = new Float32Array(8192)
  const all: Onset[] = []
  for (let end = 8192; end < sig.length; end += 1056) { buf.set(sig.subarray(end - 8192, end)); all.push(...d.process(buf, end / SR).onsets) }
  return all
}
describe('Klavier bleibt gleich: Tonerkennung', () => {
  it('gleiche Töne zur gleichen Zeit', async () => {
    const row = (ms: number[], gap: number, d: number) => ms.map((m, i) => ({ m: [m], t: 0.4 + i * gap, d }))
    const cases: [string, Onset[]][] = [
      ['Tonleiter', listen(row([48, 50, 52, 53, 55, 57, 59, 60, 62, 64, 65, 67], 0.4, 0.38))],
      ['Wiederholung', listen(row([60, 60, 60, 60, 60, 60], 0.35, 0.3))],
      ['Gehalten', listen(row([64], 1, 4))],
      ['Akkorde', listen([[48, 60, 64], [55, 59, 62], [53, 57, 60]].map((m, i) => ({ m, t: 0.4 + i, d: 0.9 })))],
      ['Leise', listen(row([60, 64, 67, 72], 0.6, 0.55), 0.03)],
    ]
    await same(cases.map(([name, o]) => `${name}: ${o.map((x) => `${x.midi}@${x.time.toFixed(2)}/${x.strength.toFixed(1)}`).join(' ')}`), 'erkennung')
  })
})
