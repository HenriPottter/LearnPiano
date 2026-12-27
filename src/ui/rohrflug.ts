import { blech, kreis, type P2 } from './blech.ts'
import type { Frame, Pin, Scene } from './finale.tsx'
import { mouthLength, mund, openEnd, opening, trichter, zwinge } from './rohr.ts'

const TAU = Math.PI * 2
const ease = (x: number) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x) }

/** Eine Tonfläche für die Zeichenfläche: Stoff (m, n, p), Ton und Umriss */
type Area = [stoff: string, ton: string, path: Path2D]
const areas = (svg: string): Area[] => [...svg.matchAll(/class="(\w)(\d)" d="([^"]*)"/g)].map((m) => [m[1], m[2], new Path2D(m[3])])
interface Picture { img: HTMLCanvasElement; x: number; y: number }
interface Tube { front: Area[]; brass: Picture; air: Picture; mouth: Area[] }

/**
 * Zeichnet den Notenflug der Trompete. Rohre und Farben werden einmal vorbereitet, jedes Bild schneidet nur noch
 * das passende Stück heraus. Gerades Stück und erste Ringhälfte sind ein Rohr, so entsteht nirgends eine Naht.
 */
export class HornFlight {
  private L: Scene
  private dpr: number
  private theme = document.documentElement.dataset.theme
  private color: Record<string, string> = {}
  private tubes: Tube[]
  /** Hier beginnen die Mundstücke */
  private left: number
  constructor(L: Scene, dpr: number) {
    this.L = L
    this.dpr = dpr
    this.left = L.W < 700 ? 16 : 32
    const css = getComputedStyle(document.documentElement)
    for (const s of 'mnp') for (let i = 0; i < 5; i++) this.color[s + i] = css.getPropertyValue(`--${s}${i}`).trim()
    this.color.ink = css.getPropertyValue('--ink').trim()
    this.tubes = L.pins.map((p) => {
      const o = { linie: 0.75 * p.k, klein: 0.5 }
      const y0 = p.pts[0][1]
      const turn = (a: number, b: number) => kreis(p.R, a, b).map(([u, v]): P2 => [p.x + u, p.y + v])
      const rest = areas(blech(turn(140, 360), p.W / 2, { ...o, offen: [true, true] }))
      return {
        front: areas(blech([[this.left + mouthLength(p.W), y0], ...(p.pts.slice(1, -1) as P2[]), ...turn(0, 200)], p.W / 2, { ...o, offen: [false, true] })),
        brass: this.picture(p, rest), air: this.picture(p, rest, 'p'), mouth: areas(mund(this.left, y0, p.W, p.k, false)),
      }
    })
  }
  /** Gilt das Vorbereitete noch, auch nach einem Wechsel zwischen Hell und Dunkel? */
  fits(L: Scene, dpr: number) { return this.L === L && this.dpr === dpr && this.theme === document.documentElement.dataset.theme }

  /** Tonflächen füllen; mit `stoff` wird aus Messing etwas anderes */
  private fill(g: CanvasRenderingContext2D, list: Area[], stoff?: string) {
    for (const [s, tone, path] of list) { g.fillStyle = this.color[(stoff && s === 'm' ? stoff : s) + tone]; g.fill(path) }
  }
  /** Zweite Ringhälfte als Bild, auf ganze Bildpunkte gelegt */
  private picture(p: Pin, list: Area[], stoff?: string): Picture {
    const r = p.R + p.W
    const img = document.createElement('canvas')
    const x = Math.floor((p.x - r) * this.dpr)
    const y = Math.floor((p.y - r) * this.dpr)
    img.width = img.height = Math.ceil(2 * r * this.dpr) + 1
    const g = img.getContext('2d')
    if (g) { g.setTransform(this.dpr, 0, 0, this.dpr, -x, -y); this.fill(g, list, stoff) }
    return { img, x, y }
  }
  /** Gerades Rohr und Ring bis zum Anteil `share` */
  private tube(g: CanvasRenderingContext2D, p: Pin, share: number, stoff?: 'p') {
    const t = this.tubes[p.i]
    const sector = (a: number, b: number) => { g.moveTo(p.x, p.y); g.arc(p.x, p.y, p.R * 1.4, a * TAU - TAU / 4, b * TAU - TAU / 4); g.closePath() }
    g.save()
    if (share < 0.5) { g.beginPath(); g.rect(0, 0, this.L.W, this.L.H); sector(share, 0.58); g.clip('evenodd') }
    this.fill(g, t.front, stoff)
    g.restore()
    if (share < 0.5) return
    const b = stoff ? t.air : t.brass
    g.save()
    g.beginPath()
    sector(0.42, share)
    g.clip()
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.drawImage(b.img, b.x, b.y)
    g.restore()
  }
  /** Etwas in den Einheiten des Abzeichens zeichnen */
  private badge(g: CanvasRenderingContext2D, p: Pin, f: () => void) { g.save(); g.translate(p.x, p.y); g.scale(p.k, p.k); f(); g.restore() }

  draw(g: CanvasRenderingContext2D, f: Frame, t: number) {
    const { L, color } = this
    g.clearRect(0, 0, L.W, L.H)
    L.lines.forEach((y, i) => { if (!L.slots.includes(i)) { g.lineWidth = 1.2; g.strokeStyle = color.ink; g.globalAlpha = 0.5; g.beginPath(); g.moveTo(this.left, y); g.lineTo(L.xb, y); g.stroke(); g.globalAlpha = 1 } })
    for (const p of L.pins) {
      const share = Math.min(1, f.rings[p.i])
      this.tube(g, p, share)
      this.fill(g, this.tubes[p.i].mouth)
      // Voll: Luft läuft vom Mundstück durch Rohr und Windung, dann geht der Trichter auf
      const landed = Math.max(0, ...L.notes.filter((q) => q.s === p.i).map((q) => q.land))
      const full = p.p1 >= 1
      const way = (full ? Math.max(0, Math.min(1, (t - landed - 0.15) / 0.7)) : 0) * (p.L + TAU * p.R)
      if (way > 0) {
        g.save()
        if (way < p.L) { g.beginPath(); g.rect(0, 0, p.pts[Math.max(1, p.len.findIndex((l) => l >= way))][0], L.H); g.clip() }
        this.tube(g, p, Math.max(0, (way - p.L) / (TAU * p.R)), 'p')
        g.restore()
      }
      if (share > 0 && share < 0.9995) this.badge(g, p, () => {
        this.fill(g, areas(zwinge(p.r, share * 360, p.w)))
        const [x, y] = openEnd(p.r, share * 360)
        g.translate(x, y)
        g.rotate(share * TAU)
        for (const [c, rx, ry] of opening(p.w)) { g.fillStyle = color[c]; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, TAU); g.fill() }
      })
      const bell = full ? ease((t - landed - 0.8) / 0.4) : 0
      if (bell > 0) this.badge(g, p, () => this.fill(g, areas(trichter(p.r, p.w, bell))))
    }
    g.lineWidth = 2
    g.strokeStyle = g.fillStyle = color.ink
    g.beginPath()
    g.moveTo(L.xb - 9, L.lines[0] - 6)
    g.lineTo(L.xb - 9, L.lines[4] + 6)
    g.stroke()
    g.fillRect(L.xb - 4, L.lines[0] - 6, 5, L.lines[4] - L.lines[0] + 12)
    const u = L.g / 2
    for (const q of f.notes) {
      // Aus dem Mundstück heraus, nicht davor
      if (q.x < this.left + 50) continue
      g.save()
      g.translate(q.x, q.y)
      g.rotate(q.r)
      g.scale(q.k, q.k)
      g.fillStyle = g.strokeStyle = q.hand === 'n' ? color.ink : color.p2
      g.beginPath()
      g.ellipse(0, 0, u * 1.24, u * 0.86, -0.38, 0, TAU)
      g.fill()
      if (q.stem > 0.02) { g.globalAlpha = q.stem; g.lineWidth = Math.max(1.8, u * 0.2); g.beginPath(); g.moveTo(u * 1.06, -u * 0.25); g.lineTo(u * 1.06, -u * 4.9); g.stroke() }
      g.restore()
    }
  }
}
