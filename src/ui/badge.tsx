import { useMemo } from 'preact/hooks'
import { skillDef, type SkillId } from '../content/skills.ts'
import { useHorn } from '../state/store.ts'
import { hornBadge, hornMini } from './rohr.ts'
import type { Weight } from './saite.tsx'

/**
 * Abzeichen: der Blick auf einen Stimmwirbel. Der Fortschritt ist die Saite, die sich um ihn legt,
 * jede bestandene Stufe bleibt als Windung liegen. An der Trompete zeichnet rohr.ts dieselben Angaben als Horn.
 * Koordinaten: Mitte (0,0), Wirbelkopf r = 59, das ganze Abzeichen passt in ±104.
 */
export interface Pal { bg: string; ink: string; muted: string; line: string; steel: string; steelHi: string; cu: string; cuD: string; belly: string; pin: string; pinTop: string; ps: string; pc: string; pcD: string; pb: string }
/** Farben aus dem Stylesheet, damit Hell und Dunkel von selbst stimmen */
const VARS: Pal = {
  bg: 'var(--bg)', ink: 'var(--ink)', muted: 'var(--muted)', line: 'var(--line)', steel: 'var(--steel)', steelHi: 'var(--steel-hi)', cu: 'var(--cu)', cuD: 'var(--cu-d)', belly: 'var(--belly)',
  pin: 'var(--pin)', pinTop: 'var(--pin-top)', ps: 'var(--ps)', pc: 'var(--pc)', pcD: 'var(--pc-d)', pb: 'var(--pb)',
}
/** Dieselben Farben ausgerechnet, für die Zeichenfläche des Notenflugs */
export function palette(el: Element): Pal {
  const css = getComputedStyle(el)
  return Object.fromEntries(Object.entries(VARS).map(([k, v]) => [k, css.getPropertyValue(v.slice(4, -1)).trim()])) as unknown as Pal
}

const n = (v: number) => Math.round(v * 100) / 100
const rad = (deg: number) => (deg * Math.PI) / 180
/** Punkt auf dem Kreis, 0° = oben, im Uhrzeigersinn */
const at = (r: number, deg: number) => [n(r * Math.sin(rad(deg))), n(-r * Math.cos(rad(deg)))]
export const FACE = 59
const W = [4, 4.4, 5, 5.6, 6.4]
const GAP = 1.1
/** Mittelradius und Dicke der liegenden Windung k (0 = erste Stufe) */
function coil(k: number) {
  let r = FACE + 1.4
  for (let i = 0; i < k; i++) r += W[i] + GAP
  return { r: r + W[k] / 2, w: W[k] }
}
/** Der Kreis in Arbeit liegt lose, mit Abstand zu den festen Windungen */
export function ring(level: number) {
  const k = Math.min(level, 5)
  const w = [5.4, 5.6, 6, 6.4, 6.8, 6.8][k]
  const inner = k === 0 ? FACE : coil(k - 1).r + coil(k - 1).w / 2
  return { r: inner + 3.6 + w / 2, w }
}
/** Die ersten beiden Windungen sind blanker Stahl, dann Kupfer, die fünfte doppelt umsponnen */
export const isCopper = (k: number) => k >= 2
export const isDouble = (k: number) => k >= 4
/** Dieselbe Reihenfolge für die Saiten in Listen */
export const heft = (level: number): Weight => (level <= 0 ? 0 : level <= 2 ? 1 : level <= 4 ? 2 : 3)

/** Schwingende Windung: Bäuche rund um den Wirbel, an den Knoten spitz */
export function bellyRing(r: number, amp: number, count: number) {
  const step = 360 / count
  const inner = step / 6
  const side = (sgn: number) => {
    const q = (8 * (r + sgn * amp) - 2 * r * Math.cos(rad(step / 2))) / (6 * Math.cos(rad(inner)))
    let d = `M${at(r, 0).join(' ')}`
    for (let i = 0; i < count; i++) { const m = (i + 0.5) * step; d += `C${at(q, m - inner).join(' ')} ${at(q, m + inner).join(' ')} ${at(r, (i + 1) * step).join(' ')}` }
    return d + 'Z'
  }
  return side(1) + side(-1)
}
/** Bauch einer geraden Saite */
const lens = (x1: number, y1: number, x2: number, y2: number, a: number) => {
  const l = Math.hypot(x2 - x1, y2 - y1)
  const nx = (-(y2 - y1) / l) * a * 2
  const ny = ((x2 - x1) / l) * a * 2
  const mx = (x1 + x2) / 2
  const my = (y1 + y2) / 2
  return `M${n(x1)} ${n(y1)}Q${n(mx + nx)} ${n(my + ny)} ${n(x2)} ${n(y2)}Q${n(mx - nx)} ${n(my - ny)} ${n(x1)} ${n(y1)}Z`
}

/** Zeichen auf dem Wirbelkopf, nur aus Saiten. m = Strichfaktor für kleine Größen */
function emblem(id: SkillId, c: Pick<Pal, 'ps' | 'pc' | 'pcD' | 'pb' | 'pinTop'>, m = 1, fine = true): string {
  const s = (d: string, w = 2.6) => `<path d="${d}" fill="none" stroke="${c.ps}" stroke-width="${n(w * m)}"/>`
  const cu = (d: string, w = 6, dash = [1.9, 1]) => `<path d="${d}" fill="none" stroke="${fine ? c.pcD : c.pc}" stroke-width="${n(w * m)}"/>` + (fine ? `<path d="${d}" fill="none" stroke="${c.pc}" stroke-width="${n(w * m)}" stroke-dasharray="${dash.join(' ')}"/>` : '')
  const b = (d: string, w = 2.4) => `<path d="${d}" fill="${c.pb}" stroke="${c.ps}" stroke-width="${n(w * m)}" stroke-linejoin="round"/>`
  const bc = (d: string, w = 2.4) => `<path d="${d}" fill="${c.pc}" stroke="${c.pc}" stroke-width="${n(w * m)}" stroke-linejoin="round"/>`
  const head = (x: number, y: number, rx: number, ry: number, col = c.pc) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(-22 ${x} ${y})" fill="${col}"/>`
  const hals = (x: number, y0: number, y1: number) => `<path d="M${x} ${y0}V${y1}" fill="none" stroke="${c.pc}" stroke-width="${n(3.6 * m)}"/>`
  switch (id) {
    case 'noten': return [-30, -15, 0, 15, 30].map((y) => s(`M-60 ${y}H60`, 2.2)).join('') + hals(12.6, 3, -42) + head(0, 7.5, 14, 9.6)
    case 'blatt': return b(lens(-50, 5, 50, 5, 28), 3) + s('M-60 5H-50M50 5H60', 3) + hals(20, 3, -44) + head(6, 8, 15.5, 11)
    case 'rhythmus': return bc(lens(-46, -26, 46, -26, 8.5)) + [-46, 0].map((x) => b(lens(x, 0, x + 46, 0, 8))).join('') + [-46, -23, 0, 23].map((x) => b(lens(x, 26, x + 23, 26, 6.5))).join('')
    case 'gehoer': return cu('M-24 -10C-24 -30 -10 -42 6 -42C26 -42 38 -27 38 -9C38 13 18 15 14 30C11 41 -8 46 -15 33', 6.4) + s('M-6 -8C-6 -19 0 -25 8 -25C17 -25 22 -18 22 -10C22 2 6 4 4 16', 3)
    case 'technik': return [[-56, 50], [-27, 74], [-4, 84], [18, 78], [42, 62]].map(([a, l]) => { const x = n(l * Math.sin(rad(a))), y = n(44 - l * Math.cos(rad(a))); return s(`M0 44L${x} ${y}`, 2.8) + `<circle cx="${x}" cy="${y}" r="7.4" fill="${c.pc}"/>` }).join('')
    case 'tonleitern': return Array.from({ length: 8 }, (_, i) => { const d = `M${-42 + i * 12} -60V${n(36 - i * 8)}`; return i < 3 ? cu(d, 6.4 - i * 0.7) : s(d, 3.4 - (i - 3) * 0.25) }).join('')
    case 'haende': return [-32, 0, 32].map((x) => s(`M${x + 30} -64L${x - 30} 64`, 3.6)).join('') + [-17, 17].map((x) => `<path d="M${x - 34} -64L${x + 34} 64" fill="none" stroke="${c.pinTop}" stroke-width="${n(14.5 * m)}"/>` + cu(`M${x - 34} -64L${x + 34} 64`, 9.5, [2.3, 1.1])).join('')
    case 'akkorde': return [-24, 0, 24].map((y) => s(`M-60 ${y}H60`, 2.2)).join('') + hals(12.6, 20, -50) + [-24, 0, 24].map((y, i) => head(-2, y, 16, 10.8, i === 2 ? c.pc : c.ps)).join('')
    case 'begleiten': return [-31, -13, 5].map((y) => s(`M-60 ${y}H60`, 1.8)).join('') + cu('M-60 31H60', 7, [2.2, 1]) + head(-29, 31, 14.5, 10) + [3, 33].map((x) => [-31, -13, 5].map((y) => head(x, y, 10, 6.9, c.ps)).join('')).join('')
    case 'impro': return [25, 40].map((y) => s(`M-60 ${y}H60`, 2.4)).join('') + cu('M-60 10H-36C-6 10 31 2 27 -23C24 -43 -11 -42 -11 -20', 6.4) + `<path d="M-10 -12C-4 2 18 9 40 10" fill="none" stroke="${c.pinTop}" stroke-width="${n(10.5 * m)}"/>` + cu('M-11 -20.4C-11 4 24 10 60 10', 6.4)
    case 'ausdruck': return s('M-60 0H60', 2) + Array.from({ length: 6 }, (_, i) => `<path d="${lens(-54 + i * 18, 0, -36 + i * 18, 0, [3, 6, 10.5, 17, 25, 34][i])}" fill="${i > 3 ? c.pc : c.ps}"/>`).join('')
    case 'repertoire': return s('M-26 26V-28M-14 26V-38M-2 26V-28M10 26V-8M22 26V2', 2.4) + cu('M-38 27H38', 4.4) + cu('M-38 41V-24C-38 -42 -26 -49 -14 -48C4 -46 4 -28 10 -17C17 -4 38 -8 38 14V41Z', 5.4)
    // Kompetenzen der Trompete gibt es am Klavier nicht
    default: return ''
  }
}

const full = (r: number) => `M0 ${n(-r)}A${n(r)} ${n(r)} 0 0 1 0 ${n(r)}A${n(r)} ${n(r)} 0 0 1 0 ${n(-r)}`
function wire(d: string, w: number, copper: boolean, c: Pal, dbl = false) {
  return copper
    ? `<path d="${d}" fill="none" stroke="${c.cuD}" stroke-width="${n(w)}"/><path d="${d}" fill="none" stroke="${c.cu}" stroke-width="${n(w)}" stroke-dasharray="${dbl ? '3 1.1' : '1.9 .9'}"/>`
    : `<path d="${d}" fill="none" stroke="${c.steel}" stroke-width="${n(w)}"/><path d="${d}" fill="none" stroke="${c.steelHi}" stroke-width="${n(w * 0.2)}"/>`
}
const LOCKED = { ps: VARS.muted, pc: VARS.muted, pcD: VARS.muted, pb: 'none', pinTop: VARS.bg }

export interface BadgeProps {
  id: SkillId
  /** Bestandene Stufen */
  level: number
  /** Kreis 0..1 */
  p: number
  /** Länge der Saite, die von links kommt */
  tail?: number
  locked?: boolean
  /** Erkennungszeichen für den Ausschnitt, je Vorkommen verschieden */
  uid: string
}
/** Das große Abzeichen als SVG-Text im Koordinatenraum ±104 */
export function badgeSvg({ id, level, p, tail = 0, locked = false, uid }: BadgeProps): string {
  const c = VARS
  const clip = `<clipPath id="k-${uid}"><circle r="${FACE - 0.5}"/></clipPath>`
  if (locked) return `${clip}<circle r="${FACE}" fill="none" stroke="${c.muted}" stroke-width="1.6"/><g clip-path="url(#k-${uid})" opacity=".62">${emblem(id, LOCKED, 0.7, false)}</g>`
  let out = clip
  for (let k = 0; k < Math.min(level, 5); k++) out += wire(full(coil(k).r), coil(k).w, isCopper(k), c, isDouble(k))
  const { r, w } = ring(level)
  const cu = isCopper(level)
  const dbl = isDouble(level)
  if (p >= 1) {
    // Kreis voll: Die Saite schwingt
    const R = r + 1.6
    const edge = `fill="${c.belly}" stroke="${cu ? c.cu : c.steel}" stroke-width="1.7"`
    if (tail) out += `<path d="${lens(-tail, -R, 0, -R, Math.min(13, 5 + tail / 40))}" ${edge}/>`
    out += `<path d="${bellyRing(R, 7.4, 6)}" fill-rule="evenodd" ${edge} stroke-linejoin="round"/>` + wire(full(R), w * 0.8, cu, c, dbl)
  } else {
    out += `<circle r="${n(r)}" fill="none" stroke="${c.line}" stroke-width="1.4"/>`
    if (p > 0 || tail) {
      const end = p * 360
      const [ex, ey] = at(r, end)
      const [hx, hy] = at(r - w / 2 - 3.6, end + 7)
      const [qx, qy] = at(r, end + 5)
      out += wire(`M${tail ? `${n(-tail)} ${n(-r)}H0` : `0 ${n(-r)}`}` + (p > 0 ? `A${n(r)} ${n(r)} 0 ${end > 180 ? 1 : 0} 1 ${ex} ${ey}Q${qx} ${qy} ${hx} ${hy}` : ''), w, cu, c, dbl)
    }
  }
  out += `<circle r="${FACE}" fill="${c.pin}"/><circle r="${FACE - 2.2}" fill="none" stroke="${c.pinTop}" stroke-width="1.2"/><g clip-path="url(#k-${uid})">${emblem(id, { ...c, pinTop: c.pin })}</g>`
  if (level > 5) out += `<text class="b-no" x="103" y="103" text-anchor="end">${level}</text>`
  return out
}

/** Kleine Fassung bis etwa 60 px: gleiche Zeichen, kräftigere Saiten, Kreis breiter. Passt in ±36 */
function miniSvg({ id, level, p, locked, uid }: BadgeProps): string {
  const c = VARS
  const F = 22
  const k = n((F / FACE) * 1000) / 1000
  if (locked) return `<clipPath id="m-${uid}"><circle r="${F}"/></clipPath><circle r="${F}" fill="none" stroke="${c.muted}" stroke-width="1.2"/><g clip-path="url(#m-${uid})"><g transform="scale(${k})" opacity=".62">${emblem(id, LOCKED, 1.2, false)}</g></g>`
  const st = Math.min(level, 2) * 1.15
  const cp = Math.max(0, Math.min(level, 5) - 2) * 1.25
  let out = `<clipPath id="m-${uid}"><circle r="${F - 0.2}"/></clipPath>`
  if (st) out += `<circle r="${n(F + 0.7 + st / 2)}" fill="none" stroke="${c.steel}" stroke-width="${n(st)}"/>`
  if (cp) out += `<circle r="${n(F + 1.2 + st + cp / 2)}" fill="none" stroke="${c.cu}" stroke-width="${n(cp)}"/>`
  const R = 32
  const w = 4.4
  const col = isCopper(level) ? c.cu : c.steel
  const [ex, ey] = at(R, p * 360)
  out += `<circle r="${R}" fill="none" stroke="${c.line}" stroke-width="1"/>`
  if (p >= 1) out += `<path d="${bellyRing(R, 3.4, 6)}" fill-rule="evenodd" fill="${c.belly}" stroke="${col}" stroke-width="1"/><circle r="${R}" fill="none" stroke="${col}" stroke-width="${w - 1}"/>`
  else if (p > 0) out += `<path d="M0 ${-R}A${R} ${R} 0 ${p > 0.5 ? 1 : 0} 1 ${ex} ${ey}" fill="none" stroke="${col}" stroke-width="${w}"/>`
  return out + `<circle r="${F}" fill="${c.pin}"/><g clip-path="url(#m-${uid})"><g transform="scale(${k})">${emblem(id, { ...c, pinTop: c.pin }, 1.55, false)}</g></g>`
}

let uids = 0
const useUid = () => useMemo(() => `b${++uids}`, [])
const label = (o: Pick<BadgeProps, 'id' | 'level' | 'p' | 'locked'>, horn: boolean) => `${skillDef(o.id).name}, ${o.locked ? (horn ? 'kommt später' : 'noch nicht offen') : `Stufe ${o.level}, ${o.p >= 1 ? 'Kreis voll' : `Kreis ${Math.floor(o.p * 100)} Prozent`}`}`

type Shown = Omit<BadgeProps, 'uid'> & { size: number; hide?: boolean }
/** Großes Abzeichen in Pixeln, in der Bildsprache des gewählten Instruments */
export function Badge({ size, hide, ...o }: Shown) {
  const uid = useUid()
  const horn = useHorn()
  const svg = useMemo(() => (horn ? hornBadge : badgeSvg)({ ...o, uid }), [horn, o.id, o.level, o.p, o.tail, o.locked])
  return <svg class="badge-svg" width={size} height={size} viewBox="-104 -104 208 208" role={hide ? undefined : 'img'} aria-hidden={hide ? 'true' : undefined} aria-label={hide ? undefined : label(o, horn)} dangerouslySetInnerHTML={{ __html: svg }} />
}
/** Kleines Abzeichen für Listen und Pläne. An der Trompete hängt es am Rohr: `tail` ist dessen Länge, `stand` der Platz in einer laufenden Lektion. */
export function Mini({ size, hide = true, stand, ...o }: Shown & { stand?: 'past' | 'now' | 'next' }) {
  const uid = useUid()
  const horn = useHorn()
  const svg = useMemo(() => (horn ? hornMini({ ...o, uid, stand }) : miniSvg({ ...o, uid })), [horn, o.id, o.level, o.p, o.tail, o.locked, stand])
  return <svg class="badge-svg mini" width={size} height={size} viewBox="-36 -36 72 72" role={hide ? undefined : 'img'} aria-hidden={hide ? 'true' : undefined} aria-label={hide ? undefined : label(o, horn)} dangerouslySetInnerHTML={{ __html: svg }} />
}
