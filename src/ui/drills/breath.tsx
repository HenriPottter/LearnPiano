import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { audioCtx, chime, click, unlock } from '../../audio/engine.ts'
import type { Step } from '../../content/index.ts'
import { touch } from '../../state/timer.ts'
import { Bar, Foot, Icon, plural, useFreshAudio, useWakeLock } from '../kit.tsx'
import { Rate, SELF } from '../practice.tsx'
import { Saite } from '../saite.tsx'
import { Frist } from './shared.tsx'

/** Ein Teil des Durchgangs. Die Luft geht von `from` nach `to` (0..1), ohne Angabe ist nichts zu tun. */
export interface Phase { word: string; beats: number; from?: number; to?: number }
/** Schläge zum Bereitmachen */
const LEAD: Phase = { word: 'Gleich geht es los', beats: 2 }

/** Führt durch einen Ablauf im Takt: Das Wort sagt, was dran ist, die Zahl zählt herunter, das Rohr zeigt die Luft */
export function Guide({ phases, rounds, tempo, hint, children, end }: {
  phases: Phase[]; rounds: number; tempo: number; hint: string; children?: ComponentChildren
  /** Was nach dem letzten Durchgang erscheint; `again` beginnt von vorn */
  end: (again: () => void) => ComponentChildren
}) {
  const [run, setRun] = useState(0)
  const [at, setAt] = useState<{ phase: Phase; left: number; round: number } | null>(null)
  const [over, setOver] = useState(false)
  const air = useRef<HTMLDivElement>(null)
  useWakeLock()
  useEffect(() => {
    if (!run) return
    const c = audioCtx()
    const spb = 60 / tempo
    const t0 = c.currentTime + 0.15
    const plan = [LEAD, ...Array.from({ length: rounds }, () => phases).flat()]
    const starts = plan.map((_, i) => plan.slice(0, i).reduce((a, p) => a + p.beats, 0))
    const total = plan.reduce((a, p) => a + p.beats, 0)
    let next = 0
    let shown = -1
    const iv = setInterval(() => {
      while (next < total && t0 + next * spb < c.currentTime + 0.2) { click(t0 + next * spb, starts.includes(next)); next++ }
      const pos = Math.max(0, (c.currentTime - t0) / spb)
      if (pos >= total) { clearInterval(iv); setAt(null); setOver(true); setRun(0); return }
      const i = starts.filter((s) => s <= pos).length - 1
      const p = plan[i]
      if (air.current) air.current.style.width = `${100 * ((p.from ?? 0) + ((p.to ?? 0) - (p.from ?? 0)) * ((pos - starts[i]) / p.beats))}%`
      const beat = Math.floor(pos)
      if (beat === shown) return
      shown = beat
      touch()
      setAt({ phase: p, left: p.beats - (beat - starts[i]), round: Math.max(0, Math.floor((i - 1) / phases.length)) })
    }, 25)
    return () => clearInterval(iv)
  }, [run])
  useFreshAudio(() => { setRun(0); setAt(null) })
  const start = () => { unlock(); setOver(false); setRun((n) => n + 1) }
  return (
    <div class="drill">
      <div class="drill-top"><Bar v={over ? rounds : at?.round ?? 0} max={rounds} label="Durchgänge" /><span class="num">{at ? `${at.round + 1}/${rounds}` : plural(rounds, 'Durchgang', 'Durchgänge')}</span></div>
      <div class="takt">{at ? <><b class="num">{at.left}</b><span>{at.phase.word}</span></> : <span>{over ? 'Geschafft' : phases.filter((p) => p.to !== undefined).map((p) => `${p.word} ${p.beats}`).join(', ')}</span>}</div>
      <div class="lausch"><i /><div class="luft" ref={air}>{at && <Saite live />}</div></div>
      <div class="p-status">
        <p class="feedback" role="status">{at ? '' : over ? 'Atme ein paar Mal normal, bevor du weitermachst.' : hint}</p>
        {!over && (run ? <button type="button" class="btn" onClick={() => { setRun(0); setAt(null) }}><Icon n="stop" s={20} />Anhalten</button> : <button type="button" class="btn primary" onClick={start}><Icon n="play" s={20} fill />Los</button>)}
      </div>
      {children}
      {over && end(start)}
    </div>
  )
}

/** Selbsteinschätzung nach einer Übung, die niemand messen konnte */
export const SelfRate = ({ texts, again, onDone }: { texts: [string, string, string]; /** Fehlt im Test */ again?: () => void; onDone: (score: number) => void }) => (
  <div class="result" role="status">
    <h3>Wie lief es?</h3>
    <Rate texts={texts} onPick={(n) => { if (n > 1) chime(); onDone(SELF[n]) }} />
    {again && <button type="button" class="btn" onClick={again}><Icon n="redo" s={20} />Noch einmal</button>}
  </div>
)

/** Atmen oder Summen im Takt. Das Summen schätzt man selbst ein, denn die App kann es nicht beurteilen. */
export function BreathDrill({ step, onDone }: { step: Extract<Step, { t: 'breath' }>; onDone: (score: number | null) => void }) {
  const phases: Phase[] = [{ word: 'Einatmen', beats: step.inhale, from: 0, to: 1 }, { word: step.buzz ? 'Summen' : 'Ausatmen', beats: step.out, from: 1, to: 0 }]
  return (
    <Guide phases={phases} rounds={step.rounds} tempo={step.tempo} hint="Der Klick zählt die Schläge. Das Rohr füllt sich beim Einatmen und leert sich danach wieder."
      end={(again) => (step.buzz ? <SelfRate texts={['Es summte kaum oder brach ab', 'Es summte, aber ungleichmäßig', 'Es summte gleichmäßig bis zum Schluss']} again={again} onDone={onDone} /> : (
        <Foot><button type="button" class="btn" onClick={again}><Icon n="redo" s={20} />Noch einmal</button><button type="button" class="btn primary" onClick={() => onDone(null)}>Weiter<Icon n="next" s={20} /></button></Foot>
      ))} />
  )
}

/** Pause für die Lippen. Weiter geht es jederzeit. */
export function PauseStep({ seconds, onDone }: { seconds: number; onDone: () => void }) {
  const [left, setLeft] = useState(seconds)
  useWakeLock()
  useEffect(() => {
    const end = performance.now() + seconds * 1000
    const iv = setInterval(() => {
      const l = Math.max(0, Math.ceil((end - performance.now()) / 1000))
      touch()
      setLeft(l)
      if (!l) { clearInterval(iv); chime() }
    }, 200)
    return () => clearInterval(iv)
  }, [])
  return (
    <div class="drill">
      <div class="takt">{left > 0 ? <><b class="num">{left}</b><span>Sekunden Pause</span></> : <span>Die Lippen sind ausgeruht</span>}</div>
      <Frist secs={seconds} k="pause" />
      <Foot><button type="button" class={`btn${left > 0 ? '' : ' primary'}`} onClick={onDone}>Weiter<Icon n="next" s={20} /></button></Foot>
    </div>
  )
}
