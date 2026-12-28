import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { chime, loadSamples } from '../../audio/engine.ts'
import type { NotesCfg } from '../../content/index.ts'
import { isBlack, midiName, midiPitch, pitchKey } from '../../music/pitch.ts'
import { parseScore } from '../../music/score.ts'
import { addXp, checkBadges, highscore, needOf, progressQuest, recordNote } from '../../state/game.ts'
import { hear } from '../../state/session.ts'
import { store, useHorn, useStore, type NoteStats } from '../../state/store.ts'
import { Bar, useWakeLock } from '../kit.tsx'
import { Keys, keyRange, type KeyMark } from '../keys.tsx'
import { MicChip, useSheet } from '../practice.tsx'
import { type DrillProps, Finished, Frist, useOnsets } from './shared.tsx'

interface NoteQ { midi: number; clef: 'treble' | 'bass'; flat: boolean }
export function pickNote(cfg: NotesCfg, stats: NoteStats, prev: number | null, rnd = Math.random): NoteQ {
  const pool: (NoteQ & { w: number })[] = []
  for (let m = cfg.from; m <= cfg.to; m++) {
    if (m === prev || (isBlack(m) && !cfg.black)) continue
    for (const clef of ['treble', 'bass'] as const) {
      if (cfg.clef !== 'both' && cfg.clef !== clef) continue
      if (cfg.clef === 'both' && (clef === 'treble' ? m < 60 : m > 60)) continue
      pool.push({ midi: m, clef, flat: rnd() < 0.5, w: needOf(stats[`${clef}${m}`]) * (isBlack(m) ? 0.45 : 1) })
    }
  }
  let r = rnd() * pool.reduce((a, b) => a + b.w, 0)
  return pool.find((p) => (r -= p.w) <= 0) ?? pool[0]
}

/** Eine einzelne Note, an der Trompete nur im Violinschlüssel */
export function NoteCard({ midi, clef = 'treble', flat = false, names, how }: { midi: number; clef?: 'treble' | 'bass'; flat?: boolean; /** Tonname darunter */ names?: boolean; how?: string }) {
  const horn = useHorn()
  const score = useMemo(() => {
    const k = pitchKey(midiPitch(midi, flat))
    return parseScore({ id: `q${midi}`, title: 'Welche Note?', key: 'C', time: [4, 4], tempo: 60, rh: clef === 'treble' ? `${k}/1` : 's/1', lh: horn ? undefined : clef === 'bass' ? `${k}/1` : 's/1' })
  }, [midi, clef, flat, horn])
  const { ref } = useSheet(score, { names: !!names, fingers: false, zoom: 1.7, maxBars: 1 })
  return <div class={`note-card ${how ?? 'ask'}`}><div ref={ref} class="mini-sheet" /></div>
}

export function NotesDrill({ cfg, onDone, doneLabel, timed, exam }: DrillProps<NotesCfg> & { timed?: number }) {
  const total = cfg.count ?? 14
  const limit = exam ? cfg.limit : undefined
  const sys = useStore((s) => s.settings.names)
  const [q, setQ] = useState(() => pickNote(cfg, store.get().noteStats, null))
  const [n, setN] = useState(0)
  const [ok, setOk] = useState(0)
  const [state, setState] = useState<'ask' | 'right' | 'wrong' | 'late'>('ask')
  const [left, setLeft] = useState(timed ?? 0)
  const [over, setOver] = useState(false)
  const tries = useRef(0)
  const lock = useRef(false)
  const { mic, level } = useOnsets(!over, (m, s) => answer(m, s))
  useWakeLock()
  useEffect(() => { void loadSamples() }, [])
  useEffect(() => {
    if (!timed || over) return
    const iv = setInterval(() => setLeft((x) => x - 1), 1000)
    return () => clearInterval(iv)
  }, [over])
  useEffect(() => { if (timed && left <= 0 && !over) end(ok) }, [left])
  useEffect(() => {
    if (!limit || over) return
    const t = setTimeout(() => { if (!lock.current) settle(0, 'late') }, limit * 1000)
    return () => clearTimeout(t)
  }, [q, over])

  const end = (good: number) => {
    setOver(true)
    if (timed) { if (highscore('notes', good)) addXp(15); addXp(good) } else addXp(Math.round((good / total) * 12))
    checkBadges()
    chime('win')
  }
  /** Note abschließen: ganzer Punkt auf Anhieb, im Test ein halber für eine Korrektur in der Zeit */
  const settle = (points: number, how: 'right' | 'late') => {
    lock.current = true
    recordNote(q.midi, q.clef, points === 1)
    const good = ok + points
    setOk(good)
    setState(how)
    setTimeout(() => {
      lock.current = false
      tries.current = 0
      setState('ask')
      if (!timed && n + 1 >= total) { setN(n + 1); end(good); return }
      setN(n + 1)
      setQ(pickNote(cfg, store.get().noteStats, q.midi))
    }, points === 1 ? 350 : 900)
  }
  const answer = (m: number, strength = 1) => {
    if (lock.current || over) return
    if (m === q.midi) {
      progressQuest('notes')
      hear(m, q.clef === 'treble' ? 'R' : 'L')
      settle(tries.current === 0 ? 1 : exam ? 0.5 : 0, 'right')
      return
    }
    if (strength < 0.45 || [12, 19, 24].includes(Math.abs(m - q.midi)) && strength < 0.8) return
    tries.current++
    setState('wrong')
  }
  const [a, b] = keyRange(cfg.from, cfg.to, 17)
  const marks = new Map<number, KeyMark>()
  if (state === 'right' || state === 'late' || (state === 'wrong' && !exam)) marks.set(q.midi, { cls: state === 'right' ? 'good' : 'next', label: midiName(q.midi, sys, q.flat) })
  const share = (ok / total) * 100
  if (over) return (
    <Finished score={timed ? Math.min(100, ok * 3) : share} title={timed ? `${ok} Noten in einer Minute` : exam ? `${Math.round(share)} von 100 Punkten` : `${ok} von ${total} auf Anhieb`}
      text={timed ? `Deine Bestmarke: ${store.get().highscores.notes ?? 0}` : share >= 80 ? 'Dein Notenlesen wird sicherer.' : 'Unsichere Noten kommen ab jetzt öfter dran.'}
      onAgain={exam ? undefined : () => { setN(0); setOk(0); setLeft(timed ?? 0); setOver(false) }} onDone={() => onDone(timed ? Math.min(100, ok * 4) : share)} label={doneLabel} />
  )
  const name = midiName(q.midi, sys, q.flat)
  return (
    <div class="drill">
      <div class="drill-top"><MicChip state={mic} level={level} />{timed ? <span class="big-num">{Math.max(0, left)} s</span> : <Bar v={n} max={total} label="Fortschritt" />}<span class="num">{timed ? `${ok} Punkte` : `${n}/${total}`}</span></div>
      {timed && <Frist secs={timed} k={over ? 1 : 0} />}
      {limit && <Frist secs={limit} k={n} />}
      <NoteCard midi={q.midi} clef={q.clef} flat={q.flat} how={state === 'late' ? 'wrong' : state} names={state !== 'ask' && (!exam || lock.current)} />
      <p class="feedback" role="status">{state === 'right' ? `Richtig: ${name}` : state === 'late' ? `Zeit um. Es war ${name}.` : state === 'wrong' ? (exam ? 'Das war eine andere Taste. Noch ist Zeit.' : `Das war eine andere Taste. Gesucht ist ${name}.`) : mic === 'on' ? 'Spiel die Note auf deinem Klavier.' : 'Tippe auf die passende Taste.'}</p>
      <Keys from={a} to={b} marks={marks} onTap={(m) => answer(m)} />
    </div>
  )
}
