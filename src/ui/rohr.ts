import type { SkillId } from '../content/skills.ts'
import { auf, blech, dreh, kreis, kurve, linie, rand, type P2, type Teil } from './blech.ts'

/**
 * Abzeichen der Trompete: ein Horn, das mit dem Üben länger wird. Links das Mundstück, dann das gerade Rohr,
 * das sich um einen Ventilknopf legt. Ist der Kreis voll, strömt Luft hindurch und der Trichter geht auf.
 * Jede bestandene Stufe bleibt als Windung liegen. Dieselben Koordinaten wie am Klavier: Mitte (0,0), Platz ±104.
 */
export interface HornBadge {
  id: SkillId
  /** Bestandene Stufen */
  level: number
  /** Kreis 0..1 */
  p: number
  /** Länge des Rohrs, das von links kommt */
  tail?: number
  /** Blass: noch keine Inhalte */
  locked?: boolean
  uid: string
}

const n = (v: number) => Math.round(v * 100) / 100
/** Zeichen, Knopf und feste Windungen ändern sich nie: einmal rechnen, dann merken */
const kept = new Map<string, string>()
const keep = (key: string, f: () => string) => { let s = kept.get(key); if (s === undefined) kept.set(key, (s = f())); return s }

export const FACE = 56
const WIDE = [5.8, 6.2, 6.6, 7, 7.4]
/** Mittelradius und Weite der liegenden Windung k (0 = erste Stufe) */
function coil(k: number) {
  let r = FACE - 0.3
  for (let i = 0; i < k; i++) r += WIDE[i] - 0.5
  return { r: r + WIDE[k] / 2, w: WIDE[k] }
}
/** Die Windung in Arbeit liegt lose, mit Abstand zu den festen */
export function ring(level: number) {
  const k = Math.min(level, 5)
  const w = 8
  return { r: (k ? coil(k - 1).r + WIDE[k - 1] / 2 : FACE) + 3 + w / 2, w }
}

/** Zwinge: kurzes dickeres Rohrstück quer über einer Windung */
export const zwinge = (r: number, g: number, w: number) => { const h = (2.5 / r) * (180 / Math.PI); return blech(kreis(r, g - h, g + h, 1), w / 2 + 1.1, { linie: 0.7 }) }
/** Offenes Rohrende: Man sieht schräg hinein. Je Ring Ton und Halbmesser längs und quer zum Rohr */
export const opening = (w: number): [string, number, number][] => [['m0', 2.5, w / 2 + 1.1], ['m3', 1.8, w / 2 + 0.3], ['m0', 1.2, w / 2 - 0.7]]
/** Wo das offene Ende einer Windung liegt */
export const openEnd = (r: number, g: number) => auf(r, g + (3 / r) * 57.3)
function muendung(r: number, g: number, w: number) {
  const [x, y] = openEnd(r, g)
  return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(g)})">${opening(w).map(([c, rx, ry]) => `<ellipse class="${c}" rx="${rx}" ry="${n(ry)}"/>`).join('')}</g>`
}

/** Mundstück liegend: Kranz links bei x, Schaft nach rechts; k = Einheiten je Millimeter */
function mouthpiece(x: number, y: number, k: number, to: number, line: number) {
  const part = (profil: [number, number][]) => dreh([x, y], 0, profil, { ton: 'n', k, linie: line })
  return part([[27.2, 5.4], [40, 5.4], [to, 5.05]]) + part([[27.4, 5.5], [33.8, 5.5]]) + part([[9.4, 11.2], [12.6, 11], [16.1, 10.2], [19.6, 8.8], [22.6, 7.2], [25, 6], [27.4, 5.4]])
    + [[27.2, 29.8], [33.8, 36.7], [36.9, 39.8]].map(([a, b]) => part([[a, 6.4], [b, 6.4]])).join('') + part([[0, 12], [0.8, 13.2], [2.4, 13.85], [4, 13.95], [7, 13.8], [8.6, 13.2], [9.6, 12.2]])
}
/** Mundstück mit der Hülse, in der es steckt, passend zu einem Rohr der Weite w; k = Bildpunkte je Einheit */
export function mund(x: number, y: number, w: number, k = 1, rings = true) {
  const mm = w / 2 / 5.5
  const tube = (a: number, b: number, r: number, line: number) => blech([[x + a * mm, y], [x + b * mm, y]], r * mm, { ton: 'n', linie: line * k })
  return mouthpiece(x, y, mm, 64, 0.7 * k) + tube(60, 106, 6.7, 0.7) + (rings ? [61, 105].map((d) => tube(d - 1.4, d + 1.4, 7.7, 0.6)).join('') : '')
}
/** So weit reicht das Mundstück ins Bild, bis das Rohr beginnt */
export const mouthLength = (w: number) => (w / 11) * 84

/** Ventilknopf von oben: Rand aus Neusilber, hohl geschliffene Einlage aus Perlmutt */
function button(uid: string) {
  const r = FACE - 6
  return `<circle class="n0" r="${FACE}"/>` + keep('rand', () => blech(kreis(FACE - 3.1, 45, 405), 3.1, { ton: 'n', offen: [true, true] }))
    + `<circle class="perlmutt" r="${r}"/><g clip-path="url(#k-${uid})"><path class="pm1" d="M-56 6C-34 -10 -26 14 -4 0C16 -13 30 -34 56 -30V-6C36 -8 28 14 6 22C-16 30 -30 22 -56 34Z"/><path class="pm2" d="M-56 -34C-36 -42 -20 -26 -2 -36C12 -44 18 -52 30 -56H58V-42C40 -40 28 -26 10 -20C-12 -12 -30 -26 -56 -12Z"/><path class="pm3" d="M-46 44C-26 34 -10 46 10 36C28 27 36 10 56 8V30C40 32 30 46 12 54H-40Z"/><path class="pms" fill-rule="evenodd" d="M${-r - 2} ${-r - 2}H${r + 2}V${r + 2}H${-r - 2}ZM${n(-r + 2.6)} 3.4a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z"/></g>`
}

// ------------------------------------------------------------ Zeichen
/** Zeichen auf dem Knopf, nur aus Teilen einer Trompete. `line` ist die Dicke der Kanten, kleine Größen brauchen dickere. */
export const emblem = (id: SkillId, line = 0.9) => keep(`${id}/${line}`, () => {
  const t = (ton: Teil['ton'] = 'm', l = line): Teil => ({ ton, linie: l })
  const pearl = (x: number, y: number, w: number, h: number) => `<path class="perlmutt rand" d="M${n(x - w)} ${n(y)}c${n(w * 0.08)} ${n(-h * 0.75)} ${n(w * 0.47)} ${n(-h)} ${n(w)} ${n(-h)}s${n(w * 0.92)} ${n(h * 0.25)} ${n(w)} ${n(h)}z"/>`
  switch (id) {
    case 't-ton': return mouthpiece(-40, 0, 2.05, 48, line)
    // Drei Ventile, zwei davon gedrückt
    case 't-griffe': return [-25, 0, 25].map((x, i) => {
      const down = i < 2
      const y = down ? -15 : -30
      const brass = t(down ? 'p' : 'm')
      const silver = t(down ? 'p' : 'n')
      return blech([[x, y], [x, 4]], 2.9, silver) + dreh([x, y], 90, [[-4.4, 8.6], [-1, 8.6]], silver) + pearl(x, y - 4, 7.7, 3.2)
        + blech([[x, 11], [x, 60]], 9.7, brass) + dreh([x, 4], 90, [[-8.4, 9.8], [-5.2, 10.6]], silver) + blech([[x, -1.4], [x, 7]], 11.3, silver) + blech([[x, 7], [x, 13]], 10.5, brass)
    }).join('')
    // Ein Bindebogen über drei Tönen
    case 't-zunge': {
      const arc = Array.from({ length: 61 }, (_, i): P2 => { const u = i / 30 - 1; return [44 * u, 2 - 27 * (1 - u * u) ** 0.8] })
      return blech(arc, arc.map((_, i) => 1 + 5.8 * Math.sin((Math.PI * i) / 60) ** 0.8), t()) + [-25, 0, 25].map((x) => ball(x, 22, 8.6, line)).join('')
    }
    case 't-tonleitern': return blech(linie([[-60, 32], [-23, 32, 8], [-23, 0, 8], [15, 0, 8], [15, -32, 8], [60, -32]]), 6.2, t())
    case 't-ausdruck': return dreh([-60, 0], 0, [[0, 5.6], [30, 6.6], [50, 8.6], [66, 12.4], [78, 18], [86, 25], [91, 32], [93.5, 38]], t()) + blech(rand(33.5, 0, 38, 5), 1.7, t('m', 0.6))
    case 't-repertoire': return trumpet(t, pearl)
    // Ein Schlag, zwei Schläge, vier Schläge
    case 'rhythmus': return [[-26, 1], [0, 2], [26, 4]].map(([y, k]) => {
      const all = y ? 82 : 92
      const w = (all - 4.4 * (k - 1)) / k
      return Array.from({ length: k }, (_, i) => blech([[-all / 2 + i * (w + 4.4), y], [-all / 2 + i * (w + 4.4) + w, y]], 7.4, t())).join('')
    }).join('')
    case 'gehoer': return blech(kurve([-21, 2, -27, -6, -28, -18, -22, -28, -16, -38, -6, -42, 5, -42, 24, -42, 34, -28, 32, -12, 30, 4, 19, 11, 16, 23, 13, 36, 4, 42, -5, 39, -12, 37, -15, 30, -13, 23]), 5.6, t())
      + blech(kurve([-9, -17, -5, -26, 4, -28, 11, -24, 19, -19, 18, -8, 11, -3, 5, 1, -4, 0, -7, 8]), 3.4, t())
    default: return ''
  }
})
function ball(x: number, y: number, r: number, line: number) {
  const c = (tone: number, dx: number, dy: number, rr: number) => `<circle class="m${tone}" cx="${n(x + dx * r)}" cy="${n(y + dy * r)}" r="${n(rr)}"/>`
  return c(0, 0, 0, r) + c(1, 0, 0, r - line) + c(2, -0.07, -0.09, (r - line) * 0.88) + c(3, -0.2, -0.27, r * 0.5) + c(4, -0.24, -0.32, r * 0.34)
}
/** Die ganze Trompete, gedrungen: Trichter, drei Ventile, Mundrohr mit Stimmzug */
function trumpet(t: (ton?: Teil['ton'], line?: number) => Teil, pearl: (x: number, y: number, w: number, h: number) => string) {
  const valve = (x: number) => blech([[x, -31], [x, -14]], 1.6, t('n', 0.5)) + pearl(x, -33.4, 4.4, 2) + blech([[x, -33.6], [x, -31]], 4.7, t('n', 0.6)) + blech([[x, -21], [x, 26]], 5, t('m', 0.7)) + blech([[x, -22], [x, -17.5]], 5.7, t('n', 0.7))
  return dreh([-20, -9], 0, [[0, 3.7], [26, 4.4], [39, 5.8], [48, 8.4], [54, 11.8], [58, 15.8], [60.6, 20.4]], t()) + blech(rand(39.8, -9, 20.8, 4), 1, t('m', 0.5))
    + blech(linie([[-18, -9], [-31, -9, 11.5], [-31, 15, 11.5], [-10, 15]]), 3.7, t()) + [-11.5, 0, 11.5].map(valve).join('') + blech(linie([[-38, 3], [39, 3, 7], [39, 17.4, 7], [16.6, 17.4]]), 3.7, t())
    + blech([[-40.5, 3], [-31, 3]], 4.4, t('n')) + dreh([-48, 3], 0, [[0, 6], [0.8, 7], [2.6, 7], [3.4, 5.6], [5, 5], [8, 3.4]], { ...t('n', 0.6), fein: 0.3 })
}

// ------------------------------------------------------------ Großes Abzeichen
/** Rohrende, das über den Anfang hinweg nach rechts aus der Windung läuft und sich zum Trichter öffnet (0..1) */
export function trichter(r: number, w: number, open = 1) {
  const x1 = r * 0.96 * open
  const mid: P2[] = [...kreis(r, 320, 360), ...Array.from({ length: 40 }, (_, i): P2 => [(x1 * (i + 1)) / 40, -r])]
  return blech(mid, mid.map(([x]) => { const u = Math.max(0, x / x1); return w / 2 + 1.4 * u + 13 * open * u ** 7 }), { ton: 'p', offen: [true, false] })
    + (open < 1 ? '' : blech(rand(x1 - 0.6, -r, w / 2 + 14.6, 5), 1.3, { ton: 'p', linie: 0.5 }))
}
/** Das große Abzeichen als SVG-Text im Koordinatenraum ±104 */
export function hornBadge({ id, level, p, tail = 0, locked = false, uid }: HornBadge): string {
  const clip = `<clipPath id="k-${uid}"><circle r="${FACE - 6}"/></clipPath>`
  const sign = `clip-path="url(#k-${uid})"`
  if (locked) return `${clip}<circle r="${FACE}" fill="none" stroke="var(--muted)" stroke-width="1.6"/><g ${sign}><g class="blass">${emblem(id)}</g></g>`
  const { r, w } = ring(level)
  let out = clip + (p < 1 ? `<circle r="${n(r)}" fill="none" stroke="var(--line)" stroke-width="1.4"/>` : '')
  for (let k = 0; k < Math.min(level, 5); k++) out += keep(`windung${k}`, () => { const c = coil(k); return blech(kreis(c.r, 45, 405), c.w / 2, { linie: 0.7, offen: [true, true] }) + zwinge(c.r, 225, c.w) })
  out += button(uid) + `<g ${sign}>${emblem(id)}</g>`
  if (level > 5) out += `<text class="b-no" x="103" y="103" text-anchor="end">${level}</text>`
  if (!(p > 0 || tail)) return out
  const lead: P2[] = tail ? [[mouthLength(w) * 0.6 - tail, -r], [-1, -r]] : []
  if (p >= 1) out += blech([...lead, ...kreis(r, 0, 325)], w / 2, { ton: 'p' }) + trichter(r, w)
  else {
    const g = Math.min(p * 360, 344)
    out += blech([...lead, ...(p > 0 ? kreis(r, 0, g) : [])], w / 2)
    if (p > 0) out += zwinge(r, g, w) + muendung(r, g, w)
  }
  return tail ? out + mund(-tail, -r, w) : out
}

// ------------------------------------------------------------ Kleine Fassung bis etwa 60 px, passt in ±36
/** Halbmesser und Weite: bei 42 px genau 18,5 und 4 px, damit die Kanten auf ganze Bildpunkte fallen */
const MR = 222 / 7
const MW = 48 / 7
/** Weite am Anfang des geraden Rohrs, je nachdem, wie gründlich geübt ist. Von dort läuft es als Kegel auf die Windung zu. */
const START = [MW, MW, MW, 96 / 7, 96 / 7, 150 / 7]
/** `stand`: Abschnitt einer laufenden Lektion. Fertige sind Rohr, der laufende führt Luft, die nächsten sind noch eine Haarlinie. */
export function hornMini({ id, level, p, tail = 0, locked = false, uid, stand }: HornBadge & { stand?: 'past' | 'now' | 'next' }): string {
  const F = 22.5
  const clip = `<clipPath id="m-${uid}"><circle r="${F - 1.6}"/></clipPath>`
  const sign = (line: number, cls = '') => `<g clip-path="url(#m-${uid})"><g${cls} transform="scale(${n((F - 1.6) / 50)})">${emblem(id, line)}</g></g>`
  if (locked) return `${clip}<circle r="${F - 0.6}" fill="none" stroke="var(--muted)" stroke-width="1.2"/>${sign(2.4, ' class="blass"')}`
  const lv = Math.min(level, 5)
  const full = p >= 1
  const thread = tail > 0 && (stand === 'next' || (!stand && p <= 0 && !lv))
  // Noch nicht geübt: eine einzige Haarlinie, gerade und dann rundherum
  let out = clip + (full && !thread ? '' : `<path d="${thread ? `M${n(-tail)} ${n(-MR)}H0` : ''}M0 ${n(-MR)}${full ? '' : `a${n(MR)} ${n(MR)} 0 1 1 -.01 0`}" fill="none" stroke="var(--line)" stroke-width="1.7"/>`)
  // Bestandene Stufen als schmale Ringe direkt am Knopf
  const b = Math.min(1.9, 5.4 / Math.max(1, lv))
  for (let i = lv; i > 0; i--) out += `<circle r="${n(F + b * i)}" fill="var(--m0)"/><circle r="${n(F + b * i - 0.55)}" fill="var(--m${i % 2 ? 2 : 3})"/>`
  out += `<circle r="${F}" fill="var(--n0)"/><circle r="${F - 0.7}" fill="var(--n2)"/><circle class="perlmutt" r="${F - 1.6}"/>${sign(2.2)}`
  const o: Teil = { ton: full || stand === 'now' ? 'p' : 'm', linie: 0.95, klein: 0.5 }
  const g = Math.min(p * 360, 352)
  // Gerades Stück und Windung sind ein einziges Rohr
  const mid: P2[] = []
  const wide: number[] = []
  if (tail && !thread) for (let i = 0; i <= 12; i++) { mid.push([-tail * (1 - i / 12), -MR]); wide.push((START[lv] + ((MW - START[lv]) * i) / 12) / 2) }
  // Fast rund: Das Ende verschwindet hinter dem Anfang
  if (g > 300 && !full) out += blech(kreis(MR, 296, g, 3), MW / 2, { ...o, offen: [true, false] })
  const round = g > 0 ? kreis(MR, 0, Math.min(g, 300), 3).slice(mid.length ? 1 : 0) : []
  if (mid.length + round.length > 1) out += blech([...mid, ...round], [...wide, ...round.map(() => MW / 2)], { ...o, offen: [false, g > 300] })
  // Voll: Das Ende läuft über den Anfang hinweg in den Trichter
  return full ? out + keep('trichter', () => {
    const end: P2[] = [...kreis(MR, 296, 360, 3), ...Array.from({ length: 24 }, (_, i): P2 => [(27 * (i + 1)) / 24, -MR])]
    return blech(end, end.map(([x], i) => { const u = i > 21 ? x / 27 : 0; return MW / 2 + 0.4 * u + 6.2 * u ** 4 }), { ...o, ton: 'p', offen: [true, false] })
  }) : out
}
