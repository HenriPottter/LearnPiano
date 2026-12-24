import { isBlack, midiName } from '../music/pitch.ts'
import { useStore } from '../state/store.ts'
import { playNote } from '../audio/engine.ts'

export interface KeyMark { cls: string; label?: string }

/** Auf ganze Oktavräume erweitern, mindestens `min` Halbtöne */
export function keyRange(lo: number, hi: number, min = 24): [number, number] {
  let a = lo
  let b = hi
  const startOk = (m: number) => m % 12 === 0 || m % 12 === 5
  const endOk = (m: number) => m % 12 === 11 || m % 12 === 4
  while (!startOk(a)) a--
  while (!endOk(b)) b++
  let side = 0
  while (b - a + 1 < min) {
    if (side++ % 2 && a > 24) { a--; while (!startOk(a)) a-- } else { b++; while (!endOk(b)) b++ }
  }
  return [Math.max(21, a), Math.min(108, b)]
}

export function Keys({ from, to, marks, onTap, sound = true, cNames = true, tall }: {
  from: number; to: number; marks?: Map<number, KeyMark>; onTap?: (m: number) => void; sound?: boolean; cNames?: boolean; tall?: boolean
}) {
  const sys = useStore((s) => s.settings.names)
  const whites: number[] = []
  for (let m = from; m <= to; m++) if (!isBlack(m)) whites.push(m)
  const w = 100 / whites.length
  const tap = (m: number) => (e: PointerEvent) => {
    e.preventDefault()
    if (sound) playNote(m, 0, 0.7, 0.65)
    onTap?.(m)
  }
  const key = (m: number, black: boolean, style?: Record<string, string>) => {
    const k = marks?.get(m)
    const cls = `key ${black ? 'black' : 'white'}${k ? ' ' + k.cls : ''}`
    const inner = <>{k?.label && <b>{k.label}</b>}{!k?.label && cNames && m % 12 === 0 && <small>{midiName(m, sys)}{Math.floor(m / 12) - 1}</small>}</>
    return onTap || sound
      ? <button type="button" key={m} class={cls} style={style} data-midi={m} aria-label={`${midiName(m, sys)} ${Math.floor(m / 12) - 1}`} onPointerDown={tap(m)} onKeyDown={(e) => { if (e.key === 'Enter') { if (sound) playNote(m, 0, 0.7, 0.65); onTap?.(m) } }}>{inner}</button>
      : <span key={m} class={cls} style={style} data-midi={m}>{inner}</span>
  }
  const blacks: number[] = []
  for (let m = from; m <= to; m++) if (isBlack(m) && m > from && m < to) blacks.push(m)
  // Ein Tipp gilt schon beim Berühren. Ohne dies träfe das Loslassen, was inzwischen dort liegt, etwa das Ergebnis.
  const lift = (e: TouchEvent) => { if (e.cancelable) e.preventDefault() }
  return (
    <div class={`keys${tall ? ' tall' : ''}`} onTouchEnd={lift}>
      <div class="whites">{whites.map((m) => key(m, false))}</div>
      {blacks.map((m) => {
        const i = whites.filter((x) => x < m).length
        return key(m, true, { left: `${i * w - w * 0.3}%`, width: `${w * 0.6}%` })
      })}
    </div>
  )
}
