import { useEffect, useRef, useState } from 'preact/hooks'
import { audioCtx, loadSamples, playChord, playNote, stopAll } from '../../audio/engine.ts'
import type { EarCfg } from '../../content/index.ts'
import { midiName } from '../../music/pitch.ts'
import { addXp, checkBadges, highscore, progressQuest } from '../../state/game.ts'
import { hear } from '../../state/session.ts'
import { useHorn, useStore } from '../../state/store.ts'
import { Bar, Foot, Icon } from '../kit.tsx'
import { Keys, keyRange } from '../keys.tsx'
import { Antwort, Zupf } from '../saite.tsx'
import { type DrillProps, Finished } from './shared.tsx'

interface EarQ { play: () => void; answers: string[]; c: number; keys: number[]; why: string }
const rint = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1))
export function earQuestion(mode: EarCfg['mode'], n: number): EarQ {
  const seq = (ms: number[], gap = 0.75) => () => { const t = audioCtx().currentTime + 0.08; ms.forEach((m, i) => playNote(m, t + i * gap, gap * 1.1, 0.7)) }
  const root = rint(55, 65)
  if (mode === 'direction') {
    const d = Math.max(1, 9 - n) * (Math.random() < 0.5 ? 1 : -1) || 1
    const a = rint(60, 72)
    return { play: seq([a, a + d]), answers: ['Höher', 'Tiefer'], c: d > 0 ? 0 : 1, keys: [a, a + d], why: `Der zweite Ton liegt ${plur(Math.abs(d))} ${d > 0 ? 'höher' : 'tiefer'}.` }
  }
  if (mode === 'steps') {
    const step = Math.random() < 0.5
    const d = (step ? rint(1, 2) : [4, 5, 7, 9][rint(0, 3)]) * (Math.random() < 0.6 ? 1 : -1)
    const a = rint(60, 70)
    return { play: seq([a, a + d]), answers: ['Schritt', 'Sprung'], c: step ? 0 : 1, keys: [a, a + d], why: `Abstand: ${plur(Math.abs(d))}.` }
  }
  if (mode === 'intervals') {
    const opts: [string, number, string][] = [['Sekunde', 2, 'Alle meine Entchen'], ['Große Terz', 4, 'Oh, When the Saints'], ['Quinte', 7, 'Morgen kommt der Weihnachtsmann'], ['Oktave', 12, 'Somewhere over the Rainbow']]
    const c = rint(0, 3)
    const [name, iv, song] = opts[c]
    return { play: () => { seq([root, root + iv])(); const t = audioCtx().currentTime + 1.8; playChord([root, root + iv], t, 1.2) }, answers: opts.map((o) => o[0]), c, keys: [root, root + iv], why: `${name}, wie am Anfang von „${song}“.` }
  }
  if (mode === 'majmin') {
    const maj = Math.random() < 0.5
    const ns = [root, root + (maj ? 4 : 3), root + 7]
    return { play: () => { const t = audioCtx().currentTime + 0.08; playChord(ns, t, 1.4); ns.forEach((m, i) => playNote(m, t + 1.6 + i * 0.4, 0.6, 0.6)) }, answers: ['Dur', 'Moll'], c: maj ? 0 : 1, keys: ns, why: maj ? 'Die große Terz macht den Klang hell.' : 'Die kleine Terz färbt den Klang dunkel.' }
  }
  if (mode === 'sevenths') {
    const c = rint(0, 2)
    const ns = [[0, 4, 7, 10], [0, 3, 7, 10], [0, 4, 7, 11]][c].map((x) => root + x)
    return { play: () => { const t = audioCtx().currentTime + 0.08; playChord(ns, t, 1.6, 0.5); ns.forEach((m, i) => playNote(m, t + 1.8 + i * 0.35, 0.6, 0.55)) }, answers: ['Dominant (7)', 'Moll (m7)', 'Major (maj7)'], c, keys: ns, why: ['Spannend, drängt weiter: der Blues-Klang.', 'Weich und dunkel.', 'Schwebend und warm, mit leichter Reibung oben.'][c] }
  }
  const c = rint(0, 2)
  const I = [root, root + 4, root + 7]
  const ch = [I, [root, root + 5, root + 9], [root - 1, root + 2, root + 7]][c]
  return { play: () => { const t = audioCtx().currentTime + 0.08; playChord([root - 12, ...I], t, 1.1, 0.5); playChord([root - 12 + [0, 5, 7][c], ...ch], t + 1.3, 1.5, 0.55) }, answers: ['Eins (zu Hause)', 'Vier (öffnet sich)', 'Fünf (will zurück)'], c, keys: ch, why: ['Derselbe Akkord: zu Hause.', 'Die Vier entfernt sich sanft von zu Hause.', 'Die Fünf erzeugt Spannung zurück zur Eins.'][c] }
}
const plur = (n: number) => (n === 1 ? 'einen Halbton' : `${n} Halbtöne`)

/** So oft darf im Test jede Frage erklingen */
const LISTENS = 2
export function EarDrill({ cfg, onDone, doneLabel, exam }: DrillProps<EarCfg>) {
  const total = cfg.count ?? 8
  const horn = useHorn()
  const sys = useStore((s) => s.settings.names)
  const [n, setN] = useState(0)
  const [q, setQ] = useState<EarQ>(() => earQuestion(cfg.mode, 0))
  const [pick, setPick] = useState<number | null>(null)
  const [ok, setOk] = useState(0)
  const [plays, setPlays] = useState(0)
  const [hit, setHit] = useState(0)
  const run = useRef(0)
  const over = n >= total
  useEffect(() => { void loadSamples(); return stopAll }, [])
  const listen = () => { setPlays((x) => x + 1); setHit((x) => x + 1); stopAll(); q.play() }
  const choose = (i: number) => {
    if (pick !== null) return
    setPick(i)
    hear(q.keys[0], 'n')
    if (i === q.c) { setOk(ok + 1); run.current++; progressQuest('ear'); highscore('ear', run.current); checkBadges() } else run.current = 0
  }
  const nextQ = () => {
    setPick(null)
    setN(n + 1)
    if (n + 1 >= total) { addXp(ok * 2); return }
    const x = earQuestion(cfg.mode, n + 1)
    setQ(x)
    stopAll()
    setPlays(1)
    setTimeout(() => { setHit((h) => h + 1); x.play() }, 180)
  }
  if (over) return <Finished score={(ok / total) * 100} title={`${ok} von ${total} richtig gehört`} text={ok >= total * 0.8 ? 'Dein Gehör ist auf Zack.' : 'Sing die Töne nach, bevor du antwortest. Das schärft das Ohr.'} onAgain={exam ? undefined : () => { setN(0); setOk(0); setPick(null); setQ(earQuestion(cfg.mode, 0)); setPlays(0) }} onDone={() => onDone((ok / total) * 100)} label={doneLabel} />
  const [a, b] = keyRange(Math.min(...q.keys, 55), Math.max(...q.keys, 76), 24)
  const spent = exam && plays >= LISTENS && pick === null
  return (
    <div class="drill">
      <div class="drill-top"><Bar v={n} max={total} label="Fortschritt" /><span class="num">{n + 1}/{total}</span></div>
      <button type="button" class="ear-play" disabled={spent} onClick={listen}><span><Icon n="play" s={30} fill />{plays ? 'Noch einmal hören' : 'Anhören'}</span><Zupf hit={hit} secs={3} /></button>
      <div class="answers">{q.answers.map((t, i) => <Antwort how={pick === null ? '' : i === q.c ? 'right' : i === pick ? 'wrong' : 'dim'} disabled={!plays || pick !== null} onClick={() => choose(i)}>{t}</Antwort>)}</div>
      <p class="feedback" role="status">{pick !== null ? `${pick === q.c ? 'Richtig.' : `Es war: ${q.answers[q.c]}.`} ${q.why}` : exam ? (spent ? 'Zweimal gehört. Jetzt entscheidest du.' : 'Jede Frage erklingt höchstens zweimal.') : 'Hör in Ruhe zu. Du kannst beliebig oft wiederholen.'}</p>
      <Foot>{pick !== null && <button type="button" class="btn primary" onClick={nextQ}>Weiter<Icon n="next" s={20} /></button>}</Foot>
      {!horn && <Keys from={a} to={b} marks={new Map(pick === null ? [] : q.keys.map((m) => [m, { cls: 'next', label: midiName(m, sys) }]))} />}
    </div>
  )
}
