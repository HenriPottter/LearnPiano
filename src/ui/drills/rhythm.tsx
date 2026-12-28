import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { audioCtx, chime, click, loadSamples, playNote, stopAll } from '../../audio/engine.ts'
import type { RhythmCfg } from '../../content/index.ts'
import { parseScore, type PieceDef } from '../../music/score.ts'
import { Player, type Result } from '../../practice/player.ts'
import { addXp, checkBadges, highscore, progressQuest } from '../../state/game.ts'
import { hear } from '../../state/session.ts'
import { touch } from '../../state/timer.ts'
import { Bar, Icon, Stepper, useFreshAudio, useWakeLock } from '../kit.tsx'
import { MicChip, useSheet } from '../practice.tsx'
import { Zupf } from '../saite.tsx'
import { type DrillProps, Finished, useOnsets } from './shared.tsx'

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
  useFreshAudio(() => { if (phase === 'listen' || phase === 'tap') { player.current?.stop(); sheet.current?.setCursor(null); setPhase('idle') } })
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
