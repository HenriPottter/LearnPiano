import { defOf, scoreOf, type Step } from '../content/index.ts'
import { secondsPerTick, type PieceDef, type Score } from '../music/score.ts'

export type HandSel = 'R' | 'L' | 'both'
/** Hat das Stück für beide Hände etwas zu tun? */
export const twoHands = (s: Score) => (['R', 'L'] as const).every((h) => s.hands.includes(h) && s.events.some((e) => e.hand === h))
/** Trompete: Gibt es zur Melodie eine Klavierbegleitung? */
export const hasPiano = (s: Score) => s.events.some((e) => !s.hands.includes(e.hand))
/** Die Töne, die zu spielen sind, ohne die Begleitung */
export const ownNotes = (s: Score) => s.events.filter((e) => s.hands.includes(e.hand))

type Bars = [number, number]
/** Ab dieser Spieldauer üben die Hände einzeln nur einen Abschnitt, sonst sprengt ein langes Stück die Lektion */
const LONG = 45
const PART = 32
const parts = new Map<string, Bars[]>()
/** Ein langes Stück in Abschnitte von höchstens gut einer halben Minute teilen, in denen beide Hände spielen */
export function handParts(piece: PieceDef | string, bars?: Bars): Bars[] {
  const key = `${defOf(piece).id}|${bars?.join('-') ?? ''}`
  const known = parts.get(key)
  if (known) return known
  const s = scoreOf(piece, bars)
  const sec = secondsPerTick(s.def)
  const [from, last] = bars ?? [0, s.bars.length - 1]
  const out: Bars[] = []
  if (s.length * sec > LONG) {
    // Ein Auftakt gehört zum ersten Abschnitt
    const first = s.bars.length > 1 && s.bars[0].len < s.bars[1].len ? 1 : 0
    const bar = s.bars[first].len * sec
    const n = Math.max(2, [8, 4, 2].find((k) => k * bar <= PART) ?? 2)
    for (let b = from; b <= last;) {
      let end = b + n - 1 + (b === from ? first : 0)
      // Ein kurzer Rest hängt sich an den letzten Abschnitt an
      if (last - end < n / 2) end = last
      out.push([b, Math.min(end, last)])
      b = end + 1
    }
  }
  const good = out.length > 1 && out.every((x) => twoHands(scoreOf(piece, x))) ? out : []
  parts.set(key, good)
  return good
}
/** Abschnitt für die einzelnen Hände; `turn` sorgt dafür, dass mit der Zeit jeder drankommt */
export const handPart = (piece: PieceDef | string, bars: Bars | undefined, turn: number): Score | undefined => {
  const all = handParts(piece, bars)
  return all.length ? scoreOf(piece, all[turn % all.length]) : undefined
}

/**
 * Stationen eines Spielschritts: Vor jedem zweihändigen Stück kommt erst jede Hand einzeln dran,
 * außer sie hat dieselben Takte in dieser Folge schon gespielt. Übungen und Zeilen vom Blatt bleiben, wie sie sind.
 */
export function handPath(steps: Step[], i: number): HandSel[] {
  const s = steps[i]
  if (s.t !== 'play') return []
  if (typeof s.piece !== 'string' || (s.hands && s.hands !== 'both') || !twoHands(scoreOf(s.piece, s.bars))) return [s.hands ?? 'both']
  const before = steps.slice(0, i).filter((x) => x.t === 'play' && x.piece === s.piece && (!x.bars || (!!s.bars && x.bars[0] <= s.bars[0] && x.bars[1] >= s.bars[1])))
  const known = (h: HandSel) => before.some((x) => x.t === 'play' && (x.hands === h || !x.hands || x.hands === 'both'))
  return [...(['R', 'L'] as const).filter((h) => !known(h)), 'both']
}
