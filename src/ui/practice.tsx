import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import { audioCtx, chime, click, loadSamples, playNote, stopAll, unlock } from '../audio/engine.ts'
import { onFrame } from '../audio/mic.ts'
import { midiName, pitchName } from '../music/pitch.ts'
import type { NoteEvent, Score } from '../music/score.ts'
import { Player, type PlayMode, type Result } from '../practice/player.ts'
import { setSettings, useStore } from '../state/store.ts'
import { hear } from '../state/session.ts'
import { touch } from '../state/timer.ts'
import { Lauschsaite, Saite, type Weight } from './saite.tsx'
import { Icon, Md, Modal, Seg, Stars, Stepper, Switch, useMic, useWakeLock } from './kit.tsx'
import { Keys, keyRange, type KeyMark } from './keys.tsx'
import { loadVex, Sheet } from './sheet.ts'

type HandSel = 'R' | 'L' | 'both'
const RATE: [number, string, string][] = [[1, 'Holprig', 'Viele Stellen waren unsicher'], [2, 'Geht so', 'Mit kleinen Fehlern durchgekommen'], [3, 'Sitzt', 'Flüssig und sicher']]
/** Selbsteinschätzung: Je sicherer es war, desto dicker die Saite */
const Rate = ({ onPick }: { onPick: (n: number) => void }) => (
  <div class="rate">{RATE.map(([n, t, d]) => <button type="button" class="card-btn" onClick={() => onPick(n)}><b>{t}</b><Stars n={n} /><small>{d}</small><Saite w={n as Weight} /></button>)}</div>
)
/** Punkte im Test bei Selbsteinschätzung */
const SELF = [0, 45, 75, 100]
/** Zwei Sterne reichen immer für 80 Punkte, sonst zählen Treffer zu 70 und Takt zu 30 Prozent */
export const examScore = (r: Pick<Result, 'accuracy' | 'timing' | 'stars' | 'selfRate'>, rated: number) =>
  r.selfRate ? SELF[rated] : Math.round(Math.max(r.accuracy * 0.7 + r.timing * 0.3, [0, 0, 80, 92][r.stars]))
/** So lange wartet die Hilfe auf der Klaviatur, je nach Stufe in Notenlesen */
const HINT_MS = [0, 1500, 3000, 5000]

/** Notenblatt, das sich bei Größen- und Einstellungsänderungen neu setzt */
export function useSheet(score: Score, opts: { names: boolean; fingers: boolean; zoom?: number; maxBars?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const sheet = useRef<Sheet | null>(null)
  const [ready, setReady] = useState(0)
  const s = useStore((x) => x.settings)
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = ref.current!
    const ro = new ResizeObserver(() => setW(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    let live = true
    void loadVex().then(() => {
      if (!live || !ref.current || !ref.current.clientWidth) return
      sheet.current ??= new Sheet(ref.current)
      const small = ref.current.clientWidth < 700
      sheet.current.render(score, { names: opts.names, fingers: opts.fingers, chords: true, zoom: (opts.zoom ?? s.zoom) * (small ? 0.82 : 1), sys: s.names, maxBars: opts.maxBars })
      setReady((n) => n + 1)
    })
    return () => { live = false }
  }, [score, opts.names, opts.fingers, opts.zoom ?? s.zoom, s.names, w])
  return { ref, sheet, ready }
}

export interface PracticeProps {
  score: Score
  hands?: HandSel
  /** Startwert in Prozent */
  tempo?: number
  body?: string
  onResult?: (r: Result, stars: number) => void
  /** Beschriftung und Aktion des Weiter-Knopfs */
  next?: { label: string; go: () => void }
  /** Neue Zeile vom Blatt: keine Tonnamen, Hilfe erst nach kurzer Zeit */
  sight?: boolean
  extra?: ComponentChildren
}

export function Practice({ score, hands: h0, tempo: t0 = 100, body, onResult, next, sight, extra }: PracticeProps) {
  const set = useStore((s) => s.settings)
  const reading = useStore((s) => s.skills.noten.level)
  const mic = useMic()
  const micOn = mic === 'on'
  useWakeLock()

  const two = score.hands.length === 2 && score.events.some((e) => e.hand === 'L')
  const hasR = score.events.some((e) => e.hand === 'R')
  const [hands, setHands] = useState<HandSel>(h0 && two ? h0 : !hasR ? 'L' : two ? 'both' : 'R')
  const [mode, setMode] = useState<PlayMode>('wait')
  const [pct, setPct] = useState(t0)
  const [metro, setMetro] = useState(true)
  const [loop, setLoop] = useState<[number, number] | null>(null)
  const [ramp, setRamp] = useState(false)
  const [accomp, setAccomp] = useState<boolean | null>(null)
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const [rated, setRated] = useState(0)
  const [count, setCount] = useState(0)
  const [show, setShow] = useState(false)
  const [marks, setMarks] = useState<Map<number, KeyMark>>(new Map())
  const [prompt, setPrompt] = useState<NoteEvent[]>([])
  const [hint, setHint] = useState(true)
  const [level, setLevel] = useState(-90)
  const [again, setAgain] = useState(0)

  // Hilfe verschwindet mit wachsendem Können
  const names = set.noteNames === 'on' || (set.noteNames === 'auto' && reading < 1 && !sight)
  const delay = !set.keyHints ? Infinity : HINT_MS[Math.min(3, Math.max(reading, sight ? 1 : 0))]
  const mayAccomp = !micOn || set.headphones
  const accompany = accomp ?? mayAccomp

  const { ref, sheet, ready } = useSheet(score, { names, fingers: set.fingers })
  const player = useRef<Player | null>(null)
  const S = useRef({ marks: new Map<number, KeyMark>(), timers: [] as number[], next: [] as NoteEvent[] })
  const live = useRef({ mode, pct, loop, ramp, running })
  live.current = { mode, pct, loop, ramp, running }

  const range = useMemo(() => {
    const ms = score.events.map((e) => e.midi)
    return keyRange(Math.min(...ms, 60), Math.max(...ms, 71), 24)
  }, [score])

  const paint = (m: Map<number, KeyMark>) => { S.current.marks = m; setMarks(new Map(m)) }
  const lbl = (n: NoteEvent) => ({ cls: n.hand === 'R' ? 'rh' : 'lh', label: n.finger && set.fingers ? String(n.finger) : pitchName(n.pitch, set.names) })
  const showNext = (ns: NoteEvent[], visible: boolean) => {
    const m = new Map<number, KeyMark>()
    if (visible) for (const n of ns) m.set(n.midi, lbl(n))
    paint(m)
  }
  const later = (f: () => void, ms: number) => { S.current.timers.push(window.setTimeout(f, ms)) }
  const clearTimers = () => { S.current.timers.forEach(clearTimeout); S.current.timers = [] }

  const begin = (m: PlayMode, over: Partial<{ pct: number; loop: [number, number] | null; hands: HandSel }> = {}) => {
    clearTimers()
    player.current?.stop()
    stopAll()
    sheet.current?.clearMarks()
    setResult(null)
    setRated(0)
    setCount(0)
    const range2 = over.loop !== undefined ? over.loop : live.current.loop
    const hs = over.hands ?? hands
    const p = new Player(score, {
      now: () => audioCtx().currentTime,
      play: (midi, when, dur, vel) => playNote(midi, when, dur, vel),
      click,
    }, {
      mark: (r, k) => sheet.current?.mark(r, k),
      keys: (ns, kind) => {
        if (kind === 'sound') { showNext(ns, live.current.mode === 'listen' || (delay < 2000)); return }
        clearTimers()
        S.current.next = ns
        setPrompt(ns)
        sheet.current?.setCursor(ns[0].start)
        setHint(delay === 0)
        showNext(ns, delay === 0)
        if (delay > 0 && delay < Infinity) later(() => { setHint(true); showNext(ns, true) }, delay)
      },
      wrong: (midi) => {
        const x = new Map(S.current.marks)
        x.set(midi, { cls: 'bad', label: midiName(midi, set.names) })
        paint(x)
        later(() => { const y = new Map(S.current.marks); if (y.get(midi)?.cls === 'bad') { y.delete(midi); paint(y) } }, 600)
      },
      right: (midi, hand) => {
        hear(midi, hand)
        if (live.current.mode === 'tempo') return
        const x = new Map(S.current.marks)
        x.set(midi, { cls: 'good' })
        paint(x)
      },
      count: (n) => { setCount(n); later(() => setCount((c) => (c === n ? 0 : c)), 700) },
      end: (r) => finish(r),
    })
    player.current = p
    setRunning(true)
    const q = over.pct ?? live.current.pct
    p.start({
      mode: m, hands: m === 'listen' ? (hs === 'both' ? score.hands : [hs]) : hs === 'both' ? score.hands : [hs],
      from: range2?.[0] ?? 0, to: range2?.[1] ?? score.bars.length - 1,
      bpm: Math.max(20, Math.round((score.def.tempo * q) / 100)), strict: set.strict, listening: micOn,
      metronome: metro && m === 'tempo', accompany: accompany && hs !== 'both', countIn: m === 'tempo',
    })
  }
  const halt = () => {
    clearTimers()
    player.current?.stop()
    stopAll()
    setRunning(false)
    setCount(0)
    paint(new Map())
    sheet.current?.setCursor(null)
  }
  const done = (r: Result, stars: number) => {
    setRated(stars)
    // Ohne Erkennung gelten die Noten des Blatts als gespielt
    if (r.selfRate && r.mode === 'tempo') for (const e of score.events.slice(0, 24)) hear(e.midi, e.hand)
    onResult?.(r, stars)
  }
  const finish = (r: Result) => {
    clearTimers()
    setRunning(false)
    paint(new Map())
    sheet.current?.setCursor(null)
    if (r.mode === 'listen') return
    const L = live.current
    if (r.mode === 'tempo' && L.loop && !r.selfRate) {
      // Schleife läuft weiter; nach einem guten Durchgang auf Wunsch schneller
      let p = L.pct
      if (L.ramp && r.stars >= 2 && p < 100) { p = Math.min(100, p + 5); setPct(p) }
      setResult(r)
      setRated(r.stars)
      later(() => begin('tempo', { pct: p }), 1600)
      return
    }
    setResult(r)
    if (!r.selfRate) {
      done(r, r.mode === 'wait' ? Math.min(3, r.stars) : r.stars)
      if (r.stars >= 2) chime(r.stars === 3 ? 'win' : 'ok')
    }
  }

  // Mikrofon an den Player anschließen
  useEffect(() => {
    if (!micOn) return
    let k = 0
    return onFrame((f) => {
      if (k++ % 4 === 0) setLevel(f.level)
      for (const o of f.onsets) { touch(); player.current?.note(o.midi, o.strength, o.time, 'mic') }
    })
  }, [micOn])

  // Takt: Player weiterschalten und Cursor bewegen
  useEffect(() => {
    if (!running) return
    const iv = window.setInterval(() => player.current?.tick(), 20)
    let raf = 0
    const draw = () => {
      const p = player.current
      if (p?.running && live.current.mode !== 'wait') sheet.current?.setCursor(p.position())
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => { clearInterval(iv); cancelAnimationFrame(raf) }
  }, [running, again])

  // Übungsmodus startet von selbst, sobald die Noten stehen
  const key = `${ready}|${hands}|${mode}|${micOn}|${loop?.join('-')}|${accompany}|${set.strict}|${set.keyHints}`
  useEffect(() => {
    if (!ready) return
    sheet.current?.setLoop(loop ? loop[0] : null, loop?.[1])
    halt()
    setResult(null)
    if (mode === 'wait') { begin('wait'); setAgain((n) => n + 1) }
  }, [key])
  useEffect(() => {
    // Haken für die automatischen Tests (e2e/run.mjs)
    ;(window as unknown as { __score?: unknown }).__score = Object.assign(() => score.events, { def: score.def })
  }, [score])
  useEffect(() => { void loadSamples(); return () => { clearTimers(); player.current?.stop(); stopAll() } }, [score])
  useLayoutEffect(() => { if (sheet.current) sheet.current.onBar = pickBar })

  const pickBar = (b: number) => {
    setLoop((l) => (!l || l[0] !== l[1] ? [b, b] : b === l[0] ? null : [Math.min(l[0], b), Math.max(l[0], b)]))
  }
  const start = () => { void unlock(); if (running && mode !== 'wait') halt(); else { begin(mode); setAgain((n) => n + 1) } }
  const tap = (m: number) => {
    touch()
    player.current?.note(m, 1, audioCtx().currentTime, 'tap')
  }

  const num = (i: number) => score.bars[i].number
  const weak = result?.weakBars.filter((b) => score.bars[b]) ?? []

  return (
    <div class="practice">
      {body && <div class="tip"><Md text={body} /></div>}
      <div class="p-tools">
        <Seg label="Modus" value={mode} onChange={setMode} options={[['listen', <><Icon n="ear" s={20} /><span>Anhören</span></>, 'Anhören'], ['wait', <><Icon n="target" s={20} /><span>Üben</span></>, 'Üben, die App wartet auf dich'], ['tempo', <><Icon n="metro" s={20} /><span>Im Tempo</span></>, 'Im Tempo spielen']]} />
        <button type="button" class="btn primary go" onClick={start}>
          {running && mode !== 'wait' ? <><Icon n="stop" s={20} />Stopp</> : mode === 'wait' ? <><Icon n="redo" s={20} />Von vorn</> : <><Icon n="play" s={20} fill />Start</>}
        </button>
        {two && hasR && <Seg label="Hände" value={hands} onChange={setHands} options={[['L', 'Links'], ['both', 'Beide'], ['R', 'Rechts']]} />}
        {mode !== 'wait' && <Stepper label="Tempo" value={pct} min={40} max={120} step={5} onChange={(v) => { setPct(v); if (running) halt() }} fmt={(v) => `${v} %`} />}
        {mode === 'tempo' && <button type="button" class={`icon-btn${metro ? ' on' : ''}`} aria-pressed={metro} aria-label="Metronom" onClick={() => setMetro(!metro)}><Icon n="metro" /></button>}
        <button type="button" class="icon-btn" aria-label="Ansicht und Hilfen" onClick={() => setShow(true)}><Icon n="eye" /></button>
        <MicChip state={mic} />
        {extra}
      </div>
      <div class="p-sheet" ref={ref} aria-busy={!ready} />
      <Lauschsaite on={micOn} level={level} />
      {count > 0 && <div class="count" key={count} aria-hidden="true">{count}</div>}
      <div class="p-status">
        {loop
          ? <span class="chip loop"><Icon n="loop" s={18} />{loop[0] === loop[1] ? `Takt ${num(loop[0])} – tippe auf den letzten Takt` : `Takt ${num(loop[0])} bis ${num(loop[1])}`}
            <button type="button" aria-label="Schleife aufheben" onClick={() => setLoop(null)}><Icon n="x" s={18} /></button></span>
          : <span class="muted small hint-loop">Tippe auf einen Takt, um ihn einzeln zu üben.</span>}
        {loop && mode === 'tempo' && <label class="check"><input type="checkbox" checked={ramp} onChange={(e) => setRamp(e.currentTarget.checked)} />Tempo steigern</label>}
        <span class="grow" />
        {mode === 'wait' && running && prompt.length > 0 && (
          <span class="now" aria-live="polite">
            {hint
              ? prompt.slice().sort((a, b) => a.midi - b.midi).map((n) => <b class={n.hand === 'R' ? 'rh' : 'lh'}>{pitchName(n.pitch, set.names)}</b>)
              : <button type="button" class="btn small" onClick={() => { setHint(true); showNext(S.current.next, true) }}>Hilfe</button>}
          </span>
        )}
        {mode === 'wait' && running && <>
          <button type="button" class="icon-btn" aria-label="Einen Schritt zurück" onClick={() => player.current?.back()}><Icon n="back" /></button>
          <button type="button" class={`btn ${micOn ? '' : 'primary'}`} onClick={() => { touch(); if (!micOn) S.current.next.forEach((n) => hear(n.midi, n.hand)); player.current?.skip() }}>{micOn ? 'Überspringen' : 'Gespielt, weiter'}</button>
        </>}
        {next && !result && <button type="button" class="btn" onClick={next.go}>{next.label}<Icon n="next" s={20} /></button>}
      </div>
      <Keys from={range[0]} to={range[1]} marks={marks} onTap={tap} />

      {result && (
        <div class="result" role="status">
          {result.selfRate && !rated ? (
            <>
              <h3>Wie lief es?</h3>
              {micOn && <p class="muted">Ich habe dich kaum gehört. Schätz dich selbst ein.</p>}
              <Rate onPick={(n) => { done(result, n); if (n > 1) chime() }} />
            </>
          ) : (
            <>
              <Stars n={rated} s={34} />
              <h3>{rated === 3 ? 'Sehr gut gespielt' : rated === 2 ? 'Gut, fast geschafft' : rated === 1 ? 'Ein Anfang ist gemacht' : 'Langsamer versuchen'}</h3>
              {!result.selfRate && (
                <p class="muted">
                  {result.accuracy} % Treffer{result.mode === 'tempo' ? `, davon ${result.timing} % im Takt` : ''}{result.wrong > 0 ? `, ${result.wrong} falsche ${result.wrong === 1 ? 'Taste' : 'Tasten'}` : ''}
                  {weak.length > 0 && <><br />Knifflig: {weak.map((b) => `Takt ${num(b)}`).join(' und ')}</>}
                </p>
              )}
              {!(loop && mode === 'tempo' && !result.selfRate) && (
                <div class="row wrap">
                  {weak.length > 0 && <button type="button" class="btn" onClick={() => { setResult(null); setLoop([Math.max(0, weak[0] - 1), Math.min(score.bars.length - 1, weak[0] + 1)]) }}><Icon n="loop" s={20} />Takt {num(weak[0])} üben</button>}
                  {result.mode === 'wait' && rated >= 2 && !loop && <button type="button" class="btn" onClick={() => { setResult(null); setMode('tempo') }}><Icon n="metro" s={20} />Jetzt im Tempo</button>}
                  {result.mode === 'tempo' && rated <= 1 && pct > 50 && <button type="button" class="btn" onClick={() => { const p = Math.max(40, pct - 15); setPct(p); setResult(null); begin('tempo', { pct: p }); setAgain((n) => n + 1) }}>Mit {Math.max(40, pct - 15)} % Tempo</button>}
                  <button type="button" class="btn" onClick={() => { begin(mode); setAgain((n) => n + 1) }}><Icon n="redo" s={20} />Noch einmal</button>
                  {next && <button type="button" class="btn primary" onClick={next.go}>{next.label}<Icon n="next" s={20} /></button>}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {show && (
        <Modal title="Ansicht und Hilfen" onClose={() => setShow(false)}>
          <div class="stack">
            <div class="field"><span>Notennamen im Bild</span><Seg label="Notennamen" value={set.noteNames} onChange={(noteNames) => setSettings({ noteNames })} options={[['auto', 'Automatisch'], ['on', 'An'], ['off', 'Aus']]} /></div>
            <Switch label="Fingersatz anzeigen" on={set.fingers} onChange={(fingers) => setSettings({ fingers })} />
            <Switch label="Tasten vorsagen" hint="Mit jeder Stufe in Notenlesen wartet die Hilfe etwas länger." on={set.keyHints} onChange={(keyHints) => setSettings({ keyHints })} />
            {two && <Switch label="Andere Hand mitspielen" hint={micOn && !set.headphones ? 'Mit Mikrofon nur sinnvoll, wenn du Kopfhörer trägst.' : 'Die App spielt die Hand, die du nicht übst.'} on={accompany} onChange={(v) => { setAccomp(v); if (v && micOn) setSettings({ headphones: true }) }} />}
            <div class="field"><span>Notengröße</span><Stepper label="Notengröße" value={Math.round(set.zoom * 100)} min={70} max={170} step={10} onChange={(v) => setSettings({ zoom: v / 100 })} fmt={(v) => `${v} %`} /></div>
            <div class="field"><span>Genauigkeit der Bewertung</span><Seg label="Genauigkeit" value={set.strict} onChange={(strict) => setSettings({ strict })} options={[['locker', 'Locker'], ['normal', 'Normal'], ['genau', 'Genau']]} /></div>
          </div>
        </Modal>
      )}
    </div>
  )
}

/**
 * Vorspielen im Test: im Tempo, ohne Tonnamen, Vorsagen und Schleifen.
 * Der beste von höchstens `tries` Versuchen zählt.
 */
export function ExamPlay({ score, hands: h0, tempo = 100, tries = 2, onDone, onResult }: { score: Score; hands?: HandSel; tempo?: number; tries?: number; onDone: (score: number) => void; onResult?: (r: Result, stars: number) => void }) {
  const set = useStore((s) => s.settings)
  const mic = useMic()
  const micOn = mic === 'on'
  useWakeLock()
  const [running, setRunning] = useState(false)
  const [used, setUsed] = useState(0)
  const [best, setBest] = useState(0)
  const [res, setRes] = useState<{ r: Result; points: number | null } | null>(null)
  const [count, setCount] = useState(0)
  const [level, setLevel] = useState(-90)
  const [marks, setMarks] = useState<Map<number, KeyMark>>(new Map())
  const { ref, sheet, ready } = useSheet(score, { names: false, fingers: false })
  const player = useRef<Player | null>(null)
  const timers = useRef<number[]>([])
  const later = (f: () => void, ms: number) => { timers.current.push(window.setTimeout(f, ms)) }
  const range = useMemo(() => { const ms = score.events.map((e) => e.midi); return keyRange(Math.min(...ms, 60), Math.max(...ms, 71), 24) }, [score])
  const flash = (midi: number, cls: string) => { setMarks((m) => new Map(m).set(midi, { cls })); later(() => setMarks((m) => { const x = new Map(m); x.delete(midi); return x }), 350) }

  const rate = (r: Result, stars: number) => {
    const points = examScore(r, stars)
    if (r.selfRate) for (const e of score.events.slice(0, 24)) hear(e.midi, e.hand)
    setBest((b) => Math.max(b, points))
    setRes({ r, points })
    onResult?.(r, r.selfRate ? stars : r.stars)
    if (points >= 80) chime('ok')
  }
  const start = () => {
    void unlock()
    player.current?.stop()
    stopAll()
    sheet.current?.clearMarks()
    setRes(null)
    const p = new Player(score, { now: () => audioCtx().currentTime, play: () => {}, click }, {
      mark: (r, k) => sheet.current?.mark(r, k), keys: () => {},
      wrong: (m) => flash(m, 'bad'), right: (m, hand) => { hear(m, hand); flash(m, 'good') },
      count: (n) => { setCount(n); later(() => setCount((c) => (c === n ? 0 : c)), 700) },
      end: (r) => {
        setRunning(false)
        setUsed((n) => n + 1)
        sheet.current?.setCursor(null)
        if (r.selfRate) setRes({ r, points: null })
        else rate(r, r.stars)
      },
    })
    player.current = p
    setRunning(true)
    p.start({
      mode: 'tempo', hands: h0 && h0 !== 'both' ? [h0] : score.hands, from: 0, to: score.bars.length - 1, bpm: Math.max(20, Math.round((score.def.tempo * tempo) / 100)),
      strict: set.strict, listening: micOn, metronome: true, accompany: false, countIn: true,
    })
  }
  const halt = () => { player.current?.stop(); stopAll(); setRunning(false); setCount(0); sheet.current?.setCursor(null); sheet.current?.clearMarks() }

  useEffect(() => {
    if (!micOn) return
    let k = 0
    return onFrame((f) => {
      if (k++ % 4 === 0) setLevel(f.level)
      for (const o of f.onsets) { touch(); player.current?.note(o.midi, o.strength, o.time, 'mic') }
    })
  }, [micOn])
  useEffect(() => {
    if (!running) return
    const iv = window.setInterval(() => player.current?.tick(), 20)
    let raf = 0
    const go = () => { if (player.current?.running) sheet.current?.setCursor(player.current.position()); raf = requestAnimationFrame(go) }
    raf = requestAnimationFrame(go)
    return () => { clearInterval(iv); cancelAnimationFrame(raf) }
  }, [running])
  useEffect(() => { void loadSamples(); return () => { timers.current.forEach(clearTimeout); player.current?.stop(); stopAll() } }, [])
  useEffect(() => { (window as unknown as { __score?: unknown }).__score = Object.assign(() => score.events, { def: score.def }) }, [score])

  const left = tries - used
  return (
    <div class="practice exam">
      <div class="p-tools">
        <button type="button" class="btn primary go" disabled={!ready || (!running && left < 1)} onClick={running ? halt : start}>{running ? <><Icon n="stop" s={20} />Abbrechen</> : <><Icon n="play" s={20} fill />{used ? 'Noch einmal' : 'Vorspielen'}</>}</button>
        <span class="muted">{tries === 1 ? 'Ein Versuch, ohne anzuhalten.' : `Der beste von ${tries} Versuchen zählt.`} {score.def.time.join('/')}-Takt, {Math.round((score.def.tempo * tempo) / 100)} BPM.</span>
        <MicChip state={mic} />
      </div>
      <div class="p-sheet" ref={ref} aria-busy={!ready} />
      <Lauschsaite on={micOn} level={level} />
      {count > 0 && <div class="count" key={count} aria-hidden="true">{count}</div>}
      <div class="p-status" />
      <Keys from={range[0]} to={range[1]} marks={marks} onTap={(m) => { touch(); player.current?.note(m, 1, audioCtx().currentTime, 'tap') }} />
      {res && (
        <div class="result" role="status">
          {res.points === null ? (
            <>
              <h3>Wie lief es?</h3>
              {micOn && <p class="muted">Ich habe dich kaum gehört. Schätz dich selbst ein.</p>}
              <Rate onPick={(n) => rate({ ...res.r, selfRate: true }, n)} />
            </>
          ) : (
            <>
              <h3>{res.points} von 100 Punkten</h3>
              <p class="muted">{res.r.selfRate ? 'Deine eigene Einschätzung.' : `${res.r.accuracy} % Treffer, davon ${res.r.timing} % im Takt.`}{best > res.points ? ` Dein erster Versuch zählt mit ${best}.` : ''}</p>
              <div class="row wrap">
                {!res.r.selfRate && res.points < 80 && <button type="button" class="btn" onClick={() => setRes({ r: { ...res.r, selfRate: true }, points: null })}>Mikrofon lag falsch</button>}
                {left > 0 && best < 100 && <button type="button" class="btn" onClick={start}><Icon n="redo" s={20} />Noch einmal</button>}
                <button type="button" class="btn primary" onClick={() => onDone(best)}>Weiter<Icon n="next" s={20} /></button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}

export function MicChip({ state, level }: { state: string; level?: number }) {
  const use = useStore((s) => s.settings.useMic)
  const [info, setInfo] = useState(false)
  const on = state === 'on'
  const text = !use ? 'Mikrofon aus' : on ? 'Hört zu' : state === 'starting' ? 'Startet' : state === 'denied' ? 'Kein Zugriff' : 'Mikrofon aus'
  return (
    <>
      <button type="button" class={`mic-chip${on ? ' on' : ''}`} onClick={() => setInfo(true)} aria-label={`Mikrofon: ${text}`}>
        <Icon n={on ? 'mic' : 'micoff'} s={20} /><span>{text}</span>
        {on && level !== undefined && <i class="lvl"><i style={{ transform: `scaleX(${Math.max(0, Math.min(1, (level + 70) / 60))})` }} /></i>}
      </button>
      {info && (
        <Modal title="Mikrofon" onClose={() => setInfo(false)}>
          <div class="stack">
            <Switch label="Klavier über das Mikrofon erkennen" hint="Der Ton bleibt auf deinem Gerät und wird nicht gespeichert." on={use} onChange={(useMic) => setSettings({ useMic })} />
            {use && state === 'denied' && <p>Der Browser verweigert den Zugriff. Erlaube das Mikrofon in den Einstellungen für diese Seite und lade die App neu. Bis dahin kannst du ohne Mikrofon weiterüben.</p>}
            {use && state === 'unavailable' && <p>Auf diesem Gerät wurde kein Mikrofon gefunden.</p>}
            {!use && <p>Ohne Mikrofon tippst du nach jedem Schritt auf „Gespielt, weiter“ und bewertest dich am Ende selbst.</p>}
            <p class="muted small">Werden Töne schlecht erkannt? Unter Einstellungen findest du die Mikrofon-Einrichtung.</p>
          </div>
        </Modal>
      )}
    </>
  )
}
