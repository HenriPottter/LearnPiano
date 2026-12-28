import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { loadSamples, playNote } from '../audio/engine.ts'
import { useHorn, type Instrument } from '../state/store.ts'

/** Das Bildprinzip der App: Die Länge einer Saite ist Zeit oder Menge, ihre Dicke zeigt, wie gründlich
    etwas geübt ist, und sie schwingt, wenn es gerade dran ist.
    w: 0 unberührt, 1 blanker Stahl, 2 mit Kupfer umsponnen, 3 doppelt umsponnen
    An der Trompete macht das Stylesheet (.horn) daraus Rohre: eng, mittel, weit, und statt der Schwingung strömt Luft. */
export type Weight = 0 | 1 | 2 | 3

export function Saite({ w = 1, live, up, style, title, als }: { w?: Weight; live?: boolean; up?: boolean; style?: Record<string, string | number>; title?: string; /** Aussehen dieses Instruments, gleich welches gewählt ist (nur für w = 2) */ als?: Instrument }) {
  return (
    <span class={`saite w${w}${live ? ' live' : ''}${up ? ' up' : ''}${als ? ` als-${als}` : ''}`} style={style} title={title} aria-hidden="true">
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

/** Saite über die volle Breite, die so weit ausschlägt, wie das Mikrofon hört (Pegel in dB). An der Trompete füllt sich ein Rohr. */
export function Lauschsaite({ on, level }: { on: boolean; level: number }) {
  const horn = useHorn()
  const a = on ? Math.max(0.04, Math.min(1, (level + 66) / 46)) : 0
  if (horn) return <div class="lausch" aria-hidden="true"><i />{on && <Saite live style={{ width: `${a * 100}%` }} />}</div>
  return <div class={`lausch${on ? ' on' : ''}`} aria-hidden="true"><svg viewBox="0 0 100 20" preserveAspectRatio="none" style={{ transform: `scaleY(${a})` }}><path d="M0 10Q50-10 100 10Q50 30 0 10" /></svg><i /></div>
}

/** Lange Saite zum Anzupfen. Jede neue Zahl in `hit` lässt sie einmal ausschlagen und in `secs` ausklingen, durchs Rohr strömt so lange Luft. */
export function Zupf({ hit, secs = 2.4, w = 2 }: { hit: number; secs?: number; w?: 1 | 2 }) {
  const horn = useHorn()
  return (
    <span class={`zupf w${w}`} aria-hidden="true">
      <Saite w={w} />
      {hit > 0 && horn && <Saite key={hit} live style={{ '--d': `${secs}s` }} />}
      {hit > 0 && !horn && <svg key={hit} viewBox="0 0 100 20" preserveAspectRatio="none" style={{ '--d': `${secs}s` }}><path d="M0 10Q50-10 100 10Q50 30 0 10" /></svg>}
    </span>
  )
}

/** Antwort zum Antippen. Nach der Wahl schwingt die richtige, eine falsche ist durchgestrichen. */
export function Antwort({ children, how, disabled, onClick }: { children: ComponentChildren; how?: 'right' | 'wrong' | 'dim' | ''; disabled?: boolean; onClick: () => void }) {
  return <button type="button" class={`answer${how ? ` ${how}` : ''}`} disabled={disabled} onClick={onClick}><span>{children}</span><Saite w={how === 'dim' || how === 'wrong' ? 0 : 1} live={how === 'right'} /></button>
}

/** Eine Reihe in einer Liste: Text auf seiner Saite. Länge und Dicke tragen die Aussage. */
export function Zeile({ title, sub, right, w = 0, live, len, onClick, cur, disabled, label }: {
  title: ComponentChildren; sub?: ComponentChildren; right?: ComponentChildren; w?: Weight; live?: boolean; /** Saitenlänge in Prozent */ len?: number; onClick?: () => void; cur?: boolean; disabled?: boolean; label?: string
}) {
  const inner = <><span class="row-t"><b>{title}</b>{sub && <small>{sub}</small>}</span>{right && <span class="row-r">{right}</span>}<Saite w={w} live={live} style={len === undefined ? undefined : { width: `${Math.max(2, Math.min(100, len))}%` }} /></>
  return onClick
    ? <button type="button" class={`zeile${cur ? ' cur' : ''}`} disabled={disabled} aria-label={label} onClick={onClick}>{inner}</button>
    : <div class={`zeile${cur ? ' cur' : ''}`}>{inner}</div>
}

/** Über jeder Taste ihre Saite: Bass umsponnen und lang, Diskant blank und kurz. Klingende schwingen. */
export function Harfe({ from, to, on }: { from: number; to: number; on: Set<number> }) {
  const black = (m: number) => [1, 3, 6, 8, 10].includes(m % 12)
  let i = 0
  const n = Array.from({ length: to - from + 1 }, (_, k) => from + k).filter((m) => !black(m)).length
  const step = 1000 / n
  return (
    <svg class="harfe" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
      {Array.from({ length: to - from + 1 }, (_, k) => {
        const m = from + k
        const x = black(m) ? i * step : (i++ + 0.5) * step
        const y = 4 + 52 * (k / (to - from)) ** 1.4
        const bass = m < 52
        const amp = step * (bass ? 0.75 : 0.6)
        const my = (y + 100) / 2
        return on.has(m)
          ? <path key={m} class={`on${bass ? ' bass' : ''}`} d={`M${x} ${y}Q${x - amp} ${my} ${x} 100Q${x + amp} ${my} ${x} ${y}`} />
          : <line key={m} class={bass ? 'bass' : ''} x1={x} x2={x} y1={y} y2="100" stroke-width={bass ? 5.4 - (m - from) * 0.12 : Math.max(1, 2.6 - (m - 52) * 0.035)} />
      })}
    </svg>
  )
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
