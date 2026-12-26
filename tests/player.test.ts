import { describe, expect, it } from 'vitest'
import { scoreOf } from '../src/content/index.ts'
import { parseScore, secondsPerTick, type Score } from '../src/music/score.ts'
import { Player, type Result, type StartOptions } from '../src/practice/player.ts'

function rig(score: Score, o: Partial<StartOptions> = {}) {
  let t = 10
  const out = { marks: new Map<string, string | null>(), res: null as Result | null, played: [] as number[], clicks: [] as number[], next: [] as number[], wrong: [] as number[] }
  const p = new Player(score, { now: () => t, play: (m) => out.played.push(m), click: (w) => out.clicks.push(w) }, {
    mark: (r, m) => out.marks.set(r, m), keys: (n) => { out.next = n.map((x) => x.midi) }, wrong: (m) => out.wrong.push(m), right: () => {}, count: () => {}, end: (r) => { out.res = r },
  })
  p.start({ mode: 'wait', hands: score.hands, from: 0, to: score.bars.length - 1, bpm: score.def.tempo, strict: 'normal', listening: true, metronome: true, accompany: false, countIn: true, ...o })
  const run = (to: number, f?: (now: number) => void) => { while (t < to && p.running) { t += 0.01; f?.(t); p.tick() } }
  return { p, out, run, at: () => t, add: (d: number) => { t += d; p.tick() } }
}
const piece = (rh: string, lh?: string) => parseScore({ id: 'x', title: 'x', key: 'C', time: [4, 4], tempo: 120, rh, lh })

describe('Übungsmodus', () => {
  it('wartet auf die richtigen Töne und gibt drei Sterne', () => {
    const r = rig(piece('c4/4 d4 e4 f4', 'c3/1'))
    for (const m of [48, 60, 62, 64, 65]) { r.add(0.4); r.p.note(m, 0.8, r.at()) }
    expect(r.out.res).toMatchObject({ stars: 3, hits: 5, wrong: 0, selfRate: false })
  })
  it('zählt falsche Tasten, ignoriert Obertöne und leise Geister', () => {
    const r = rig(piece('c4/4 d4 e4 f4'))
    r.p.note(72, 0.9, r.at()) // Oktave darüber: Oberton
    r.p.note(66, 0.2, r.at()) // zu leise
    expect(r.out.wrong).toEqual([])
    r.p.note(66, 0.9, r.at())
    r.add(0.3) // kurze Bedenkzeit
    expect(r.out.wrong).toEqual([66])
    expect(r.out.next).toEqual([60])
  })
  it('zählt einen Anschlag nicht für mehrere gleiche Noten hintereinander', () => {
    const r = rig(piece('c4/4 c4 c4 d4'))
    r.add(0.4); r.p.note(60, 0.9, r.at())
    r.add(0.06); r.p.note(60, 0.6, r.at()) // derselbe Anschlag, noch einmal gemeldet
    expect(r.p.step!.index).toBe(1)
    r.add(0.4); r.p.note(60, 0.9, r.at())
    expect(r.p.step!.index).toBe(2)
  })
  it('wertet mitklingende Töne neben dem richtigen nicht als Fehler', () => {
    const r = rig(piece('c4/4 e4 g4 c4'))
    r.add(0.4)
    r.p.note(66, 0.6, r.at()) // kommt sogar kurz vor dem richtigen Ton an
    r.add(0.04); r.p.note(60, 0.9, r.at())
    r.add(0.04); r.p.note(61, 0.6, r.at())
    r.add(0.5)
    expect(r.out.wrong).toEqual([])
    r.p.note(66, 0.6, r.at()) // allein gespielt ist es ein Fehler
    r.add(0.3)
    expect(r.out.wrong).toEqual([66])
  })
  it('erkennt den Fehlgriff in einem Akkord, weil ein verlangter Ton fehlt', () => {
    const r = rig(piece('[c4 e4]/2 g4'))
    r.add(0.4); r.p.note(60, 0.9, r.at()); r.p.note(65, 0.6, r.at())
    r.add(0.3)
    expect(r.out.wrong).toEqual([65])
  })
  it('lässt bei großen Akkorden einen überhörten Ton durchgehen, streng aber nicht', () => {
    for (const [strict, passes] of [['normal', true], ['genau', false]] as const) {
      const r = rig(piece('[c4 e4 g4]/2 c4'), { strict })
      r.p.note(60, 0.8, r.at()); r.p.note(67, 0.8, r.at())
      r.add(0.2)
      expect(r.p.step!.index).toBe(0)
      r.add(0.5)
      expect(r.p.step!.index, strict).toBe(passes ? 1 : 0)
    }
  })
  it('folgt, wenn flüssig weitergespielt wird', () => {
    const r = rig(piece('c4/4 [d4 f4] g4 a4'))
    r.p.note(60, 0.8, r.at()); r.add(0.4)
    r.p.note(62, 0.8, r.at()); r.add(0.3) // F wird nicht erkannt
    r.p.note(67, 0.8, r.at())
    expect(r.out.next).toEqual([69])
  })
  it('erlaubt Weiter ohne Mikrofon und fragt nach Selbsteinschätzung', () => {
    const r = rig(piece('c4/2 d4'), { listening: false })
    r.p.skip(); r.p.skip()
    expect(r.out.res).toMatchObject({ selfRate: true })
  })
  it('spielt auf Wunsch die andere Hand mit', () => {
    const r = rig(piece('c4/2 d4', 'c3/4 e3 g3 e3'), { hands: ['R'], accompany: true })
    expect(r.out.played).toEqual([48, 52])
  })
})

describe('Tempo-Modus', () => {
  const score = scoreOf('ode-rh')
  const spt = secondsPerTick(score.def)
  const play = (lag: (i: number) => number, skip = (_: number) => false) => {
    const r = rig(score, { mode: 'tempo' })
    const t0 = 10 + 0.25 + 4 * 960 * spt
    const ev = score.events.map((e, i) => ({ m: e.midi, t: t0 + e.start * spt + lag(i), i })).filter((e) => !skip(e.i))
    let k = 0
    r.run(200, (now) => { while (k < ev.length && ev[k].t <= now) { r.p.note(ev[k].m, 0.8, ev[k].t); k++ } })
    return r.out
  }
  it('belohnt genaues Spiel und gleicht die Verzögerung des Geräts aus', () => {
    expect(play(() => 0).res).toMatchObject({ stars: 3, accuracy: 100, timing: 100 })
    expect(play(() => 0.13).res).toMatchObject({ stars: 3, timing: 100 })
  })
  it('erkennt wackeligen Rhythmus und fehlende Töne', () => {
    const w = play((i) => (i % 2 ? 0.17 : -0.12)).res!
    expect(w.timing).toBeLessThan(75)
    const m = play(() => 0, (i) => i % 3 === 0).res!
    expect(m.accuracy).toBeLessThan(70)
    expect(m.stars).toBeLessThan(2)
  })
  it('lässt fehlerfreies Spiel nicht an Zusatztönen scheitern', () => {
    const r = rig(score, { mode: 'tempo' })
    const t0 = 10 + 0.25 + 4 * 960 * spt
    let k = 0
    r.run(200, (now) => {
      while (k < score.events.length && t0 + score.events[k].start * spt <= now) {
        r.p.note(score.events[k++].midi, 0.8, now)
        r.p.note(40 + (k * 5) % 13, 0.95, now) // laute fremde Töne aus dem Raum
      }
    })
    expect(r.out.wrong.length).toBeGreaterThan(10)
    expect(r.out.res!.stars).toBe(2)
  })
  it('fragt nach Selbsteinschätzung, wenn nichts zu hören war', () => {
    expect(play(() => 0, () => true).res).toMatchObject({ selfRate: true })
  })
  it('zählt vor und klickt jeden Schlag', () => {
    const r = rig(score, { mode: 'tempo' })
    r.run(200)
    expect(r.out.clicks.length).toBe(4 + score.bars.length * 4)
  })
  it('hört bei Auftakten richtig ein', () => {
    const s = scoreOf('saints')
    const r = rig(s, { mode: 'listen', metronome: false, countIn: false })
    r.run(300)
    expect(r.out.played.length).toBe(s.events.length)
  })
})
