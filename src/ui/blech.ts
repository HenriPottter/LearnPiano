/**
 * Zeichnet Rohre und Drehteile aus poliertem Blech als hart abgesetzte Tonflächen, wie die große Trompete.
 * Jedes Teil ist eine Mittellinie mit Halbmessern. Für jeden Punkt der Haut wird berechnet, was sich dort
 * spiegelt (Licht von oben links), daraus entstehen fünf Töne. Die Farben stehen im Stylesheet:
 * m = Messing, n = Neusilber, p = Luft strömt hindurch.
 */
export type P2 = [number, number]
export interface Teil {
  ton?: 'm' | 'n' | 'p'
  /** Dicke der dunklen Kante */
  linie?: number
  /** Anfang und Ende ohne dunkle Kante */
  offen?: [boolean, boolean]
  /** Kleinste Tonfläche, die noch gezeichnet wird */
  klein?: number
}

const rad = (g: number) => (g * Math.PI) / 180

// ------------------------------------------------------------ Licht
/** Spiegelbild quer über ein Rohr, von der Mitte (0) bis zum Rand (1): auf der Lichtseite und im Schatten */
const LIT = [[0, 0.13, 0.27, 0.34, 0.46, 0.58, 0.66, 0.8, 0.9, 0.96, 1], [0.52, 0.55, 0.74, 0.97, 1, 0.95, 0.7, 0.54, 0.32, 0.26, 0.24]]
const SHADE = [[0, 0.16, 0.3, 0.37, 0.47, 0.55, 0.62, 0.72, 0.84, 0.92, 0.97, 1], [0.52, 0.45, 0.33, 0.1, 0.08, 0.16, 0.42, 0.54, 0.5, 0.33, 0.27, 0.24]]
const LX = Math.cos(rad(126))
const LY = -Math.sin(rad(126))
/** Ab diesen Helligkeiten beginnt jeweils der nächsthellere Ton */
const TONES = [0.2, 0.38, 0.64, 0.84]
const linear = ([x, y]: number[][], s: number) => {
  let i = 1
  while (i < x.length - 1 && s > x[i]) i++
  return y[i - 1] + (y[i] - y[i - 1]) * Math.max(0, Math.min(1, (s - x[i - 1]) / (x[i] - x[i - 1])))
}
/** Beide Kurven geglättet und als Tabelle, sonst enden die Lichtstreifen in den Bögen zackig */
const TABLE = [LIT, SHADE].map((k) => Array.from({ length: 201 }, (_, i) => {
  let sum = 0
  let all = 0
  for (let j = -14; j <= 14; j++) { const g = 1 + Math.cos((Math.PI * j) / 15); sum += g * linear(k, Math.min(1, Math.abs((i + j) / 200))); all += g }
  return sum / all
}))
const look = (t: number[], s: number) => { const i = Math.min(199, Math.floor(s * 200)); return t[i] + (t[i + 1] - t[i]) * (s * 200 - i) }
/** Helligkeit für die Flächennormale (nx, ny), Blick von vorn */
function brightness(nx: number, ny: number) {
  const s = Math.min(1, Math.hypot(nx, ny))
  const c = s < 1e-6 ? 0 : (nx * LX + ny * LY) / s
  let w = Math.max(0, Math.min(1, ((1 + c) / 2 - 0.2) / 0.6))
  w = w * w * (3 - 2 * w)
  return w * look(TABLE[0], s) + (1 - w) * look(TABLE[1], s)
}

// ------------------------------------------------------------ Linienzüge
/** Punkte weglassen, die weniger als `eps` neben der Linie liegen */
function thin(p: P2[], eps: number): P2[] {
  if (p.length < 3) return p
  const [ax, ay] = p[0]
  const [bx, by] = p[p.length - 1]
  const l = Math.hypot(bx - ax, by - ay)
  let k = 0
  let most = -1
  for (let i = 1; i < p.length - 1; i++) {
    const d = l < 1e-9 ? Math.hypot(p[i][0] - ax, p[i][1] - ay) : Math.abs((bx - ax) * (p[i][1] - ay) - (by - ay) * (p[i][0] - ax)) / l
    if (d > most) { most = d; k = i }
  }
  return most < eps ? [p[0], p[p.length - 1]] : [...thin(p.slice(0, k + 1), eps).slice(0, -1), ...thin(p.slice(k), eps)]
}
/** Geschlossener Linienzug in Zehnteln, in kurzen Schritten geschrieben */
function closed(p: P2[]) {
  const q = thin(p, 0.06).map(([x, y]) => [Math.round(x * 10), Math.round(y * 10)])
  const z = (v: number) => String(v / 10).replace(/^(-?)0\./, '$1.')
  let d = `M${z(q[0][0])} ${z(q[0][1])}l`
  let first = true
  for (let i = 1; i < q.length; i++) {
    const dx = q[i][0] - q[i - 1][0]
    const dy = q[i][1] - q[i - 1][1]
    if (!dx && !dy) continue
    const a = z(dx)
    const b = z(dy)
    d += (first || a[0] === '-' ? '' : ' ') + a + (b[0] === '-' ? '' : ' ') + b
    first = false
  }
  return d + 'z'
}

/** Punkt auf dem Kreis, 0° = oben, im Uhrzeigersinn */
export const auf = (r: number, g: number): P2 => [r * Math.sin(rad(g)), -r * Math.cos(rad(g))]
/** Kreisbogen von a bis b Grad */
export const kreis = (r: number, a: number, b: number, step = 1.5): P2[] => {
  const n = Math.max(2, Math.ceil(Math.abs(b - a) / step))
  return Array.from({ length: n + 1 }, (_, i) => auf(r, a + ((b - a) * i) / n))
}
/** Schmale halbe Ellipse: der Rand eines Trichters von der Seite */
export const rand = (x: number, y: number, ry: number, rx: number): P2[] => Array.from({ length: 41 }, (_, i) => { const a = -Math.PI / 2 + (Math.PI * i) / 40; return [x + rx * Math.cos(a) * 0.35, y + ry * Math.sin(a)] })
/** Mittellinie aus Strecken, deren Ecken mit dem dritten Wert als Halbmesser rund werden */
export function linie(p: [number, number, number?][]): P2[] {
  const out: P2[] = [[p[0][0], p[0][1]]]
  const unit = ([x, y]: P2): P2 => { const l = Math.hypot(x, y) || 1; return [x / l, y / l] }
  const straight = (to: P2) => {
    const a = out[out.length - 1]
    const l = Math.hypot(to[0] - a[0], to[1] - a[1])
    const n = Math.max(1, Math.round(l / 4.8))
    if (l > 1e-6) for (let k = 1; k <= n; k++) out.push([a[0] + ((to[0] - a[0]) * k) / n, a[1] + ((to[1] - a[1]) * k) / n])
  }
  for (let i = 1; i < p.length; i++) {
    const [x, y, r = 0] = p[i]
    if (!r || i === p.length - 1) { straight([x, y]); continue }
    const u = unit([p[i - 1][0] - x, p[i - 1][1] - y])
    const v = unit([p[i + 1][0] - x, p[i + 1][1] - y])
    const w = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1])))
    const t = r / Math.tan(w / 2)
    const h = unit([u[0] + v[0], u[1] + v[1]])
    const c: P2 = [x + (h[0] * r) / Math.sin(w / 2), y + (h[1] * r) / Math.sin(w / 2)]
    straight([x + u[0] * t, y + u[1] * t])
    const a0 = Math.atan2(y + u[1] * t - c[1], x + u[0] * t - c[0])
    let a1 = Math.atan2(y + v[1] * t - c[1], x + v[0] * t - c[0])
    if (a1 - a0 > Math.PI) a1 -= 2 * Math.PI
    if (a0 - a1 > Math.PI) a1 += 2 * Math.PI
    const n = Math.max(4, Math.ceil((Math.abs(a1 - a0) * r) / 0.48))
    for (let k = 1; k <= n; k++) { const a = a0 + ((a1 - a0) * k) / n; out.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]) }
  }
  return out
}
/** Bézierzug als Punktfolge: Anfang, dann je drei Punkte */
export function kurve(z: number[]): P2[] {
  const out: P2[] = [[z[0], z[1]]]
  for (let i = 2; i < z.length; i += 6) {
    const [x0, y0] = out[out.length - 1]
    const [a, b, c, e, x, y] = z.slice(i, i + 6)
    for (let k = 1; k <= 18; k++) { const t = k / 18; const u = 1 - t; out.push([u ** 3 * x0 + 3 * u * u * t * a + 3 * u * t * t * c + t ** 3 * x, u ** 3 * y0 + 3 * u * u * t * b + 3 * u * t * t * e + t ** 3 * y]) }
  }
  return out
}

// ------------------------------------------------------------ Blech
/** So viele Punkte liegen quer über dem Rohr */
const ACROSS = 40
interface Cut { x: number; y: number; r: number; /** Richtung des Rohrs und quer dazu */ t: P2; n: P2; /** Wie schnell es weiter wird */ dr: number }
/** Rohr oder Drehteil entlang der Mittellinie `mid` mit einem Halbmesser oder einem je Punkt */
export function blech(mid: P2[], radius: number | number[], { ton = 'm', linie: edge = 0.8, offen = [false, false], klein = 1.4 }: Teil = {}): string {
  const n = mid.length
  const r = (i: number) => (typeof radius === 'number' ? radius : radius[i])
  const len = [0]
  for (let i = 1; i < n; i++) len.push(len[i - 1] + Math.hypot(mid[i][0] - mid[i - 1][0], mid[i][1] - mid[i - 1][1]))
  const cuts = mid.map(([x, y], i): Cut => {
    const a = Math.max(0, i - 1)
    const b = Math.min(n - 1, i + 1)
    const dx = mid[b][0] - mid[a][0]
    const dy = mid[b][1] - mid[a][1]
    const l = Math.hypot(dx, dy) || 1
    return { x, y, r: r(i), t: [dx / l, dy / l], n: [dy / l, -dx / l], dr: (r(b) - r(a)) / (len[b] - len[a] || 1) }
  })
  /** Punkt auf der Haut: s = 1 links, −1 rechts der Laufrichtung */
  const skin = (c: Cut, s: number): P2 => [c.x + c.n[0] * s * c.r, c.y + c.n[1] * s * c.r]
  let out = `<path class="${ton}0" d="${closed([...cuts.map((c) => skin(c, 1)), ...cuts.map((c) => skin(c, -1)).reverse()])}"/>`

  // Die Innenfläche hält überall eine Linienbreite Abstand zur Kante
  const from = offen[0] ? 0 : edge
  const to = len[n - 1] - (offen[1] ? 0 : edge)
  if (to <= from) return out
  const between = (l: number): Cut => {
    let i = 1
    while (i < n - 1 && len[i] < l) i++
    const t = (l - len[i - 1]) / (len[i] - len[i - 1] || 1)
    const a = cuts[i - 1]
    const b = cuts[i]
    return { ...(t < 0.5 ? a : b), x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, r: a.r + (b.r - a.r) * t }
  }
  const rows = [between(from), ...cuts.filter((_, i) => len[i] > from + 1e-3 && len[i] < to - 1e-3), between(to)]
  const light = rows.map((c) => Array.from({ length: ACROSS + 1 }, (_, j) => {
    const s = 1 - (2 * j) / ACROSS
    const k = 1 / Math.sqrt(1 + c.dr * c.dr)
    return brightness((s * c.n[0] - c.dr * c.t[0]) * k, (s * c.n[1] - c.dr * c.t[1]) * k)
  }))
  TONES.forEach((min, tone) => {
    // Je Querschnitt die hellen Abschnitte, dann Nachbarn zu Bändern verbinden
    const spans = light.map((e, i) => {
      const lim = Math.max(0, 1 - edge / rows[i].r)
      const res: P2[] = []
      let a = -1
      for (let j = 0; j <= ACROSS; j++) {
        const on = e[j] >= min
        if (on && a < 0) a = j ? j - 1 + (min - e[j - 1]) / (e[j] - e[j - 1]) : 0
        if (a < 0 || (on && j < ACROSS)) continue
        const b = on ? j : j - 1 + (e[j - 1] - min) / (e[j - 1] - e[j])
        const s0 = Math.min(lim, 1 - (2 * a) / ACROSS)
        const s1 = Math.max(-lim, 1 - (2 * b) / ACROSS)
        if (s0 > s1) res.push([s0, s1])
        a = -1
      }
      return res
    })
    interface Band { at: number; iv: P2[] }
    let open: Band[] = []
    const bands: Band[] = []
    spans.forEach((row, i) => {
      const next: Band[] = []
      for (const [s0, s1] of row) {
        const b = open.find((x) => !next.includes(x) && x.iv[x.iv.length - 1][0] > s1 && x.iv[x.iv.length - 1][1] < s0)
        if (b) { b.iv.push([s0, s1]); next.push(b) } else next.push({ at: i, iv: [[s0, s1]] })
      }
      bands.push(...open.filter((b) => !next.includes(b)))
      open = next
    })
    bands.push(...open)
    let d = ''
    for (const { at, iv } of bands) {
      if (iv.length < 2) continue
      const mean = ([a, b]: P2) => (a + b) / 2
      const end = at + iv.length - 1
      const p = [...iv.map((x, k) => skin(rows[at + k], x[0])), ...iv.map((x, k) => skin(rows[at + k], x[1])).reverse()]
      // Bänder laufen spitz aus, wo sie nicht am Rohrende aufhören
      if (at > 0) p.unshift(skin(rows[at - 1], mean(iv[0])))
      if (end < rows.length - 1) p.splice(iv.length + (at > 0 ? 1 : 0), 0, skin(rows[end + 1], mean(iv[iv.length - 1])))
      const area = p.reduce((a, [x, y], k) => { const [x2, y2] = p[(k + 1) % p.length]; return a + x * y2 - x2 * y }, 0)
      if (Math.abs(area) / 2 > klein) d += closed(p)
    }
    if (d) out += `<path class="${ton}${tone + 1}" d="${d}"/>`
  })
  return out
}

/** Drehteil ab `a` in Richtung `w` (Grad, 0 = rechts, 90 = unten) mit dem Profil [Lage, Halbmesser], glatt verbunden */
export function dreh(a: P2, w: number, profil: [number, number][], { k = 1, fein = 0.4, ...o }: Teil & { /** Maßstab */ k?: number; fein?: number } = {}): string {
  const t0 = profil[0][0]
  const t1 = profil[profil.length - 1][0]
  const n = profil.length === 2 ? 1 : Math.max(6, Math.round((t1 - t0) / fein))
  const at = Array.from({ length: n + 1 }, (_, i) => t0 + ((t1 - t0) * i) / n)
  const f = smooth(profil)
  return blech(at.map((t): P2 => [a[0] + Math.cos(rad(w)) * t * k, a[1] + Math.sin(rad(w)) * t * k]), at.map((t) => f(t) * k), o)
}
/** Kurve durch die Punkte, die zwischen ihnen nie überschwingt */
function smooth(p: [number, number][]) {
  const h = p.slice(1).map(([x], i) => x - p[i][0])
  const d = p.slice(1).map(([, y], i) => (y - p[i][1]) / h[i])
  const m = p.map((_, i) => {
    if (i === 0) return d[0]
    if (i === p.length - 1) return d[i - 1]
    if (d[i - 1] * d[i] <= 0) return 0
    const a = 2 * h[i] + h[i - 1]
    const b = h[i] + 2 * h[i - 1]
    return (a + b) / (a / d[i - 1] + b / d[i])
  })
  return (t: number) => {
    let i = 1
    while (i < p.length - 1 && t > p[i][0]) i++
    const [x0, y0] = p[i - 1]
    const w = h[i - 1]
    const s = Math.max(0, Math.min(1, (t - x0) / w))
    return (2 * s ** 3 - 3 * s ** 2 + 1) * y0 + (s ** 3 - 2 * s ** 2 + s) * w * m[i - 1] + (3 * s ** 2 - 2 * s ** 3) * p[i][1] + (s ** 3 - s ** 2) * w * m[i]
  }
}
