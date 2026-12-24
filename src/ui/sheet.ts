import type { Score, NoteEl, Hand, Voice as MVoice } from '../music/score.ts'
import { accText, pitchName, type NameSystem } from '../music/pitch.ts'
import { chordLabel } from '../music/chords.ts'

type VF = typeof import('vexflow/bravura')
let vf: VF | null = null
let loading: Promise<VF> | null = null
export function loadVex(): Promise<VF> {
  loading ??= import('vexflow/bravura').then(async (m) => {
    await Promise.allSettled([document.fonts.load('30px Bravura'), document.fonts.load('12px Academico'), document.fonts.load('bold 12px Academico')])
    vf = m
    return m
  })
  return loading
}

export interface SheetOptions {
  names: boolean
  fingers: boolean
  chords: boolean
  zoom: number
  sys: NameSystem
  /** Takte pro Zeile höchstens */
  maxBars?: number
}

export type Mark = 'hit' | 'miss' | 'now' | 'late'

const DUR: Record<number, string> = { 1: 'w', 2: 'h', 4: 'q', 8: '8', 16: '16', 32: '32' }
const NS = 'http://www.w3.org/2000/svg'

interface BarBox { x: number; w: number; sys: number }

/** Zeichnet eine Partitur als SVG und verwaltet Cursor und Farbmarken */
export class Sheet {
  readonly root: HTMLElement
  private host: HTMLElement
  private cursor: HTMLElement
  private loop: HTMLElement
  private xs: { tick: number; x: number; sys: number }[] = []
  private heads = new Map<string, Element[]>()
  private boxes: BarBox[] = []
  private systems: { y: number; h: number }[] = []
  private score: Score | null = null
  private curSys = -1
  onBar?: (bar: number) => void

  constructor(root: HTMLElement) {
    this.root = root
    root.classList.add('sheet')
    this.host = document.createElement('div')
    this.host.className = 'sheet-host'
    this.cursor = document.createElement('div')
    this.cursor.className = 'sheet-cursor'
    this.loop = document.createElement('div')
    this.loop.className = 'sheet-loop'
    this.host.addEventListener('click', (e) => {
      if (!this.onBar) return
      const r = this.host.getBoundingClientRect()
      const x = e.clientX - r.left
      const y = e.clientY - r.top
      const i = this.boxes.findIndex((b) => {
        const s = this.systems[b.sys]
        return x >= b.x && x < b.x + b.w && y >= s.y && y < s.y + s.h
      })
      if (i >= 0) this.onBar(i)
    })
    root.replaceChildren(this.host)
  }

  render(score: Score, o: SheetOptions) {
    if (!vf) throw new Error('VexFlow ist noch nicht geladen')
    const V = vf
    this.score = score
    this.xs = []
    this.heads.clear()
    this.boxes = []
    this.systems = []
    this.curSys = -1
    const zoom = o.zoom
    const W = Math.max(280, this.root.clientWidth - 8)
    const width = W / zoom
    const two = score.hands.length === 2
    // Oberes und unteres System; bei einer Hand dasselbe
    const [hi, lo] = two ? (['R', 'L'] as const) : [score.hands[0], score.hands[0]]
    const { def } = score
    const div = document.createElement('div')
    this.host.replaceChildren(div)
    const renderer = new V.Renderer(div, V.Renderer.Backends.SVG)
    const ctx = renderer.getContext()

    const makeNote = (el: NoteEl, clef: 'treble' | 'bass', dir: number | 0, soleRest: boolean) => {
      const duration = DUR[el.base]
      if (el.hidden) return new V.GhostNote({ duration, dots: el.dots })
      if (!el.pitches.length) {
        const pos = clef === 'treble' ? (dir === 1 ? 'e/5' : dir === -1 ? 'f/4' : 'b/4') : dir === 1 ? 'g/3' : dir === -1 ? 'a/2' : 'd/3'
        const n = soleRest
          ? new V.StaveNote({ keys: [clef === 'treble' ? 'd/5' : 'f/3'], duration: 'wr', clef, alignCenter: true })
          : new V.StaveNote({ keys: [pos], duration: duration + 'r', dots: el.dots, clef })
        if (!soleRest) for (let i = 0; i < el.dots; i++) V.Dot.buildAndAttach([n], { all: true })
        return n
      }
      const n = new V.StaveNote({
        keys: el.pitches.map((p) => `${p.letter}${accText(p.acc)}/${p.octave}`),
        duration, dots: el.dots, clef,
        ...(dir ? { stemDirection: dir } : { autoStem: true }),
      })
      for (let i = 0; i < el.dots; i++) V.Dot.buildAndAttach([n], { all: true })
      const art = (t: string, above?: boolean) =>
        n.addModifier(new V.Articulation(t).setPosition((above ?? n.getStemDirection() === -1) ? V.Modifier.Position.ABOVE : V.Modifier.Position.BELOW), 0)
      if (el.staccato) art('a.')
      if (el.tenuto) art('a-')
      if (el.accent) art('a>', true)
      if (el.fermata) art('a@a', true)
      if (o.fingers && el.fingers.some(Boolean)) {
        const fs = clef === 'treble' || o.names ? el.fingers : el.fingers.slice().reverse()
        for (const f of fs.filter(Boolean)) {
          n.addModifier(
            new V.Annotation(String(f)).setFont('Archivo Variable, sans-serif', 10, '600')
              .setVerticalJustification(clef === 'treble' || o.names ? V.Annotation.VerticalJustify.TOP : V.Annotation.VerticalJustify.BOTTOM), 0)
        }
      }
      return n
    }

    type VNote = InstanceType<VF['StaveNote']> | InstanceType<VF['GhostNote']>
    interface Built {
      voices: InstanceType<VF['Voice']>[]
      byHand: Record<Hand, InstanceType<VF['Voice']>[]>
      notes: { el: NoteEl; n: VNote; hand: Hand; ref: string }[]
      beams: InstanceType<VF['Beam']>[]
      tups: InstanceType<VF['Tuplet']>[]
      fmt: InstanceType<VF['Formatter']>
      min: number
    }
    const groups = V.Beam.getDefaultBeamGroups(`${def.time[0]}/${def.time[1]}`)
    const built: Built[] = score.bars.map((bar) => {
      const b: Built = { voices: [], byHand: { R: [], L: [] }, notes: [], beams: [], tups: [], fmt: new V.Formatter(), min: 0 }
      for (const hand of score.hands) {
        const clef = hand === 'R' ? 'treble' : 'bass'
        const vs = bar[hand] as MVoice[]
        vs.forEach((mv, vi) => {
          const dir = vs.length > 1 ? (vi === 0 ? 1 : -1) : 0
          const vnotes = mv.els.map((el, ei) => {
            const n = makeNote(el, clef, dir, vs.length === 1 && mv.els.length === 1 && !el.pitches.length && !el.hidden)
            b.notes.push({ el, n, hand, ref: `${bar.index}.${hand}.${vi}.${ei}` })
            return n
          })
          for (const t of mv.tuplets) {
            const ns = vnotes.filter((_, i) => mv.els[i].tuplet === t.id)
            if (ns.length) b.tups.push(new V.Tuplet(ns, { numNotes: t.num, notesOccupied: t.den, bracketed: ns.some((n) => n.isRest()) || mv.els.find((e) => e.tuplet === t.id)!.base < 8 }))
          }
          const v = new V.Voice({ numBeats: def.time[0], beatValue: def.time[1] }).setMode(V.Voice.Mode.SOFT)
          v.addTickables(vnotes)
          b.beams.push(...V.Beam.generateBeams(vnotes.filter((n) => n instanceof V.StaveNote) as InstanceType<VF['StaveNote']>[], { groups, ...(dir ? { stemDirection: dir } : { maintainStemDirections: false }) }))
          b.voices.push(v)
          b.byHand[hand].push(v)
        })
        V.Accidental.applyAccidentals(b.byHand[hand], def.key)
        b.fmt.joinVoices(b.byHand[hand])
      }
      const density = Math.max(...score.hands.map((h) => Math.max(...bar[h].map((v) => v.els.length))))
      b.min = Math.max(b.fmt.preCalculateMinTotalWidth(b.voices) * 1.12, density * 21, 46) + 22
      return b
    })

    // Zeilenumbruch
    const fif = Math.abs(({ C: 0, Am: 0 } as Record<string, number>)[def.key] ?? 3)
    const headW = 46 + fif * 9
    const lines: number[][] = []
    let cur: number[] = []
    let used = headW + 22
    built.forEach((b, i) => {
      if (cur.length && (used + b.min > width - 14 || (o.maxBars && cur.length >= o.maxBars))) {
        lines.push(cur)
        cur = []
        used = headW
      }
      cur.push(i)
      used += b.min
    })
    if (cur.length) lines.push(cur)

    const maxOf = (h: Hand) => Math.max(...score.events.filter((e) => e.hand === h).map((e) => e.midi), h === 'R' ? 77 : 57)
    const minOf = (h: Hand) => Math.min(...score.events.filter((e) => e.hand === h).map((e) => e.midi), h === 'R' ? 64 : 43)
    const [highest, lowest] = [hi === 'R' ? 77 : 57, lo === 'R' ? 64 : 43]
    const above = 26 + Math.max(0, (maxOf(hi) - highest) * 3) + (o.fingers ? 21 : 0) + (o.chords && def.chords ? (o.fingers ? 30 : 18) : 0)
    const gap = 60 + (o.names && o.fingers ? 14 : 0) + Math.max(0, (64 - minOf('R')) * 2.6) + (two ? Math.max(0, (maxOf('L') - 57) * 2.6) : 0) + (o.names ? 14 : 0)
    const below = 26 + Math.max(0, (lowest - minOf(lo)) * 3) + (o.names ? 16 : 0) + (o.fingers && lo === 'L' && !o.names ? 12 : 0)
    const sysH = above + 40 + (two ? gap + 40 : 0) + below
    const totalH = lines.length * sysH + 6
    renderer.resize(W, totalH * zoom)
    ctx.scale(zoom, zoom)
    const svg = div.querySelector('svg')!
    svg.setAttribute('role', 'img')
    svg.setAttribute('aria-label', `Noten: ${def.title}`)

    const text = (x: number, y: number, s: string, cls: string) => {
      const t = document.createElementNS(NS, 'text')
      t.setAttribute('x', String(x))
      t.setAttribute('y', String(y))
      t.setAttribute('class', cls)
      t.textContent = s
      svg.appendChild(t)
      return t
    }
    const posOf = new Map<string, { n: VNote; sys: number }>()

    lines.forEach((line, si) => {
      const y0 = si * sysH + above
      this.systems.push({ y: si * sysH * zoom, h: sysH * zoom })
      const minSum = line.reduce((s, i) => s + built[i].min, 0)
      const head = headW + (si === 0 ? 22 : 0)
      const avail = width - 18 - head
      const last = si === lines.length - 1
      const stretch = last && minSum < avail * 0.6 ? Math.min(1.45, avail / minSum) : avail / minSum
      let xPos = 14
      line.forEach((bi, k) => {
        const b = built[bi]
        const bar = score.bars[bi]
        const first = k === 0
        const w = b.min * stretch + (first ? head : 0)
        const mk = (y: number, clef: string) => {
          // Notenlinien beginnen 40 px unter der Stave-Oberkante
          const st = new V.Stave(xPos, y - 40, w)
          if (first) {
            st.addClef(clef).addKeySignature(def.key)
            if (si === 0) st.addTimeSignature(`${def.time[0]}/${def.time[1]}`)
          }
          if (bi === score.bars.length - 1) st.setEndBarType(V.BarlineType.END)
          st.setContext(ctx)
          return st
        }
        const top = mk(y0, hi === 'R' ? 'treble' : 'bass')
        const bot = two ? mk(y0 + 40 + gap, 'bass') : null
        if (bot) {
          const sx = Math.max(top.getNoteStartX(), bot.getNoteStartX())
          top.setNoteStartX(sx)
          bot.setNoteStartX(sx)
        }
        top.draw()
        bot?.draw()
        if (bot) {
          if (first) {
            new V.StaveConnector(top, bot).setType(V.StaveConnector.type.BRACE).setContext(ctx).draw()
            new V.StaveConnector(top, bot).setType(V.StaveConnector.type.SINGLE_LEFT).setContext(ctx).draw()
          }
          new V.StaveConnector(top, bot).setType(bi === score.bars.length - 1 ? V.StaveConnector.type.BOLD_DOUBLE_RIGHT : V.StaveConnector.type.SINGLE_RIGHT).setContext(ctx).draw()
        }
        const inner = top.getNoteEndX() - top.getNoteStartX() - 12
        b.fmt.format(b.voices, inner)
        b.byHand.R.forEach((v) => v.setStave(top).draw(ctx, top))
        b.byHand.L.forEach((v) => v.setStave(bot ?? top).draw(ctx, bot ?? top))
        b.beams.forEach((x) => x.setContext(ctx).draw())
        b.tups.forEach((x) => x.setContext(ctx).draw())
        this.boxes.push({ x: xPos * zoom, w: w * zoom, sys: si })
        if (first && bar.number > 0) text(xPos + 2, y0 - 8 - (o.fingers ? 4 : 0), String(bar.number), 'sheet-num')

        const at = new Map<number, number>()
        for (const { el, n, hand, ref } of b.notes) {
          posOf.set(ref, { n, sys: si })
          if (!(n instanceof V.StaveNote)) continue
          const x = n.getAbsoluteX() + 6
          if (el.pitches.length) {
            const t = Math.round(el.start)
            at.set(t, Math.min(at.get(t) ?? Infinity, x))
            const g = n.getSVGElement()
            const hs = g ? [...g.querySelectorAll('.vf-notehead')] : []
            el.pitches.forEach((_, pi) => { if (!hs[pi]) return; if (ref.split('.')[1] === 'L') hs[pi].classList.add('left'); this.heads.set(`${ref}.${pi}`, [hs[pi]]) })
            if (o.names) {
              const st = hand === hi ? top : bot!
              const ys = n.getYs()
              const base = Math.max(st.getYForLine(4) + 15, Math.max(...ys) + 17, n.getStemDirection() === -1 && el.base > 1 ? n.getStemExtents().topY + 11 : 0)
              const tied = this.isTiedInto(score, el, hand)
              if (!tied) {
                el.pitches.slice().reverse().forEach((p, i) => text(x, base + i * 10.5, pitchName(p, o.sys), 'sheet-name'))
              }
            }
          }
          if (el.dynamic) text(x - 4, top.getYForLine(4) + (two ? gap / 2 + 4 : 30), el.dynamic, 'sheet-dyn')
        }
        if (o.chords) {
          for (const c of bar.chords) {
            const near = [...at.entries()].filter(([t]) => t >= c.tick - 2).sort((p, q) => p[0] - q[0])[0]
            const frac = (c.tick - bar.start) / bar.len
            const nx = top.getNoteStartX() + frac * (top.getNoteEndX() - top.getNoteStartX())
            text(near && near[0] - c.tick < 3 ? near[1] - 6 : nx, y0 - (o.fingers ? 40 : 16) - Math.max(0, (maxOf(hi) - highest - 2) * 2.6), chordLabel(c.name, o.sys), 'sheet-chord')
          }
        }
        for (const [tick, x] of at) this.xs.push({ tick, x: x * zoom, sys: si })
        xPos += w
      })
    })

    // Halte- und Bindebögen
    for (const hand of score.hands) {
      let open: { n: VNote; sys: number } | null = null
      const flat = built.flatMap((b) => b.notes.filter((x) => x.hand === hand))
      flat.forEach((cur) => {
        const p = posOf.get(cur.ref)!
        if (!(cur.n instanceof V.StaveNote) || !cur.el.pitches.length) return
        if (cur.el.tie.some(Boolean)) {
          const end = cur.el.start + cur.el.ticks
          const next = flat.find((q) => Math.abs(q.el.start - end) < 1 && q.el.pitches.some((a) => cur.el.pitches.some((c) => c.midi === a.midi)))
          if (next && next.n instanceof V.StaveNote) {
            const pairs = cur.el.pitches.map((c, i) => [i, next.el.pitches.findIndex((a) => a.midi === c.midi)]).filter((x) => x[1] >= 0)
            const f = pairs.map((x) => x[0])
            const l = pairs.map((x) => x[1])
            const same = posOf.get(next.ref)!.sys === p.sys
            const mk = (a: unknown, z: unknown) => new V.StaveTie({ firstNote: a as never, lastNote: z as never, firstIndexes: f, lastIndexes: l }).setContext(ctx).draw()
            if (same) mk(cur.n, next.n)
            else { mk(cur.n, undefined); mk(undefined, next.n) }
          }
        }
        if (cur.el.slurEnd && open) {
          const curve = (a: unknown, z: unknown) => new V.Curve(a as never, z as never, { cps: [{ x: 0, y: 9 }, { x: 0, y: 9 }], thickness: 1.4 }).setContext(ctx).draw()
          try {
            if (open.sys === p.sys) curve(open.n, cur.n)
            else { curve(open.n, undefined); curve(undefined, cur.n) }
          } catch { /* Bogen über ungewöhnliche Umbrüche: weglassen */ }
          open = null
        }
        if (cur.el.slurStart) open = { n: cur.n, sys: p.sys }
      })
    }

    this.xs.sort((a, b) => a.tick - b.tick)
    this.host.replaceChildren(div, this.loop, this.cursor)
    this.host.style.height = `${totalH * zoom}px`
    this.cursor.style.opacity = '0'
    this.loop.style.display = 'none'
  }

  private isTiedInto(score: Score, el: NoteEl, hand: Hand): boolean {
    return !score.events.some((e) => e.hand === hand && Math.abs(e.start - el.start) < 1 && el.pitches.some((p) => p.midi === e.midi))
  }

  /** Cursor auf einen Zeitpunkt setzen; Zwischenwerte werden interpoliert */
  setCursor(tick: number | null, follow = true) {
    if (tick === null || !this.xs.length || !this.score) {
      this.cursor.style.opacity = '0'
      return
    }
    let i = 0
    while (i < this.xs.length - 1 && this.xs[i + 1].tick <= tick + 1) i++
    const a = this.xs[i]
    const b = this.xs[i + 1]
    let x = a.x
    if (b && tick > a.tick) {
      const f = Math.min(1, (tick - a.tick) / (b.tick - a.tick))
      if (b.sys === a.sys) x = a.x + (b.x - a.x) * f
      else {
        const lastBox = this.boxes.filter((q) => q.sys === a.sys).pop()!
        x = a.x + (lastBox.x + lastBox.w - 14 - a.x) * f
      }
    }
    const s = this.systems[a.sys]
    this.cursor.style.opacity = '1'
    this.cursor.style.transform = `translate(${x}px, ${s.y}px)`
    this.cursor.style.height = `${s.h}px`
    if (follow && a.sys !== this.curSys) {
      this.curSys = a.sys
      this.scrollTo(a.sys)
    }
  }

  private scrollTo(sys: number) {
    const s = this.systems[sys]
    const vh = this.root.clientHeight
    const target = s.h * 2 <= vh ? s.y - Math.min(20, vh - s.h * 2) : s.y - Math.max(0, (vh - s.h) / 2)
    this.root.scrollTo({ top: Math.max(0, target), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }

  mark(ref: string, m: Mark | null) {
    for (const el of this.heads.get(ref) ?? []) {
      el.classList.remove('m-hit', 'm-miss', 'm-now', 'm-late')
      if (m) el.classList.add(`m-${m}`)
    }
  }

  clearMarks() {
    for (const els of this.heads.values()) for (const el of els) el.classList.remove('m-hit', 'm-miss', 'm-now', 'm-late')
  }

  /** Ausgewählten Taktbereich hervorheben */
  setLoop(from: number | null, to = 0) {
    this.loop.replaceChildren()
    if (from === null) { this.loop.style.display = 'none'; return }
    this.loop.style.display = 'block'
    for (let s = 0; s < this.systems.length; s++) {
      const bs = this.boxes.filter((b, i) => b.sys === s && i >= from && i <= to)
      if (!bs.length) continue
      const d = document.createElement('div')
      const l = bs[0]
      const r = bs[bs.length - 1]
      Object.assign(d.style, { left: `${l.x}px`, width: `${r.x + r.w - l.x}px`, top: `${this.systems[s].y + 2}px`, height: `${this.systems[s].h - 4}px` })
      this.loop.appendChild(d)
    }
  }

}
