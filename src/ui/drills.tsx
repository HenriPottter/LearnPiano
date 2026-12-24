import type { ComponentChildren } from 'preact'
import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { audioCtx, chime, click, drum, loadSamples, playChord, playNote, stopAll } from '../audio/engine.ts'
import { onFrame } from '../audio/mic.ts'
import type { ChordsCfg, DynCfg, EarCfg, JamDef, NotesCfg, RhythmCfg } from '../content/index.ts'
import { chordLabel, chordNoteNames, nearestVoicing, parseChord, voicing } from '../music/chords.ts'
import { isBlack, midiName, midiPitch, pitchKey } from '../music/pitch.ts'
import { parseScore, type PieceDef } from '../music/score.ts'
import { Player, type Result } from '../practice/player.ts'
import { addXp, checkBadges, count, highscore, progressQuest, recordNote } from '../state/game.ts'
import { hear } from '../state/session.ts'
import { store, useStore } from '../state/store.ts'
import { touch } from '../state/timer.ts'
import { Bar, Foot, Icon, Stepper, useMic, useWakeLock } from './kit.tsx'
import { Keys, keyRange, type KeyMark } from './keys.tsx'
import { MicChip, useSheet } from './practice.tsx'
import { Antwort, Saite, Zupf } from './saite.tsx'

export interface DrillProps<C> {
  cfg: C
  onDone: (score: number) => void
  doneLabel?: string
  /** Prüfung: ohne Hilfen und Wiederholung */
  exam?: boolean
}

/** Ergebnis einer Übung: Die Saite ist so lang wie der Anteil, der saß, und schwingt ab 80 % */
function Finished({ title, text, score, onAgain, onDone, label }: { title: string; text: string; score: number; onAgain?: () => void; onDone: () => void; label?: string }) {
  return (
    <div class="finished" role="status">
      <h2>{title}</h2>
      <Saite w={score >= 80 ? 2 : 1} live={score >= 80} style={{ width: `${Math.max(3, score)}%` }} />
      <p>{text}</p>
      <Foot>{onAgain && <button type="button" class="btn" onClick={onAgain}><Icon n="redo" s={20} />Noch einmal</button>}<button type="button" class="btn primary" onClick={onDone}>{label ?? 'Weiter'}<Icon n="next" s={20} /></button></Foot>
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
const Frist = ({ secs, k }: { secs: number; k: string | number }) => <div class="frist" key={k} style={{ '--d': `${secs}s` }}><Saite w={1} /></div>

/** Töne vom Mikrofon; falsche nur melden, wenn sie deutlich sind */
function useOnsets(enabled: boolean, f: (midi: number, strength: number, time: number) => void) {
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

// ---------------------------------------------------------------- Noten lesen
interface NoteQ { midi: number; clef: 'treble' | 'bass'; flat: boolean }
export function pickNote(cfg: NotesCfg, stats: Record<string, { ok: number; bad: number; streak: number }>, prev: number | null, rnd = Math.random): NoteQ {
  const pool: (NoteQ & { w: number })[] = []
  for (let m = cfg.from; m <= cfg.to; m++) {
    if (m === prev || (isBlack(m) && !cfg.black)) continue
    for (const clef of ['treble', 'bass'] as const) {
      if (cfg.clef !== 'both' && cfg.clef !== clef) continue
      if (cfg.clef === 'both' && (clef === 'treble' ? m < 60 : m > 60)) continue
      const s = stats[`${clef}${m}`]
      const need = !s ? 1.6 : 1 + (3 * s.bad) / (s.ok + s.bad) + (s.streak < 3 ? 0.8 : 0)
      pool.push({ midi: m, clef, flat: rnd() < 0.5, w: need * (isBlack(m) ? 0.45 : 1) })
    }
  }
  let r = rnd() * pool.reduce((a, b) => a + b.w, 0)
  return pool.find((p) => (r -= p.w) <= 0) ?? pool[0]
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
  const score = useMemo(() => {
    const k = pitchKey(midiPitch(q.midi, q.flat))
    return parseScore({ id: `q${q.midi}`, title: 'Welche Note?', key: 'C', time: [4, 4], tempo: 60, rh: q.clef === 'treble' ? `${k}/1` : 's/1', lh: q.clef === 'bass' ? `${k}/1` : 's/1' })
  }, [q])
  const { ref } = useSheet(score, { names: state !== 'ask' && (!exam || lock.current), fingers: false, zoom: 1.7, maxBars: 1 })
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
      <div class={`note-card ${state === 'late' ? 'wrong' : state}`}><div ref={ref} class="mini-sheet" /></div>
      <p class="feedback" role="status">{state === 'right' ? `Richtig: ${name}` : state === 'late' ? `Zeit um. Es war ${name}.` : state === 'wrong' ? (exam ? 'Das war eine andere Taste. Noch ist Zeit.' : `Das war eine andere Taste. Gesucht ist ${name}.`) : mic === 'on' ? 'Spiel die Note auf deinem Klavier.' : 'Tippe auf die passende Taste.'}</p>
      <Keys from={a} to={b} marks={marks} onTap={(m) => answer(m)} />
    </div>
  )
}

// ---------------------------------------------------------------- Rhythmus
/** "4. 8~4 r4 8t 8t 8t" → Partitur auf einer Tonhöhe, zweimal hintereinander */
export function rhythmDef(p: string, cfg: Pick<RhythmCfg, 'time' | 'tempo' | 'swing'>, repeat = 2): PieceDef {
  const toks = p.trim().split(/\s+/)
  const out: string[] = []
  let tri = 0
  for (const t of toks) {
    if (t.endsWith('t')) {
      const d = t.slice(0, -1)
      out.push(`${tri % 3 === 0 ? '{3 ' : ''}b4/${d}${tri % 3 === 2 ? ' }' : ''}`)
      tri++
      continue
    }
    if (t.startsWith('r')) { out.push(`r/${t.slice(1)}`); continue }
    const parts = t.split('~')
    parts.forEach((d, i) => out.push(`b4/${d}${i < parts.length - 1 ? '~' : ''}`))
  }
  const bar = out.join(' ')
  return { id: `rhy-${p}`, title: 'Rhythmus', key: 'C', time: cfg.time, tempo: cfg.tempo, swing: cfg.swing, rh: Array(repeat).fill(bar).join(' | ') }
}

export function RhythmDrill({ cfg, onDone, doneLabel, exam }: DrillProps<RhythmCfg>) {
  const [i, setI] = useState(0)
  const [phase, setPhase] = useState<'idle' | 'listen' | 'tap' | 'result'>('idle')
  const [res, setRes] = useState<Result | null>(null)
  const [cnt, setCnt] = useState(0)
  const [tempo, setTempo] = useState(cfg.tempo)
  const [over, setOver] = useState(false)
  const [hit, setHit] = useState(0)
  /** Durchgänge beim laufenden Rhythmus, im Test höchstens zwei */
  const [runs, setRuns] = useState(0)
  const scores = useRef<number[]>([])
  const score = useMemo(() => parseScore(rhythmDef(cfg.patterns[i % cfg.patterns.length], cfg)), [i, cfg])
  const { ref, sheet, ready } = useSheet(score, { names: false, fingers: false, zoom: 1.45 })
  const player = useRef<Player | null>(null)
  const { mic, level } = useOnsets(phase === 'tap', (_, s, t) => { if (s > 0.3 && t - lastTap.current > 0.07) tapAt(t) })
  const lastTap = useRef(0)
  useWakeLock()

  const run = (kind: 'listen' | 'tap') => {
    player.current?.stop()
    stopAll()
    sheet.current?.clearMarks()
    setRes(null)
    setPhase(kind)
    const p = new Player(score, { now: () => audioCtx().currentTime, play: (_, w, d) => playNote(72, w, Math.min(d, 0.5), 0.75), click }, {
      mark: (r, m) => sheet.current?.mark(r, m), keys: () => {}, wrong: () => {}, right: () => {},
      count: (n) => { setCnt(n); setTimeout(() => setCnt((c) => (c === n ? 0 : c)), 600) },
      end: (r) => {
        sheet.current?.setCursor(null)
        if (r.mode === 'listen') { setPhase('idle'); return }
        // Zusätzliche Klopfer zählen als Fehler
        const pts = Math.round(Math.max(0, (r.inTime + (r.hits - r.inTime) * 0.4) / r.total - (r.wrong * 0.5) / r.total) * 100)
        scores.current[i] = Math.max(scores.current[i] ?? 0, pts)
        if (pts >= 80) { chime(); progressQuest('rhythm') }
        highscore('rhythm', pts)
        checkBadges()
        setRes({ ...r, accuracy: pts })
        setRuns((x) => x + 1)
        setPhase('result')
      },
    })
    player.current = p
    p.start({ mode: kind === 'tap' ? 'tempo' : 'listen', hands: ['R'], from: 0, to: score.bars.length - 1, bpm: tempo, strict: 'normal', listening: true, metronome: true, accompany: false, countIn: true })
  }
  const tapAt = (t: number) => {
    lastTap.current = t
    setHit((h) => h + 1)
    hear(72, 'n')
    player.current?.note(71, 1, t, 'tap')
  }
  const tap = (e?: Event) => { e?.preventDefault(); touch(); if (phase === 'tap') tapAt(audioCtx().currentTime) }
  useEffect(() => {
    if (phase !== 'listen' && phase !== 'tap') return
    const iv = setInterval(() => player.current?.tick(), 20)
    let raf = 0
    const d = () => { if (player.current?.running) sheet.current?.setCursor(player.current.position()); raf = requestAnimationFrame(d) }
    raf = requestAnimationFrame(d)
    const key = (e: KeyboardEvent) => { if (e.code === 'Space' && !e.repeat) tap(e) }
    addEventListener('keydown', key)
    return () => { clearInterval(iv); cancelAnimationFrame(raf); removeEventListener('keydown', key) }
  }, [phase, score])
  useEffect(() => { void loadSamples(); return () => { player.current?.stop(); stopAll() } }, [])
  const avg = () => scores.current.reduce((a, b) => a + (b ?? 0), 0) / cfg.patterns.length
  const nextP = () => {
    if (i + 1 >= cfg.patterns.length) { addXp(Math.round(avg() / 8)); setOver(true); chime('win') } else { setI(i + 1); setPhase('idle'); setRes(null); setRuns(0) }
  }
  if (over) return <Finished score={avg()} title={exam ? `${Math.round(avg())} von 100 Punkten` : `${Math.round(avg())} % im Rhythmus`} text={avg() >= 80 ? 'Dein Puls ist stabil.' : 'Zähl beim nächsten Mal laut mit, das hilft sofort.'} onAgain={exam ? undefined : () => { scores.current = []; setI(0); setRuns(0); setPhase('idle'); setRes(null); setOver(false) }} onDone={() => onDone(avg())} label={doneLabel} />
  const busy = phase === 'listen' || phase === 'tap'
  const good = (res?.accuracy ?? 0) >= 80
  const more = !exam || (runs < 2 && (res?.accuracy ?? 0) < 100)
  return (
    <div class="drill">
      <div class="drill-top"><MicChip state={mic} level={level} /><Bar v={i} max={cfg.patterns.length} label="Fortschritt" /><span class="num">{i + 1}/{cfg.patterns.length}</span></div>
      <div class="rhythm-sheet" ref={ref} />
      <p class="feedback" role="status">
        {phase === 'result' && res ? `${res.accuracy} % getroffen. ${good ? 'Sehr sauber.' : res.wrong > 1 ? 'Es waren einige Klopfer zu viel.' : 'Achte auf den Klick und versuch es noch einmal.'}` : phase === 'tap' ? 'Klopf mit. Der Rhythmus kommt zweimal.' : phase === 'listen' ? 'Hör zu und zähl mit.' : exam ? 'Lies den Rhythmus in Ruhe. Du hast zwei Versuche.' : cfg.swing ? 'Swing: Spiel die Achtel lang-kurz.' : 'Hör dir den Rhythmus an oder klopf gleich los.'}
      </p>
      <div class="row wrap">
        {!exam && <button type="button" class="btn" disabled={busy || !ready} onClick={() => run('listen')}><Icon n="ear" s={20} />Anhören</button>}
        {(phase !== 'result' || more) && <button type="button" class={`btn ${phase === 'result' && good ? '' : 'primary'}`} disabled={busy || !ready} onClick={() => run('tap')}><Icon n="drum" s={20} />{phase === 'result' ? 'Nochmal klopfen' : 'Klopfen'}</button>}
        {!exam && <Stepper label="Tempo" value={tempo} min={40} max={132} step={4} onChange={setTempo} />}
        <span class="grow" />
        {phase === 'result' && <button type="button" class={`btn ${good || !more ? 'primary' : ''}`} onClick={nextP}>Weiter<Icon n="next" s={20} /></button>}
      </div>
      <button type="button" class={`pad${phase === 'tap' ? ' live' : ''}`} onPointerDown={tap} aria-label="Klopffläche">
        <Zupf hit={hit} secs={0.5} />
        {cnt > 0 ? <b class="pad-count">{cnt}</b> : <span>{phase === 'tap' ? 'Hier klopfen' : 'Klopffläche'}</span>}
      </button>
    </div>
  )
}

// ---------------------------------------------------------------- Gehörbildung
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
      <Keys from={a} to={b} marks={new Map(pick === null ? [] : q.keys.map((m) => [m, { cls: 'next', label: midiName(m, sys) }]))} />
    </div>
  )
}

// ---------------------------------------------------------------- Akkorde greifen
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

// ---------------------------------------------------------------- Anschlag
const TOUCH = { p: { name: 'leise', sign: 'p' }, mf: { name: 'mittel', sign: 'mf' }, f: { name: 'laut', sign: 'f' }, swell: { name: 'immer lauter', sign: 'p – f' } }
type Touch = keyof typeof TOUCH
const PHASES: Record<DynCfg['mode'], Touch[]> = { contrast: ['p', 'f'], levels: ['p', 'mf', 'f'], swell: ['swell'] }
const TONES = 5
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / (a.length || 1)
/** Lautstärken einer Runde in Dezibel zu Punkten: 10 dB Abstand gelten als deutlich */
export function touchScore(mode: DynCfg['mode'], rec: number[][]): number {
  const lim = (x: number) => Math.max(0, Math.min(1, x))
  if (mode === 'swell') {
    const a = rec[0] ?? []
    const up = a.slice(1).filter((x, i) => x > a[i] - 0.5).length / Math.max(1, a.length - 1)
    return Math.round(100 * (0.6 * lim((mean(a.slice(-2)) - mean(a.slice(0, 2))) / 8) + 0.4 * up))
  }
  const m = rec.map(mean)
  if (mode === 'contrast') return Math.round(100 * lim((m[1] - m[0]) / 10))
  return Math.round(50 * (lim((m[1] - m[0]) / 4) + lim((m[2] - m[1]) / 4)))
}

/** Laut und leise: Jeder gespielte Ton ist eine Saite, die so weit ausschlägt, wie er laut war */
export function DynamicsDrill({ cfg, onDone, doneLabel, exam }: DrillProps<DynCfg>) {
  const sys = useStore((s) => s.settings.names)
  const mic = useMic()
  const heard = mic === 'on'
  const phases = PHASES[cfg.mode]
  // Ohne Mikrofon urteilst du selbst, dafür genügt eine Runde
  const total = heard ? cfg.rounds ?? 3 : 1
  const [n, setN] = useState(0)
  const [rec, setRec] = useState<number[][]>([[]])
  const [res, setRes] = useState<number | null>(null)
  const scores = useRef<number[]>([])
  const peak = useRef<{ t: number; v: number; midi: number } | null>(null)
  const at = useRef({ rec, res })
  at.current = { rec, res }
  useWakeLock()
  const put = (v: number, midi: number) => {
    const { rec: r, res: x } = at.current
    if (x !== null) return
    hear(midi, 'R')
    const next = r.map((a, i) => (i === r.length - 1 ? [...a, v] : a))
    if (next[next.length - 1].length < TONES) { setRec(next); return }
    if (next.length < phases.length) { setRec([...next, []]); return }
    setRec(next)
    const pts = touchScore(cfg.mode, next)
    scores.current[n] = pts
    setRes(pts)
    if (pts >= 80) chime()
  }
  useEffect(() => {
    if (!heard) return
    // Der lauteste Augenblick kurz nach dem Anschlag zählt
    return onFrame((f) => {
      const p = peak.current
      if (p) { p.v = Math.max(p.v, f.level); if (f.time - p.t > 0.18) { peak.current = null; put(p.v, p.midi) } }
      const o = f.onsets.filter((x) => x.strength > 0.3).sort((a, b) => b.strength - a.strength)[0]
      if (o && !peak.current) { touch(); peak.current = { t: o.time, v: f.level, midi: o.midi } }
    })
  }, [heard, n])
  const avg = mean(scores.current)
  if (n >= total) return <Finished score={avg} title={`${Math.round(avg)} ${exam ? 'von 100 Punkten' : '% Ausdruck'}`} text={avg >= 80 ? 'Der Unterschied ist deutlich zu hören.' : 'Übertreib beim nächsten Mal. Was sich zu viel anfühlt, klingt meist genau richtig.'} onAgain={exam ? undefined : () => { scores.current = []; setN(0); setRec([[]]); setRes(null) }} onDone={() => onDone(avg)} label={doneLabel} />
  const cur = phases[Math.min(rec.length, phases.length) - 1]
  const wide = (v: number) => Math.max(0.12, Math.min(1, (v + 52) / 38))
  const rate = (v: number) => { scores.current = [v]; for (let m = 60; m < 68; m += 2) hear(m, 'R'); setN(1) }
  return (
    <div class="drill">
      <div class="drill-top"><MicChip state={mic} />{total > 1 && <><Bar v={n} max={total} label="Fortschritt" /><span class="num">{n + 1}/{total}</span></>}</div>
      <div class="touch" role="img" aria-label={phases.map((p) => TOUCH[p].name).join(', dann ')}>
        {phases.map((p, i) => (
          <div class={`t-${p}${heard && res === null && i === rec.length - 1 ? ' on' : ''}`}>
            <span class="strings">{Array.from({ length: TONES }, (_, k) => {
              const v = rec[i]?.[k]
              return v === undefined ? <Saite up w={heard && res === null && i === rec.length - 1 && k === (rec[i]?.length ?? 0) ? 1 : 0} /> : <Saite up live style={{ width: `${Math.round(wide(v) * 34)}px` }} />
            })}</span>
            <b>{TOUCH[p].name}</b>
          </div>
        ))}
      </div>
      <p class="feedback" role="status">{!heard ? `Spiel C bis G ${phases.map((p) => TOUCH[p].name).join(', dann ')}. Wie deutlich war der Unterschied?` : res !== null ? `${res} von 100. ${res >= 80 ? 'Das hört jeder.' : res >= 50 ? 'Der Unterschied ist da, er darf größer sein.' : 'Kaum ein Unterschied. Lass beim Leisen nur das Gewicht der Finger sinken.'}` : `Spiel C bis G ${TOUCH[cur].name}, einen Ton nach dem anderen.`}</p>
      <Foot>
        {!heard && ([[45, 'Kaum'], [75, 'Etwas'], [100, 'Deutlich']] as [number, string][]).map(([v, t]) => <button type="button" class="btn" onClick={() => rate(v)}>{t}</button>)}
        {heard && res !== null && <button type="button" class="btn primary" onClick={() => { setRes(null); setRec([[]]); setN(n + 1) }}>{n + 1 < total ? 'Nächste Runde' : 'Weiter'}<Icon n="next" s={20} /></button>}
      </Foot>
      <Keys from={60} to={76} sound={false} cNames={false} marks={new Map([60, 62, 64, 65, 67].map((m, i) => [m, { cls: 'rh', label: heard && res === null && i !== (rec[rec.length - 1].length % TONES) ? undefined : midiName(m, sys) }]))} />
    </div>
  )
}

// ---------------------------------------------------------------- Jam
/** Im Test müssen mindestens so viele Takte geklungen haben */
const JAM_BARS = 8
export function Jam({ jam, onDone, doneLabel, exam }: { jam: JamDef; onDone: () => void; doneLabel?: string; exam?: boolean }) {
  const set = useStore((s) => s.settings)
  const [on, setOn] = useState(false)
  const [bpm, setBpm] = useState(jam.tempo)
  const [pos, setPos] = useState({ bar: 0, beat: -1 })
  const [labels, setLabels] = useState(true)
  const [bars, setBars] = useState(0)
  const tempo = useRef(bpm)
  tempo.current = bpm
  useWakeLock()
  useEffect(() => { void loadSamples(); return stopAll }, [])
  useEffect(() => {
    if (!on) return
    const c = audioCtx()
    let t = c.currentTime + 0.3
    let step = -8 // ein Takt Vorzähler in Achteln
    let prev: number[] | null = null
    const swing = jam.style === 'blues' || jam.style === 'swing'
    const vis: number[] = []
    const iv = setInterval(() => {
      while (t < c.currentTime + 0.25) {
        const e = 60 / tempo.current / 2
        const beat = Math.floor((((step % 8) + 8) % 8) / 2)
        const off = ((step % 2) + 2) % 2
        const when = t
        if (step < 0) { if (!off) click(when, beat === 0) } else {
          const bi = Math.floor(step / 8) % jam.chords.length
          const name = jam.chords[bi]
          const ch = parseChord(name)
          if (step % 8 === 0) prev = nearestVoicing(name, prev, 57).slice(0, 4)
          const root = 36 + ((ch.bass + 12 - 4) % 12) + 4
          const p8 = step % 8
          const long = 60 / tempo.current
          if (jam.style === 'ballad') {
            if (p8 === 0) { playNote(root, when, long * 3.8, 0.55); playChord(prev!, when, long * 3.6, 0.22) }
            if (p8 === 4) playNote(root + 7, when, long * 1.8, 0.35)
            if (!off) drum('hat', when, 0.25)
            if (p8 === 0) drum('kick', when, 0.4)
            if (p8 === 4) drum('snare', when, 0.14)
          } else if (jam.style === 'pop') {
            if ([0, 3, 4, 7].includes(p8)) playNote(root, when, long * 0.6, 0.55)
            if (p8 === 0 || p8 === 3) playChord(prev!, when, long * 1.3, 0.2)
            if (p8 === 0 || p8 === 5) drum('kick', when, 0.55)
            if (p8 === 2 || p8 === 6) drum('snare', when, 0.3)
            drum('hat', when, off ? 0.2 : 0.32)
          } else {
            const walk = jam.style === 'blues' ? [0, 4, 7, 9] : [0, ch.intervals[1], 7, ch.intervals[3] ?? 9]
            if (!off) playNote(root + walk[beat], when, long * 0.9, 0.55)
            if (p8 === 3 || (p8 === 0 && jam.style === 'swing')) playChord(prev!, when, long * 0.35, 0.24)
            if (!off || beat % 2 === 1) drum('hat', when, beat % 2 ? 0.42 : 0.28)
            if (p8 === 2 || p8 === 6) drum('snare', when, 0.1)
            if (p8 === 0 || p8 === 4) drum('kick', when, 0.28)
          }
          if (!off) vis.push(window.setTimeout(() => { setPos({ bar: bi, beat }); if (beat === 0) setBars((x) => x + 1) }, Math.max(0, (when - c.currentTime) * 1000)))
        }
        t += swing ? (off ? e * 2 * (1 / 3) : e * 2 * (2 / 3)) : e
        step++
        touch()
      }
    }, 25)
    return () => { clearInterval(iv); vis.forEach(clearTimeout); stopAll(); setPos({ bar: 0, beat: -1 }) }
  }, [on, jam])
  const marks = new Map<number, KeyMark>()
  const cur = parseChord(jam.chords[pos.bar])
  const tones = cur.intervals.map((i) => (cur.root + i) % 12)
  for (let m = 60; m <= 88; m++) {
    const pc = m % 12
    if (!jam.scale.includes(pc)) continue
    marks.set(m, { cls: `scale${pos.beat >= 0 && tones.includes(pc) ? ' tone' : ''}${pc === jam.root ? ' root' : ''}`, label: labels ? midiName(m, set.names, pc !== 6) : undefined })
  }
  const finish = () => { setOn(false); if (bars >= 4) { count('jams'); addXp(Math.min(25, 5 + bars)); checkBadges() } onDone() }
  const cols = jam.chords.length > 8 ? 4 : Math.min(4, jam.chords.length)
  const wait = exam && bars < JAM_BARS
  return (
    <div class="drill jam">
      <div class="row wrap">
        <button type="button" class="btn primary" onClick={() => { setOn(!on) }}>{on ? <><Icon n="stop" s={20} />Stopp</> : <><Icon n="play" s={20} fill />Begleitung starten</>}</button>
        {!exam && <Stepper label="Tempo" value={bpm} min={50} max={160} step={4} onChange={setBpm} fmt={(v) => `${v} BPM`} />}
        <button type="button" class="btn" aria-pressed={labels} onClick={() => setLabels(!labels)}>{labels ? 'Namen ausblenden' : 'Namen zeigen'}</button>
        <span class="grow" />
        <button type="button" class={`btn${exam && !wait ? ' primary' : ''}`} disabled={wait} onClick={finish}>{wait ? `Noch ${JAM_BARS - bars} Takte` : doneLabel ?? 'Fertig'}{!wait && <Icon n="next" s={20} />}</button>
      </div>
      <div class="jam-grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
        {jam.chords.map((c, i) => { const cur = pos.beat >= 0 && i === pos.bar; return <div class={`jam-bar${cur ? ' on' : ''}`}><b>{chordLabel(c, set.names)}</b><span class="beats">{[0, 1, 2, 3].map((k) => <i class={cur && k === pos.beat ? 'on' : ''} />)}</span><Saite w={1} live={cur} /></div> })}
      </div>
      <p class="feedback">Tonvorrat: <b>{jam.scaleName}</b>. Kräftig markierte Tasten gehören zum aktuellen Akkord, dort landest du am besten.</p>
      <Keys from={60} to={88} marks={marks} tall />
    </div>
  )
}
