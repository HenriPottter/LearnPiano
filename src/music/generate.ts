import { accText, keyAccidentals, keyFifths, letterName, midiPitch, parsePitch, pitchKey, scaleStep, type Pitch } from './pitch.ts'
import type { PieceDef } from './score.ts'
import { nearestVoicing, parseChord } from './chords.ts'

export type Rnd = () => number
export function seeded(seed: number): Rnd {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13; s >>>= 0
    s ^= s >>> 17
    s ^= s << 5; s >>>= 0
    return s / 4294967296
  }
}

const tok = (p: Pitch, d: string, f?: number) => `${pitchKey(p)}${d}${f ? '@' + f : ''}`

/** Standard-Fingersätze für Tonleitern über eine Oktave aufwärts (Töne 1–8) */
const SCALE_FINGERS: Record<string, { R: number[]; L: number[] }> = {
  std: { R: [1, 2, 3, 1, 2, 3, 4, 5], L: [5, 4, 3, 2, 1, 3, 2, 1] },
  F: { R: [1, 2, 3, 4, 1, 2, 3, 4], L: [5, 4, 3, 2, 1, 3, 2, 1] },
  Bb: { R: [2, 1, 2, 3, 1, 2, 3, 4], L: [3, 2, 1, 4, 3, 2, 1, 3] },
  Eb: { R: [3, 1, 2, 3, 4, 1, 2, 3], L: [3, 2, 1, 4, 3, 2, 1, 3] },
  Bm: { R: [1, 2, 3, 1, 2, 3, 4, 5], L: [4, 3, 2, 1, 4, 3, 2, 1] },
}

export interface ScaleOpts {
  octaves?: 1 | 2
  hands?: 'R' | 'L' | 'both'
  /** harmonisch Moll: erhöhte siebte Stufe */
  harmonic?: boolean
  contrary?: boolean
  tempo?: number
  value?: 4 | 8 | 16
}

function scalePitches(key: string, start: string, n: number, harmonic: boolean): Pitch[] {
  const s = parsePitch(start)
  return Array.from({ length: n }, (_, i) => {
    const p = scaleStep(s, i, key)
    if (harmonic && ((i % 7) + 7) % 7 === 6) return parsePitch(`${p.letter}${accText(p.acc + 1)}${p.octave}`)
    return p
  })
}

function fingersUp(key: string, hand: 'R' | 'L', octs: number): number[] {
  const f = (SCALE_FINGERS[key] ?? SCALE_FINGERS.std)[hand]
  if (octs === 1) return f
  // Zwei Oktaven: Schluss-/Anfangsfinger der inneren Tonika anpassen
  const std = key === 'F' && hand === 'R' ? [1, 2, 3, 4, 1, 2, 3, 1, 2, 3, 4, 1, 2, 3, 4] : null
  if (std) return std
  if (hand === 'R') return key === 'Bb' ? [2, 1, 2, 3, 1, 2, 3, 4, 1, 2, 3, 1, 2, 3, 4] : key === 'Eb' ? [3, 1, 2, 3, 4, 1, 2, 3, 1, 2, 3, 4, 1, 2, 3] : [1, 2, 3, 1, 2, 3, 4, 1, 2, 3, 1, 2, 3, 4, 5]
  if (key === 'Bb' || key === 'Eb') return [3, 2, 1, 4, 3, 2, 1, 3, 2, 1, 4, 3, 2, 1, 3]
  if (key === 'Bm') return [4, 3, 2, 1, 4, 3, 2, 1, 3, 2, 1, 4, 3, 2, 1]
  return [5, 4, 3, 2, 1, 3, 2, 1, 4, 3, 2, 1, 3, 2, 1]
}

function chunk(tokens: string[], perBar: number): string[] {
  const bars: string[] = []
  for (let i = 0; i < tokens.length; i += perBar) bars.push(tokens.slice(i, i + perBar).join(' '))
  return bars
}

const keyRootLetter = (key: string) => key.replace(/m$/, '').toLowerCase().replace('#', '#')

export function scaleExercise(key: string, o: ScaleOpts = {}): PieceDef {
  const octs = o.octaves ?? 1
  const value = o.value ?? (octs === 2 ? 8 : 4)
  const hands = o.hands ?? 'both'
  const root = keyRootLetter(key)
  const hi = 'gab'.includes(root[0]) ? 3 : 4
  const n = 7 * octs + 1
  const mk = (hand: 'R' | 'L', oct: number, down = false) => {
    const up = scalePitches(key, `${root}${oct}`, n, !!o.harmonic)
    const f = fingersUp(key, hand, octs)
    const seq = [...up.map((p, i) => ({ p, f: f[i] })), ...up.map((p, i) => ({ p, f: f[i] })).slice(0, -1).reverse()]
    if (!down) return seq
    // Gegenbewegung: linke Hand läuft eine Oktave abwärts, Fingersatz gespiegelt
    const dn = up.map((p, i) => ({ p: parsePitch(`${p.letter}${accText(p.acc)}${p.octave - octs}`), f: f[i] }))
    return [...dn.slice().reverse(), ...dn.slice(1)]
  }
  const perBar = value
  const total = 2 * n - 1
  const rest = perBar - ((total - 1) % perBar)
  const write = (seq: { p: Pitch; f: number }[]) => {
    const t = seq.slice(0, -1).map((x) => tok(x.p, `/${value}`, x.f))
    const last = seq[seq.length - 1]
    const beats = rest / value
    const pad: string[] = []
    let left = beats
    let first = true
    for (const [d, s] of [[1, '/1'], [0.75, '/2.'], [0.5, '/2'], [0.25, '/4'], [0.125, '/8'], [0.0625, '/16']] as [number, string][]) {
      while (left >= d - 1e-9) {
        pad.push(first ? tok(last.p, s, last.f) : `r${s}`)
        first = false
        left -= d
      }
    }
    const bars = chunk(t, perBar)
    if (t.length % perBar === 0) bars.push(pad.join(' '))
    else bars[bars.length - 1] += ' ' + pad.join(' ')
    return bars.join(' | ')
  }
  const lowL = o.contrary ? hi : hi - 1
  const title = `Tonleiter ${o.harmonic ? 'harmonisch ' : ''}${octs === 2 ? '(2 Oktaven)' : ''}`.trim()
  const R = write(mk('R', hi))
  const L = write(mk('L', lowL, o.contrary))
  const base = { id: `scale-${key}-${octs}-${hands}-${o.harmonic ? 'h' : 'n'}${o.contrary ? 'c' : ''}`, title, key, time: [4, 4] as [number, number], tempo: o.tempo ?? 80 }
  if (hands === 'R') return { ...base, rh: R }
  if (hands === 'L') return { ...base, rh: R.replace(/[a-g][#b]*\d(?=\/)/g, 'r').replace(/r(\/\d+\.?)@\d/g, 'r$1'), lh: L }
  return { ...base, rh: R, lh: L }
}

export function arpeggioExercise(key: string, hands: 'R' | 'L' | 'both' = 'both', tempo = 72): PieceDef {
  const root = keyRootLetter(key)
  const hi = 'gab'.includes(root[0]) ? 3 : 4
  const mk = (oct: number, f: number[]) => {
    const s = parsePitch(`${root}${oct}`)
    const ps = [0, 2, 4, 7].map((i) => scaleStep(s, i, key))
    const up = ps.map((p, i) => tok(p, '/8', f[i]))
    return `${up[0]} ${up[1]} ${up[2]} ${up[3]} ${tok(ps[2], '/8')} ${tok(ps[1], '/8')} | ${up[0]} ${up[1]} ${up[2]} ${up[3]} ${tok(ps[2], '/8')} ${tok(ps[1], '/8')} | ${tok(ps[0], '/2.')}`
  }
  const R = mk(hi, [1, 2, 3, 5])
  const L = mk(hi - 1, [5, 3, 2, 1])
  const base = { id: `arp-${key}-${hands}`, title: 'Gebrochener Dreiklang', key, time: [3, 4] as [number, number], tempo }
  if (hands === 'R') return { ...base, rh: R }
  if (hands === 'L') return { ...base, rh: 'r/2. | r/2. | r/2.', lh: L }
  return { ...base, rh: R, lh: L }
}

export const chordToks = (midi: number[], d: string, flats: boolean) =>
  midi.length === 1 ? `${pitchKey(midiPitch(midi[0], flats))}${d}` : `[${midi.map((m) => pitchKey(midiPitch(m, flats))).join(' ')}]${d}`

/** Kadenz mit kleinster Bewegung: rechte Hand Akkorde, linke Hand Grundtöne */
export function progression(id: string, title: string, key: string, names: string[], pattern: 'block' | 'half' | 'broken' | 'pop' = 'block', tempo = 72): PieceDef {
  let prev: number[] | null = null
  const rh: string[] = []
  const lh: string[] = []
  const flatKey = keyFifths(key) < 0
  for (const n of names) {
    const v = nearestVoicing(n, prev, 60).slice(0, 4)
    prev = v
    const c = parseChord(n)
    const fl = flatKey || c.flats
    let b = 36 + c.bass
    if (b < 41) b += 12
    const B = (d: string, m = b) => chordToks([m], d, fl)
    if (pattern === 'block') { rh.push(chordToks(v, '/1', fl)); lh.push(B('/1')) }
    if (pattern === 'half') { rh.push(`${chordToks(v, '/2', fl)} ${chordToks(v, '/2', fl)}`); lh.push(B('/1')) }
    if (pattern === 'broken') {
      const [x, y, z] = [v[0], v[1], v[v.length - 1]].map((m) => chordToks([m], '/8', fl))
      rh.push(`${x} ${y} ${z} ${y} ${x} ${y} ${z} ${y}`); lh.push(B('/1'))
    }
    if (pattern === 'pop') {
      const q = chordToks(v, '/4', fl)
      rh.push(`${q} ${q} ${q} ${q}`); lh.push(`${B('/4.')} ${B('/8')} ${B('/2')}`)
    }
  }
  return { id, title, key, time: [4, 4], tempo, rh: rh.join(' | '), lh: lh.join(' | '), chords: names.join(' | ') }
}

export interface SightOpts {
  level: number
  hand: 'R' | 'L' | 'both'
}

/** Zufällige, sangliche Blattspiel-Melodie; Stufe 1–6 steuert Umfang, Rhythmus und Tonart */
export function sightReading(rnd: Rnd, o: SightOpts): PieceDef {
  const L = Math.max(1, Math.min(6, o.level))
  const keys = L <= 2 ? ['C'] : L === 3 ? ['C', 'G', 'F'] : L === 4 ? ['G', 'F', 'Am', 'D'] : ['D', 'Bb', 'Em', 'Gm', 'A', 'Dm']
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)]
  const key = pick(keys)
  const time: [number, number] = L >= 2 && rnd() < 0.35 ? [3, 4] : [4, 4]
  const cells4 = L === 1 ? ['4 4 4 4', '2 4 4', '4 4 2', '2 2'] : L === 2 ? ['4 4 4 4', '2 4 4', '4 8 8 4 4', '8 8 4 2'] : ['4 8 8 4 4', '4. 8 4 4', '8 8 8 8 4 4', '4. 8 2', '2 8 8 4', ...(L >= 5 ? ['8 4 8 4 4', '4 8. 16 4 4', '4. 8 8 8 4'] : [])]
  const cells3 = L <= 2 ? ['4 4 4', '2 4', '2.'] : ['4 4 4', '4. 8 4', '2 8 8', '8 8 4 4', '4 8 8 8 8']
  const cells = time[0] === 3 ? cells3 : cells4
  const span = [4, 4, 5, 6, 7, 7][L - 1]
  const home = parsePitch(`${keyRootLetter(key)}${'gab'.includes(key[0].toLowerCase()) && L > 2 ? 4 : 4}`)
  const line = (start: Pitch, bars: number, active: (b: number) => boolean) => {
    let pos = 0
    const out: string[] = []
    for (let b = 0; b < bars; b++) {
      if (!active(b)) { out.push(time[0] === 3 ? 'r/2.' : 'r/1'); continue }
      if (b === bars - 1) {
        out.push(`${pitchKey(scaleStep(start, pos > 3 && span >= 7 ? 7 : 0, key))}${time[0] === 3 ? '/2.' : '/1'}`)
        continue
      }
      const cell = pick(cells).split(' ')
      out.push(cell.map((d, i) => {
        if (b || i) {
          const r = rnd()
          let st = r < 0.42 ? 1 : r < 0.84 ? -1 : r < 0.92 ? 2 : -2
          if (L >= 4 && rnd() < 0.12) st *= 2
          if (pos + st < 0 || pos + st > span) st = -st
          pos = Math.max(0, Math.min(span, pos + st))
        } else pos = pick([0, 2, 4])
        // vorletzter Takt führt zum Grundton zurück
        if (b === bars - 2 && i === cell.length - 1) pos = pos > 3 && span >= 7 ? 6 : 1
        return `${pitchKey(scaleStep(start, pos, key))}/${d}`
      }).join(' '))
    }
    return out.join(' | ')
  }
  const bars = 4 + (L >= 3 ? 4 : 0)
  const lowStart = parsePitch(`${pitchKey(home).slice(0, -1)}${home.octave - 1}`)
  const base = { id: `sight-${L}-${Math.floor(rnd() * 1e6)}`, title: 'Blattspiel', key, time, tempo: 56 + L * 4 }
  const silent = Array.from({ length: bars }, () => (time[0] === 3 ? 'r/2.' : 'r/1')).join(' | ')
  if (o.hand === 'R') return { ...base, rh: line(home, bars, () => true) }
  if (o.hand === 'L') return { ...base, rh: silent, lh: line(lowStart, bars, () => true) }
  if (L <= 2) {
    return { ...base, rh: line(home, bars, (b) => b % 2 === 0 || b === bars - 1), lh: line(lowStart, bars, (b) => b % 2 === 1) }
  }
  // Beide Hände: Melodie plus Haltetöne der Grundfunktionen
  const acc = keyAccidentals(key)
  void acc
  const degrees = [0, 3, 4, 0, 5, 3, 4, 0]
  const lh = Array.from({ length: bars }, (_, b) => {
    const d = b === bars - 1 ? 0 : degrees[b % 8]
    const p = scaleStep(lowStart, d > 3 ? d - 7 : d, key)
    const q = scaleStep(p, 4, key)
    return L >= 5 && time[0] === 4 && b < bars - 1 ? `${pitchKey(p)}/2 ${pitchKey(q)}/2` : `[${pitchKey(p)} ${pitchKey(q)}]${time[0] === 3 ? '/2.' : '/1'}`
  }).join(' | ')
  return { ...base, rh: line(home, bars, () => true), lh }
}

export { letterName }
