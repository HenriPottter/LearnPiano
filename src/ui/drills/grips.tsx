import { useEffect, useRef, useState } from 'preact/hooks'
import { chime, loadSamples, playNote } from '../../audio/engine.ts'
import { midiName } from '../../music/pitch.ts'
import { gripOf, pressGrip, sounding, withGrip, type Grip } from '../../music/trumpet.ts'
import { addXp } from '../../state/game.ts'
import { useStore } from '../../state/store.ts'
import { Bar, Icon } from '../kit.tsx'
import { Ventile } from '../valves.tsx'
import { Finished } from './shared.tsx'

/** Griffe antippen: Beim ersten Mal steht der Griff dabei, danach wird gefragt. Was nicht saß, kommt am Ende noch einmal. */
export function GripDrill({ notes, count, onDone }: { notes: number[]; count: number; onDone: (score: number) => void }) {
  const sys = useStore((s) => s.settings.names)
  const plan = () => { const q = notes.slice(); while (q.length < notes.length + count) q.push(pick(notes, q.at(-1)!)); return q }
  const [queue, setQueue] = useState(plan)
  const [i, setI] = useState(0)
  const [grip, setGrip] = useState<Grip>('')
  const [how, setHow] = useState<'ok' | 'no' | 'shown' | null>(null)
  const [ok, setOk] = useState(0)
  const wait = useRef(0)
  useEffect(() => { void loadSamples(); return () => clearTimeout(wait.current) }, [])

  if (i >= queue.length) return (
    <Finished title={`${ok} von ${count} auf Anhieb`} score={(ok / count) * 100} text={ok === count ? 'Die drei Griffe sitzen.' : 'Unsichere Griffe übst du gleich beim Spielen weiter.'}
      onAgain={() => { setQueue(plan()); setI(0); setOk(0); setGrip(''); setHow(null) }} onDone={() => onDone((ok / count) * 100)} />
  )
  const note = queue[i]
  const right = gripOf(note)!
  const name = midiName(note, sys)
  const learn = i < notes.length
  const check = () => {
    if (grip === right) {
      setHow('ok')
      playNote(sounding(note), 0, 1.2, 0.7, 'trumpet')
      if (!learn && i < notes.length + count) setOk(ok + 1)
      return
    }
    setHow('no')
    if (!learn && queue.length < notes.length + count + 3) setQueue([...queue, note])
    wait.current = window.setTimeout(() => { setGrip(right); setHow('shown') }, 1100)
  }
  const next = () => {
    clearTimeout(wait.current)
    if (i + 1 >= queue.length) { addXp(ok * 2); chime('win') }
    setI(i + 1)
    setGrip('')
    setHow(null)
  }
  return (
    <div class="drill">
      <div class="drill-top"><Bar v={i} max={queue.length} label="Fortschritt" /><span class="num">{i}/{queue.length}</span></div>
      <div class="ton"><b class={how === 'ok' ? 'good' : ''}>{name}</b></div>
      <div class="p-status">
        <p class="feedback" role="status">{how ? `${how === 'ok' ? 'Richtig' : 'Noch nicht'}, ${name} geht ${withGrip(right)}.` : learn ? `${name} geht ${withGrip(right)}. ${pressGrip(right)}` : `Drück den Griff für ${name}.`}</p>
        <span class="grow" />
        {how
          ? <button type="button" class="btn primary" onClick={next}>Weiter<Icon n="next" s={20} /></button>
          : <button type="button" class="btn primary" onClick={check}>Fertig</button>}
      </div>
      <Ventile grip={grip} how={how === 'ok' || how === 'no' ? how : undefined} onGrip={how ? undefined : setGrip} />
    </div>
  )
}
/** Zufällige Note, nie zweimal dieselbe hintereinander */
const pick = (notes: number[], last: number) => { const rest = notes.filter((n) => n !== last); return rest[Math.floor(Math.random() * rest.length)] ?? last }
