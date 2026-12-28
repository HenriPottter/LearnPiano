import { accText, keyAccidentals, letterName, parsePitch, pitchKey, scaleStep, type Pitch } from './pitch.ts'
import type { PieceDef } from './score.ts'
import { chordSpeller, nearestVoicing, parseChord } from './chords.ts'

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

const chordToks = (midi: number[], d: string, spell: (m: number) => string) => (midi.length === 1 ? `${spell(midi[0])}${d}` : `[${midi.map(spell).join(' ')}]${d}`)

/**
 * block, half, broken, pop: rechte Hand Akkorde, linke Hand Grundtöne.
 * waltz, wave, arp: die linke Hand trägt das Muster, rechts liegt ein Melodieton.
 * ballad: links fließende Achtel, rechts Akkorde.
 */
export type Pattern = 'block' | 'half' | 'broken' | 'pop' | 'waltz' | 'wave' | 'arp' | 'ballad'
/** Kadenz mit kleinster Bewegung */
export function progression(id: string, title: string, key: string, names: string[], pattern: Pattern = 'block', tempo = 72): PieceDef {
  let prev: number[] | null = null
  let mel = 74
  const rh: string[] = []
  const lh: string[] = []
  const time: [number, number] = pattern === 'waltz' ? [3, 4] : pattern === 'arp' ? [6, 8] : [4, 4]
  for (const n of names) {
    const last = rh.length === names.length - 1
    const low = pattern === 'ballad' ? 65 : 60
    const v = nearestVoicing(n, prev, low).slice(0, 4)
    prev = v
    const c = parseChord(n)
    const fl = chordSpeller(n)
    let b = 36 + c.bass
    if (b < 41) b += 12
    const B = (d: string, m = b) => chordToks([m], d, fl)
    /** Akkordton direkt über dem Bass, auch bei Slash-Akkorden */
    const above = (iv: number) => b + ((((c.root + iv - b) % 12) + 12) % 12 || 12)
    if (pattern === 'waltz' || pattern === 'wave' || pattern === 'arp') {
      // Der Melodieton wandert zum nächsten Akkordton über der Begleitung
      const pcs = c.intervals.map((i) => (c.root + i) % 12)
      const near = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5].map((d) => mel + d).filter((m) => m >= 67 && m <= 79 && pcs.includes(m % 12))
      mel = near[rh.length % 3 === 2 && near.length > 1 ? 1 : 0] ?? mel
      const long = pattern === 'wave' ? '/1' : '/2.'
      rh.push(chordToks([mel], long, fl))
      // Griff der linken Hand direkt über dem Bass, der Septakkord zeigt Terz und Septime
      if (pattern === 'waltz' && b < 47) b += 12
      const [t1, t2] = [above(c.intervals[1]), above(c.intervals[3] ?? c.intervals[2])].sort((x, y) => x - y)
      const E = (m: number) => chordToks([m], '/8', fl)
      if (last) lh.push(B(long))
      else if (pattern === 'waltz') { const g = chordToks([t1, t2], '/4', fl); lh.push(`${B('/4')} ${g} ${g}`) }
      else if (pattern === 'wave') lh.push(`${E(b)} ${E(t2)} ${E(t1)} ${E(t2)} ${E(b)} ${E(t2)} ${E(t1)} ${E(t2)}`)
      else lh.push(`${E(b)} ${E(t1)} ${E(t2)} ${E(b + 12)} ${E(t2)} ${E(t1)}`)
      continue
    }
    if (pattern === 'ballad') {
      const [x, y, z] = [b, above(c.intervals[2]), b + 12].map((m) => chordToks([m], '/8', fl))
      rh.push(last ? chordToks(v, '/1', fl) : `${chordToks(v, '/2', fl)} ${chordToks(v, '/2', fl)}`)
      lh.push(last ? B('/1') : `${x} ${y} ${z} ${y} ${x} ${y} ${z} ${y}`)
      continue
    }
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
  return { id, title, key, time, tempo, rh: rh.join(' | '), lh: lh.join(' | '), chords: names.join(' | ') }
}

const pickOf = <T,>(rnd: Rnd, a: readonly T[]) => a[Math.floor(rnd() * a.length)]
const homeOf = (key: string, octave: number) => parsePitch(`${keyRootLetter(key)}${octave}`)
const isLow = (key: string) => 'gab'.includes(key[0].toLowerCase())

/** Zufällige Fünffingerübung. Stufe 1 Viertel, 2 Achtel, 3 Doppelgriffe und Repetitionen, 4 Sechzehntel, 5 wandernde Läufe */
export function fingerExercise(rnd: Rnd, o: { level: number; hands: 'R' | 'L' | 'both'; tempo?: number }): PieceDef {
  const L = Math.max(1, Math.min(5, o.level))
  const key = pickOf(rnd, [['C'], ['C', 'G'], ['C', 'G', 'F'], ['C', 'G', 'D', 'Am'], ['C', 'D', 'F', 'Am', 'Bb']][L - 1])
  const oct = isLow(key) ? 3 : 4
  // d = Stufen der Tonleiter, f = Platz in der Hand (0–4), v = Notenwert
  type N = { d: number[]; f: number[]; v: string; /** Fingerwechsel auf einer Taste */ rep?: boolean }
  const n = (d: number, v: string, base = 0): N => ({ d: [d + base], f: [d], v })
  const cell = () => pickOf(rnd, [[0, 1, 2, 1], [0, 2, 1, 3], [4, 3, 2, 3], [2, 3, 4, 3], [0, 1, 2, 3], [4, 2, 3, 1], [1, 3, 2, 4], [3, 4, 2, 3], [4, 3, 2, 1]])
  const bars: N[][] = []
  let time: [number, number] = [4, 4]
  if (L === 1) {
    let p = pickOf(rnd, [0, 2, 4])
    for (let b = 0; b < 3; b++) bars.push([0, 1, 2, 3].map(() => { const x = n(p, '/4'); const st = pickOf(rnd, [1, -1, 1, -1, 2, -2]); p = p + st < 0 || p + st > 4 ? p - st : p + st; return x }))
    bars.push([n(0, '/1')])
  } else if (L === 2) {
    for (let b = 0; b < 3; b++) bars.push([...cell(), ...cell()].map((d) => n(d, '/8')))
    bars.push([n(0, '/1')])
  } else if (L === 3) {
    if (rnd() < 0.5) {
      const third = (d: number, v: string): N => ({ d: [d, d + 2], f: [d, d + 2], v })
      for (let b = 0; b < 3; b++) bars.push(pickOf(rnd, [[0, 1, 2, 1], [2, 1, 0, 1], [0, 2, 1, 0], [1, 2, 0, 1], [0, 1, 2], [2, 0, 1]]).map((d, i, all) => third(d, all.length === 3 && i === 2 ? '/2' : '/4')))
      bars.push([third(0, '/1')])
    } else {
      const walk = pickOf(rnd, [[4, 3, 2, 3, 1, 2], [0, 1, 2, 3, 2, 1], [2, 3, 4, 2, 1, 0]])
      for (let b = 0; b < 3; b++) bars.push([walk[b * 2], walk[b * 2 + 1]].flatMap((d) => [...[2, 1, 0].map((f): N => ({ d: [d], f: [f], v: '/8', rep: true })), { d: [], f: [], v: '/8' }]))
      bars.push([n(0, '/1')])
    }
  } else {
    time = [2, 4]
    const c1 = cell(), c2 = cell(), c3 = cell()
    // Stufe 5: dasselbe Motiv rückt jeden Takt eine Stufe weiter
    for (let b = 0; b < 4; b++) bars.push([...c1, ...(L === 5 ? c2 : b % 2 ? c2 : c3)].map((d) => n(d, '/16', L === 5 ? b : 0)))
    bars.push([{ d: [0], f: [0], v: '/2' }])
  }
  const write = (hand: 'R' | 'L', mirror: boolean) => {
    const start = homeOf(key, hand === 'R' ? oct : oct - 1)
    return bars.map((b) => b.map((x) => {
      if (!x.d.length) return `r${x.v}`
      const s = x.d.map((d, i) => ({
        // Gespiegelt: derselbe Finger, entgegengesetzte Richtung
        p: scaleStep(start, mirror ? d + 4 - 2 * x.f[i] : d, key),
        f: hand === 'R' || mirror || x.rep ? x.f[i] + 1 : 5 - x.f[i],
      })).sort((a, c) => a.p.midi - c.p.midi)
      return `${s.length > 1 ? `[${s.map((y) => pitchKey(y.p)).join(' ')}]` : pitchKey(s[0].p)}${x.v}@${s.map((y) => y.f).join('.')}`
    }).join(' ')).join(' | ')
  }
  const mirror = o.hands === 'both' && L === 2 && rnd() < 0.5
  const silent = bars.map(() => (time[0] === 2 ? 'r/2' : 'r/1')).join(' | ')
  const base = { id: `finger-${L}-${o.hands}-${Math.floor(rnd() * 1e6)}`, title: 'Fingerübung', key, time, tempo: o.tempo ?? [72, 63, 60, 54, 60][L - 1] }
  if (o.hands === 'R') return { ...base, rh: write('R', false) }
  if (o.hands === 'L') return { ...base, rh: silent, lh: write('L', false) }
  return { ...base, rh: write('R', false), lh: write('L', mirror) }
}

export type DuoKind = 'long' | 'mirror' | 'parallel' | 'broken' | 'ground' | 'canon'
/** Kleine zweihändige Sätze: jede Art fordert eine andere Unabhängigkeit */
export function duo(rnd: Rnd, kind: DuoKind): PieceDef {
  const key = pickOf(rnd, kind === 'long' || kind === 'mirror' || kind === 'parallel' ? ['C'] : kind === 'broken' ? ['C', 'G', 'F'] : ['C', 'G', 'D', 'F'])
  const R = homeOf(key, 4)
  const Lh = homeOf(key, 3)
  const at = (h: Pitch, d: number) => pitchKey(scaleStep(h, d, key))
  const CH: Record<string, number[]> = { I: [0, 2, 4], IV: [3, 5, 7, 0], V: [4, 6, 1, 8, -1], vi: [5, 7, 2, 0], iii: [2, 4, 6] }
  let pos = -9
  /** Schwere Zeiten liegen auf Akkordtönen, dazwischen führt die Linie in Schritten zum nächsten */
  const tune = (ch: string, cell: string, lo: number, hi: number): string => {
    const near = () => {
      const c = CH[ch].filter((d) => d >= lo && d <= hi && d !== pos).sort((a, b) => Math.abs(a - pos) - Math.abs(b - pos))
      return pos < lo ? pickOf(rnd, c) : c[c.length > 1 && Math.abs(c[1] - pos) <= 4 && rnd() < 0.4 ? 1 : 0]
    }
    let beat = 0
    const vals = cell.split(' ').map((v) => { const heavy = beat % 2 < 1e-6; beat += (4 / parseInt(v)) * (v.endsWith('.') ? 1.5 : 1); return { v, heavy } })
    let aim = near()
    return vals.map(({ v, heavy }, i) => {
      if (heavy) { pos = aim; if (vals.slice(i + 1).some((x) => x.heavy)) aim = near() }
      else {
        const way = Math.sign(aim - pos) || (rnd() < 0.5 ? 1 : -1)
        // Steht das Ziel schon nebenan, umspielt der Zwischenton den letzten Ton
        const step = Math.abs(aim - pos) === 1 ? -way : way
        pos = pos + step < lo || pos + step > hi ? pos - step : pos + step
      }
      return `${at(R, pos)}/${v}`
    }).join(' ')
  }
  const rh: string[] = []
  const lh: string[] = []
  if (kind === 'long') {
    for (const ch of ['I', pickOf(rnd, ['V', 'I']), pickOf(rnd, ['IV', 'I']), 'V']) { rh.push(tune(ch, pickOf(rnd, ['4 4 4 4', '2 4 4', '4 4 2']), 0, 4)); lh.push(`${at(Lh, { I: 0, IV: 3, V: 4 }[ch] ?? 0)}/1`) }
  } else if (kind === 'mirror' || kind === 'parallel') {
    const cells = [[0, 1, 2, 3], [4, 3, 2, 1], [0, 2, 1, 3], [4, 2, 3, 1], [2, 1, 2, 3], [1, 2, 3, 4]]
    for (let b = 0; b < 4; b++) {
      const c = pickOf(rnd, cells)
      const v = b % 2 && rnd() < 0.6 ? '8' : '4'
      const ds = v === '8' ? [...c, ...pickOf(rnd, cells)] : c
      const flip = kind === 'mirror'
      rh.push(ds.map((d) => `${at(R, d)}/${v}@${d + 1}`).join(' '))
      lh.push(ds.map((d) => `${at(Lh, flip ? 4 - d : d)}/${v}@${flip ? d + 1 : 5 - d}`).join(' '))
    }
  } else if (kind === 'broken') {
    const L4: Record<string, number[]> = { I: [0, 4, 2, 4], IV: [0, 5, 3, 5], V: [-1, 4, 1, 4] }
    for (const ch of ['I', 'IV', 'V', 'I', 'IV', 'I', 'V']) { rh.push(tune(ch, pickOf(rnd, ['4 4 4 4', '2 4 4', '4. 8 2', '4 8 8 4 4', '2 2']), 0, 7)); lh.push(L4[ch].map((d) => `${at(Lh, d)}/4`).join(' ')) }
  } else if (kind === 'ground') {
    const plan: [string, number][][] = [[['I', 0], ['V', -3]], [['vi', -2], ['iii', -5]], [['IV', -4], ['I', -7]], [['IV', -4], ['V', -3]]]
    for (const cell of [['2'], pickOf(rnd, [['4 4'], ['8 8 8 8'], ['4 8 8']])]) for (const [a, b] of plan) {
      rh.push(`${tune(a[0], cell[0], 0, 7)} ${tune(b[0], cell[0], 0, 7)}`)
      lh.push(`${at(Lh, a[1])}/2 ${at(Lh, b[1])}/2`)
    }
  } else {
    const line = Array.from({ length: 5 }, (_, i) => tune('I', pickOf(rnd, i % 2 ? ['4 4 2', '8 8 4 2', '2 4 4'] : ['4 8 8 4 4', '8 8 8 8 4 4', '4. 8 4 4']), 0, 6))
    const down = (s: string) => s.replace(/([a-g][#b]*)(\d)(?=\/)/g, (_, p: string, d: string) => `${p}${+d - 1}`)
    rh.push(...line)
    lh.push('r/1', ...line.slice(0, 4).map(down))
  }
  rh.push(`${at(R, pos >= 4 && kind !== 'long' && kind !== 'mirror' && kind !== 'parallel' ? 7 : 0)}/1`)
  lh.push(`${at(Lh, kind === 'mirror' ? 4 : 0)}/1`)
  return { id: `duo-${kind}-${Math.floor(rnd() * 1e6)}`, title: 'Zwei Hände', key, time: [4, 4], tempo: { long: 66, mirror: 63, parallel: 66, broken: 72, ground: 66, canon: 72 }[kind], rh: rh.join(' | '), lh: lh.join(' | ') }
}

export interface SightOpts {
  level: number
  hand: 'R' | 'L' | 'both'
  /** Umfang in Tonschritten, wenn er kleiner sein soll als auf der Stufe üblich */
  span?: number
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
  const span = o.span ?? [4, 4, 5, 6, 7, 7][L - 1]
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
        } else pos = pick([0, 2, 4].filter((x) => x <= span))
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
