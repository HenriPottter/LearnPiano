import { describe, expect, it } from 'vitest'
import { LESSONS, LIBRARY, PIECES, scoreOf, stepsFor, UNITS } from '../src/content/index.ts'
import { chordsFor, JAMS, rhythmFor, SCALE_KEYS, sightFor, warmups } from '../src/content/training.ts'
import { chordLabel, chordNoteNames, parseChord, voicing } from '../src/music/chords.ts'
import { arpeggioExercise, scaleExercise } from '../src/music/generate.ts'
import { keyName, midiName, parsePitch, pitchName } from '../src/music/pitch.ts'
import { barTicks, parseScore, PPQ, stepsOf, swingTick, type PieceDef } from '../src/music/score.ts'
import { rhythmDef } from '../src/ui/drills.tsx'

const def = (rh: string, lh?: string, o: Partial<PieceDef> = {}): PieceDef => ({ id: 't', title: 't', key: 'C', time: [4, 4], tempo: 60, rh, lh, ...o })

describe('Notentext', () => {
  it('liest Dauern, Punkte, Triolen und Haltebögen', () => {
    const s = parseScore(def('c4/4. d4/8 {3 e4/8 f4 g4 } a4/4~ | a4/1'))
    expect(s.events.map((e) => [e.midi, e.start, Math.round(e.dur)])).toEqual([[60, 0, 1440], [62, 1440, 480], [64, 1920, 320], [65, 2240, 320], [67, 2560, 320], [69, 2880, 4800]])
  })
  it('meldet falsche Taktlängen', () => {
    expect(() => parseScore(def('c4/4 d4 | e4/1 f4/4 | c4/1'))).toThrow(/zu lang/)
    expect(() => parseScore(def('c4/1', 'c3/2'))).toThrow(/ungleich/)
  })
  it('bündelt gleichzeitige Töne beider Hände', () => {
    const st = stepsOf(parseScore(def('[c4 e4]/2 g4', 'c3/1')))
    expect(st.map((x) => x.notes.map((n) => n.midi).sort())).toEqual([[48, 60, 64], [67]])
  })
  it('swingt Achtel im Verhältnis 2:1', () => {
    expect(swingTick(PPQ / 2, true)).toBeCloseTo((PPQ * 2) / 3)
    expect(swingTick(PPQ, true)).toBe(PPQ)
  })
  it('behält beim Ausschneiden Dauer und Taktnummer', () => {
    const p = scoreOf('stille-nacht', [8, 11])
    expect(p.bars[0].number).toBe(9)
    expect(p.bars.every((b) => Math.abs(b.len - barTicks([6, 8])) < 1)).toBe(true)
  })
})

describe('Namen', () => {
  it('kennt deutsche und internationale Schreibweise', () => {
    expect(['b3', 'bb3', 'f#4', 'eb4', 'ab4', 'db4'].map((x) => pitchName(parsePitch(x), 'de'))).toEqual(['H', 'B', 'Fis', 'Es', 'As', 'Des'])
    expect(midiName(70, 'int', true)).toBe('B♭')
    expect(keyName('Bb', 'de')).toBe('B-Dur')
    expect(keyName('F#m', 'de')).toBe('fis-Moll')
    expect([chordLabel('Bb7', 'de'), chordLabel('Bm', 'de'), chordLabel('G/B', 'de'), chordLabel('Bb', 'int')]).toEqual(['B7', 'Hm', 'G/H', 'B♭'])
  })
  it('baut Akkorde richtig', () => {
    expect(voicing('C', 1)).toEqual([64, 67, 72])
    expect(chordNoteNames('Gm7', 'de')).toEqual(['G', 'B', 'D', 'F'])
    expect(parseChord('C/E').bass).toBe(4)
  })
})

describe('Inhalte', () => {
  it('hat 10 Kapitel und eindeutige Lektionen', () => {
    expect(UNITS).toHaveLength(10)
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length)
  })
  it.each(LESSONS.map((l) => [l.id, l] as const))('Lektion %s ist vollständig', (_, l) => {
    const n = [1, 2, 3].map((d) => stepsFor(l, d as 1).length)
    expect(n[0]).toBeGreaterThanOrEqual(2)
    expect(n[1]).toBeGreaterThan(n[0])
    expect(n[2]).toBeGreaterThan(n[1])
    for (const s of l.steps) {
      if (s.t === 'play') {
        const sc = scoreOf(s.piece, s.bars)
        const hands = !s.hands || s.hands === 'both' ? sc.hands : [s.hands]
        expect(stepsOf(sc, hands).length, s.title).toBeGreaterThan(1)
      }
      if (s.t === 'text' && s.score) scoreOf(s.score)
      if (s.t === 'quiz') for (const q of s.qs) expect(q.a[q.c], q.q).toBeTruthy()
      if (s.t === 'jam') s.jam.chords.forEach(parseChord)
      if (s.t === 'drill' && s.kind === 'chords') s.cfg.names.forEach(parseChord)
      if (s.t === 'drill' && s.kind === 'rhythm') for (const p of s.cfg.patterns) {
        const r = parseScore(rhythmDef(p, s.cfg))
        expect(r.bars.map((b) => Math.round(b.len)), `${s.title}: ${p}`).toEqual([barTicks(s.cfg.time), barTicks(s.cfg.time)])
      }
    }
  })
  it('Bibliothek und Stücke passen zusammen', () => {
    expect(LIBRARY.map((l) => l.id).sort()).toEqual([...PIECES.keys()].sort())
    for (const id of PIECES.keys()) {
      const s = scoreOf(id)
      expect(Math.min(...s.events.map((e) => e.midi)), id).toBeGreaterThanOrEqual(21)
      expect(Math.max(...s.events.map((e) => e.midi)), id).toBeLessThanOrEqual(108)
    }
  })
  it('erzeugt für jedes Kapitel gültige Übungen', () => {
    for (let u = 1; u <= 10; u++) for (let s = 0; s < 24; s++) {
      for (const w of warmups(u, s, 3)) parseScore(w)
      parseScore(sightFor(u, s))
      const r = rhythmFor(u, s)
      for (const p of r.patterns) expect(Math.round(parseScore(rhythmDef(p, r)).bars[0].len), p).toBe(barTicks(r.time))
      chordsFor(u).names.forEach(parseChord)
    }
    for (const k of SCALE_KEYS) { parseScore(scaleExercise(k, { octaves: 2, harmonic: k.endsWith('m') })); parseScore(scaleExercise(k, { contrary: true })); parseScore(arpeggioExercise(k)) }
    JAMS.forEach((j) => j.chords.forEach(parseChord))
  })
})
