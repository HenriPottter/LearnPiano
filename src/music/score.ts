import { parsePitch, type Pitch } from './pitch.ts'

/** Ticks pro Viertelnote */
export const PPQ = 960

export type Hand = 'R' | 'L'

export interface PieceDef {
  id: string
  title: string
  composer?: string
  key: string
  time: [number, number]
  /** Schläge pro Minute, bezogen auf den Zählschlag der Taktart */
  tempo: number
  swing?: boolean
  rh: string
  lh?: string
  /** Akkordsymbole, je Takt mit | getrennt; mehrere je Takt gleichmäßig verteilt */
  chords?: string
  /** Nummer des ersten Takts, wenn dies ein Ausschnitt ist */
  firstNumber?: number
}

export interface NoteEl {
  /** leer = Pause */
  pitches: Pitch[]
  base: number
  dots: number
  ticks: number
  start: number
  /** unsichtbarer Platzhalter */
  hidden: boolean
  tie: boolean[]
  fingers: number[]
  staccato: boolean
  accent: boolean
  tenuto: boolean
  fermata: boolean
  slurStart: boolean
  slurEnd: boolean
  dynamic?: string
  tuplet?: number
}

export interface Tuplet {
  id: number
  num: number
  den: number
}

export interface Voice {
  els: NoteEl[]
  tuplets: Tuplet[]
}

export interface Bar {
  index: number
  /** sichtbare Taktnummer; 0 = Auftakt */
  number: number
  start: number
  len: number
  R: Voice[]
  L: Voice[]
  chords: { tick: number; name: string }[]
}

export interface NoteEvent {
  id: number
  /** Ton, wie er in den Noten steht */
  pitch: Pitch
  /** Ton, der dabei klingt: am Klavier derselbe, an der B-Trompete einen Ganzton tiefer */
  midi: number
  start: number
  /** Dauer einschließlich Haltebögen */
  dur: number
  hand: Hand
  bar: number
  finger?: number
  staccato: boolean
  accent: boolean
  /** Ort im Notenbild: Takt, Hand, Stimme, Element, Ton im Akkord */
  ref: string
}

export interface Step {
  index: number
  tick: number
  bar: number
  notes: NoteEvent[]
}

export interface Score {
  def: PieceDef
  bars: Bar[]
  hands: Hand[]
  events: NoteEvent[]
  length: number
  /** Klingender minus notierter Ton in Halbtönen */
  offset: number
}

const TUPLET_DEN: Record<number, number> = { 3: 2, 5: 4, 6: 4, 7: 4 }

/** Zuletzt benutzte Dauer; gilt über Taktstriche hinweg weiter */
interface Carry { base: number; dots: number }

function parseVoice(src: string, start: number, where: string, carry: Carry): Voice {
  const els: NoteEl[] = []
  const tuplets: Tuplet[] = []
  let { base, dots } = carry
  let pos = start
  let tup: Tuplet | null = null
  let dynamic: string | undefined
  const re = /\{(\d+)(?=\s)|(\})|!([a-z]+)|(\[[^\]]+\]|[a-g](?:##|#|bb|b)?\d|r|s)(?:\/(\d+)(\.*))?([~()'>\-^]|~|@[\d.]+)*/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(src))) {
    if (src.slice(last, m.index).trim()) throw new Error(`${where}: unlesbar "${src.slice(last, m.index).trim()}" in "${src}"`)
    last = re.lastIndex
    if (m[1]) {
      tup = { id: tuplets.length, num: +m[1], den: TUPLET_DEN[+m[1]] ?? 2 }
      tuplets.push(tup)
      continue
    }
    if (m[2]) { tup = null; continue }
    if (m[3]) { dynamic = m[3]; continue }
    if (m[5]) { base = +m[5]; dots = m[6].length }
    const body = m[4]
    const headLen = body.length + (m[5] ? 1 + m[5].length + m[6].length : 0)
    const flags = m[0].slice(headLen)
    const fing = /@([\d.]+)/.exec(flags)
    const marks = flags.replace(/@[\d.]+/, '')
    let ticks = (PPQ * 4) / base
    let add = ticks
    for (let i = 0; i < dots; i++) { add /= 2; ticks += add }
    if (tup) ticks = (ticks * tup.den) / tup.num
    const pitches = body === 'r' || body === 's' ? [] : body.replace(/[[\]]/g, '').trim().split(/\s+/).map(parsePitch)
    pitches.sort((a, b) => a.midi - b.midi)
    const tied = marks.includes('~')
    els.push({
      pitches, base, dots, ticks, start: pos, hidden: body === 's',
      tie: pitches.map(() => tied),
      fingers: fing ? fing[1].split('.').map(Number) : [],
      staccato: marks.includes("'"), accent: marks.includes('>'), tenuto: marks.includes('-'), fermata: marks.includes('^'),
      slurStart: marks.includes('('), slurEnd: marks.includes(')'),
      dynamic, tuplet: tup?.id,
    })
    dynamic = undefined
    pos += ticks
  }
  if (src.slice(last).trim()) throw new Error(`${where}: unlesbar "${src.slice(last).trim()}" in "${src}"`)
  carry.base = base
  carry.dots = dots
  return { els, tuplets }
}

const voiceLen = (v: Voice) => v.els.reduce((s, e) => s + e.ticks, 0)

export function barTicks(time: [number, number]): number {
  return (PPQ * 4 * time[0]) / time[1]
}

/** Zählschlag in Ticks: 6/8 zählt punktierte Viertel, 3/8 Achtel, 2/2 Halbe */
export function beatTicks(time: [number, number]): number {
  const [n, d] = time
  if (d === 8 && n % 3 === 0 && n >= 6) return PPQ * 1.5
  return (PPQ * 4) / d
}

/** `offset`: So viele Halbtöne höher oder tiefer klingt das ganze Stück samt Begleitung */
export function parseScore(def: PieceDef, offset = 0): Score {
  const split = (s: string) => s.split('|').map((x) => x.trim())
  const rh = split(def.rh)
  const lh = def.lh !== undefined ? split(def.lh) : undefined
  if (lh && lh.length !== rh.length) throw new Error(`${def.id}: rechte Hand ${rh.length} Takte, linke Hand ${lh.length}`)
  const ch = def.chords !== undefined ? split(def.chords) : undefined
  if (ch && ch.length !== rh.length) throw new Error(`${def.id}: ${rh.length} Takte, aber ${ch.length} Akkordfelder`)
  const full = barTicks(def.time)
  const bars: Bar[] = []
  let pos = 0
  const cr: Carry = { base: 4, dots: 0 }
  const cl: Carry = { base: 4, dots: 0 }
  for (let i = 0; i < rh.length; i++) {
    const w = `${def.id} Takt ${i}`
    const R = rh[i].split('&').map((v) => parseVoice(v, pos, w + ' R', cr))
    const L = lh ? lh[i].split('&').map((v) => parseVoice(v, pos, w + ' L', cl)) : []
    const lens = [...R, ...L].map(voiceLen)
    const len = lens[0]
    const bad = lens.findIndex((x) => Math.abs(x - len) > 0.5)
    if (bad >= 0) throw new Error(`${w}: Stimmen ungleich lang (${lens.map((x) => x / PPQ).join(', ')} Viertel)`)
    if (len > full + 0.5) throw new Error(`${w}: zu lang (${len / PPQ} statt ${full / PPQ} Viertel)`)
    const partial = len < full - 0.5
    if (partial && i !== 0 && i !== rh.length - 1) throw new Error(`${w}: zu kurz (${len / PPQ} statt ${full / PPQ} Viertel)`)
    const pickup = bars.length ? bars[0].number === 0 : partial && rh.length > 1
    const names = ch?.[i] ? ch[i].split(/\s+/).filter(Boolean) : []
    bars.push({
      index: i, number: def.firstNumber !== undefined ? def.firstNumber + i : pickup ? i : i + 1, start: pos, len, R, L,
      chords: names.map((name, k) => ({ tick: pos + (len * k) / names.length, name })).filter((c) => c.name !== '%'),
    })
    pos += len
  }
  // Hat die rechte Hand nur Pausen, bleibt allein das Basssystem stehen
  const hands: Hand[] = !lh ? ['R'] : bars.some((b) => b.R.some((v) => v.els.some((e) => e.pitches.length))) ? ['R', 'L'] : ['L']
  const events: NoteEvent[] = []
  let id = 0
  for (const hand of hands) {
    // offene Haltebögen je Tonhöhe
    const open = new Map<number, NoteEvent>()
    for (const bar of bars) {
      const all = bar[hand].flatMap((v, vi) => v.els.map((el, ei) => ({ el, vi, ei }))).sort((a, b) => a.el.start - b.el.start)
      for (const { el, vi, ei } of all) {
        el.pitches.forEach((p, pi) => {
          const o = open.get(p.midi)
          if (o && Math.abs(o.start + o.dur - el.start) < 1) {
            o.dur += el.ticks
            if (!el.tie[pi]) open.delete(p.midi)
            return
          }
          const dup = events.find((e) => e.hand === hand && e.pitch.midi === p.midi && Math.abs(e.start - el.start) < 1)
          if (dup) { dup.dur = Math.max(dup.dur, el.ticks); return }
          const ev: NoteEvent = {
            id: id++, pitch: p, midi: p.midi + offset, start: el.start, dur: el.ticks, hand, bar: bar.index,
            finger: el.fingers[pi] || undefined, staccato: el.staccato, accent: el.accent, ref: `${bar.index}.${hand}.${vi}.${ei}.${pi}`,
          }
          events.push(ev)
          if (el.tie[pi]) open.set(p.midi, ev)
        })
      }
    }
  }
  events.sort((a, b) => a.start - b.start || a.midi - b.midi)
  return { def, bars, hands, events, length: pos, offset }
}

/** Gleichzeitig beginnende Töne zu Spielschritten bündeln */
export function stepsOf(score: Score, hands: Hand[] = score.hands, from = 0, to = Infinity): Step[] {
  const out: Step[] = []
  for (const e of score.events) {
    if (!hands.includes(e.hand) || e.bar < from || e.bar > to) continue
    const s = out[out.length - 1]
    if (s && Math.abs(s.tick - e.start) < 10) {
      if (!s.notes.some((n) => n.midi === e.midi)) s.notes.push(e)
    } else out.push({ index: out.length, tick: e.start, bar: e.bar, notes: [e] })
  }
  return out
}

/** Swing: Achtel auf der Zählzeit lang, dazwischen kurz (2:1) */
export function swingTick(tick: number, swing: boolean | undefined): number {
  if (!swing) return tick
  const beat = Math.floor(tick / PPQ) * PPQ
  const f = (tick - beat) / PPQ
  return beat + PPQ * (f < 0.5 ? (f * 4) / 3 : 2 / 3 + ((f - 0.5) * 2) / 3)
}

export function secondsPerTick(def: PieceDef, tempo = def.tempo): number {
  return 60 / tempo / beatTicks(def.time)
}

/** Ausschnitt eines Stücks (Taktindizes einschließlich) */
export function sliceDef(def: PieceDef, from: number, to: number): PieceDef {
  const cut = (s?: string, notes = true) => {
    if (s === undefined) return undefined
    const parts = s.split('|')
    const out = parts.slice(from, to + 1).join('|')
    if (!notes) return out
    // Dauern gelten über Taktstriche weiter: die letzte vor dem Schnitt mitnehmen
    const dur = [...parts.slice(0, from).join('|').matchAll(/\/(\d+\.*)/g)].pop()?.[1] ?? '4'
    return out.replace(/(\[[^\]]+\]|(?<![!a-z])[a-g](?:##|#|bb|b)?\d|(?<![!a-z])[rs](?![a-z]))(\/\d+)?/, (m, tok: string, d?: string) => (d ? m : `${tok}/${dur}`))
  }
  return {
    ...def, id: `${def.id}-${from}-${to}`, rh: cut(def.rh)!, lh: cut(def.lh), chords: cut(def.chords, false),
    firstNumber: parseScore(def).bars[from]?.number,
  }
}
