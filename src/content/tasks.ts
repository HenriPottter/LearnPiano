import { arpeggioExercise, duo, fingerExercise, progression, scaleExercise, seeded, sightReading, type DuoKind, type Pattern, type Rnd } from '../music/generate.ts'
import type { PieceDef } from '../music/score.ts'
import type { Grip } from '../music/trumpet.ts'
import type { Instrument } from '../state/model.ts'
import { libraryOn, type DynCfg, type EarCfg, type JamDef, type NotesCfg, type Question, type RhythmCfg, type Step } from './index.ts'
import { REPERTOIRE_OF, TOP, type SkillId } from './skills.ts'
import { JAMS } from './training.ts'
import { blows, FIVE, OPEN } from './trumpet.ts'

/**
 * Übungen und Tests einer Kompetenz. Jede Aufgabe nennt das Thema, das sie einführt:
 * Geübt und geprüft wird nur, was schon dran war.
 */
interface Ctx {
  exam: boolean
  /** Tempo in Prozent; ab Stufe 6 über 100 */
  pace: number
}
interface Task {
  tag: string
  from: string
  /** ungefähre Dauer in Minuten */
  min: number
  make: (r: Rnd, x: Ctx) => Step | Step[]
}
const task = (tag: string, from: string, min: number, make: Task['make']): Task => ({ tag, from, min, make })

const pick = <T,>(r: Rnd, a: readonly T[]) => a[Math.floor(r() * a.length)]
const mix = <T,>(r: Rnd, a: readonly T[]) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }

const play = (title: string, piece: PieceDef | string, x: Ctx, o: { body?: string; bars?: [number, number]; tempo?: number; hands?: 'R' | 'L' } = {}): Step =>
  ({ t: 'play', title, piece, bars: o.bars, hands: o.hands, body: x.exam ? undefined : o.body, tempo: Math.min(120, Math.round(((o.tempo ?? 100) * x.pace) / 500) * 5) })
const notes = (tag: string, from: string, title: string, cfg: NotesCfg, limit: number, test = 8, train = 14) =>
  task(tag, from, 2, (_, x) => ({ t: 'drill', kind: 'notes', title, cfg: { ...cfg, count: x.exam ? test : train, limit: x.exam ? Math.round((limit * 100) / x.pace) : undefined } }))
const rhythm = (tag: string, from: string, title: string, cfg: RhythmCfg) =>
  task(tag, from, 3, (r, x) => ({ t: 'drill', kind: 'rhythm', title, cfg: { ...cfg, tempo: Math.round((cfg.tempo * x.pace) / 100), patterns: mix(r, cfg.patterns).slice(0, x.exam ? 2 : 3) } }))
const ear = (tag: string, from: string, title: string, mode: EarCfg['mode'], test = 5) =>
  task(tag, from, 2, (_, x) => ({ t: 'drill', kind: 'ear', title, cfg: { mode, count: x.exam ? test : 8 } }))
const chords = (tag: string, from: string, title: string, names: string[], inversions = false) =>
  task(tag, from, 3, (_, x) => ({ t: 'drill', kind: 'chords', title, cfg: { names, inversions, count: x.exam ? 10 : 8 } }))
const dyn = (tag: string, from: string, title: string, mode: DynCfg['mode']) =>
  task(tag, from, 2, (_, x) => ({ t: 'drill', kind: 'dynamics', title, cfg: { mode, rounds: x.exam ? 3 : 4 } }))

// ------------------------------------------------------------ Bausteine
const sight = (level: number, hand: 'R' | 'both') => (r: Rnd, x: Ctx) => play('Neue Zeile', { ...sightReading(r, { level, hand }), title: 'Neue Zeile' }, x, { body: 'Schau dir die Zeile kurz an, zähl einen Takt vor und spiel sie **ohne anzuhalten**.', tempo: x.exam ? 80 : 85 })
const finger = (level: number, hands: 'R' | 'L' | 'both') => (r: Rnd, x: Ctx) => play({ R: 'Fingerübung rechts', L: 'Fingerübung links', both: 'Fingerübung mit beiden Händen' }[hands], fingerExercise(r, { level, hands }), x, { tempo: x.exam ? 100 : 90 })

/** Tonleiter in einer der Tonarten: parallel, in Gegenbewegung oder als Dreiklang */
const scale = (tag: string, from: string, keys: string[], octaves: 1 | 2, tempo: number) => [
  task(tag, from, 2, (r, x) => { const k = pick(r, keys); return play(octaves === 2 ? 'Tonleiter über zwei Oktaven' : 'Tonleiter', scaleExercise(k, { octaves, harmonic: k.endsWith('m'), tempo }), x) }),
  task(`${tag}-gegen`, from, 2, (r, x) => { const k = pick(r, keys); return play('Tonleiter in Gegenbewegung', scaleExercise(k, { contrary: true, harmonic: k.endsWith('m'), tempo: tempo + 8 }), x) }),
  task(`${tag}-klang`, from, 2, (r, x) => play('Dreiklang', arpeggioExercise(pick(r, keys), 'both', 72), x)),
]
const duos = (tag: string, from: string, title: string, kinds: DuoKind[], body: string) => task(tag, from, 3, (r, x) => play(title, duo(r, pick(r, kinds)), x, { body }))
/** Vier bis acht Takte aus einem echten Stück */
const part = (tag: string, from: string, title: string, list: [string, number, number][], tempo: number, body?: string) =>
  task(tag, from, 4, (r, x) => { const [id, a, b] = pick(r, list); return play(title, id, x, { bars: [a, b], tempo, body }) })

type Song = [key: string, names: string[]]
const prog = (tag: string, from: string, title: string, list: Song[], patterns: Pattern[], tempo: number, body?: string) =>
  task(tag, from, 3, (r, x) => { const [key, names] = pick(r, list); const p = pick(r, patterns); return play(title, progression(`kad-${key}-${p}-${names.join('')}`, title, key, names, p, p === 'arp' ? Math.round(tempo * 0.7) : tempo), x, { body }) })

const C_LIST: Song[] = [['C', ['C', 'F', 'C', 'G', 'C']], ['C', ['C', 'G', 'F', 'G', 'C']], ['C', ['F', 'C', 'G', 'C']]]
const SMOOTH: Song[] = [['C', ['C', 'F', 'G7', 'C']], ['G', ['G', 'C', 'D7', 'G']], ['F', ['F', 'Bb', 'C7', 'F']], ['C', ['C', 'Am', 'F', 'G7', 'C']], ['C', ['Am', 'Dm', 'G7', 'C']]]
const SYMBOLS: Song[] = [['C', ['C', 'Am', 'F', 'G', 'C']], ['C', ['C', 'Em', 'F', 'G7', 'C']], ['C', ['Am', 'Dm', 'G', 'C']], ['G', ['G', 'Em', 'C', 'D7', 'G']]]
const FOUR: Song[] = [['C', ['C', 'G', 'Am', 'F', 'C']], ['G', ['G', 'D', 'Em', 'C', 'G']], ['C', ['Am', 'F', 'C', 'G', 'Am']], ['F', ['F', 'C', 'Dm', 'Bb', 'F']]]
const MINOR: Song[] = [['Am', ['Am', 'Dm', 'E', 'Am']], ['Am', ['Am', 'C', 'D', 'F', 'Am']], ['Dm', ['Dm', 'Gm', 'A', 'Dm']]]
const FREE: Song[] = [...FOUR, ['D', ['D', 'A', 'Bm', 'G', 'D']], ['Bb', ['Bb', 'F', 'Gm', 'Eb', 'Bb']], ['A', ['A', 'E', 'F#m', 'D', 'A']], ['Em', ['Em', 'C', 'G', 'D', 'Em']]]

// ------------------------------------------------------------ Improvisation
/** Kurzer Riff nach Noten, passend zur Stufe */
export function riff(r: Rnd, kind: 'penta' | 'frage' | 'blues' | 'boogie' | 'walk'): PieceDef {
  const base = { id: `riff-${kind}-${Math.floor(r() * 1e6)}`, key: 'C', time: [4, 4] as [number, number] }
  const walk = (S: string[], start: number, hop = 0.25) => {
    let i = start
    return (cell: string) => cell.split(' ').map((d) => {
      if (d.startsWith('r')) return `r/${d.slice(1)}`
      const out = `${S[i]}/${d}`
      const st = (r() < 0.5 ? 1 : -1) * (r() < hop ? 2 : 1)
      i = i + st < 0 || i + st >= S.length ? Math.max(0, Math.min(S.length - 1, i - st)) : i + st
      return out
    }).join(' ')
  }
  const P = ['c4', 'd4', 'e4', 'g4', 'a4', 'c5']
  const B = ['c4', 'eb4', 'f4', 'f#4', 'g4', 'bb4', 'c5']
  if (kind === 'penta') {
    const w = walk(P, pick(r, [0, 2, 3]))
    return { ...base, title: 'Melodie aus fünf Tönen', tempo: 80, rh: [0, 1, 2].map(() => w(pick(r, ['4 4 2', '4 4 4 4', '2 4 4', '4 8 8 2']))).join(' | ') + ' | c4/1', lh: 'c3/1 | a2 | g2 | c3', chords: 'C | Am | G | C' }
  }
  if (kind === 'frage') {
    // Die Antwort übernimmt den Rhythmus der Frage und endet zu Hause
    const cell = pick(r, ['4 4 4 4', '4 8 8 4 4', '4. 8 4 4'])
    const tail = pick(r, ['4 4', '8 8 4'])
    const a = walk(P, 2)(cell), b = walk(P, 3)(tail), c = walk(P, 2)(tail)
    return { ...base, title: 'Frage und Antwort', tempo: 80, rh: `${a} | ${b} ${pick(r, ['d4', 'g4'])}/2 | ${a} | ${c} c4/2`, lh: 'c3/1 | g2 | a2 | c3', chords: 'C | G | Am | C' }
  }
  if (kind === 'blues') {
    const w = walk(B, pick(r, [0, 2, 4]), 0.1)
    const cells = ['8 8 8 8 4 4', '4 8 8 4 r4', '8 8 4 8 8 4', 'r8 8 4 4 4']
    return { ...base, title: 'Blues-Lick', tempo: 88, swing: true, rh: [0, 1, 2].map(() => w(pick(r, cells))).join(' | ') + ' | c4/1', lh: 'c3/1 | f2 | c3 | c3', chords: 'C7 | F7 | C7 | C7' }
  }
  const songs = pick(r, [['C', 'F', 'C', 'G', 'C'], ['C', 'F', 'G', 'F', 'C'], ['F', 'C', 'G', 'F', 'C']])
  const HI: Record<string, string> = { C: '[e4 g4 bb4]', F: '[eb4 a4 c5]', G: '[f4 g4 b4]' }
  if (kind === 'boogie') {
    const S: Record<string, [string, string]> = { C: ['[c3 g3]', '[c3 a3]'], F: ['[f2 c3]', '[f2 d3]'], G: ['[g2 d3]', '[g2 e3]'] }
    const bar = ([a, b]: [string, string]) => `${a}/8@5.2 ${a} ${b}@5.1 ${b} ${a} ${a} ${b} ${b}`
    return { ...base, title: 'Shuffle-Bass', tempo: 84, swing: true, rh: songs.map((s) => `${HI[s]}/1`).join(' | '), lh: songs.map((s, i) => (i === songs.length - 1 ? '[c3 g3]/1' : bar(S[s]))).join(' | '), chords: songs.map((s) => `${s}7`).join(' | ') }
  }
  // Grundton, Terz, Quinte, dann ein Leitton zum nächsten Grundton
  const W: Record<string, string> = { C: 'c3/4 e3 g3', F: 'f2/4 a2 c3', G: 'g2/4 b2 d3' }
  const TO: Record<string, string[]> = { C: ['b2', 'd3'], F: ['e2', 'gb2'], G: ['f#2', 'a2'] }
  return { ...base, title: 'Walking Bass', tempo: 88, swing: true, rh: songs.map((s) => `${HI[s]}/1`).join(' | '), lh: songs.map((s, i) => (i === songs.length - 1 ? 'c3/1' : `${W[s]} ${pick(r, TO[songs[i + 1]])}`)).join(' | '), chords: songs.map((s) => `${s}7`).join(' | ') }
}
const lick = (tag: string, from: string, title: string, kind: Parameters<typeof riff>[1], body: string) => task(tag, from, 2, (r, x) => play(title, riff(r, kind), x, { body }))
const jam = (from: string, ids: string[], body: string, items: string[]) => task('frei', from, 4, (r, x): Step | Step[] => {
  const id = pick(r, ids)
  const j = JAMS.find((y) => y.id === id)!
  const def: JamDef = { chords: j.chords, style: j.style, tempo: Math.round((j.tempo * x.pace) / 100), scale: j.scale, scaleName: j.scaleName, root: j.root }
  const step: Step = { t: 'jam', title: x.exam ? 'Freie Runde' : j.title, body: x.exam ? 'Spiel mindestens acht Takte frei über die Begleitung. Danach bewertest du dich selbst.' : body, jam: def }
  return x.exam ? [step, { t: 'check', title: 'Wie war deine Runde?', body: 'Das kann die App nicht messen. Hak nur ab, was wirklich stimmt.', items }] : step
})

// ------------------------------------------------------------ Ausdruck
const PEDAL: Question[] = [
  { q: 'Wann geht der Fuß beim Akkordwechsel hoch?', a: ['Kurz bevor der neue Akkord klingt', 'Genau wenn der neue Akkord klingt', 'Einen Schlag danach'], c: 1, why: 'Hand runter, Fuß hoch, Fuß gleich wieder runter.' },
  { q: 'Der Klang verschwimmt. Was tust du zuerst?', a: ['Öfter wechseln', 'Kräftiger treten', 'Langsamer spielen'], c: 0 },
  { q: 'Zwischen zwei Akkorden klafft eine Lücke. Woran liegt es meist?', a: ['Der Fuß bleibt zu lange unten', 'Die Hand lässt los, bevor das Pedal greift', 'Das Tempo ist zu hoch'], c: 1 },
  { q: 'Wo bleibt die Ferse?', a: ['Sie hebt sich mit dem Fuß', 'Auf dem Pedal', 'Am Boden'], c: 2 },
  { q: 'Welche Töne verschwimmen im Pedal am schnellsten?', a: ['Tiefe Töne', 'Hohe Töne', 'Alle gleich'], c: 0 },
  { q: 'Was macht das rechte Pedal?', a: ['Es macht die Töne lauter', 'Es hebt die Dämpfer von den Saiten', 'Es verschiebt die Hämmer'], c: 1 },
  { q: 'Eine Melodie läuft in Tonleiterschritten. Wie setzt du das Pedal?', a: ['Die ganze Zeile durchhalten', 'Kurz und oft oder gar nicht', 'Nur am Ende'], c: 1 },
]
const pedalQuiz = (from: string) => task('pedalwissen', from, 1, (r) => ({ t: 'quiz', title: 'Pedal verstehen', qs: mix(r, PEDAL).slice(0, 4) }))
/** Abschnitt spielen und danach selbst hinhören */
const shape = (tag: string, from: string, title: string, list: [string, number, number][], tempo: number, body: string, items: string[]) => task(tag, from, 4, (r, x): Step[] => {
  const [id, a, b] = pick(r, list)
  return [play(title, id, x, { bars: [a, b], tempo, body }), { t: 'check', title: 'Hast du es gehört?', body: 'Hak nur ab, was beim letzten Durchgang wirklich geklappt hat.', items }]
})
const PED_ITEMS = ['Beim Akkordwechsel ist nichts verschwommen', 'Zwischen den Akkorden war keine Lücke', 'Meine Ferse blieb am Boden']

const TOUCH: PieceDef[] = [
  { id: 'touch-1', title: 'Gebunden und kurz', key: 'C', time: [4, 4], tempo: 76, rh: "c4/4@1( d4 e4 f4) | g4'@5 g4' e4'@3 c4'@1 | d4@2( e4 f4 d4) | c4/1@1" },
  { id: 'touch-2', title: 'Kurz und gebunden', key: 'C', time: [4, 4], tempo: 76, rh: "e4/4'@3 e4' g4'@5 g4' | f4@4( e4 d4 e4) | d4'@2 d4' f4'@4 f4' | e4@3( d4 c4/2)@1" },
]

// ------------------------------------------------------------ Trompete
const tempoOf = (x: Ctx, tempo: number) => Math.round((tempo * x.pace) / 100)
const buzz = (r: Rnd): Step => {
  const [title, body, out] = pick(r, [['Summen im Mundstück', 'Setz das Mundstück in die Mitte der Lippen, ohne zu drücken.', 6], ['Sirene', 'Lass den Summton im Mundstück langsam steigen und wieder fallen.', 6], ['Kurz und kräftig summen', 'Der Summton ist vom ersten Moment an da.', 3]] as const)
  return { t: 'breath', buzz: true, title, body, inhale: 2, out, rounds: 3, tempo: 60 }
}
const breath = (r: Rnd): Step => {
  const [title, body, inhale, out] = pick(r, [['Tief atmen', 'Der Bauch wird weit, die Schultern bleiben unten.', 4, 6], ['Lange ausatmen', 'Die Luft fließt bis zum letzten Schlag gleich stark.', 2, 8], ['Schnell einatmen', 'Mach den Mund weit auf und atme auf einen Schlag ein.', 1, 5]] as const)
  return { t: 'breath', title, body, inhale, out, rounds: 3, tempo: 60 }
}
const hold = (tag: string, from: string, title: string, beats: number, rounds: number, tempo: number, body: string) =>
  task(tag, from, 2, (_, x) => ({ t: 'hold', title, body, notes: OPEN, beats, rounds, tempo: tempoOf(x, tempo) }))
const VALVES: Grip[] = ['1', '2', '3', '12', '13', '23', '123']
/** Griff-Trainer; im Test immer mit Bedenkzeit */
const grips = (tag: string, from: string, title: string, notes: number[], o: { read?: boolean; limit?: number; body?: string } = {}) =>
  task(tag, from, 1.5, (_, x) => ({ t: 'grips', title, notes, read: o.read, count: x.exam ? 10 : 8, limit: x.exam ? o.limit ?? 8 : o.limit, body: x.exam ? undefined : o.body }))
/** Jedes Mal eine neue Zeile aus C, D und E oder aus allen fünf Tönen */
const lines = (tag: string, from: string, title: string, span: 2 | 4, body: string) =>
  task(tag, from, 3, (r, x) => { const def = sightReading(r, { level: 1, hand: 'R', span }); return play(title, { ...def, id: `t-${span}-${def.id}`, title }, x, { body }) })
const SWITCH = ['c4/2 g4 | c4/1 | g4/2 c4 | c4/1', 'g4/2 c4 | g4/1 | c4/2 g4 | c4/1', 'c4/1 | g4/2 c4 | g4/1 | c4/1', 'g4/1 | c4/2 g4 | g4/2 c4 | c4/1']
/** Drei Takte aus den Rhythmen `cells` und ein langer Schlusston. `tone` nennt den Ton zu jedem Schlag, gezählt über die ganze Zeile. */
const cells = (tag: string, from: string, title: string, tempo: number, list: string[], tones: (r: Rnd) => (beat: number) => string, body: string) =>
  task(tag, from, 3, (r, x) => {
    const at = tones(r)
    const bars = [0, 1, 2].map((b) => { let beat = b * 4; return pick(r, list).split(' ').map((d) => { const n = `${at(Math.floor(beat))}/${d}`; beat += (4 / parseInt(d)) * (d.endsWith('.') ? 1.5 : 1); return n }).join(' ') })
    return play(title, { id: `t-${tag}-${bars.join('').replace(/[ /]/g, '')}`, title, key: 'C', time: [4, 4], tempo, rh: [...bars, 'c4/1'].join(' | ') }, x, { body })
  })
const SCALE = ['c4', 'd4', 'e4', 'f4', 'g4']
/** Eine ganze Zeile auf demselben Ton */
const same = (r: Rnd) => { const n = pick(r, ['c4', 'd4', 'e4']); return () => n }
/** Je `beats` Schläge ein Ton, immer zum Nachbarn */
const steps = (beats: number) => (r: Rnd) => {
  const line = [Math.floor(r() * 3) + 1]
  while (line.length < 12) { const i = line.at(-1)! + (r() < 0.5 ? 1 : -1); line.push(i < 0 ? 1 : i > 4 ? 3 : i) }
  return (beat: number) => SCALE[line[Math.floor(beat / beats)]]
}
const RUNS = ['c4/4 d4 e4 f4 | g4/2 g4 | g4/4 f4 e4 d4 | c4/1', 'g4/4 f4 e4 d4 | c4/2 e4 | g4/4 f4 e4 d4 | c4/1', 'c4/4 d4 e4 d4 | e4 f4 g4/2 | f4/4 e4 d4 e4 | c4/1', 'c4/4 e4 d4 f4 | e4 g4 f4/2 | g4/4 e4 f4 d4 | c4/1', 'e4/4 f4 g4 f4 | e4 d4 c4/2 | d4/4 e4 f4 d4 | c4/1']

// ------------------------------------------------------------ Aufgaben je Kompetenz und Stufe
export const TASKS: Record<SkillId, Task[][]> = {
  noten: [
    [notes('hoch', 'u1-2', 'Violinschlüssel', { clef: 'treble', from: 60, to: 67 }, 7), notes('tief', 'u2-1', 'Bassschlüssel', { clef: 'bass', from: 48, to: 55 }, 7, 7), notes('beide', 'u2-1', 'Beide Schlüssel', { clef: 'both', from: 48, to: 67 }, 7)],
    [notes('hoch', 'u3-6', 'Violinschlüssel mit schwarzen Tasten', { clef: 'treble', from: 60, to: 72, black: true }, 6), notes('tief', 'u3-6', 'Bassschlüssel mit schwarzen Tasten', { clef: 'bass', from: 48, to: 60, black: true }, 6, 7), notes('beide', 'u3-6', 'Beide Schlüssel', { clef: 'both', from: 48, to: 72, black: true }, 6)],
    [notes('hoch', 'noten-3', 'Violinschlüssel mit Hilfslinien', { clef: 'treble', from: 65, to: 84 }, 6), notes('tief', 'noten-3', 'Bassschlüssel mit Hilfslinien', { clef: 'bass', from: 36, to: 55 }, 6, 7), notes('beide', 'noten-3', 'Beide Schlüssel', { clef: 'both', from: 40, to: 81, black: true }, 6)],
    [
      notes('hoch', 'noten-4', 'Violinschlüssel', { clef: 'treble', from: 60, to: 84, black: true }, 5), notes('tief', 'noten-4', 'Bassschlüssel', { clef: 'bass', from: 36, to: 60, black: true }, 5, 7),
      task('griffe', 'noten-4', 3, (r, x) => { const [key, names] = pick(r, [...SMOOTH, ...SYMBOLS]); return play('Griffe vom Blatt', { ...progression(`griffe-${key}-${names.join('')}`, 'Griffe vom Blatt', key, names, 'half', 60), chords: undefined }, x, { body: 'Hier stehen keine Symbole. Lies die Form: Grundstellung oder Umkehrung?' }) }),
    ],
    [
      notes('hoch', 'noten-5', 'Violinschlüssel, hohe Lage', { clef: 'treble', from: 60, to: 88, black: true }, 5), notes('tief', 'noten-5', 'Bassschlüssel, tiefe Lage', { clef: 'bass', from: 36, to: 60, black: true }, 5, 7),
      task('tonart', 'noten-5', 3, (r, x) => { const [key, names] = pick(r, [['Eb', ['Eb', 'Ab', 'Bb7', 'Eb']], ['A', ['A', 'D', 'E7', 'A']], ['Bb', ['Bb', 'Gm', 'Eb', 'F7', 'Bb']], ['E', ['E', 'A', 'B7', 'E']]] as Song[]); return play('Akkorde in fremder Tonart', { ...progression(`tonart-${key}`, 'Akkorde in fremder Tonart', key, names, 'half', 56), chords: undefined }, x, { body: 'Bestimm zuerst die Tonart und halte die Vorzeichen im Kopf.' }) }),
    ],
  ],
  blatt: [
    [task('zeile', 'blatt-1', 2, sight(1, 'R')), task('wechsel', 'blatt-1', 2, sight(1, 'both')), task('mehr', 'blatt-1', 2, sight(2, 'both'))],
    [task('zeile', 'blatt-2', 2, sight(3, 'both')), task('wechsel', 'blatt-2', 2, sight(2, 'both')), task('mehr', 'blatt-2', 2, sight(3, 'both'))],
    [task('zeile', 'blatt-3', 2, sight(4, 'both')), task('mehr', 'blatt-3', 2, sight(4, 'both'))],
    [task('zeile', 'blatt-4', 2, sight(5, 'both')), task('mehr', 'blatt-4', 2, sight(5, 'both'))],
    [task('zeile', 'u10-4', 2, sight(6, 'both')), task('mehr', 'u10-4', 2, sight(6, 'both'))],
  ],
  rhythmus: [
    [rhythm('vier', 'u1-3', 'Rhythmen im 4/4-Takt', { time: [4, 4], tempo: 76, patterns: ['4 4 4 4', '2 4 4', '4 4 2', '4 2 4', '2. 4', '2 2'] }), rhythm('drei', 'u1-4', 'Rhythmen im 3/4-Takt', { time: [3, 4], tempo: 88, patterns: ['4 4 4', '2 4', '4 2', '4 r4 4', '2 r4'] }), rhythm('pausen', 'u1-4', 'Mit Pausen', { time: [4, 4], tempo: 76, patterns: ['4 r4 4 4', '2 r2', '4 4 r4 4', 'r4 4 2'] })],
    [rhythm('achtel', 'u3-1', 'Achtel', { time: [4, 4], tempo: 80, patterns: ['4 8 8 4 4', '8 8 4 8 8 4', '8 8 8 8 2', '4 r8 8 4 4', '4 4 8 8 4'] }), rhythm('punktiert', 'u3-2', 'Punktierte Viertel', { time: [4, 4], tempo: 80, patterns: ['4. 8 2', '4. 8 4 4', '4 4 4. 8', '4. 8 4. 8'] }), rhythm('walzer', 'u3-2', 'Achtel im 3/4-Takt', { time: [3, 4], tempo: 92, patterns: ['4. 8 4', '8 8 4 4', '2 8 8', '4 4. 8'] })],
    [rhythm('wellen', 'rhythmus-3', 'Der 6/8-Takt', { time: [6, 8], tempo: 50, patterns: ['8 8 8 4.', '4 8 4 8', '4. 8 8 8', '4 8 4.', '8 8 8 8 8 8'] }), rhythm('punktiert', 'rhythmus-3', 'Punktierte Achtel im 6/8-Takt', { time: [6, 8], tempo: 48, patterns: ['8. 16 8 4.', '4 8 8 8 8', '8. 16 8 4 8', '4. 4 8'] })],
    [rhythm('synkopen', 'u7-4', 'Synkopen', { time: [4, 4], tempo: 88, patterns: ['4. 8~4 4', '8 4 8 4 4', '4. 4. 4', 'r8 4. 4 4', '8 4 4 4 8'] }), rhythm('ragtime', 'u8-6', 'Ragtime', { time: [4, 4], tempo: 104, patterns: ['8 4 8 4 8 8', '8 8 8 8~8 8 4', '8 4 8 2', '4 8 4 8 4'] })],
    [rhythm('teilung', 'rhythmus-5', 'Zwei, drei, vier', { time: [2, 4], tempo: 60, patterns: ['8 8 8t 8t 8t', '8t 8t 8t 16 16 16 16', '16 16 16 16 8 8', '8 16 16 8 8'] }), rhythm('sechzehntel', 'rhythmus-5', 'Synkopen in Sechzehnteln', { time: [2, 4], tempo: 58, patterns: ['16 8 16 4', '16 8 16 8 8', '8. 16 4', '8. 16 16 8 16'] }), rhythm('gemischt', 'rhythmus-5', 'Gemischte Teilungen', { time: [3, 4], tempo: 66, patterns: ['8t 8t 8t 8 8 4', '4. 16 16 8 8', '8. 16 8t 8t 8t 4', '4 16 16 16 16 4'] })],
  ],
  gehoer: [
    [ear('richtung', 'gehoer-1', 'Höher oder tiefer?', 'direction'), ear('schritt', 'gehoer-1', 'Schritt oder Sprung?', 'steps')],
    [ear('intervall', 'u3-4', 'Welches Intervall?', 'intervals', 6), ear('schritt', 'u3-4', 'Schritt oder Sprung?', 'steps', 4)],
    [ear('dur', 'gehoer-3', 'Dur oder Moll?', 'majmin'), ear('intervall', 'gehoer-3', 'Welches Intervall?', 'intervals')],
    [ear('stufe', 'gehoer-4', 'Eins, Vier oder Fünf?', 'function', 6), ear('dur', 'gehoer-4', 'Dur oder Moll?', 'majmin', 4)],
    [ear('septime', 'gehoer-5', 'Welcher Septakkord?', 'sevenths', 6), ear('stufe', 'gehoer-5', 'Eins, Vier oder Fünf?', 'function', 4)],
  ],
  technik: [
    [task('rechts', 'u1-1', 2, finger(1, 'R')), task('links', 'u2-2', 2, finger(1, 'L')), task('beide', 'u2-2', 2, finger(1, 'both'))],
    [task('rechts', 'technik-2', 2, finger(2, 'R')), task('links', 'technik-2', 2, finger(2, 'L')), task('beide', 'technik-2', 2, finger(2, 'both'))],
    [task('rechts', 'technik-3', 2, finger(3, 'R')), task('links', 'technik-3', 2, finger(3, 'L')), task('beide', 'technik-3', 2, finger(2, 'both'))],
    [task('rechts', 'u9-1', 2, finger(4, 'R')), task('links', 'u9-1', 2, finger(4, 'L')), task('beide', 'u9-1', 2, finger(4, 'both'))],
    [task('rechts', 'u10-1', 2, finger(5, 'R')), task('links', 'u10-1', 2, finger(5, 'L')), task('beide', 'u10-1', 2, finger(5, 'both'))],
  ],
  tonleitern: [
    [task('rechts', 'u5-1', 2, (_, x) => play('C-Dur rechts', scaleExercise('C', { hands: 'R', tempo: 80 }), x)), task('links', 'u5-1', 2, (_, x) => play('C-Dur links', scaleExercise('C', { hands: 'L', tempo: 80 }), x)), ...scale('c', 'u5-2', ['C'], 1, 72)],
    [...scale('g', 'u5-3', ['G'], 1, 80), ...scale('f', 'u5-4', ['F'], 1, 80)],
    [...scale('a', 'u6-1', ['Am'], 1, 80), ...scale('d', 'u6-5', ['Dm', 'Gm'], 1, 80)],
    [...scale('kreuz', 'tonleitern-4', ['D', 'A'], 2, 60), ...scale('be', 'tonleitern-4', ['Bb'], 2, 56)],
    [...scale('kreuz', 'tonleitern-5', ['E', 'Bm'], 2, 60), ...scale('be', 'tonleitern-5', ['Eb', 'Cm'], 2, 58)],
  ],
  haende: [
    [task('wechsel', 'u2-3', 2, (r, x) => play('Hände im Wechsel', { ...sightReading(r, { level: 1, hand: 'both' }), title: 'Hände im Wechsel' }, x, { body: 'Die Melodie wandert zwischen den Händen. Leg die nächste Hand schon bereit.' })), duos('zusammen', 'u2-4', 'Melodie über langen Tönen', ['long'], 'Links bleibt liegen, während rechts weitergeht.'), part('stück', 'u2-5', 'Aus einem Lied', [['haenschen-2', 0, 3], ['haenschen-2', 4, 7], ['haenschen-2', 8, 15], ['winter-ade', 0, 3], ['winter-ade', 4, 11]], 90)],
    [duos('parallel', 'u3-3', 'Parallel', ['parallel'], 'Beide Hände gehen in dieselbe Richtung, aber mit anderen Fingern.'), duos('spiegel', 'u3-3', 'Gegenbewegung', ['mirror'], 'Dieselben Finger, entgegengesetzte Richtung.'), part('stück', 'u3-3', 'Aus der Ode an die Freude', [['ode', 0, 3], ['ode', 4, 7], ['ode', 8, 11], ['ode', 12, 15]], 85)],
    [duos('bewegt', 'u5-5', 'Links in Bewegung', ['broken'], 'Die linke Hand läuft in Vierteln weiter, egal was rechts passiert.'), part('stück', 'u5-5', 'Aus einem Stück', [['ah-vous', 0, 3], ['ah-vous', 4, 7], ['ah-vous', 8, 11], ['wiegenlied', 1, 8]], 80)],
    [duos('bass', 'u7-6', 'Melodie über festem Bass', ['ground'], 'Der Bass wiederholt sich. Hör auf ihn, dann trägt er dich.'), part('stück', 'u7-6', 'Aus dem Kanon', [['canon', 0, 3], ['canon', 4, 7], ['canon', 8, 11], ['canon', 12, 16]], 80)],
    [duos('kanon', 'u9-6', 'Kleiner Kanon', ['canon'], 'Links spielt dasselbe, nur einen Takt später und eine Oktave tiefer.'), part('stück', 'u9-6', 'Aus der Musette', [['musette', 0, 7], ['musette', 8, 11], ['musette', 12, 19]], 70)],
  ],
  akkorde: [
    [chords('griffe', 'u4-1', 'C, F und G', ['C', 'F', 'G']), prog('folge', 'u4-1', 'Akkordfolge', C_LIST, ['block'], 72, 'Die rechte Hand wechselt auf dem kürzesten Weg. Links liegt der Grundton.')],
    [chords('griffe', 'u4-2', 'Dur und Moll', ['C', 'F', 'G', 'Am', 'Dm', 'Em']), chords('sept', 'u4-3', 'Mit G7', ['C', 'F', 'G7', 'Am', 'G']), prog('folge', 'u4-3', 'Akkordfolge', SMOOTH.slice(0, 4), ['half'], 66, 'Gemeinsame Töne bleiben liegen.')],
    [chords('griffe', 'akkorde-3', 'Umkehrungen', ['C', 'F', 'G', 'Am', 'Dm', 'Em', 'D', 'A'], true), chords('sept', 'akkorde-3', 'Septakkorde', ['D7', 'E7', 'A7', 'G7', 'C', 'F'], true), prog('folge', 'akkorde-3', 'Akkordfolge', [['G', ['G', 'E7', 'A7', 'D7', 'G']], ['C', ['C', 'E7', 'Am', 'D7', 'G7', 'C']], ['D', ['D', 'G', 'A7', 'D']]], ['half'], 66)],
    [chords('griffe', 'u7-5', 'Farbige Akkorde', ['Csus4', 'Gsus4', 'Dsus4', 'Asus2', 'Cadd9', 'Fadd9', 'C', 'G']), prog('folge', 'u7-5', 'Akkordfolge', [['C', ['C', 'Csus4', 'C', 'Gsus4', 'G', 'C']], ['G', ['G', 'D/F#', 'Em', 'Csus2', 'Dsus4', 'G']], ['C', ['C', 'G/B', 'Am', 'Fadd9', 'Gsus4', 'C']]], ['half'], 66, 'Achte auf den Buchstaben hinter dem Schrägstrich: Er steht im Bass.')],
    [chords('griffe', 'u8-5', 'Septakkorde', ['Dm7', 'G7', 'Cmaj7', 'Am7', 'Fmaj7', 'Em7', 'C7', 'Gm7']), prog('folge', 'u8-5', 'Zwei – fünf – eins', [['C', ['Dm7', 'G7', 'Cmaj7', 'Am7', 'Dm7', 'G7', 'Cmaj7']], ['F', ['Gm7', 'C7', 'Fmaj7', 'Dm7', 'Gm7', 'C7', 'Fmaj7']], ['G', ['Am7', 'D7', 'Gmaj7', 'Em7', 'Am7', 'D7', 'Gmaj7']]], ['half'], 66)],
  ],
  begleiten: [
    [prog('walzer', 'u4-4', 'Walzerbass', [...C_LIST, ['C', ['C', 'G7', 'F', 'G7', 'C']]], ['waltz'], 96, 'Links: Bass auf eins, zwei leichte Akkorde danach.'), prog('wellen', 'u4-5', 'Gebrochene Akkorde', C_LIST, ['wave', 'broken'], 63, 'Spiel die Achtel so gleichmäßig, dass man keinen einzelnen Ton heraushört.')],
    [prog('symbole', 'u4-6', 'Nach Symbolen begleiten', SYMBOLS, ['half', 'block'], 72, 'Deck die rechte Hand im Notenbild gedanklich ab und lies nur die Symbole.'), prog('walzer', 'u4-6', 'Walzerbass nach Symbolen', SYMBOLS, ['waltz'], 100), prog('wellen', 'u4-6', 'Gebrochen nach Symbolen', SYMBOLS, ['wave'], 66)],
    [prog('arpeggio', 'u6-3', 'Arpeggien im 6/8-Takt', MINOR, ['arp'], 76, 'Die linke Hand öffnet sich bis zur Oktave. Das Handgelenk führt.'), prog('pop', 'u7-1', 'Vier Akkorde', FOUR, ['half', 'broken'], 76)],
    [prog('groove', 'u7-2', 'Pop-Groove', FOUR, ['pop'], 84, 'Die kurze Bassnote auf der *Zwei-und* gibt den Schub.'), prog('ballade', 'u7-3', 'Balladenbegleitung', FOUR, ['ballad'], 66, 'Links fließt, rechts liegen die Akkorde.')],
    [prog('frei', 'u7-7', 'Song in neuer Tonart', FREE, ['pop', 'ballad'], 80), prog('zart', 'u7-7', 'Ruhige Strophe', FREE, ['ballad', 'wave', 'half'], 72)],
  ],
  impro: [
    [lick('riff', 'impro-1', 'Melodie aus fünf Tönen', 'penta', 'So kann eine Idee aus fünf Tönen klingen. Danach erfindest du eine eigene.'), jam('impro-1', ['white', 'pop'], 'Beginne mit zwei Tönen und lass Pausen. Nimm nach und nach weitere Töne dazu.', ['Ich habe mindestens acht Takte durchgespielt', 'Ich habe bewusst Pausen gelassen', 'Meine Töne kamen aus dem Tonvorrat'])],
    [lick('riff', 'impro-2', 'Frage und Antwort', 'frage', 'Die Antwort übernimmt den Rhythmus der Frage und endet auf C.'), jam('impro-2', ['pop', 'popg', 'dorian'], 'Zwei Takte Frage, zwei Takte Antwort. Die Antwort endet auf dem Grundton.', ['Ich habe mindestens acht Takte durchgespielt', 'Man konnte Frage und Antwort unterscheiden', 'Meine Antworten endeten auf dem Grundton'])],
    [prog('riff', 'u8-1', 'Zwölf Takte in Akkorden', [['C', ['C7', 'F7', 'C7', 'C7', 'F7', 'F7', 'C7', 'C7', 'G7', 'F7', 'C7', 'C7']]], ['block'], 92, 'Sag die Stufen beim Spielen mit: Eins, Vier, Fünf.'), jam('u8-1', ['blues'], 'Halte zuerst nur das Schema mit Akkorden. Im zweiten Durchgang antwortest du mit einzelnen Tönen.', ['Ich wusste in jedem Takt, wo ich im Schema bin', 'Der Wechsel zur Vier kam im richtigen Takt', 'Der Wechsel zur Fünf kam im richtigen Takt'])],
    [lick('riff', 'u8-2', 'Blues-Lick', 'blues', 'Achtel im Blues sind lang-kurz.'), lick('bass', 'u8-3', 'Shuffle-Bass', 'boogie', 'Die linke Hand rollt, rechts liegen Akkorde.'), jam('u8-2', ['blues', 'bluesg'], 'Nimm ein kurzes Motiv aus der Blues-Tonleiter und wiederhole es auf der Vier.', ['Ich habe einen ganzen Durchgang gespielt', 'Meine Achtel haben geschwungen', 'Ich habe ein Motiv wiederholt oder verändert'])],
    [lick('bass', 'u8-4', 'Walking Bass', 'walk', 'Der letzte Ton im Takt führt zum nächsten Grundton.'), lick('riff', 'u8-4', 'Blues-Lick', 'blues', 'Spiel den Lick einmal genau und erfinde danach eine eigene Fortsetzung.'), jam('u8-4', ['jazz', 'bluesg'], 'Ziel auf die Terz jedes neuen Akkords. Dann hört man die Harmonie auch ohne Begleitung.', ['Ich habe einen ganzen Durchgang gespielt', 'Ich bin auf Akkordtönen gelandet', 'Mein Solo hatte einen Anfang und ein Ende'])],
  ],
  ausdruck: [
    [dyn('laut', 'u3-5', 'Laut gegen leise', 'contrast'), dyn('bogen', 'u3-5', 'Anschwellen', 'swell'), task('anschlag', 'u3-5', 3, (r, x) => [play('Gebunden und kurz', pick(r, TOUCH), x, { body: 'Töne unter dem Bogen kleben aneinander, Töne mit Punkt sind kurz.' }), { t: 'check', title: 'Hast du es gehört?', items: ['Unter den Bögen war keine Lücke', 'Die Töne mit Punkt waren wirklich kurz', 'Beides klang deutlich verschieden'] }])],
    [task('pedal', 'u6-2', 3, (r, x) => { const [key, names] = pick(r, [...SMOOTH, ...SYMBOLS]); return [play('Akkorde mit Pedal', progression(`pedal-${key}-${names.join('')}`, 'Akkorde mit Pedal', key, names, 'block', 56), x, { body: 'Hand runter, Fuß hoch, Fuß gleich wieder runter.' }), { t: 'check', title: 'Hast du es gehört?', body: 'Das Pedal kann die App nicht hören. Hak nur ab, was wirklich geklappt hat.', items: PED_ITEMS }] }), pedalQuiz('u6-2'), dyn('bogen', 'u6-2', 'Anschwellen', 'swell')],
    [shape('charakter', 'u6-6', 'Altfranzösisches Lied', [['tschaikowski-lied', 0, 8], ['tschaikowski-lied', 9, 16]], 75, 'Entscheide vorher, wo die Phrase am lautesten ist.', ['Jede Phrase hatte einen höchsten Punkt', 'Die Melodie war lauter als die Begleitung', 'Das Ende der Phrase wurde leiser']), dyn('stufen', 'u6-6', 'Drei Stärken', 'levels'), dyn('bogen', 'u6-6', 'Anschwellen', 'swell')],
    [shape('klang', 'u9-5', 'Präludium als Klangfläche', [['bach-prelude', 0, 7], ['bach-prelude', 8, 15]], 60, 'Ein Pedal je Takt. Alle Töne gleich leise, nur der Bass trägt etwas mehr.', ['Jeder Takt klang wie ein Akkord', 'Beim Taktwechsel ist nichts verschwommen', 'Kein Ton stach heraus']), shape('tanz', 'u10-2', 'Chopins Prélude', [['chopin-7', 0, 8], ['chopin-7', 9, 16]], 65, 'Die Oberstimme singt, die Akkorde federn darunter.', ['Die Oberstimme war gut zu hören', 'Das Pedal hat den Bass gehalten', 'Es klang wie ein langsamer Tanz']), dyn('stufen', 'u9-5', 'Drei Stärken', 'levels'), pedalQuiz('u9-5')],
    [shape('sprung', 'u10-3', 'Gymnopédie', [['gymnopedie', 0, 8], ['gymnopedie', 9, 20]], 85, 'Der tiefe Bass klingt im Pedal, der Akkord darüber ganz leise.', ['Der Bass klang durch den ganzen Takt', 'Die Akkorde waren leiser als die Melodie', 'Die Sprünge waren nicht zu hören']), shape('leise', 'u10-5', 'e-Moll-Prélude', [['chopin-4', 0, 7], ['chopin-4', 8, 12]], 80, 'Die Akkorde links sind nur ein Hauch. Rechts singt eine einzige lange Linie.', ['Die Akkorde links waren gleichmäßig leise', 'Die Melodie hatte einen langen Atem', 'Der Harmoniewechsel war zu hören']), dyn('stufen', 'u10-3', 'Drei Stärken', 'levels')],
  ],
  // Geübt wird an ganzen Stücken, siehe Abschnitt „Repertoire“ in state/session.ts
  repertoire: [[], [], [], [], []],
  't-ton': [
    [
      task('atmen', 't-haltung', 1, breath), task('summen', 't-summen', 1, buzz),
      task('ansprache', 't-erster-ton', 2, (_, x) => ({ t: 'tone', title: x.exam ? 'Fünf Töne ansetzen' : 'Töne ansetzen', body: x.exam ? 'Fünf Töne sollen klingen. Es zählt, wie viele Versuche du dafür brauchst.' : 'Setz nach jedem Ton ab und atme neu ein.', notes: OPEN, times: x.exam ? 5 : 4 })),
      hold('kurz', 't-erster-ton', 'Zwei Schläge', 2, 4, 66, 'Jeder Ton ist sofort da und bleibt bis zum Ende gleich.'),
    ],
    [
      hold('vier', 't-halten', 'Vier Schläge', 4, 3, 66, 'Blas in Gedanken über den letzten Schlag hinaus.'),
      hold('acht', 't-halten', 'Acht Schläge', 8, 2, 72, 'Fang nicht zu laut an, dann reicht die Luft bis zum Ende.'),
      task('wechsel', 't-wechsel', 3, (r, x) => { const i = Math.floor(r() * SWITCH.length); return play('Zwischen C und G', { id: `t-hin-${i}`, title: 'Zwischen C und G', key: 'C', time: [4, 4], tempo: 69, rh: SWITCH[i] }, x, { body: 'Beide gehen ohne Ventil. Stell die Lippen um, bevor du bläst.' }) }),
    ],
  ],
  't-griffe': [
    [
      task('ventile', 't-ventile', 1.2, (_, x) => ({ t: 'grips', title: 'Finger und Ventile', valves: VALVES, count: x.exam ? 10 : 8, limit: 8, body: x.exam ? undefined : 'Mal nach Fingern, mal nach Nummern.' })),
      grips('drei', 't-cde', 'C, D und E greifen', FIVE.slice(0, 3), { body: 'Drück jeden Griff auf der Trompete mit.' }),
      lines('zeile', 't-cde', 'Drei Töne spielen', 2, 'Greif erst und blas dann. Atme, wo eine längere Note steht.'),
      grips('fuenf', 't-fg', 'Fünf Griffe', FIVE, { body: 'Drück jeden Griff auf der Trompete mit.' }),
      lines('melodie', 't-fg', 'Fünf Töne spielen', 4, 'Greif erst und blas dann. Atme, wo eine längere Note steht.'),
    ],
    [
      grips('noten', 't-noten', 'Note sehen, Griff tippen', FIVE, { read: true, body: 'Es zählt, dass die Finger ihn finden, nicht der Name.' }),
      grips('zeit', 't-noten', 'Griffe auf Zeit', FIVE, { read: true, limit: 6, body: 'Nach jeder Antwort geht es von allein weiter.' }),
      lines('blatt', 't-noten', 'Eine neue Zeile', 4, 'Schau die Zeile erst durch und greif sie einmal ohne Ton.'),
      task('lauf', 't-lauf', 3, (r, x) => { const i = Math.floor(r() * RUNS.length); return play('Auf und ab', { id: `t-lauf-${i}`, title: 'Auf und ab', key: 'C', time: [4, 4], tempo: 76, rh: RUNS[i] }, x, { body: 'Finger und Zunge bewegen sich im selben Moment.' }) }),
    ],
  ],
  't-zunge': [
    [
      cells('stoss', 't-stoss', 'Auf einem Ton', 72, ['2 2', '4 4 2', '2 4 4', '4 4 4 4'], same, 'Die Luft fließt durch, nur die Zunge trennt die Töne.'),
      rhythm('fluestern', 't-stoss', 'Klopfen und flüstern', { time: [4, 4], tempo: 80, patterns: ['2 2', '2 4 4', '4 4 2', '4 4 4 4'] }),
      cells('signal', 't-stoss', 'Signal auf C und G', 76, ['4 4 2', '2 4 4', '4 4 4 4', '2 2'], (r) => { const from = Math.floor(r() * 2); return (beat) => ['c4', 'g4'][(Math.floor(beat / 4) + from) % 2] }, 'In jedem Takt wechselt der Ton. Stell die Lippen um, während du atmest.'),
      rhythm('klopfen', 't-laengen', 'Tonlängen klopfen', { time: [4, 4], tempo: 84, patterns: ['1', '2 2', '2. 4', '4 4 2', '2 4 4', '4 4 4 r4'] }),
      cells('laengen', 't-laengen', 'Tonlängen aushalten', 72, ['1', '2 2', '2. 4', '4 4 2', '2 4 4'], steps(2), 'Jeder Ton klingt bis zu seinem letzten Schlag. Atme nach den langen.'),
    ],
    [
      cells('achtel', 't-achtel', 'Achtel auf einem Ton', 72, ['4 4 8 8 4', '8 8 4 2', '4 8 8 2', '8 8 8 8 2', '8 8 4 8 8 4'], same, 'Die Luft läuft unter allen Tönen durch.'),
      rhythm('klopfen', 't-achtel', 'Achtel klopfen', { time: [4, 4], tempo: 84, patterns: ['4 4 8 8 4', '8 8 4 8 8 4', '8 8 8 8 2', '4 8 8 8 8 4', '2 8 8 4'] }),
      cells('paare', 't-achtel', 'Gleiche Töne trennen', 72, ['8 8 4 8 8 4', '8 8 8 8 2', '4 8 8 4 8 8', '8 8 8 8 4 4'], steps(1), 'Zunge und Finger treffen sich beim ersten der gleichen Töne.'),
    ],
  ],
  // Geübt wird an ganzen Stücken wie am Klavier
  't-repertoire': [[], []],
  't-tonleitern': [], 't-ausdruck': [],
}

/** Stücke, die zu einer Repertoire-Stufe gehören */
export const REPERTOIRE: Record<Instrument, [number, number][]> = { piano: [[1, 1], [2, 4], [5, 6], [7, 9], [10, 10]], trumpet: [[1, 2], [3, 4]] }
export const piecesFor = (level: number, on: Instrument = 'piano') => {
  const all = REPERTOIRE[on]
  const [a, b] = all[Math.min(all.length, Math.max(1, level)) - 1]
  return libraryOn(on).filter((l) => l.level >= a && l.level <= b).map((l) => l.id)
}
/** Zu welchem Instrument gehört diese Repertoire-Kompetenz? */
const stageOf = (skill: SkillId) => (['piano', 'trumpet'] as const).find((on) => REPERTOIRE_OF[on] === skill)

const clampLv = (level: number) => Math.max(1, Math.min(TOP, level))
/** Ab Stufe 6 steigt das Tempo je Stufe um 5 %, höchstens auf 120 % */
export const paceOf = (level: number) => Math.min(120, 100 + 5 * Math.max(0, level - TOP))

const flat = (s: Step | Step[]) => (Array.isArray(s) ? s : [s])
/** Eine Aufgabe zur Probe, um zu sehen, was darin vorkommt */
const trial = (t: Task) => flat(t.make(seeded(1), { exam: false, pace: 100 }))
const wind = (t: Task) => trial(t).some(blows)
const refOf = (skill: SkillId, level: number, tag: string) => `${skill}.${level}.${tag}`
const findTask = (ref: string): Task | undefined => { const [skill, level, tag] = ref.split('.'); return TASKS[skill as SkillId]?.[+level - 1]?.find((t) => t.tag === tag) }

/**
 * Übungen für einen Abschnitt auswählen. Ergebnis sind Verweise, die sich im laufenden
 * Stand speichern lassen; gleiche Verweise und gleiche Zahl ergeben dieselben Aufgaben.
 * An der Trompete lässt `lips: false` alles mit Blasen weg, `lips: true` sorgt dafür, dass etwas davon vorkommt.
 */
export function planTasks(skill: SkillId, level: number, seed: number, minutes: number, seen: (topic: string) => boolean, weak: string[] = [], lips?: boolean): string[] {
  const r = seeded(seed * 131 + 7)
  const lv = clampLv(level)
  const at = (k: number) => (TASKS[skill][k - 1] ?? []).filter((t) => seen(t.from) && !(lips === false && wind(t))).map((t) => ({ t, ref: refOf(skill, k, t.tag) }))
  let main = at(lv)
  if (level > TOP) main = [...main, ...at(4), ...at(3)]
  for (let k = lv - 1; k >= 1 && !main.length; k--) main = at(k)
  if (!main.length || (lips && !main.some((x) => wind(x.t)))) return []
  const first = main.filter((x) => weak.includes(x.t.tag))
  const rest = mix(r, main.filter((x) => !weak.includes(x.t.tag)))
  if (lips && ![...first, ...rest.slice(0, 2)].some((x) => wind(x.t))) rest.splice(1, 0, ...rest.splice(rest.findIndex((x) => wind(x.t)), 1))
  // Längere Abschnitte frischen auch die Stufe davor auf
  const old = minutes >= 8 && lv > 1 && level <= TOP ? mix(r, at(lv - 1)).slice(0, 1) : []
  const order = [...first, ...rest.slice(0, 2), ...old, ...rest.slice(2)]
  const out: string[] = []
  let sum = 0
  for (let i = 0; sum < minutes - 0.9 && i < order.length * 3; i++) { const x = order[i % order.length]; out.push(x.ref); sum += x.t.min }
  return out
}

/** Aufwärmen an der Trompete: erst atmen, dann eine kurze Übung mit den Lippen. Stücke mit Sperre gehören nicht dazu. */
export function warmUp(seed: number, seen: (topic: string) => boolean): string[] {
  const all = TASKS['t-ton'].flatMap((list, k) => list.filter((t) => seen(t.from) && !trial(t).some((x) => x.t === 'play')).map((t) => refOf('t-ton', k + 1, t.tag)))
  const [first, ...rest] = all
  return !first ? [] : rest.length ? [first, rest[seed % rest.length]] : [first]
}

export function taskSteps(refs: string[], seed: number, pace = 100): Step[] {
  return refs.flatMap((ref, i) => { const t = findTask(ref); return t ? flat(t.make(seeded(seed * 131 + i * 977 + 3), { exam: false, pace })) : [] })
}

/** Prüfungsaufgaben je Kompetenz: welche Aufgaben der Stufe drankommen */
const EXAM: Record<SkillId, string[][]> = {
  noten: [['hoch', 'tief'], ['hoch', 'tief'], ['hoch', 'tief'], ['hoch', 'tief', 'griffe'], ['hoch', 'tief', 'tonart']],
  blatt: [['zeile', 'wechsel'], ['zeile', 'mehr'], ['zeile', 'mehr'], ['zeile', 'mehr'], ['zeile', 'mehr']],
  rhythmus: [['vier', 'drei'], ['achtel', 'punktiert'], ['wellen', 'punktiert'], ['synkopen', 'ragtime'], ['teilung', 'sechzehntel']],
  gehoer: [['richtung', 'schritt'], ['intervall', 'schritt'], ['dur', 'intervall'], ['stufe', 'dur'], ['septime', 'stufe']],
  technik: [['rechts', 'links'], ['rechts', 'links'], ['rechts', 'links'], ['rechts', 'links'], ['rechts', 'links']],
  tonleitern: [['c', 'c-gegen', 'c-klang'], ['g', 'f', 'f-klang'], ['a', 'd', 'a-klang'], ['kreuz', 'be', 'kreuz-klang'], ['kreuz', 'be', 'be-klang']],
  haende: [['zusammen', 'stück'], ['parallel', 'spiegel', 'stück'], ['bewegt', 'stück'], ['bass', 'stück'], ['kanon', 'stück']],
  akkorde: [['griffe', 'folge'], ['griffe', 'folge'], ['griffe', 'folge'], ['griffe', 'folge'], ['griffe', 'folge']],
  begleiten: [['walzer', 'wellen'], ['symbole', 'walzer'], ['arpeggio', 'pop'], ['groove', 'ballade'], ['frei', 'zart']],
  impro: [['riff', 'frei'], ['riff', 'frei'], ['riff', 'frei'], ['riff', 'bass', 'frei'], ['bass', 'frei']],
  ausdruck: [['laut', 'bogen', 'anschlag'], ['pedal', 'pedalwissen', 'bogen'], ['charakter', 'stufen'], ['klang', 'pedalwissen', 'stufen'], ['leise', 'stufen']],
  repertoire: [[], [], [], [], []],
  't-ton': [['ansprache', 'kurz'], ['vier', 'acht']],
  't-griffe': [['fuenf', 'melodie'], ['blatt', 'zeit', 'lauf']],
  't-zunge': [['stoss', 'klopfen', 'laengen'], ['achtel', 'klopfen', 'paare']],
  't-repertoire': [[], []], 't-tonleitern': [], 't-ausdruck': [],
}

export interface TestTask { tag: string; step: Step }
/** Aufgaben für den Test auf die Stufe `level` (die Stufe, die man damit erreicht) */
export function testSteps(skill: SkillId, level: number, seed: number): TestTask[] {
  const lv = clampLv(level)
  const pace = paceOf(level)
  const on = stageOf(skill)
  if (on) {
    const ids = piecesFor(lv, on)
    return [
      { tag: 'neu', step: { t: 'pick', title: 'Ein Stück dieser Stufe', body: 'Wähl ein Stück, das du gelernt hast. Zwei Sterne reichen.', ids, tempo: pace } },
      { tag: 'alt', step: { t: 'pick', title: lv === 1 ? 'Und ein zweites Stück' : 'Ein Stück von früher', body: 'Repertoire heißt auch, Stücke zu behalten.', ids: lv === 1 ? ids : [...piecesFor(lv - 1, on), ...(lv > 2 ? piecesFor(lv - 2, on) : [])], tempo: 100 } },
    ]
  }
  return EXAM[skill][lv - 1].flatMap((tag, i) => {
    const t = TASKS[skill][lv - 1].find((x) => x.tag === tag)
    if (!t) throw new Error(`Prüfungsaufgabe fehlt: ${skill} ${lv} ${tag}`)
    return flat(t.make(seeded(seed * 197 + i * 7919 + lv), { exam: true, pace })).map((step) => ({ tag, step }))
  })
}
/** Grobe Dauer eines Tests in Minuten */
export const testMinutes = (skill: SkillId, level: number) => (stageOf(skill) ? 5 : EXAM[skill][clampLv(level) - 1].reduce((a, tag) => a + TASKS[skill][clampLv(level) - 1].find((t) => t.tag === tag)!.min, 0))

