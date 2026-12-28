import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { midiName } from '../music/pitch.ts'
import { gripOf, toggle, withGrip, type Grip } from '../music/trumpet.ts'
import { useStore } from '../state/store.ts'
import VENTIL from './ventil.svg?raw'

/** Die große Zeichnung wird erst geladen, wenn sie gebraucht wird: Wer nur Klavier übt, braucht sie nie */
let bild = ''
const holen = () => import('./trompete.svg?raw').then((m) => { bild = m.default })

/**
 * Eine B-Trompete von rechts, an der Stelle, wo am Klavier die Tasten sind. Gedrückte Ventile gehen nach unten
 * und werden blau, mit dem Rohrbogen, durch den die Luft dann zusätzlich läuft.
 * `how` färbt den Griff als Antwort. Das darf nur nach einem Antippen geschehen: Welche Ventile auf der echten
 * Trompete gedrückt sind, hört das Mikrofon nicht. Ohne `grip` ruht sie nur, ohne etwas über einen Griff zu sagen.
 */
export function Ventile({ grip, how, onGrip }: { grip?: Grip; how?: 'ok' | 'no'; onGrip?: (g: Grip) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [svg, setSvg] = useState(bild)
  useEffect(() => { if (!svg) void holen().then(() => setSvg(bild)) }, [])
  useLayoutEffect(() => { for (const v of ['1', '2', '3']) ref.current!.querySelectorAll(`.v${v}`).forEach((g) => g.classList.toggle('ab', !!grip?.includes(v))) }, [grip, svg])
  return (
    <div class={`tromp${how ? ` ${how}` : ''}`} role={onGrip ? 'group' : 'img'} aria-label={onGrip ? 'Ventile' : grip === undefined ? 'Trompete' : `Griff: ${withGrip(grip)}`}>
      <div><div>
        <div ref={ref} dangerouslySetInnerHTML={{ __html: svg }} />
        {onGrip && ([1, 2, 3] as const).map((v) => (
          <button type="button" aria-label={`Ventil ${v}`} aria-pressed={!!grip?.includes(String(v))}
            onPointerDown={(e) => { e.preventDefault(); onGrip(toggle(grip ?? '', v)) }} onClick={(e) => { if (!e.detail) onGrip(toggle(grip ?? '', v)) }} />
        ))}
      </div></div>
    </div>
  )
}

const TEIL = VENTIL.replace(/^<svg[^>]*>|<\/svg>\s*$/g, '')
/** Drei kleine Ventile neben einem Tonnamen */
export const Griff = ({ grip }: { grip: Grip }) => (
  <svg class="griff" viewBox="-730 -890 1460 800" role="img" aria-label={withGrip(grip)}>{['1', '2', '3'].map((v, i) => <g class={grip.includes(v) ? 'ab' : ''} transform={`translate(${(i - 1) * 480} 0)`} dangerouslySetInnerHTML={{ __html: TEIL }} />)}</svg>
)
/** Griffe zu notierten Tönen nebeneinander */
export function Griffe({ notes }: { notes: number[] }) {
  const sys = useStore((s) => s.settings.names)
  return <ul class="starts">{notes.map((n) => <li><Griff grip={gripOf(n)!} /><span><b>{midiName(n, sys)}</b><small>{withGrip(gripOf(n)!)}</small></span></li>)}</ul>
}
