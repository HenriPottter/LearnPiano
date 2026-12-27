import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { chime, loadSamples, playChord } from '../../audio/engine.ts'
import type { ChordsCfg } from '../../content/index.ts'
import { chordLabel, chordNoteNames, parseChord, voicing } from '../../music/chords.ts'
import { midiName } from '../../music/pitch.ts'
import { addXp, checkBadges, count, progressQuest } from '../../state/game.ts'
import { hear } from '../../state/session.ts'
import { useStore } from '../../state/store.ts'
import { Bar, Foot, Icon, useWakeLock } from '../kit.tsx'
import { Keys, type KeyMark } from '../keys.tsx'
import { MicChip } from '../practice.tsx'
import { type DrillProps, Finished, Frist, useOnsets } from './shared.tsx'

/** Bedenkzeit je Akkord im Test */
const CHORD_SECS = 12
export function ChordsDrill({ cfg, onDone, doneLabel, exam }: DrillProps<ChordsCfg>) {
  const total = cfg.count ?? 10
  const set = useStore((s) => s.settings)
  const order = useMemo(() => {
    const out: string[] = []
    while (out.length < total) {
      const x = cfg.names[Math.floor(Math.random() * cfg.names.length)]
      if (cfg.names.length < 2 || x !== out[out.length - 1]) out.push(x)
    }
    return out
  }, [cfg, total])
  const [n, setN] = useState(0)
  const [ok, setOk] = useState(0)
  const [got, setGot] = useState<number[]>([])
  const [bad, setBad] = useState<number | null>(null)
  const [help, setHelp] = useState(false)
  const [win, setWin] = useState(false)
  /** Ohne Mikrofon zeigt der Test erst die Lösung, dann urteilst du selbst */
  const [ask, setAsk] = useState(false)
  const recent = useRef(new Map<number, number>())
  const over = n >= total
  const name = order[Math.min(n, total - 1)]
  const chord = parseChord(name)
  const pcs = [...new Set(chord.intervals.map((i) => (chord.root + i) % 12))]
  const { mic, level } = useOnsets(!over, (m, s, t) => play(m, s, t))
  useWakeLock()
  useEffect(() => { void loadSamples() }, [])
  useEffect(() => {
    if (!exam || over || ask) return
    const t = setTimeout(() => settle(false), CHORD_SECS * 1000)
    return () => clearTimeout(t)
  }, [n, over, ask])
  const settle = (right: boolean) => {
    if (win) return
    setWin(true)
    setAsk(false)
    if (right) {
      count('chords')
      progressQuest('chords')
      checkBadges()
      shape.forEach((m) => hear(m, 'R'))
    } else setHelp(true)
    const good = ok + (right && !help ? 1 : 0)
    setOk(good)
    setTimeout(() => {
      recent.current.clear()
      setGot([])
      setHelp(false)
      setWin(false)
      setBad(null)
      setN(n + 1)
      if (n + 1 >= total) { addXp(good * 2); chime('win') }
    }, right ? 900 : 1600)
  }
  const play = (m: number, s: number, t: number, tap = false) => {
    if (win || over || ask) return
    const pc = ((m % 12) + 12) % 12
    if (!pcs.includes(pc)) {
      const base = [...recent.current.keys()]
      if ((tap || s > 0.55) && !base.some((b) => [7, 0, 4].includes((((m - b) % 12) + 12) % 12) && !tap)) setBad(m)
      return
    }
    recent.current.set(m, t)
    // Akkordtöne dürfen nacheinander kommen, aber nicht beliebig spät
    for (const [k, x] of recent.current) if (t - x > (tap ? 12 : 3)) recent.current.delete(k)
    const have = [...recent.current.keys()]
    setGot(have)
    const missing = pcs.filter((p) => !have.some((k) => k % 12 === p)).length
    if (missing === 0 || (!tap && pcs.length > 3 && missing === 1 && set.strict === 'locker')) settle(true)
  }
  const shape = voicing(name, 0, 57)
  if (over) return <Finished score={(ok / total) * 100} title={`${ok} von ${total} ${exam ? 'richtig gegriffen' : 'ohne Hilfe'}`} text={ok >= total * 0.8 ? 'Die Griffe sitzen.' : 'Schau dir unsichere Akkorde im Lexikon an.'} onAgain={exam ? undefined : () => { setN(0); setOk(0); setGot([]) }} onDone={() => onDone((ok / total) * 100)} label={doneLabel} />
  const open = help || win || ask
  const marks = new Map<number, KeyMark>()
  if (open) shape.forEach((m) => marks.set(m, { cls: 'next', label: midiName(m, set.names, chord.flats) }))
  if (!ask) got.forEach((m) => marks.set(m, { cls: 'good' }))
  if (bad !== null) marks.set(bad, { cls: 'bad' })
  const good = win && !(exam && help)
  return (
    <div class="drill">
      <div class="drill-top"><MicChip state={mic} level={level} /><Bar v={n} max={total} label="Fortschritt" /><span class="num">{n + 1}/{total}</span></div>
      {exam && !ask && !win && <Frist secs={CHORD_SECS} k={n} />}
      <div class={`chord-stage${good ? ' win' : ''}`}><b>{chordLabel(name, set.names)}</b><span class="muted">{open ? chordNoteNames(name, set.names).join(' – ') : 'Lage und Umkehrung sind frei.'}</span></div>
      <p class="feedback" role="status">{ask ? 'So liegen die Töne. War dein Griff richtig?' : good ? 'Richtig gegriffen.' : win ? 'So wäre es gewesen.' : bad !== null ? `${midiName(bad, set.names, chord.flats)} gehört nicht zu diesem Akkord.` : mic === 'on' ? 'Spiel den Akkord auf deinem Klavier.' : 'Greif den Akkord am Klavier oder tippe die Töne an.'}</p>
      <Foot>
        {ask ? <><button type="button" class="btn" onClick={() => settle(false)}>Nein</button><button type="button" class="btn primary" onClick={() => settle(true)}>Ja, richtig</button></> : <>
          {!exam && <button type="button" class="btn" onClick={() => { setHelp(true); playChord(shape, 0, 1.6) }}><Icon n="eye" s={20} />Zeigen und hören</button>}
          {exam && <button type="button" class="btn" disabled={win} onClick={() => settle(false)}>Weiß ich nicht</button>}
          {mic !== 'on' && <button type="button" class="btn primary" disabled={win} onClick={() => (exam ? setAsk(true) : settle(true))}>Gegriffen</button>}
          {mic === 'on' && help && !exam && <button type="button" class="btn" disabled={win} onClick={() => settle(true)}>Weiter</button>}</>}
      </Foot>
      <Keys from={53} to={84} marks={marks} onTap={(m) => { setBad(null); play(m, 1, performance.now() / 1000, true) }} />
    </div>
  )
}
