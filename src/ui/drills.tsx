import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { audioCtx, chime, click, drum, loadSamples, playChord, playNote, stopAll } from '../audio/engine.ts'
import { onFrame } from '../audio/mic.ts'
import type { ChordsCfg, EarCfg, JamDef, NotesCfg, RhythmCfg } from '../content/index.ts'
import { chordLabel, chordNoteNames, nearestVoicing, parseChord, voicing } from '../music/chords.ts'
import { isBlack, midiName, midiPitch, pitchKey } from '../music/pitch.ts'
import { parseScore, type PieceDef } from '../music/score.ts'
import { Player, type Result } from '../practice/player.ts'
import { addXp, checkBadges, count, highscore, progressQuest, recordNote } from '../state/game.ts'
import { store, useStore } from '../state/store.ts'
import { touch } from '../state/timer.ts'
import { Bar, Icon, Stepper, useMic, useWakeLock } from './kit.tsx'
import { Keys, keyRange, type KeyMark } from './keys.tsx'
import { MicChip, useSheet } from './practice.tsx'

export interface DrillProps<C> { cfg: C; onDone: (score: number) => void; doneLabel?: string }

function Finished({ title, text, onAgain, onDone, label }: { title: string; text: string; onAgain: () => void; onDone: () => void; label?: string }) {
  return (
    <div class="finished" role="status">
      <h2>{title}</h2><p>{text}</p>
      <div class="row center wrap"><button type="button" class="btn" onClick={onAgain}><Icon n="redo" s={20} />Noch einmal</button><button type="button" class="btn primary" onClick={onDone}>{label ?? 'Weiter'}<Icon n="next" s={20} /></button></div>
    </div>
  )
}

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

export function NotesDrill({ cfg, onDone, doneLabel, timed }: DrillProps<NotesCfg> & { timed?: number }) {
  const total = cfg.count ?? 14
  const sys = useStore((s) => s.settings.names)
  const [q, setQ] = useState(() => pickNote(cfg, store.get().noteStats, null))
  const [n, setN] = useState(0)
  const [ok, setOk] = useState(0)
  const [state, setState] = useState<'ask' | 'right' | 'wrong'>('ask')
  const [left, setLeft] = useState(timed ?? 0)
  const [over, setOver] = useState(false)
  const tries = useRef(0)
  const lock = useRef(false)
  const score = useMemo(() => {
    const k = pitchKey(midiPitch(q.midi, q.flat))
    return parseScore({ id: `q${q.midi}`, title: 'Welche Note?', key: 'C', time: [4, 4], tempo: 60, rh: q.clef === 'treble' ? `${k}/1` : 's/1', lh: q.clef === 'bass' ? `${k}/1` : 's/1' })
  }, [q])
  const { ref } = useSheet(score, { names: state !== 'ask', fingers: false, zoom: 1.7, maxBars: 1 })
  const { mic, level } = useOnsets(!over, (m, s) => answer(m, s))
  useWakeLock()
  useEffect(() => { void loadSamples() }, [])
  useEffect(() => {
    if (!timed || over) return
    const iv = setInterval(() => setLeft((x) => x - 1), 1000)
    return () => clearInterval(iv)
  }, [over])
  useEffect(() => { if (timed && left <= 0 && !over) end(ok) }, [left])

  const end = (good: number) => {
    setOver(true)
    if (timed) { if (highscore('notes', good)) addXp(15); addXp(good) } else addXp(Math.round((good / total) * 12))
    checkBadges()
    chime('win')
  }
  const answer = (m: number, strength = 1) => {
    if (lock.current || over) return
    if (m === q.midi) {
      lock.current = true
      const clean = tries.current === 0
      recordNote(q.midi, q.clef, clean)
      progressQuest('notes')
      const good = ok + (clean ? 1 : 0)
      setOk(good)
      setState('right')
      setTimeout(() => {
        lock.current = false
        tries.current = 0
        setState('ask')
        if (!timed && n + 1 >= total) { setN(n + 1); end(good); return }
        setN(n + 1)
        setQ(pickNote(cfg, store.get().noteStats, q.midi))
      }, clean ? 350 : 900)
      return
    }
    if (strength < 0.45 || [12, 19, 24].includes(Math.abs(m - q.midi)) && strength < 0.8) return
    tries.current++
    setState('wrong')
  }
  const [a, b] = keyRange(cfg.from, cfg.to, 17)
  const marks = new Map<number, KeyMark>()
  if (state !== 'ask') marks.set(q.midi, { cls: state === 'right' ? 'good' : 'next', label: midiName(q.midi, sys, q.flat) })
  if (over) {
    const best = store.get().highscores.notes ?? 0
    return <Finished title={timed ? `${ok} Noten in einer Minute` : `${ok} von ${total} auf Anhieb`} text={timed ? `Deine Bestmarke: ${best}` : ok >= total * 0.8 ? 'Dein Notenlesen wird sicherer.' : 'Unsichere Noten kommen ab jetzt öfter dran.'}
      onAgain={() => { setN(0); setOk(0); setLeft(timed ?? 0); setOver(false) }} onDone={() => onDone(timed ? 100 : (ok / total) * 100)} label={doneLabel} />
  }
  return (
    <div class="drill">
      <div class="drill-top"><MicChip state={mic} level={level} />{timed ? <span class="big-num">{Math.max(0, left)} s</span> : <Bar v={n} max={total} label="Fortschritt" />}<span class="num">{timed ? `${ok} Punkte` : `${n}/${total}`}</span></div>
      <div class={`note-card ${state}`}><div ref={ref} class="mini-sheet" /></div>
      <p class="feedback" role="status">{state === 'right' ? `Richtig: ${midiName(q.midi, sys, q.flat)}` : state === 'wrong' ? `Das war eine andere Taste. Gesucht ist ${midiName(q.midi, sys, q.flat)}.` : mic === 'on' ? 'Spiel die Note auf deinem Klavier.' : 'Tippe auf die passende Taste.'}</p>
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

export function RhythmDrill({ cfg, onDone, doneLabel }: DrillProps<RhythmCfg>) {
  const [i, setI] = useState(0)
  const [phase, setPhase] = useState<'idle' | 'listen' | 'tap' | 'result'>('idle')
  const [res, setRes] = useState<Result | null>(null)
  const [cnt, setCnt] = useState(0)
  const [tempo, setTempo] = useState(cfg.tempo)
  const [over, setOver] = useState(false)
  const [hit, setHit] = useState(0)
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
        setPhase('result')
      },
    })
    player.current = p
    p.start({ mode: kind === 'tap' ? 'tempo' : 'listen', hands: ['R'], from: 0, to: score.bars.length - 1, bpm: tempo, strict: 'normal', listening: true, metronome: true, accompany: false, countIn: true })
  }
  const tapAt = (t: number) => {
    lastTap.current = t
    setHit((h) => h + 1)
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
    if (i + 1 >= cfg.patterns.length) { addXp(Math.round(avg() / 8)); setOver(true); chime('win') } else { setI(i + 1); setPhase('idle'); setRes(null) }
  }
  if (over) return <Finished title={`${Math.round(avg())} % im Rhythmus`} text={avg() >= 80 ? 'Dein Puls ist stabil.' : 'Zähl beim nächsten Mal laut mit, das hilft sofort.'} onAgain={() => { scores.current = []; setI(0); setPhase('idle'); setRes(null); setOver(false) }} onDone={() => onDone(avg())} label={doneLabel} />
  const busy = phase === 'listen' || phase === 'tap'
  return (
    <div class="drill">
      <div class="drill-top"><MicChip state={mic} level={level} /><Bar v={i} max={cfg.patterns.length} label="Fortschritt" /><span class="num">{i + 1}/{cfg.patterns.length}</span></div>
      <div class="rhythm-sheet" ref={ref} />
      <p class="feedback" role="status">
        {phase === 'result' && res ? `${res.accuracy} % getroffen. ${res.accuracy >= 80 ? 'Sehr sauber.' : res.wrong > 1 ? 'Es waren einige Klopfer zu viel.' : 'Achte auf den Klick und versuch es noch einmal.'}` : phase === 'tap' ? 'Klopf mit. Der Rhythmus kommt zweimal.' : phase === 'listen' ? 'Hör zu und zähl mit.' : cfg.swing ? 'Swing: Spiel die Achtel lang-kurz.' : 'Hör dir den Rhythmus an oder klopf gleich los.'}
      </p>
      <div class="row center wrap">
        <button type="button" class="btn" disabled={busy || !ready} onClick={() => run('listen')}><Icon n="ear" s={20} />Anhören</button>
        <button type="button" class={`btn ${phase === 'result' && (res?.accuracy ?? 0) >= 80 ? '' : 'primary'}`} disabled={busy || !ready} onClick={() => run('tap')}><Icon n="drum" s={20} />{phase === 'result' ? 'Nochmal klopfen' : 'Klopfen'}</button>
        <Stepper label="Tempo" value={tempo} min={40} max={132} step={4} onChange={setTempo} />
        {phase === 'result' && <button type="button" class={`btn ${(res?.accuracy ?? 0) >= 80 ? 'primary' : ''}`} onClick={nextP}>Weiter<Icon n="next" s={20} /></button>}
      </div>
      <button type="button" class={`pad${phase === 'tap' ? ' live' : ''}`} onPointerDown={tap} aria-label="Klopffläche">
        {cnt > 0 ? <b class="pad-count">{cnt}</b> : <span key={hit} class={hit ? 'pulse' : ''}>{phase === 'tap' ? 'Hier klopfen' : 'Klopffläche'}</span>}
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

export function EarDrill({ cfg, onDone, doneLabel }: DrillProps<EarCfg>) {
  const total = cfg.count ?? 8
  const sys = useStore((s) => s.settings.names)
  const [n, setN] = useState(0)
  const [q, setQ] = useState<EarQ>(() => earQuestion(cfg.mode, 0))
  const [pick, setPick] = useState<number | null>(null)
  const [ok, setOk] = useState(0)
  const [started, setStarted] = useState(false)
  const run = useRef(0)
  const over = n >= total
  useEffect(() => { void loadSamples(); return stopAll }, [])
  const choose = (i: number) => {
    if (pick !== null) return
    setPick(i)
    if (i === q.c) { setOk(ok + 1); run.current++; progressQuest('ear'); highscore('ear', run.current); checkBadges() } else run.current = 0
  }
  const nextQ = () => {
    setPick(null)
    setN(n + 1)
    if (n + 1 >= total) { addXp(ok * 2); return }
    const x = earQuestion(cfg.mode, n + 1)
    setQ(x)
    stopAll()
    setTimeout(x.play, 180)
  }
  if (over) return <Finished title={`${ok} von ${total} richtig gehört`} text={ok >= total * 0.8 ? 'Dein Gehör ist auf Zack.' : 'Sing die Töne nach, bevor du antwortest. Das schärft das Ohr.'} onAgain={() => { setN(0); setOk(0); setPick(null); setQ(earQuestion(cfg.mode, 0)); setStarted(false) }} onDone={() => onDone((ok / total) * 100)} label={doneLabel} />
  const [a, b] = keyRange(Math.min(...q.keys, 55), Math.max(...q.keys, 76), 24)
  return (
    <div class="drill">
      <div class="drill-top"><Bar v={n} max={total} label="Fortschritt" /><span class="num">{n + 1}/{total}</span></div>
      <div class="ear-stage"><button type="button" class="ear-play" onClick={() => { setStarted(true); stopAll(); q.play() }}><Icon n="play" s={44} fill /><span>{started ? 'Noch einmal hören' : 'Anhören'}</span></button></div>
      <div class="answers">{q.answers.map((t, i) => <button type="button" class={`answer${pick !== null ? (i === q.c ? ' right' : i === pick ? ' wrong' : ' dim') : ''}`} disabled={!started || pick !== null} onClick={() => choose(i)}>{t}</button>)}</div>
      <p class="feedback" role="status">{pick === null ? 'Hör in Ruhe zu. Du kannst beliebig oft wiederholen.' : `${pick === q.c ? 'Richtig.' : `Es war: ${q.answers[q.c]}.`} ${q.why}`}</p>
      {pick !== null && <button type="button" class="btn primary mid" onClick={nextQ}>Weiter<Icon n="next" s={20} /></button>}
      <span class="grow" />
      <Keys from={a} to={b} marks={new Map(pick === null ? [] : q.keys.map((m) => [m, { cls: 'next', label: midiName(m, sys) }]))} />
    </div>
  )
}

// ---------------------------------------------------------------- Akkorde greifen
export function ChordsDrill({ cfg, onDone, doneLabel }: DrillProps<ChordsCfg>) {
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
  const recent = useRef(new Map<number, number>())
  const over = n >= total
  const name = order[Math.min(n, total - 1)]
  const chord = parseChord(name)
  const pcs = [...new Set(chord.intervals.map((i) => (chord.root + i) % 12))]
  const { mic, level } = useOnsets(!over, (m, s, t) => hear(m, s, t))
  useWakeLock()
  useEffect(() => { void loadSamples() }, [])
  const win_ = () => {
    setWin(true)
    count('chords')
    progressQuest('chords')
    checkBadges()
    const good = ok + (help ? 0 : 1)
    setOk(good)
    setTimeout(() => {
      recent.current.clear()
      setGot([])
      setHelp(false)
      setWin(false)
      setBad(null)
      setN(n + 1)
      if (n + 1 >= total) { addXp(good * 2); chime('win') }
    }, 900)
  }
  const hear = (m: number, s: number, t: number, tap = false) => {
    if (win || over) return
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
    if (missing === 0 || (!tap && pcs.length > 3 && missing === 1 && set.strict === 'locker')) win_()
  }
  if (over) return <Finished title={`${ok} von ${total} ohne Hilfe`} text={ok >= total * 0.8 ? 'Die Griffe sitzen.' : 'Schau dir unsichere Akkorde im Lexikon an.'} onAgain={() => { setN(0); setOk(0); setGot([]) }} onDone={() => onDone((ok / total) * 100)} label={doneLabel} />
  const shape = voicing(name, 0, 57)
  const marks = new Map<number, KeyMark>()
  if (help || win) shape.forEach((m) => marks.set(m, { cls: 'next', label: midiName(m, set.names, chord.flats) }))
  got.forEach((m) => marks.set(m, { cls: 'good' }))
  if (bad !== null) marks.set(bad, { cls: 'bad' })
  return (
    <div class="drill">
      <div class="drill-top"><MicChip state={mic} level={level} /><Bar v={n} max={total} label="Fortschritt" /><span class="num">{n + 1}/{total}</span></div>
      <div class={`chord-stage${win ? ' win' : ''}`}><b>{chordLabel(name, set.names)}</b><span class="muted">{help || win ? chordNoteNames(name, set.names).join(' – ') : 'Lage und Umkehrung sind frei.'}</span></div>
      <p class="feedback" role="status">{win ? 'Richtig gegriffen.' : bad !== null ? `${midiName(bad, set.names, chord.flats)} gehört nicht zu diesem Akkord.` : mic === 'on' ? 'Spiel den Akkord auf deinem Klavier.' : 'Greif den Akkord am Klavier oder tippe die Töne an.'}</p>
      <div class="row center wrap">
        <button type="button" class="btn" onClick={() => { setHelp(true); playChord(shape, 0, 1.6) }}><Icon n="eye" s={20} />Zeigen und hören</button>
        {mic !== 'on' && <button type="button" class="btn primary" disabled={win} onClick={win_}>Gegriffen</button>}
        {mic === 'on' && help && <button type="button" class="btn" disabled={win} onClick={win_}>Weiter</button>}
      </div>
      <span class="grow" />
      <Keys from={53} to={84} marks={marks} onTap={(m) => { setBad(null); hear(m, 1, performance.now() / 1000, true) }} />
    </div>
  )
}

// ---------------------------------------------------------------- Jam
export function Jam({ jam, onDone, doneLabel }: { jam: JamDef; onDone: () => void; doneLabel?: string }) {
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
  return (
    <div class="drill jam">
      <div class="row wrap">
        <button type="button" class="btn primary" onClick={() => { setOn(!on) }}>{on ? <><Icon n="stop" s={20} />Stopp</> : <><Icon n="play" s={20} fill />Begleitung starten</>}</button>
        <Stepper label="Tempo" value={bpm} min={50} max={160} step={4} onChange={setBpm} fmt={(v) => `${v} BPM`} />
        <button type="button" class="btn" aria-pressed={labels} onClick={() => setLabels(!labels)}>{labels ? 'Namen ausblenden' : 'Namen zeigen'}</button>
        <span class="grow" />
        <button type="button" class="btn" onClick={finish}>{doneLabel ?? 'Fertig'}<Icon n="next" s={20} /></button>
      </div>
      <div class="jam-grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
        {jam.chords.map((c, i) => <div class={`jam-bar${pos.beat >= 0 && i === pos.bar ? ' on' : ''}`}><b>{chordLabel(c, set.names)}</b><span class="beats">{[0, 1, 2, 3].map((k) => <i class={i === pos.bar && k === pos.beat ? 'on' : ''} />)}</span></div>)}
      </div>
      <p class="feedback">Tonvorrat: <b>{jam.scaleName}</b>. Kräftig markierte Tasten gehören zum aktuellen Akkord, dort landest du am besten.</p>
      <Keys from={60} to={88} marks={marks} tall />
    </div>
  )
}
