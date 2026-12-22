import { useEffect, useRef, useState } from 'preact/hooks'
import { loadSamples, playNote } from '../audio/engine.ts'

/** Das Bildprinzip der App: Die Länge einer Saite ist Zeit, ihre Dicke zeigt, wie gründlich etwas geübt ist,
    und sie schwingt, wenn es gerade dran ist.
    w: 0 unberührt, 1 blanker Stahl, 2 mit Kupfer umsponnen, 3 doppelt umsponnen */
export type Weight = 0 | 1 | 2 | 3

export function Saite({ w = 1, live, up, style, title }: { w?: Weight; live?: boolean; up?: boolean; style?: Record<string, string | number>; title?: string }) {
  return (
    <span class={`saite w${w}${live ? ' live' : ''}${up ? ' up' : ''}`} style={style} title={title} aria-hidden="true">
      {live && <Bauch up={up} />}
    </span>
  )
}

/** Hüllkurve einer schwingenden Saite. Steht still, damit nichts flackert. */
function Bauch({ up }: { up?: boolean }) {
  return up
    ? <svg viewBox="0 0 20 100" preserveAspectRatio="none"><path d="M10 0Q-10 50 10 100Q30 50 10 0" /></svg>
    : <svg viewBox="0 0 100 20" preserveAspectRatio="none"><path d="M0 10Q50-10 100 10Q50 30 0 10" /></svg>
}

/** Saite über die volle Breite, die so weit ausschlägt, wie das Mikrofon hört (Pegel in dB) */
export function Lauschsaite({ on, level }: { on: boolean; level: number }) {
  const a = on ? Math.max(0.04, Math.min(1, (level + 66) / 46)) : 0
  return <div class={`lausch${on ? ' on' : ''}`} aria-hidden="true"><svg viewBox="0 0 100 20" preserveAspectRatio="none" style={{ transform: `scaleY(${a})` }}><path d="M0 10Q50-10 100 10Q50 30 0 10" /></svg><i /></div>
}

interface Line { m: number; x1: number; y1: number; x2: number; y2: number; bass: boolean; w: number }
// Kreuzsaitig bezogen: Die Basssaiten laufen schräg über die Diskantsaiten
const BED: Line[] = [
  ...Array.from({ length: 17 }, (_, i) => ({ m: [60, 62, 64, 67, 69][i % 5] + 12 * Math.floor(i / 5), x1: 150 + i * 47, y1: -20, x2: 60 + i * 50, y2: 1020 - i * 24, bass: false, w: 3.4 - i * 0.1 })),
  ...Array.from({ length: 8 }, (_, i) => ({ m: [36, 38, 40, 43, 45, 48, 50, 52][i], x1: -40 + i * 46, y1: -30, x2: 560 + i * 58, y2: 1030, bass: true, w: 17 - i * 1.1 })),
]

/** Spielbarer Saitenbezug für den Begrüßungsbildschirm: darüberstreichen lässt ihn klingen */
export function Bezug() {
  const [live, setLive] = useState<Record<number, number>>({})
  const last = useRef(-1)
  useEffect(() => { void loadSamples() }, [])
  const hit = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' && !e.buttons && e.type === 'pointermove') return
    const i = Number(document.elementFromPoint(e.clientX, e.clientY)?.getAttribute('data-i') ?? -1)
    if (i === last.current) return
    last.current = i
    if (i < 0) return
    playNote(BED[i].m, 0, 1.4, 0.55)
    setLive((l) => ({ ...l, [i]: (l[i] ?? 0) + 1 }))
    setTimeout(() => setLive((l) => ({ ...l, [i]: l[i] - 1 })), 700)
  }
  return (
    <svg class="bezug" viewBox="0 0 1000 1000" preserveAspectRatio="xMinYMid slice" aria-hidden="true" onPointerDown={(e) => { last.current = -1; hit(e) }} onPointerMove={hit}>
      {BED.map((s, i) => {
        const on = live[i] > 0
        const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1)
        const nx = (-(s.y2 - s.y1) / len) * 46
        const ny = ((s.x2 - s.x1) / len) * 46
        const mx = (s.x1 + s.x2) / 2
        const my = (s.y1 + s.y2) / 2
        const d = `M${s.x1} ${s.y1}L${s.x2} ${s.y2}`
        return (
          <g class={`${s.bass ? 'bass' : 'steel'}${on ? ' on' : ''}`}>
            {on
              ? <path class="bauch" d={`M${s.x1} ${s.y1}Q${mx + nx} ${my + ny} ${s.x2} ${s.y2}Q${mx - nx} ${my - ny} ${s.x1} ${s.y1}`} />
              : <><path class="kern" d={d} stroke-width={s.w} />{s.bass && <path class="wickel" d={d} stroke-width={s.w} />}</>}
            {!s.bass && <circle class="stift" cx={s.x2} cy={s.y2} r="6" />}
            <path class="griff" d={d} data-i={i} />
          </g>
        )
      })}
    </svg>
  )
}
