import { useEffect, useRef, useState } from 'preact/hooks'
import { chime, loadSamples, playNote } from '../../audio/engine.ts'
import type { GripsCfg } from '../../content/index.ts'
import { midiName } from '../../music/pitch.ts'
import { fingersOf, pressGrip, sounding, valvesOf, withGrip, type Grip } from '../../music/trumpet.ts'
import { gripRound, nextGrip, type GripAsk } from '../../practice/grips.ts'
import { addXp, checkBadges, highscore, recordGrip } from '../../state/game.ts'
import { hear } from '../../state/session.ts'
import { store, useStore } from '../../state/store.ts'
import { Bar, Icon, useWakeLock } from '../kit.tsx'
import { Ventile } from '../valves.tsx'
import { NoteCard } from './notes.tsx'
import { type DrillProps, Finished, Frist } from './shared.tsx'

/** So viele Fragen, die nicht saßen, kommen am Ende noch einmal */
const EXTRA = 3

/**
 * Griffe auf den Ventilen antippen. Ohne Zeitdruck steht der Griff beim ersten Mal dabei, und was nicht saß,
 * kommt am Ende noch einmal. Mit Bedenkzeit geht es nach jeder Antwort von allein weiter.
 */
export function GripDrill({ cfg, onDone, doneLabel, exam, timed }: DrillProps<GripsCfg> & { /** So viele Griffe wie möglich in dieser Zeit (s) */ timed?: number }) {
  const sys = useStore((s) => s.settings.names)
  const read = 'notes' in cfg && !!cfg.read
  const quick = !!cfg.limit || !!timed
  const fresh = () => (timed ? [nextGrip(cfg, store.get().trumpet.noteStats)] : gripRound(cfg, store.get().trumpet.noteStats, !read && !quick && !exam))
  const [queue, setQueue] = useState(fresh)
  const [plan] = useState(queue.length)
  const [i, setI] = useState(0)
  const [grip, setGrip] = useState<Grip>('')
  const [how, setHow] = useState<'ok' | 'no' | 'late' | null>(null)
  /** Nach einer falschen Antwort zeigt die Trompete kurz darauf den richtigen Griff */
  const [shown, setShown] = useState(false)
  const [ok, setOk] = useState(0)
  const [left, setLeft] = useState(timed ?? 0)
  const [end, setEnd] = useState(false)
  const wait = useRef<number[]>([])
  const later = (f: () => void, ms: number) => { wait.current.push(window.setTimeout(f, ms)) }
  const still = () => { wait.current.forEach(clearTimeout); wait.current = [] }
  const over = end || (!timed && i >= queue.length)
  useWakeLock()
  useEffect(() => { void loadSamples(); return still }, [])
  useEffect(() => {
    if (!timed || over) return
    const iv = setInterval(() => setLeft((x) => x - 1), 1000)
    return () => clearInterval(iv)
  }, [over])
  useEffect(() => { if (timed && left <= 0) { still(); setEnd(true) } }, [left])
  useEffect(() => {
    if (!over) return
    if (timed) { if (highscore('grips', ok)) addXp(15); addXp(ok) } else addXp(ok * 2)
    checkBadges()
    chime('win')
  }, [over])

  const q = queue[Math.min(i, queue.length - 1)]
  const name = askName(q, sys)
  const live = useRef({ i, how })
  live.current = { i, how }
  useEffect(() => {
    if (!cfg.limit || over || how) return
    const t = setTimeout(() => settle('late'), cfg.limit * 1000)
    return () => clearTimeout(t)
  }, [i, how, over])

  const settle = (x: 'ok' | 'no' | 'late') => {
    if (live.current.how || over) return
    setHow(x)
    const first = !q.learn && (!!timed || i < plan)
    if (first && q.note !== undefined) recordGrip(q.note, x === 'ok')
    if (x === 'ok') {
      if (q.note === undefined) chime()
      else { playNote(sounding(q.note), 0, 1.2, 0.7, 'trumpet'); hear(sounding(q.note), 'R') }
      if (first) setOk(ok + 1)
      if (quick) later(() => next(i), 600)
      return
    }
    if (!quick && !exam && !q.learn && queue.length < plan + EXTRA) setQueue([...queue, q])
    later(() => { setGrip(q.grip); setShown(true) }, x === 'late' ? 0 : 1100)
    if (quick) later(() => next(i), 2600)
  }
  const next = (from: number) => {
    if (live.current.i !== from) return
    still()
    if (timed) setQueue((l) => [...l, nextGrip(cfg, store.get().trumpet.noteStats, l.at(-1))])
    setI(from + 1)
    setGrip('')
    setHow(null)
    setShown(false)
  }
  if (over) {
    const score = timed ? Math.min(100, ok * 5) : Math.round((ok / cfg.count) * 100)
    return (
      <Finished score={score} title={timed ? `${ok} Griffe in ${timed === 60 ? 'einer Minute' : `${timed} Sekunden`}` : exam ? `${score} von 100 Punkten` : `${ok} von ${cfg.count} auf Anhieb`}
        text={timed ? `Deine Bestmarke: ${Math.max(ok, store.get().highscores.grips ?? 0)}` : ok === cfg.count ? 'Diese Griffe sitzen.' : 'notes' in cfg ? 'Unsichere Griffe kommen ab jetzt öfter dran.' : 'Bewege auch ohne Trompete die Finger mit, dann merken sie sich die Nummern.'}
        onAgain={exam ? undefined : () => { still(); setQueue(fresh()); setI(0); setOk(0); setGrip(''); setHow(null); setShown(false); setLeft(timed ?? 0); setEnd(false) }} onDone={() => onDone(score)} label={doneLabel} />
    )
  }
  const good = how === 'ok'
  return (
    <div class="drill greifen">
      <div class="drill-top">{timed ? <span class="big-num">{Math.max(0, left)} s</span> : <Bar v={i} max={queue.length} label="Fortschritt" />}<span class="num">{timed ? `${ok} Griffe` : `${i}/${queue.length}`}</span></div>
      {timed ? <Frist secs={timed} k="60" /> : cfg.limit && <Frist secs={cfg.limit} k={i} />}
      {read ? <NoteCard midi={q.note!} names={!!how} how={good ? 'right' : how ? 'wrong' : 'ask'} />
        : <div class="ton"><b class={`${q.note === undefined ? 'wort' : ''}${good ? ' good' : ''}`}>{name}</b></div>}
      <div class="p-status">
        <p class="feedback" role="status">{how ? `${good ? 'Richtig' : how === 'late' ? 'Zeit um' : 'Noch nicht'}, ${answerOf(q, name)}.`
          : q.learn ? `${upper(answerOf(q, name))}.${q.note === undefined ? '' : q.grip ? ` ${pressGrip(q.grip)}` : ' Tippe gleich auf „Fertig“.'}` : read ? 'Drück den Griff für diese Note.' : q.note === undefined ? 'Drück, was hier steht.' : `Drück den Griff für ${name}.`}</p>
        <span class="grow" />
        {how
          ? <button type="button" class="btn primary" onClick={() => next(i)}>Weiter<Icon n="next" s={20} /></button>
          : <button type="button" class="btn primary" onClick={() => settle(grip === q.grip ? 'ok' : 'no')}>Fertig</button>}
      </div>
      <Ventile grip={grip} how={good ? 'ok' : how && !shown ? 'no' : undefined} onGrip={how ? undefined : setGrip} />
    </div>
  )
}
const askName = (q: GripAsk, sys: Parameters<typeof midiName>[1]) => (q.note !== undefined ? midiName(q.note, sys) : q.finger ? fingersOf(q.grip) : valvesOf(q.grip))
/** „D geht mit 1 und 3“, „der Zeigefinger drückt Ventil 1“ */
const answerOf = (q: GripAsk, name: string) => (q.note !== undefined ? `${name} geht ${withGrip(q.grip)}` : q.grip.length === 3 ? 'alle drei Finger drücken die Ventile 1, 2 und 3' : `${q.grip.length > 1 ? '' : 'der '}${fingersOf(q.grip)} ${q.grip.length > 1 ? 'drücken die' : 'drückt'} ${valvesOf(q.grip)}`)
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
