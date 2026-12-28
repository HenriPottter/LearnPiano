import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HornDetector } from '../src/audio/mono.ts'
import type { Onset } from '../src/audio/detector.ts'
import { PIECES, scoreOf } from '../src/content/index.ts'
import { TRIAL, trialSteps } from '../src/content/trumpet.ts'
import { parsePitch } from '../src/music/pitch.ts'
import { gripOf, HIGHEST, LOWEST, OFFSET, pressGrip, sounding, toggle, withGrip, written } from '../src/music/trumpet.ts'
import { Player, type Result, type StartOptions } from '../src/practice/player.ts'
import { readState } from '../src/state/migrate.ts'
import { initialState, type AppState } from '../src/state/model.ts'

describe('Griffe', () => {
  // Aus dem Plan abgeschrieben, nicht aus der App gelesen: notierter Ton und gedrückte Ventile, 0 = keins
  const TABLE = 'F#3 123, G3 13, G#3 23, A3 12, A#3 1, B3 2, C4 0, C#4 123, D4 13, D#4 23, E4 12, F4 1, F#4 2, G4 0, G#4 23, A4 12, A#4 1, B4 2, C5 0, C#5 12, D5 1, D#5 2, E5 0, F5 1, F#5 2, G5 0, G#5 23, A5 12, A#5 1, B5 2, C6 0'
  it('stimmen für alle 31 Töne von fis bis c\'\'\'', () => {
    const rows = TABLE.split(', ').map((x) => x.split(' '))
    expect(rows).toHaveLength(31)
    rows.forEach(([name, grip], i) => {
      const midi = parsePitch(name.toLowerCase()).midi
      expect(midi).toBe(LOWEST + i)
      expect(gripOf(midi), name).toBe(grip === '0' ? '' : grip)
    })
    expect(LOWEST + 30).toBe(HIGHEST)
    expect([gripOf(LOWEST - 1), gripOf(HIGHEST + 1)]).toEqual([undefined, undefined])
  })
  it('heißen im Text richtig', () => {
    expect([withGrip(''), withGrip('2'), withGrip('13'), withGrip('123')]).toEqual(['ohne Ventil', 'mit 2', 'mit 1 und 3', 'mit 1, 2 und 3'])
    expect([pressGrip(''), pressGrip('2'), pressGrip('12')]).toEqual(['Kein Ventil drücken.', 'Ventil 2 drücken.', 'Ventile 1 und 2 drücken.'])
    expect(toggle(toggle(toggle('', 3), 1), 3)).toBe('1')
  })
})

describe('Transposition', () => {
  it('notiert c\' klingt als b, einen Ganzton tiefer', () => {
    expect([OFFSET, sounding(60), written(58)]).toEqual([-2, 58, 60])
    const def = { id: 'x', title: 'x', key: 'C', time: [4, 4] as [number, number], tempo: 100, rh: 'c4/4 d4 e4 g4', lh: 'c3/1' }
    const s = scoreOf(def, undefined, 'trumpet')
    expect(s.events.filter((e) => e.hand === 'R').map((e) => [e.pitch.midi, e.midi])).toEqual([[60, 58], [62, 60], [64, 62], [67, 65]])
    expect(s.events.filter((e) => e.hand === 'L').map((e) => [e.pitch.midi, e.midi])).toEqual([[48, 46]])
  })
  it('jedes Stück klingt samt Begleitung gleich weit versetzt, und das Klavier bleibt, wie es war', () => {
    for (const id of PIECES.keys()) {
      const horn = scoreOf(id, undefined, 'trumpet'), piano = scoreOf(id)
      expect(horn.events.map((e) => [e.hand, e.start, e.dur, e.midi]), id).toEqual(piano.events.map((e) => [e.hand, e.start, e.dur, e.midi - 2]))
      expect(horn.events.map((e) => e.pitch), id).toEqual(piano.events.map((e) => e.pitch))
      expect(piano.events.every((e) => e.midi === e.pitch.midi), id).toBe(true)
    }
  })
})

describe('Probelektion', () => {
  it('bleibt bei C, D und E und nennt jeden Griff vorher', () => {
    const known = new Set(TRIAL.steps.flatMap((s) => (s.t === 'grips' && 'notes' in s ? s.notes : [])))
    expect([...known]).toEqual([60, 62, 64])
    for (const s of TRIAL.steps) {
      if (s.t !== 'play' || typeof s.piece === 'string') continue
      const score = scoreOf(s.piece, undefined, 'trumpet')
      expect(score.hands).toEqual(['R'])
      for (const e of score.events) expect(known.has(e.pitch.midi), `${s.title}: ${e.pitch.midi}`).toBe(true)
      expect(score.events[0].pitch.midi).toBe(60)
    }
    for (const s of TRIAL.steps) if (s.t === 'tone') for (const n of s.notes) expect(gripOf(n)).toBe('')
  })
  it('lässt nur die Notenerklärung weg, wenn jemand schon liest', () => {
    expect(trialSteps(false).map((x) => x.no)).toEqual([0, 1, 2, 3, 4, 5])
    expect(trialSteps(true).map((x) => x.no)).toEqual([0, 1, 2, 4, 5])
    expect(TRIAL.steps[3].t === 'text' && TRIAL.steps[3].score).toBeTruthy()
  })
})

const file = (name: string) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8'))

describe('Spielstand mit Trompete', () => {
  it('alte Stände bekommen nur leere Trompetenfelder dazu', () => {
    for (const name of ['stand-v1', 'stand-v2']) {
      const s = readState(file(name))
      expect(s, name).toMatchObject({ version: 3, instrument: 'piano', trumpet: { begun: '', reads: null, trial: null, running: null, focus: null, activity: {}, a4: 440, gate: -50 } })
      expect(readState(JSON.parse(JSON.stringify(s))), name).toEqual(s)
    }
    const v2 = file('stand-v2')
    expect(readState(v2)).toMatchObject({ xp: v2.xp, pieces: v2.pieces, sessions: v2.sessions, settings: v2.settings })
  })
  it('kaputte Trompetenfelder werden ersetzt, der Rest bleibt', () => {
    const s = readState({ ...JSON.parse(JSON.stringify({ ...initialState(), xp: 50 })), instrument: 'tuba', trumpet: { reads: 'ja', running: { step: 'x' }, focus: 'akkorde', activity: { '2026-01-02': 60, x: 'y' }, a4: 9000, gate: 'laut' } })
    expect(s).toMatchObject({ xp: 50, instrument: 'piano', trumpet: { reads: null, trial: { step: 0 }, running: null, focus: null } })
    expect(s.trumpet.activity['2026-01-02']).toBe(60)
    expect(s.trumpet.a4).toBeLessThanOrEqual(470)
    expect(s.trumpet.gate).toBe(-50)
    expect(readState({ ...JSON.parse(JSON.stringify(initialState())), trumpet: undefined }).trumpet).toEqual(initialState().trumpet)
  })
  it('eine in 2.4.0 angefangene Probelektion geht beim selben Schritt weiter', () => {
    const old = JSON.parse(JSON.stringify({ ...initialState(), instrument: 'trumpet', trumpet: { begun: '2026-12-01', reads: false, running: { step: 3 }, activity: {}, a4: 442, gate: -50 } }))
    const s = readState(old)
    expect(s.trumpet).toMatchObject({ begun: '2026-12-01', reads: false, trial: { step: 3 }, running: null, a4: 442 })
    expect(readState(JSON.parse(JSON.stringify(s)))).toEqual(s)
  })
  it('die Probelektion bleibt als erledigt gespeichert', () => {
    const s = { ...initialState(), instrument: 'trumpet' as const, topics: { [TRIAL.id]: { done: 5, depth: 1 as const, stars: 3 } } }
    const back = readState(JSON.parse(JSON.stringify(s)))
    expect(back.instrument).toBe('trumpet')
    expect(back.topics[TRIAL.id]).toMatchObject({ done: 5 })
  })

  describe('im Browser', () => {
    let box: Map<string, string>
    const load = async () => { vi.resetModules(); return import('../src/state/store.ts') }
    beforeEach(() => {
      box = new Map()
      vi.useFakeTimers()
      vi.stubGlobal('window', globalThis)
      vi.stubGlobal('addEventListener', () => {})
      vi.stubGlobal('document', { addEventListener: () => {} })
      vi.stubGlobal('localStorage', { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => { box.set(k, v) }, removeItem: (k: string) => { box.delete(k) } })
      return () => { vi.useRealTimers(); vi.unstubAllGlobals() }
    })
    it('übernimmt den Klavierstand und lässt ihn als Sicherung liegen', async () => {
      const old = JSON.stringify(file('stand-v2'))
      box.set('learnpiano-v2', old)
      const { store } = await load()
      expect(store.get()).toMatchObject({ version: 3, xp: file('stand-v2').xp })
      // Sofort, nicht erst nach der nächsten Änderung
      expect(box.get('learnpiano-v2')).toBe(old)
      expect(JSON.parse(box.get('learnpiano-v3')!).version).toBe(3)
    })
    it('hebt einen unlesbaren Stand auf, statt ihn zu überschreiben', async () => {
      box.set('learnpiano-v3', '{"version":3,"xp":')
      box.set('learnpiano-v2', JSON.stringify(file('stand-v2')))
      const { store } = await load()
      expect(store.get().xp).toBe(file('stand-v2').xp)
      vi.runAllTimers()
      expect(box.get('learnpiano-unlesbar')).toBe('{"version":3,"xp":')
    })
    it('Übungszeit zählt gemeinsam und an der Trompete zusätzlich dort', async () => {
      const { store, dayKey, tuningOf, setTuning } = await load()
      const { addPractice } = await import('../src/state/game.ts')
      const day = dayKey()
      addPractice(60)
      expect([store.get().activity[day], store.get().trumpet.activity[day], store.get().trumpet.begun]).toEqual([60, undefined, ''])
      store.set((s: AppState) => ({ ...s, instrument: 'trumpet' }))
      addPractice(30)
      expect([store.get().activity[day], store.get().trumpet.activity[day], store.get().trumpet.begun]).toEqual([90, 30, day])
      setTuning({ a4: 442, gate: -45 })
      expect(tuningOf(store.get())).toEqual({ a4: 442, gate: -45 })
      expect(store.get().settings).toMatchObject({ a4: 440 })
    })
  })
})

describe('Bewertung an der Trompete', () => {
  const rig = (rh: string, o: Partial<StartOptions> = {}) => {
    const score = scoreOf({ id: 'x', title: 'x', key: 'C', time: [4, 4], tempo: 120, rh }, undefined, 'trumpet')
    let t = 10
    const out = { res: null as Result | null, next: [] as number[], wrong: [] as number[] }
    const p = new Player(score, { now: () => t, play: () => {}, click: () => {} }, { mark: () => {}, keys: (n) => { out.next = n.map((x) => x.midi) }, wrong: (m) => out.wrong.push(m), right: () => {}, count: () => {}, end: (r) => { out.res = r } })
    p.start({ mode: 'wait', hands: score.hands, from: 0, to: score.bars.length - 1, bpm: 120, strict: 'normal', listening: true, metronome: false, accompany: false, countIn: true, solo: true, ...o })
    return { p, out, add: (d: number) => { for (let i = 0; i < d * 100; i++) { t += 0.01; p.tick() } }, at: () => t }
  }
  it('zählt klingende Töne, auch schiefe', () => {
    const r = rig('c4/4 d4 e4 c4')
    // C klar getroffen, D fast einen halben Ton zu tief, E etwas zu hoch
    for (const [m, c] of [[58, 0], [59, 45], [62, 40], [58, -30]]) { r.add(0.5); r.p.note(m, 0.9, r.at(), 'mic', c) }
    expect(r.out.res).toMatchObject({ hits: 4, wrong: 0, stars: 3 })
  })
  it('meldet Quinte und Oktave als falsch, denn an der Trompete sind das andere Töne und keine Obertöne', () => {
    for (const m of [65, 70]) {
      const r = rig('c4/4 d4 e4 c4')
      r.p.note(m, 0.9, r.at()); r.add(0.5)
      expect(r.out.wrong, `${m}`).toEqual([m])
      expect(r.out.next).toEqual([58])
    }
  })
  it('überspringt nichts, wenn statt D gleich E kommt', () => {
    const r = rig('c4/4 d4 e4 c4')
    r.add(0.5); r.p.note(58, 0.9, r.at()); r.add(0.5); r.p.note(62, 0.9, r.at()); r.add(0.5)
    expect([r.out.next, r.out.wrong]).toEqual([[60], [62]])
  })
})

const SR = 48000
/** Künstlicher Trompetenton: viele Teiltöne, weicher Ansatz, dazu etwas Luft */
function horn(out: Float32Array, midi: number, at: number, dur: number, { cents = 0, gain = 0.1, air = 0.01, vib = 0 } = {}) {
  const n0 = Math.floor(at * SR)
  let ph = 0
  let s = 1 + midi
  for (let i = 0; i < dur * SR && n0 + i < out.length; i++) {
    const t = i / SR
    ph += (2 * Math.PI * 440 * 2 ** ((midi - 69 + (cents + vib * Math.sin(33 * t)) / 100) / 12)) / SR
    let x = 0
    for (let k = 1; k <= 9; k++) x += Math.sin(k * ph + k * k) * 0.75 ** (k - 1)
    s = (s * 16807) % 2147483647
    out[n0 + i] += gain * Math.min(1, t / 0.02) * Math.min(1, (dur - t) / 0.01) * (x * 0.5 + (s / 1073741823 - 1) * air)
  }
}
const quiet = (sec: number, lvl = 0.0015) => { let s = 1; return Float32Array.from({ length: sec * SR }, () => { s = (s * 16807) % 2147483647; return (s / 1073741823 - 1) * lvl }) }
function listen(sig: Float32Array, o = {}): Onset[] {
  const d = new HornDetector(SR, o)
  const all: Onset[] = []
  const buf = new Float32Array(8192)
  for (let end = 8192; end < sig.length; end += Math.round(SR * 0.022)) { buf.set(sig.subarray(end - 8192, end)); all.push(...d.process(buf, end / SR).onsets) }
  return all
}
const pitch = (o: Onset) => o.midi + (o.cents ?? 0) / 100

describe('Trompetenerkennung', () => {
  const LINE = [58, 60, 62, 63, 65, 62, 58]
  it('hört eine gestoßene Melodie, in der richtigen Oktave', () => {
    for (const up of [-4, 0, 7, 14]) {
      const sig = quiet(5)
      LINE.forEach((m, i) => horn(sig, m + up, 0.4 + i * 0.5, 0.44))
      expect(listen(sig).map((o) => o.midi), `${up}`).toEqual(LINE.map((m) => m + up))
    }
  })
  it('hört eine gebundene Melodie', () => {
    const sig = quiet(5)
    LINE.forEach((m, i) => horn(sig, m, 0.4 + i * 0.5, 0.51))
    expect(listen(sig).map((o) => o.midi)).toEqual(LINE)
  })
  it('zählt einen gehaltenen Ton einmal, auch mit Vibrato und Metronom', () => {
    for (const vib of [0, 20]) {
      const sig = quiet(5)
      horn(sig, 58, 0.4, 4, { vib })
      for (let b = 0; b < 9; b++) for (let i = 0; i < 2000; i++) sig[Math.floor((0.3 + b * 0.5) * SR) + i] += 0.15 * Math.exp(-i / 290) * Math.sin((2 * Math.PI * 6100 * i) / SR)
      expect(listen(sig).map((o) => o.midi), `Vibrato ${vib}`).toEqual([58])
    }
  })
  it('zählt jede Wiederholung mit 40 ms Lücke', () => {
    for (const m of [55, 58, 62, 65, 70]) {
      const sig = quiet(4.5)
      for (let i = 0; i < 8; i++) horn(sig, m, 0.4 + i * 0.45, 0.41)
      expect(listen(sig).map((o) => o.midi), `Ton ${m}`).toEqual(Array(8).fill(m))
    }
  })
  it('meldet bei 45 Cent Abweichung keinen falschen Ton und nennt die Abweichung', () => {
    for (const cents of [-45, -30, 30, 45]) {
      const sig = quiet(5)
      LINE.forEach((m, i) => horn(sig, m, 0.4 + i * 0.6, 0.54, { cents }))
      const got = listen(sig)
      expect(got, `${cents} Cent`).toHaveLength(LINE.length)
      got.forEach((o, i) => expect(Math.abs(pitch(o) - LINE[i] - cents / 100), `${cents} Cent, Ton ${i + 1}`).toBeLessThan(0.12))
    }
  })
  it('richtet sich nach der Stimmung', () => {
    const sig = quiet(2)
    horn(sig, 58, 0.4, 1.4, { cents: 8 })
    const cents = (a4: number) => Math.round((pitch(listen(sig, { a4 })[0]) - 58) * 100)
    expect(cents(440)).toBeGreaterThan(5)
    expect(Math.abs(cents(442))).toBeLessThan(3)
  })
  it('hört in Raumgeräusch und Metronom allein keine Töne', () => {
    const sig = quiet(6, 0.02)
    for (let b = 0; b < 11; b++) for (let i = 0; i < 2000; i++) sig[Math.floor((0.3 + b * 0.5) * SR) + i] += 0.2 * Math.exp(-i / 290) * Math.sin((2 * Math.PI * (b % 4 ? 6100 : 7600) * i) / SR)
    expect(listen(sig)).toEqual([])
  })
})
