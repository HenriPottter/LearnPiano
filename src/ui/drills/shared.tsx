import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { onFrame } from '../../audio/mic.ts'
import { touch } from '../../state/timer.ts'
import { Foot, Icon, useMic } from '../kit.tsx'
import { Saite } from '../saite.tsx'

export interface DrillProps<C> {
  cfg: C
  onDone: (score: number) => void
  doneLabel?: string
  /** Prüfung: ohne Hilfen und Wiederholung */
  exam?: boolean
}

/** Ergebnis einer Übung: Die Saite ist so lang wie der Anteil, der saß, und schwingt ab 80 % */
export function Finished({ title, text, score, onAgain, onDone, label, extra }: { title: string; text: string; score: number; onAgain?: () => void; onDone: () => void; label?: string; /** Weiterer Knopf davor */ extra?: ComponentChildren }) {
  return (
    <div class="finished" role="status">
      <h2>{title}</h2>
      <Saite w={score >= 80 ? 2 : 1} live={score >= 80} style={{ width: `${Math.max(3, score)}%` }} />
      <p>{text}</p>
      <Foot>{extra}{onAgain && <button type="button" class="btn" onClick={onAgain}><Icon n="redo" s={20} />Noch einmal</button>}<button type="button" class="btn primary" onClick={onDone}>{label ?? 'Weiter'}<Icon n="next" s={20} /></button></Foot>
    </div>
  )
}

/** Startschranke vor Übungen auf Zeit */
export function Gate({ title, text, children }: { title: string; text: string; children: ComponentChildren }) {
  const [on, setOn] = useState(false)
  useMic()
  if (on) return <>{children}</>
  return <div class="finished"><h2>{title}</h2><p>{text}</p><Foot><button type="button" class="btn primary big" onClick={() => setOn(true)}><Icon n="play" s={24} fill />Los</button></Foot></div>
}

/** Bedenkzeit: Die Saite wird so kurz wie die Zeit, die noch bleibt */
export const Frist = ({ secs, k }: { secs: number; k: string | number }) => <div class="frist" key={k} style={{ '--d': `${secs}s` }}><Saite w={1} /></div>

/** Töne vom Mikrofon; falsche nur melden, wenn sie deutlich sind */
export function useOnsets(enabled: boolean, f: (midi: number, strength: number, time: number) => void) {
  const mic = useMic(enabled)
  const cb = useRef(f)
  cb.current = f
  const [level, setLevel] = useState(-90)
  useEffect(() => {
    if (mic !== 'on') return
    let k = 0
    return onFrame((fr) => {
      if (k++ % 4 === 0) setLevel(fr.level)
      for (const o of fr.onsets) { touch(); cb.current(o.midi, o.strength, o.time) }
    })
  }, [mic])
  return { mic, level }
}
