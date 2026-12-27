import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import { loadSamples, playNote } from '../audio/engine.ts'
import { skillDef, type SkillId } from '../content/skills.ts'
import { CAP_OPEN } from '../state/skills.ts'
import type { Gained } from '../state/session.ts'
import { store, useHorn } from '../state/store.ts'
import { written } from '../music/trumpet.ts'
import { badgeSvg, bellyRing, isCopper, isDouble, palette, ring, type Pal } from './badge.tsx'
import { Icon } from './kit.tsx'
import { usePlate } from './nav.ts'
import { hornBadge, ring as hornRing } from './rohr.ts'
import { HornFlight } from './rohrflug.ts'

/**
 * Abschluss einer Lektion: Die eben gespielten Noten laufen auf ihren Saiten in die Kreise, an der Trompete durch ihre Rohre.
 * Rechnen (layout, frame) und Zeichnen (draw) sind getrennt: Überspringen heißt, den letzten Stand
 * zu zeichnen. Gutgeschrieben ist alles schon vorher.
 */
const TAU = Math.PI * 2
const ease = (x: number) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x) }

interface Skill { id: SkillId; level: number; /** Kreis vorher und nachher, 0..1 */ p0: number; p1: number; r: number; w: number; cu: boolean; dbl: boolean }
interface Note { /** Index der Kompetenz */ s: number; /** 0..8 von der untersten Linie */ step: number; hand: 'R' | 'L' | 'n'; midi: number }
export interface Pin extends Skill { i: number; x: number; y: number; R: number; W: number; k: number; pts: number[][]; len: number[]; L: number; count: number }
interface Flying extends Note { x0: number; y0: number; /** Anteil des Kreises, an dem die Note landet */ a: number; land: number }
export interface Scene { W: number; H: number; xb: number; g: number; pins: Pin[]; notes: Flying[]; v: number; end: number; lines: number[]; slots: number[]; pad: number; /** Beschriftung kleiner, Testknopf daneben statt darunter, dritte Zeile weglassen */ tight: boolean; beside: boolean; bare: boolean }

const DIA = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6]
/** Lage im Notensystem, in den sichtbaren Bereich geklappt */
export function staffStep(midi: number): number {
  let s = Math.floor(midi / 12) * 7 + DIA[((midi % 12) + 12) % 12] - 37
  while (s < 0) s += 7
  while (s > 8) s -= 7
  return s
}

/** Je mehr Zuwachs, desto mehr Noten. Die Kompetenzen wechseln sich beim Fliegen ab. An der Trompete steht der notierte Ton im System. */
export function flight(gained: Gained[], horn = false): Note[] {
  const list: (Note & { key: number })[] = []
  gained.forEach((g, s) => {
    const m = g.to > g.from ? Math.max(3, Math.min(14, Math.round((g.to - g.from) * 0.62))) : 0
    for (let j = 0; j < m; j++) {
      const h = g.heard.length ? g.heard[Math.floor((j * g.heard.length) / m) % g.heard.length] : ([[60, 64, 67, 69, 72][(j * 3 + s) % 5], 'n'] as const)
      // Beantwortetes und Geklopftes hat keine Tonhöhe: Die Köpfe verteilen sich im System
      list.push({ s, key: (j + 0.5) / m + s * 0.004, step: h[1] === 'n' ? (j * 3 + s * 2) % 9 : staffStep(horn ? written(h[0]) : h[0]), hand: h[1], midi: h[0] })
    }
  })
  return list.sort((a, b) => a.key - b.key).map(({ key: _, ...q }) => q)
}

export function layout(W: number, H: number, gained: Gained[], horn = false): Scene {
  const skills: Skill[] = gained.map((g) => ({ id: g.skill, level: g.level, p0: g.from / 100, p1: g.to / 100, ...(horn ? hornRing : ring)(g.level), cu: isCopper(g.level), dbl: isDouble(g.level) }))
  const list = flight(gained, horn)
  const n = skills.length
  const wide = W > H
  const phone = W < 600
  const top = wide ? 18 : phone ? 118 : 170
  const rough = (H - top - (wide ? 18 : 92)) / n
  const tight = wide ? rough < 116 : phone
  const beside = wide && rough < 140
  // Rechts unten liegt der Weiter-Knopf: Die letzte Beschriftung endet darüber
  const half = (tight ? 36 : 44) + (gained[n - 1].to >= 100 && !beside ? 24 : 0)
  const bottom = wide ? Math.max(18, H - top - ((H - (H > 700 ? 94 : 72) - half - top) * n) / (n - 0.5)) : 92
  const avail = H - top - bottom
  const gap = avail / n
  const maxR = Math.max(...skills.map((s) => s.r + s.w / 2)) + 6
  const k = Math.min(wide ? 1.35 : 0.95, (gap - 10) / (2 * maxR), (W * (phone ? 0.125 : 0.2)) / maxR)
  const xb = W * (wide ? 0.37 : phone ? 0.17 : 0.24)
  const px = W * (wide ? (n > 3 ? 0.6 : 0.665) : phone ? 0.4 : 0.48)
  const stag = wide && W >= 760 ? W * (W < 900 ? 0.03 : 0.05) : 0
  const g = Math.min(28, gap * 0.3, phone ? 18 : 99)
  const yc = top + avail / 2
  const slots = n === 1 ? [2] : n === 2 ? [1, 3] : n === 3 ? [0, 2, 4] : n === 4 ? [0, 1, 3, 4] : Array.from({ length: n }, (_, i) => i * (4 / Math.max(4, n - 1)) * (n > 5 ? 1.25 : 1) - (n > 5 ? 0.5 : 0))
  const lineY = (slot: number) => yc + (slot - 2) * g
  const pins = skills.map((s, i): Pin => {
    // Leicht versetzt, die äußeren Kreise näher am Notensystem: So kreuzen sich die Saiten nicht
    const x = px + (n > 2 ? (Math.min(i, n - 1 - i) % 2 ? stag : -stag * 0.4) : 0)
    const y = top + (i + 0.5) * gap
    const R = s.r * k
    const y0 = lineY(slots[i])
    const y1 = y - R
    const xe = x - Math.min(maxR * k * 1.05, (x - xb) * 0.5)
    const d = (xe - xb) * 0.5
    // Saite: gerade im Notensystem, dann im Bogen zum Scheitel des Wirbels
    const pts = [[-40, y0], [xb, y0]]
    for (let j = 1; j <= 40; j++) {
      const t = j / 40
      const u = 1 - t
      pts.push([u * u * u * xb + 3 * u * u * t * (xb + d) + 3 * u * t * t * (xe - d) + t * t * t * xe, u * u * u * y0 + 3 * u * u * t * y0 + 3 * u * t * t * y1 + t * t * t * y1])
    }
    pts.push([x, y1])
    const len = [0]
    for (let j = 1; j < pts.length; j++) len.push(len[j - 1] + Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]))
    return { ...s, i, x, y, R, W: Math.max(2, s.w * k), k, pts, len, L: len[len.length - 1], count: list.filter((q) => q.s === i).length }
  })
  // Die Noten stehen im System, die letzte rechts. Was nicht mehr passt, kommt von links nach.
  const sp = Math.max(24, Math.min(40, (xb - 40) / Math.min(list.length || 1, 13)))
  const v = Math.max(300, W * 0.43)
  const rank = skills.map(() => 0)
  const notes = list.map((q, j) => ({ ...q, x0: xb - 26 - (list.length - 1 - j) * sp })).reverse().map((q): Flying => {
    const p = pins[q.s]
    const a = p.p0 + ((p.p1 - p.p0) * ++rank[q.s]) / p.count
    return { ...q, y0: yc + (4 - q.step) * (g / 2), a, land: 1.18 + (p.L - (q.x0 + 40) + a * TAU * p.R) / v }
  })
  notes.sort((a, b) => a.land - b.land)
  const last = notes.length ? Math.max(1, notes[notes.length - 1].land) : 0
  return { W, H, xb, g, pins, notes, v, end: last + (pins.some((p) => p.p1 >= 1) ? (horn ? 1.3 : 1.1) : 0.5), lines: [0, 1, 2, 3, 4].map(lineY), slots, pad: tight ? 10 : 18, tight, beside, bare: gap < 62 }
}

const along = (p: Pin, s: number) => {
  let j = 1
  while (j < p.len.length - 1 && p.len[j] < s) j++
  const t = (s - p.len[j - 1]) / (p.len[j] - p.len[j - 1])
  const a = p.pts[j - 1]
  const b = p.pts[j]
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[1] - a[1], b[0] - a[0])]
}

export interface Frame { done: boolean; notes: { x: number; y: number; r: number; k: number; stem: number; hand: Note['hand'] }[]; /** Kreise 0..1 */ rings: number[]; swing: number[]; amp: number[] }
/** Zustand zur Zeit t in Sekunden. Ab t >= end genau der gutgeschriebene Stand. */
export function frame(L: Scene, t: number): Frame {
  const done = t >= L.end
  const rings = L.pins.map((p) => p.p0)
  const amp = L.pins.map(() => 0)
  const notes: Frame['notes'] = []
  if (!done) for (const q of L.notes) {
    const p = L.pins[q.s]
    const since = t - q.land
    if (since > 0) { rings[q.s] += ((p.p1 - p.p0) / p.count) * ease(since / 0.22); amp[q.s] += Math.exp(-since / 0.3); continue }
    // Sanft anlaufen, dann gleichmäßig
    const u = t - 0.9
    const pos = q.x0 + 40 + (u <= 0 ? 0 : u < 0.56 ? (L.v * u * u) / 1.12 : L.v * (u - 0.28))
    if (pos < p.L) {
      const [x, y, r] = along(p, Math.max(0, pos))
      const w = ease((x - L.xb + 70) / 170)
      notes.push({ x: pos < 0 ? pos - 40 : x, y: q.y0 * (1 - w) + y * w, r: r * w, k: 1 - 0.36 * w, stem: 1, hand: q.hand })
    } else {
      const a = (pos - p.L) / p.R
      const rest = q.a * TAU - a
      notes.push({ x: p.x + p.R * Math.sin(a), y: p.y - p.R * Math.cos(a), r: a, k: 0.64 * Math.min(1, 0.45 + rest / 0.8), stem: 1 - ease(a / 0.7), hand: q.hand })
    }
  }
  // Ein voller Kreis fängt an zu schwingen, sobald die letzte Note da ist
  const swing = L.pins.map((p) => {
    if (p.p1 < 1) return 0
    const u = done || !p.count ? 9 : t - Math.max(...L.notes.filter((q) => q.s === p.i).map((q) => q.land)) - 0.2
    return u <= 0 ? 0 : 1 + 0.7 * Math.exp(-u / 0.35) * Math.cos(u * 26) - Math.exp(-u / 0.12)
  })
  return { done, notes, swing, rings: done ? L.pins.map((p) => p.p1) : rings, amp: amp.map((a) => Math.min(1.5, a)) }
}

type Colors = Pal & { R: string; L: string }
function stroke(g: CanvasRenderingContext2D, w: number, p: Pin, c: Colors, path: Path2D) {
  g.lineWidth = w
  g.setLineDash([])
  g.strokeStyle = p.cu ? c.cuD : c.steel
  g.stroke(path)
  if (p.cu) { g.setLineDash(p.dbl ? [3 * p.k, 1.1 * p.k] : [1.9 * p.k, 0.9 * p.k]); g.strokeStyle = c.cu } else { g.lineWidth = w * 0.2; g.strokeStyle = c.steelHi }
  g.stroke(path)
  g.setLineDash([])
}
function draw(g: CanvasRenderingContext2D, L: Scene, f: Frame, c: Colors) {
  g.clearRect(0, 0, L.W, L.H)
  // Notensystem: freie Linien als dünne Saiten, Schlussstrich
  L.lines.forEach((y, i) => { if (!L.slots.includes(i)) { g.lineWidth = 1.4; g.strokeStyle = c.ink; g.globalAlpha = 0.5; g.beginPath(); g.moveTo(0, y); g.lineTo(L.xb, y); g.stroke(); g.globalAlpha = 1 } })
  for (const p of L.pins) {
    const sw = f.swing[p.i]
    const a = f.amp[p.i] * 6 + sw * 8
    const prog = f.rings[p.i]
    const line = new Path2D()
    p.pts.forEach(([x, y], j) => (j ? line.lineTo(x, y) : line.moveTo(x, y)))
    if (a > 0.6) {
      const env = new Path2D()
      const back: number[][] = []
      p.pts.forEach(([x, y], j) => {
        const s = Math.sin((Math.PI * p.len[j]) / p.L) * a
        const q = p.pts[Math.min(j + 1, p.pts.length - 1)]
        const o = p.pts[Math.max(j - 1, 0)]
        const l = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1
        const nx = -(q[1] - o[1]) / l
        const ny = (q[0] - o[0]) / l
        if (j) env.lineTo(x + nx * s, y + ny * s); else env.moveTo(x, y)
        back.push([x - nx * s, y - ny * s])
      })
      back.reverse().forEach(([x, y]) => env.lineTo(x, y))
      env.closePath()
      g.fillStyle = c.belly
      g.fill(env)
      g.lineWidth = 1.2
      g.strokeStyle = p.cu ? c.cu : c.steel
      g.stroke(env)
    }
    if (sw > 0.02) {
      const b = new Path2D(bellyRing(p.R + 1.4 * p.k, 7.4 * p.k * sw, 6))
      g.save()
      g.translate(p.x, p.y)
      g.fillStyle = c.belly
      g.fill(b, 'evenodd')
      g.lineWidth = 1.3
      g.strokeStyle = p.cu ? c.cu : c.steel
      g.stroke(b)
      g.restore()
    }
    if (sw < 0.5) stroke(g, p.W, p, c, line)
    if (prog > 0) {
      const e = Math.min(prog, 1) * TAU
      const arc = new Path2D()
      arc.arc(p.x, p.y, p.R, -Math.PI / 2, -Math.PI / 2 + e)
      if (prog < 0.9995) {
        const q = (r: number, d: number) => [p.x + r * Math.sin(e + d), p.y - r * Math.cos(e + d)]
        const [x1, y1] = q(p.R, 0.09)
        const [x2, y2] = q(p.R - p.W / 2 - 3.6 * p.k, 0.12)
        arc.quadraticCurveTo(x1, y1, x2, y2)
      }
      stroke(g, p.W, p, c, arc)
    }
  }
  g.lineWidth = 2
  g.strokeStyle = g.fillStyle = c.ink
  g.beginPath()
  g.moveTo(L.xb - 9, L.lines[0])
  g.lineTo(L.xb - 9, L.lines[4])
  g.stroke()
  g.fillRect(L.xb - 4, L.lines[0] - 1, 5, L.lines[4] - L.lines[0] + 2)
  const u = L.g / 2
  for (const q of f.notes) {
    if (q.x < -30) continue
    g.save()
    g.translate(q.x, q.y)
    g.rotate(q.r)
    g.scale(q.k, q.k)
    g.fillStyle = g.strokeStyle = q.hand === 'L' ? c.L : q.hand === 'R' ? c.R : c.ink
    g.beginPath()
    g.ellipse(0, 0, u * 1.24, u * 0.86, -0.38, 0, TAU)
    g.fill()
    if (q.stem > 0.02) { g.globalAlpha = q.stem; g.lineWidth = Math.max(1.8, u * 0.2); g.beginPath(); g.moveTo(u * 1.06, -u * 0.25); g.lineTo(u * 1.06, -u * 4.9); g.stroke(); g.globalAlpha = 1 }
    g.restore()
  }
}

const pct = (p: number) => Math.floor(p * 100 + 1e-6)

export function Finale({ gained, sub, onDone, onTest }: { gained: Gained[]; sub: string; onDone: () => void; onTest: (id: SkillId) => void }) {
  usePlate()
  const box = useRef<HTMLDivElement>(null)
  const cv = useRef<HTMLCanvasElement>(null)
  const [size, setSize] = useState<[number, number]>([0, 0])
  const [view, setView] = useState<{ now: number[]; done: boolean; full: boolean }>({ now: gained.map((g) => pct(g.from / 100)), done: false, full: false })
  const horn = useHorn()
  const tubes = useRef<HornFlight | null>(null)
  const L = useMemo(() => (size[0] ? layout(size[0], size[1], gained, horn) : null), [size, gained])
  const clock = useRef({ t: 0, raf: 0, t0: 0, landed: 0 })
  const live = useRef(L)
  live.current = L

  const paint = (t: number) => {
    const S = live.current
    const el = cv.current
    if (!S || !el) return true
    clock.current.t = t
    const f = frame(S, t)
    const g = el.getContext('2d')
    if (g) {
      const css = getComputedStyle(document.documentElement)
      const dpr = el.width / S.W
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (horn) {
        if (!tubes.current?.fits(S, dpr)) tubes.current = new HornFlight(S, dpr)
        tubes.current.draw(g, f, t)
      } else draw(g, S, f, { ...palette(document.documentElement), R: css.getPropertyValue('--rh').trim(), L: css.getPropertyValue('--note-l').trim() })
    }
    const now = f.rings.map(pct)
    const full = f.swing.some((s) => s > 0.3)
    setView((v) => (v.done === f.done && v.full === full && v.now.join() === now.join() ? v : { now, done: f.done, full }))
    return f.done
  }
  const stop = () => cancelAnimationFrame(clock.current.raf)
  const skip = () => { stop(); paint(1e6) }

  useLayoutEffect(() => {
    const el = box.current!
    const ro = new ResizeObserver(() => setSize([el.clientWidth, el.clientHeight]))
    ro.observe(el)
    setSize([el.clientWidth, el.clientHeight])
    return () => ro.disconnect()
  }, [])
  // Bei neuer Größe an derselben Stelle weiterzeichnen
  useLayoutEffect(() => { if (L) paint(clock.current.t) }, [L])
  const ready = !!L
  useEffect(() => {
    if (!ready) return
    void loadSamples()
    const mq = matchMedia('(prefers-reduced-motion: reduce)')
    const c = clock.current
    const tick = () => {
      const t = (performance.now() - c.t0) / 1000
      // Jede Landung zupft leise ihren Ton
      if (store.get().settings.effects) {
        const order = live.current!.notes
        while (c.landed < order.length && order[c.landed].land <= t) { const q = order[c.landed++]; playNote(q.hand === 'n' ? 72 : q.midi, 0, horn ? 0.3 : 0.6, 0.2, horn && q.hand !== 'n' ? 'trumpet' : 'piano') }
      }
      if (!paint(t)) c.raf = requestAnimationFrame(tick)
    }
    c.t0 = performance.now()
    if (mq.matches) skip()
    else tick()
    const on = () => { if (mq.matches) skip() }
    mq.addEventListener('change', on)
    return () => { stop(); mq.removeEventListener('change', on) }
  }, [ready])

  const dpr = Math.min(2, (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1)
  const pins = useMemo(() => (L ? L.pins.map((p) => `<g transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${p.k.toFixed(4)})">${(horn ? hornBadge : badgeSvg)({ id: p.id, level: p.level, p: 0, uid: `f${p.i}` })}</g>`).join('') : ''), [L])
  const anyFull = gained.some((g) => g.to >= 100)
  return (
    <div class={`finale${L?.tight ? ' tight' : ''}${L?.beside ? ' beside' : ''}${L?.bare ? ' bare' : ''}`} ref={box} onClick={() => { if (!view.done) skip() }}>
      <header><h1>Deine Noten von heute</h1><p>{sub}</p></header>
      {L && <>
        <svg width={L.W} height={L.H} viewBox={`0 0 ${L.W} ${L.H}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: pins }} />
        <canvas ref={cv} width={L.W * dpr} height={L.H * dpr} aria-hidden="true" />
        <ul>{gained.map((g, i) => {
          const p = L.pins[i]
          const def = skillDef(g.skill)
          const full = g.to >= 100
          return (
            <li key={g.skill} data-skill={g.skill} class={full ? (view.done ? 'full over' : 'full') : ''} style={{ left: `${p.x + p.R + p.W + L.pad}px`, top: `${p.y}px` }}>
              <b>{def.name}</b>
              <span class="num">{view.now[i] !== pct(g.from / 100) || g.to > g.from ? <><i>{pct(g.from / 100)} → </i>{view.now[i]} %</> : `${view.now[i]} %`}</span>
              <small>{full && view.full ? 'Kreis voll' : !full && g.to >= CAP_OPEN && g.to - g.from < 0.5 ? 'es fehlt ein Thema' : `bis Stufe ${g.level + 1}`}</small>
              {full && <button type="button" class="btn primary small" style={{ visibility: view.done ? 'visible' : 'hidden' }} onClick={() => onTest(g.skill)}>Test starten</button>}
            </li>
          )
        })}</ul>
      </>}
      <div class="finale-go">{view.done
        ? <button type="button" class={`btn big${anyFull ? '' : ' primary'}`} onClick={onDone}>{anyFull ? 'Später' : 'Weiter'}<Icon n="next" s={24} /></button>
        : <button type="button" class="btn" onClick={skip}>Überspringen</button>}</div>
      <p class="sr" role="status">{view.done ? gained.map((g) => `${skillDef(g.skill).name} von ${pct(g.from / 100)} auf ${pct(g.to / 100)} Prozent`).join('. ') : ''}</p>
    </div>
  )
}
