import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import { audioCtx, chime, click, loadSamples, playNote, smoothNow, stopAll, unlock } from '../audio/engine.ts'
import { onFrame, stopMic, type MicState } from '../audio/mic.ts'
import { micSpeaks } from '../audio/device.ts'
import { midiName, pitchName } from '../music/pitch.ts'
import type { NoteEvent, Score } from '../music/score.ts'
import { gripOf, pressGrip, withGrip, type Grip } from '../music/trumpet.ts'
import { hasPiano, ownNotes, twoHands, type HandSel } from '../practice/hands.ts'
import { Player, type PlayMode, type Result } from '../practice/player.ts'
import { graceOf } from '../practice/tones.ts'
import { phonesOf, setSettings, SPLIT_AUDIO, store, useHorn, useStore } from '../state/store.ts'
import { hear } from '../state/session.ts'
import { touch } from '../state/timer.ts'
import { Lauschsaite, Saite, type Weight } from './saite.tsx'
import { Icon, Md, MIC_TEXT, MicSource, MicSwitch, Modal, Seg, Stars, Stepper, Switch, useMic, useMicInfo, useFreshAudio, useWakeLock } from './kit.tsx'
import { Keys, keyRange, type KeyMark } from './keys.tsx'
import { loadVex, Sheet } from './sheet.ts'
import { Ventile } from './valves.tsx'

const HAND: Record<HandSel, string> = { R: 'Rechte Hand', L: 'Linke Hand', both: 'Beide Hände' }
const RATE: [number, string, string][] = [[1, 'Holprig', 'Viele Stellen waren unsicher'], [2, 'Geht so', 'Mit kleinen Fehlern durchgekommen'], [3, 'Sitzt', 'Flüssig und sicher']]
/** Selbsteinschätzung: Je sicherer es war, desto dicker die Saite */
export const Rate = ({ onPick, texts }: { onPick: (n: number) => void; /** Eigene Erklärungen zu den drei Antworten */ texts?: [string, string, string] }) => (
  <div class="rate">{RATE.map(([n, t, d]) => <button type="button" class="card-btn" onClick={() => onPick(n)}><b>{t}</b><Stars n={n} /><small>{texts?.[n - 1] ?? d}</small><Saite w={n as Weight} /></button>)}</div>
)
/** Punkte im Test bei Selbsteinschätzung */
export const SELF = [0, 45, 75, 100]
/** Zwei Sterne reichen immer für 80 Punkte, sonst zählen Treffer zu 70 und Takt zu 30 Prozent */
export const examScore = (r: Pick<Result, 'accuracy' | 'timing' | 'stars' | 'selfRate'>, rated: number) =>
  r.selfRate ? SELF[rated] : Math.round(Math.max(r.accuracy * 0.7 + r.timing * 0.3, [0, 0, 80, 92][r.stars]))
/** Tempo in Prozent, ab dem ein Durchgang zum Weitergehen zählt: wie bei den Sternen ab 80, sonst das Tempo der Übung */
export const gateTempo = (tempo: number) => Math.min(80, tempo)
/** So lange wartet die Hilfe auf der Klaviatur, je nach Stufe in Notenlesen */
const HINT_MS = [0, 1500, 3000, 5000]

/** Notenblatt, das sich bei Größen- und Einstellungsänderungen neu setzt */
export function useSheet(score: Score, opts: { names: boolean; fingers: boolean; zoom?: number; maxBars?: number; flow?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const sheet = useRef<Sheet | null>(null)
  const [ready, setReady] = useState(0)
  const s = useStore((x) => x.settings)
  // Fingersätze gelten nur am Klavier. An der Trompete sähen eine 1 oder 3 über der Note wie Ventile aus.
  const horn = useHorn()
  const fingers = opts.fingers && !horn
  const [w, setW] = useState(0)
  // Nur große Änderungen der Höhe zählen: Neu setzen beginnt das Üben von vorn
  const [h, setH] = useState(0)
  const flow = !!opts.flow && s.layout !== 'page'
  useEffect(() => {
    const el = ref.current!
    const ro = new ResizeObserver(() => { setW(el.clientWidth); setH((x) => (Math.abs(el.clientHeight - x) > x * 0.2 ? el.clientHeight : x)) })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    let live = true
    void loadVex().then(() => {
      if (!live || !ref.current || !ref.current.clientWidth) return
      sheet.current ??= new Sheet(ref.current)
      const small = ref.current.clientWidth < 700
      sheet.current.render(score, { names: opts.names, fingers, zoom: (opts.zoom ?? s.zoom) * (small ? 0.82 : 1), sys: s.names, maxBars: opts.maxBars, flow })
      setReady((n) => n + 1)
    })
    return () => { live = false }
  }, [score, opts.names, fingers, opts.zoom ?? s.zoom, s.names, w, flow, flow ? h : 0])
  return { ref, sheet, ready }
}

export interface PracticeProps {
  score: Score
  hands?: HandSel
  /** Zieltempo der Übung in Prozent. Es bestimmt nur, ab wann ein langsamerer Durchgang zum Weitergehen zählt (gateTempo). */
  tempo?: number
  body?: string
  /** `hands`: womit dieser Durchgang gespielt wurde, bei einhändigen Stücken immer 'both' */
  onResult?: (r: Result, stars: number, hands: HandSel) => void
  /** Beschriftung und Aktion des Weiter-Knopfs */
  next?: { label: string; go: () => void }
  /** Weiter geht es erst nach einem ganzen Durchgang im Tempo mit mindestens zwei Sternen */
  gate?: {
    open: boolean
    onPass: () => void
    /** Stationen, zum Beispiel erst jede Hand einzeln; jede braucht ihren eigenen Durchgang */
    path?: HandSel[]
    /** Abschnitt für die einzelnen Hände, wenn das ganze Stück dafür zu lang ist */
    part?: Score
    /** Station, bei der es losgeht */
    from?: number
    onStation?: (n: number) => void
  }
  /** Neue Zeile vom Blatt: keine Tonnamen, Hilfe erst nach kurzer Zeit */
  sight?: boolean
}

export function Practice({ score: whole, hands: h0, tempo: t0 = 100, body, onResult, next, gate, sight }: PracticeProps) {
  const set = useStore((s) => s.settings)
  const horn = useHorn()
  // An der Trompete stehen die Tonnamen da, bis jemand Noten lesen kann: laut eigener Antwort oder mit Stufe 2 in „Griffe und Noten“
  const reading = useStore((s) => (s.instrument === 'trumpet' ? (s.trumpet.reads || s.skills['t-griffe'].level > 1 ? 1 : 0) : s.skills.noten.level))
  useWakeLock()

  const two = twoHands(whole)
  const path: HandSel[] = two && gate?.path?.length ? gate.path : [two ? h0 ?? 'both' : whole.events.some((e) => e.hand === 'R') ? 'R' : 'L']
  const [at, setAt] = useState(gate?.open ? path.length - 1 : Math.min(gate?.from ?? 0, path.length - 1))
  const asked = path[at]
  const final = at === path.length - 1
  const score = (!final && gate?.part) || whole
  const [hands, setHands] = useState<HandSel>(asked)
  // Nur für dieses Stück: Begleitung statt Mikrofon. Mit beiden Händen begleitet niemand, dann hört es wieder zu.
  const [deaf, setDeaf] = useState(false)
  const muted = deaf && (horn || hands !== 'both')
  const mic = useMic(!muted)
  const micOn = mic === 'on'
  useEffect(() => { if (muted) stopMic() }, [muted])
  const [mode, setMode] = useState<PlayMode>('wait')
  const [pct, setPct] = useState(100)
  // Jede Übung und jede Station beginnt wieder mit vollem Tempo
  useLayoutEffect(() => setPct(100), [whole, at])
  // Vorspielen nach „Ich bin bereit“: ganzes Stück, immer mit vollem Tempo
  const [stage, setStage] = useState(false)
  const [fails, setFails] = useState(0)
  const [passed, setPassed] = useState(!gate || gate.open)
  /** Diese Station ist geschafft, es fehlen aber noch welche */
  const [cleared, setCleared] = useState(false)
  const least = gateTempo(t0)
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
  // Trompete: gezeigter Griff und Hinweis nach einem falschen Ton
  const [grip, setGrip] = useState<Grip>('')
  const [slip, setSlip] = useState('')
  const [level, setLevel] = useState(-90)
  const [again, setAgain] = useState(0)

  // Hilfe verschwindet mit wachsendem Können
  const names = set.noteNames === 'on' || (set.noteNames === 'auto' && reading < 1 && !sight)
  const delay = !set.keyHints ? Infinity : horn ? 0 : HINT_MS[Math.min(3, Math.max(reading, sight ? 1 : 0))]
  const now: PlayMode = stage ? 'tempo' : mode
  const phones = useStore(phonesOf)
  const mayAccomp = !micOn || phones
  // Trompete: Die App spielt das Klavier. Hört das Mikrofon zu, ginge das nur über Kopfhörer (siehe SPLIT_AUDIO), sonst hielte es das Klavier für dein Spiel.
  // Beim Anhören hört niemand zu, da klingt es immer dazu.
  const duet = horn && hasPiano(whole)
  const needsPhones = duet && now !== 'listen' && !mayAccomp
  const accompany = duet ? !needsPhones && accomp !== false : mayAccomp && accomp !== false
  const [ask, setAsk] = useState(false)

  const { ref, sheet, ready } = useSheet(score, { names, fingers: set.fingers, flow: true })
  const player = useRef<Player | null>(null)
  const S = useRef({ marks: new Map<number, KeyMark>(), timers: [] as number[], next: [] as NoteEvent[] })
  const live = useRef({ mode: now, pct, loop, ramp, running })
  live.current = { mode: now, pct: stage ? 100 : pct, loop, ramp, running }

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
    if (horn) setGrip((visible && gripOf(ns[0].pitch.midi)) || '')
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
      play: (midi, when, dur, vel, hand) => playNote(midi, when, dur, vel, horn && hand === 'R' ? 'trumpet' : 'piano'),
      click,
    }, {
      mark: (r, k) => sheet.current?.mark(r, k),
      keys: (ns, kind) => {
        S.current.next = ns
        if (kind === 'sound') { showNext(ns, live.current.mode === 'listen' || (delay < 2000)); return }
        clearTimers()
        setSlip('')
        setPrompt(ns)
        sheet.current?.setCursor(ns[0].start, true, false)
        setHint(delay === 0)
        showNext(ns, delay === 0)
        if (delay > 0 && delay < Infinity) later(() => { setHint(true); showNext(ns, true) }, delay)
      },
      wrong: (midi) => {
        if (horn) {
          // Im Tempo liest das niemand, dort zeigen die Noten, was gesessen hat
          if (live.current.mode === 'wait') { setSlip(advice(midi - score.offset, S.current.next[0])); later(() => setSlip(''), 4000) }
          return
        }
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
      mode: m, hands: hs === 'both' ? score.hands : [hs],
      from: range2?.[0] ?? 0, to: range2?.[1] ?? score.bars.length - 1,
      bpm: Math.max(20, Math.round((score.def.tempo * q) / 100)), strict: set.strict, listening: micOn,
      metronome: metro && m === 'tempo', countIn: m === 'tempo', solo: horn, grace: horn ? graceOf(store.get().skills['t-zunge'], set.strict) : undefined,
      accompany: accompany && hs !== 'both',
    })
  }
  const halt = () => {
    clearTimers()
    player.current?.stop()
    stopAll()
    setRunning(false)
    setCount(0)
    setGrip('')
    setSlip('')
    paint(new Map())
    sheet.current?.setCursor(null)
  }
  useFreshAudio(() => { if (running) halt() })
  /** Falscher Ton: Das Mikrofon kennt nur die Tonhöhe, also nie behaupten, welche Ventile gedrückt waren */
  const advice = (heard: number, want: NoteEvent | undefined) => {
    if (!want) return ''
    const g = gripOf(want.pitch.midi) ?? ''
    return `Gehört: ${midiName(heard, set.names)}. ${gripOf(heard) === g ? 'Dieser Ton hat denselben Griff. Achte auf Luft und Ansatz.' : `Für ${pitchName(want.pitch, set.names)}: ${pressGrip(g)}`}`
  }
  const done = (r: Result, stars: number) => {
    setRated(stars)
    // Ohne Erkennung gelten die Noten des Blatts als gespielt
    if (r.selfRate && r.mode === 'tempo') for (const e of ownNotes(score).slice(0, 24)) hear(e.midi, e.hand)
    onResult?.(r, stars, two ? hands : 'both')
    if (passed || cleared || r.mode !== 'tempo' || live.current.loop) return
    if (stars >= 2 && hands === asked && live.current.pct >= least) { if (final) { setPassed(true); gate?.onPass() } else setCleared(true) } else if (stage) setFails((n) => n + 1)
  }
  /** Übungsplatz verlassen und einmal vorspielen */
  const perform = () => { void unlock(); setResult(null); setLoop(null); setHands(asked); setStage(true) }
  const onward = () => {
    if (final) { next?.go(); return }
    gate?.onStation?.(at + 1)
    setAt(at + 1)
    setHands(path[at + 1])
    setCleared(false)
    setStage(false)
    setFails(0)
    setResult(null)
    setLoop(null)
    setMode('wait')
  }
  const leaveStage = () => { setStage(false); setResult(null) }
  const finish = (r: Result) => {
    clearTimers()
    setRunning(false)
    setGrip('')
    setSlip('')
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
      done(r, r.stars)
      if (r.stars >= 2) chime(r.stars === 3 ? 'win' : 'ok')
    }
  }

  // Mikrofon an den Player anschließen
  useEffect(() => {
    if (!micOn) return
    let k = 0
    return onFrame((f) => {
      if (k++ % 4 === 0) setLevel(f.level)
      for (const o of f.onsets) { touch(); player.current?.note(o.midi, o.strength, o.time, 'mic', o.cents) }
    })
  }, [micOn])

  // Takt: Player weiterschalten und Cursor bewegen
  useEffect(() => {
    if (!running) return
    const iv = window.setInterval(() => player.current?.tick(), 20)
    let raf = 0
    const draw = () => {
      const p = player.current
      if (p?.running && live.current.mode !== 'wait') sheet.current?.setCursor(p.position(smoothNow()))
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => { clearInterval(iv); cancelAnimationFrame(raf) }
  }, [running, again])

  // Übungsmodus startet von selbst, sobald die Noten stehen
  const key = `${ready}|${hands}|${stage ? 'show' : mode}|${micOn}|${loop?.join('-')}|${accompany}|${set.strict}|${set.keyHints}`
  useEffect(() => {
    if (!ready) return
    sheet.current?.setLoop(loop ? loop[0] : null, loop?.[1])
    sheet.current?.focus(two && hands !== 'both' ? hands : null)
    halt()
    setResult(null)
    if (stage) { begin('tempo'); setAgain((n) => n + 1) } else if (mode === 'wait') { begin('wait'); setAgain((n) => n + 1) }
  }, [key])
  useEffect(() => {
    // Haken für die automatischen Tests (e2e/run.mjs)
    ;(window as unknown as { __score?: unknown }).__score = Object.assign(() => ownNotes(score), { def: score.def })
  }, [score])
  useEffect(() => { void loadSamples(); return () => { clearTimers(); player.current?.stop(); stopAll() } }, [score])
  useLayoutEffect(() => { if (sheet.current) sheet.current.onBar = pickBar })

  const pickBar = (b: number) => {
    if (stage) return
    setLoop((l) => (!l || l[0] !== l[1] ? [b, b] : b === l[0] ? null : [Math.min(l[0], b), Math.max(l[0], b)]))
  }
  const replay = (p?: number) => { begin(now, p ? { pct: p } : {}); setAgain((n) => n + 1) }
  const start = () => { void unlock(); if (running && mode !== 'wait') halt(); else { begin(mode); setAgain((n) => n + 1) } }
  const tap = (m: number) => {
    touch()
    player.current?.note(m, 1, audioCtx().currentTime, 'tap')
  }

  const num = (i: number) => score.bars[i].number
  const span = `Takt ${Math.max(1, num(0))} bis ${num(score.bars.length - 1)}`
  const weak = result?.weakBars.filter((b) => score.bars[b]) ?? []
  const wrongText = (n: number) => (horn ? n === 1 ? '1 falscher Ton' : `${n} falsche Töne` : `${n} falsche ${n === 1 ? 'Taste' : 'Tasten'}`)
  const slower = Math.max(40, pct - 15)
  // Was fehlt noch zum Weitergehen?
  const free = passed || cleared
  const onLabel = final ? next?.label : `Weiter: ${HAND[path[at + 1]]}`
  const still = free || result?.mode !== 'tempo' || loop ? '' : rated < 2 ? `Ab zwei Sternen geht es weiter.${stage ? ` Ist es noch zu schnell, zählt beim Üben auch „Im Tempo“ ab ${least} %.` : ''}` : `Zum Weitergehen zählt es ${hands === asked ? '' : asked === 'both' ? 'mit beiden Händen und ' : 'mit der verlangten Hand und '}ab ${least} % Tempo.`

  return (
    <div class="practice">
      {body && <div class="tip"><Md text={body} /></div>}
      {stage ? (
        <div class="p-tools">
          <button type="button" class="btn go" onClick={leaveStage}><Icon n="back" s={20} />Zurück zum Üben</button>
          <span class="stage"><b>Vorspielen</b> {two ? `${HAND[asked]}, ` : ''}{score === whole ? '' : `${span}, `}100 % Tempo{free ? '' : ', ab zwei Sternen geht es weiter'}</span>
        </div>
      ) : <div class="p-tools">
        <Seg label="Modus" value={mode} onChange={setMode} options={[['listen', <><Icon n="ear" s={20} /><span>Anhören</span></>, 'Anhören'], ['wait', <><Icon n="target" s={20} /><span>Üben</span></>, 'Üben, die App wartet auf dich'], ['tempo', <><Icon n="metro" s={20} /><span>Im Tempo</span></>, 'Im Tempo spielen']]} />
        <button type="button" class="btn primary go" onClick={start}>
          {running && mode !== 'wait' ? <><Icon n="stop" s={20} />Stopp</> : mode === 'wait' ? <><Icon n="redo" s={20} />Von vorn</> : <><Icon n="play" s={20} fill />Start</>}
        </button>
        {two && (final
          ? <Seg label="Hände" value={hands} onChange={setHands} options={[['L', <><span class="wide">Linke Hand</span><span class="slim">Links</span></>, 'Nur die linke Hand üben'], ['both', 'Beide', 'Beide Hände üben'], ['R', <><span class="wide">Rechte Hand</span><span class="slim">Rechts</span></>, 'Nur die rechte Hand üben']]} />
          : <ol class="path" aria-label="Stationen">{path.map((h, i) => <li class={i === at ? 'on' : ''} aria-current={i === at ? 'step' : undefined}><span>{HAND[h]}</span><Saite w={i < at || (i === at && cleared) ? 2 : i === at ? 1 : 0} /></li>)}</ol>)}
        {mode !== 'wait' && <Stepper label="Tempo" value={pct} min={40} max={120} step={5} onChange={(v) => { setPct(v); if (running) halt() }} fmt={(v) => `${v} %`} />}
        {mode === 'tempo' && <button type="button" class={`icon-btn${metro ? ' on' : ''}`} aria-pressed={metro} aria-label="Metronom" onClick={() => setMetro(!metro)}><Icon n="metro" /></button>}
        {duet && <label class="check"><input type="checkbox" checked={accompany} aria-label="Klavier spielt mit" onChange={(e) => { if (needsPhones) { e.currentTarget.checked = false; setAsk(true) } else { setAccomp(e.currentTarget.checked); if (!e.currentTarget.checked) setDeaf(false) } }} />Klavier</label>}
        <button type="button" class="icon-btn" aria-label="Ansicht und Hilfen" onClick={() => setShow(true)}><Icon n="eye" /></button>
      </div>}
      <div class="p-sheet" ref={ref} aria-busy={!ready} />
      <Lauschsaite on={micOn} level={level} />
      {count > 0 && <div class="count" key={count} aria-hidden="true">{count}</div>}
      <div class="p-status">
        <MicChip state={mic} />
        {loop
          ? <span class="chip loop"><Icon n="loop" s={18} />{loop[0] === loop[1] ? `Takt ${num(loop[0])} – tippe auf den letzten Takt` : `Takt ${num(loop[0])} bis ${num(loop[1])}`}
            <button type="button" aria-label="Schleife aufheben" onClick={() => setLoop(null)}><Icon n="x" s={18} /></button></span>
          : <span class="muted small hint-loop">{stage ? '' : free ? 'Tippe auf einen Takt, um ihn einzeln zu üben.' : score === whole ? 'Übe in Ruhe, auch einzelne Takte: einfach antippen. Wenn es sitzt, spiel es einmal im Tempo vor.' : `Heute ${span}. Wenn es sitzt, spiel es einmal im Tempo vor.`}</span>}
        {loop && mode === 'tempo' && <label class="check"><input type="checkbox" checked={ramp} onChange={(e) => setRamp(e.currentTarget.checked)} />Tempo steigern</label>}
        <span class="grow" />
        {/* Liegt über dem Rand der Noten: Würde die Leiste höher, zeichnete sich das Notenbild neu und die Übung finge von vorn an */}
        {slip && <p class="slip" role="status">{slip}</p>}
        {now === 'wait' && running && prompt.length > 0 && (
          <span class="now" aria-live="polite">
            {hint
              ? prompt.slice().sort((a, b) => a.midi - b.midi).map((n) => <><b class={n.hand === 'R' ? 'rh' : 'lh'}>{pitchName(n.pitch, set.names)}</b>{horn && set.keyHints && <span>{withGrip(gripOf(n.pitch.midi) ?? '')}</span>}</>)
              : <button type="button" class="btn small" onClick={() => { setHint(true); showNext(S.current.next, true) }}>Hilfe</button>}
          </span>
        )}
        {now === 'wait' && running && <>
          <button type="button" class="icon-btn" aria-label="Einen Schritt zurück" onClick={() => player.current?.back()}><Icon n="back" /></button>
          <button type="button" class={`btn ${micOn ? '' : 'primary'}`} onClick={() => { touch(); if (!micOn) S.current.next.forEach((n) => hear(n.midi, n.hand)); player.current?.skip() }}>{micOn ? 'Überspringen' : 'Gespielt, weiter'}</button>
        </>}
        {next && !result && (free
          ? <button type="button" class="btn" onClick={onward}>{onLabel}<Icon n="next" s={20} /></button>
          : !stage && <button type="button" class="btn" disabled={!ready} onClick={perform}>Ich bin bereit<Icon n="next" s={20} /></button>)}
      </div>
      {horn ? <Ventile grip={grip} /> : <Keys from={range[0]} to={range[1]} marks={marks} onTap={tap} />}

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
              <h3>{rated === 3 ? 'Sehr gut gespielt' : rated === 2 ? 'Gut gespielt' : stage ? 'Noch nicht ganz' : rated === 1 ? 'Ein Anfang ist gemacht' : 'Langsamer versuchen'}</h3>
              {!result.selfRate && (
                <p class="muted">
                  {result.accuracy} % Treffer{result.mode === 'tempo' ? `, davon ${result.timing} % im Takt` : ''}{result.wrong > 0 ? `, ${wrongText(result.wrong)}` : ''}
                  {weak.length > 0 && <><br />Knifflig: {weak.map((b) => `Takt ${num(b)}`).join(' und ')}</>}
                </p>
              )}
              {still && <p>{still}</p>}
              {horn && stage && !free && fails > 2 && <p>Setz die Trompete kurz ab und lockere die Lippen. Müde Lippen treffen schlechter.</p>}
              {!(loop && now === 'tempo' && !result.selfRate) && (
                <div class="row wrap">
                  {weak.length > 0 && <button type="button" class="btn" onClick={() => { leaveStage(); setLoop([Math.max(0, weak[0] - 1), Math.min(score.bars.length - 1, weak[0] + 1)]) }}><Icon n="loop" s={20} />Takt {num(weak[0])} üben</button>}
                  {result.mode === 'wait' && rated >= 2 && !loop && free && <button type="button" class="btn" onClick={() => { setResult(null); setMode('tempo') }}><Icon n="metro" s={20} />Jetzt im Tempo</button>}
                  {stage && fails > 1 && !free && !result.selfRate && <button type="button" class="btn" onClick={() => { setRated(0); setResult({ ...result, selfRate: true }) }}>Mikrofon lag falsch</button>}
                  {!stage && result.mode === 'tempo' && rated <= 1 && pct > 50 && <button type="button" class="btn" onClick={() => { setPct(slower); replay(slower) }}>Mit {slower} % Tempo</button>}
                  {stage && !free && <button type="button" class="btn" onClick={leaveStage}>Zurück zum Üben</button>}
                  <button type="button" class={`btn${stage && !free ? ' primary' : ''}`} onClick={() => replay()}><Icon n="redo" s={20} />Noch einmal</button>
                  {next && free && <button type="button" class="btn primary" onClick={onward}>{onLabel}<Icon n="next" s={20} /></button>}
                  {next && !free && !stage && <button type="button" class="btn primary" onClick={perform}>Ich bin bereit<Icon n="next" s={20} /></button>}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {ask && !SPLIT_AUDIO && (
        <Modal title="Klavier oder Mikrofon" onClose={() => setAsk(false)}>
          <p>Beides zugleich geht nicht: Das Mikrofon würde das Klavier mithören und für dein Spiel halten. Für dieses Stück kannst du das Mikrofon ausschalten. Dann begleitet dich das Klavier, und du schätzt dich selbst ein.</p>
          <div class="row wrap end">
            <button type="button" class="btn" onClick={() => setAsk(false)}>Mit Mikrofon</button>
            <button type="button" class="btn primary" onClick={() => { setDeaf(true); setAccomp(true); setAsk(false) }}>Mit Klavier</button>
          </div>
        </Modal>
      )}
      {ask && SPLIT_AUDIO && (
        <Modal title="Klavier nur mit Kopfhörern" onClose={() => setAsk(false)}>
          <p>Aus dem Lautsprecher würde das Mikrofon das Klavier mithören und für dein Spiel halten. Setz Kopfhörer auf, dann begleitet dich die App. „Anhören“ geht immer mit Klavier.</p>
          <div class="row wrap end">
            <button type="button" class="btn" onClick={() => setAsk(false)}>Ohne Klavier</button>
            <button type="button" class="btn primary" onClick={() => { setSettings({ headphones: true }); setAccomp(true); setAsk(false) }}>Ich trage Kopfhörer</button>
          </div>
        </Modal>
      )}
      {show && (
        <Modal title="Ansicht und Hilfen" onClose={() => setShow(false)}>
          <div class="stack">
            <div class="field"><span>Notennamen im Bild</span><Seg label="Notennamen" value={set.noteNames} onChange={(noteNames) => setSettings({ noteNames })} options={[['auto', 'Automatisch'], ['on', 'An'], ['off', 'Aus']]} /></div>
            {!horn && <Switch label="Fingersatz anzeigen" on={set.fingers} onChange={(fingers) => setSettings({ fingers })} />}
            <Switch label={horn ? 'Griffe vorsagen' : 'Tasten vorsagen'} hint={horn ? 'Zeigt zu jeder Note die Ventile.' : 'Mit jeder Stufe in Notenlesen wartet die Hilfe etwas länger.'} on={set.keyHints} onChange={(keyHints) => setSettings({ keyHints })} />
            {two && <Switch label="Andere Hand mitspielen"
              hint={SPLIT_AUDIO ? micOn && !set.headphones ? 'Mit Mikrofon nur sinnvoll, wenn du Kopfhörer trägst.' : 'Die App spielt die Hand, die du nicht übst.'
                : set.useMic ? 'Die App spielt die Hand, die du nicht übst. Solange ist das Mikrofon für dieses Stück aus, und du schätzt dich selbst ein.' : 'Die App spielt die Hand, die du nicht übst.'}
              on={accompany || deaf} onChange={(v) => { setAccomp(v); if (SPLIT_AUDIO) { if (v && micOn) setSettings({ headphones: true }) } else setDeaf(v && set.useMic) }} />}
            <div class="field"><span>Notenbild</span><Seg label="Notenbild" value={set.layout} onChange={(layout) => setSettings({ layout })} options={[['line', 'Laufende Zeile'], ['page', 'Seite']]} /></div>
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
  const horn = useHorn()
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
  const { ref, sheet, ready } = useSheet(score, { names: false, fingers: false, flow: true })
  const player = useRef<Player | null>(null)
  const timers = useRef<number[]>([])
  const later = (f: () => void, ms: number) => { timers.current.push(window.setTimeout(f, ms)) }
  const range = useMemo(() => { const ms = score.events.map((e) => e.midi); return keyRange(Math.min(...ms, 60), Math.max(...ms, 71), 24) }, [score])
  const flash = (midi: number, cls: string) => { setMarks((m) => new Map(m).set(midi, { cls })); later(() => setMarks((m) => { const x = new Map(m); x.delete(midi); return x }), 350) }

  const rate = (r: Result, stars: number) => {
    const points = examScore(r, stars)
    if (r.selfRate) for (const e of ownNotes(score).slice(0, 24)) hear(e.midi, e.hand)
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
    // Zu hören ist nur die Begleitung eines Trompetenstücks
    const p = new Player(score, { now: () => audioCtx().currentTime, play: (midi, when, dur, vel) => playNote(midi, when, dur, vel), click }, {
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
      strict: set.strict, listening: micOn, metronome: true, accompany: horn && (!micOn || phonesOf(store.get())), countIn: true, solo: horn, grace: horn ? graceOf(store.get().skills['t-zunge'], set.strict) : undefined,
    })
  }
  const halt = () => { player.current?.stop(); stopAll(); setRunning(false); setCount(0); sheet.current?.setCursor(null); sheet.current?.clearMarks() }
  useFreshAudio(() => { if (running) halt() })

  useEffect(() => {
    if (!micOn) return
    let k = 0
    return onFrame((f) => {
      if (k++ % 4 === 0) setLevel(f.level)
      for (const o of f.onsets) { touch(); player.current?.note(o.midi, o.strength, o.time, 'mic', o.cents) }
    })
  }, [micOn])
  useEffect(() => {
    if (!running) return
    const iv = window.setInterval(() => player.current?.tick(), 20)
    let raf = 0
    const go = () => { if (player.current?.running) sheet.current?.setCursor(player.current.position(smoothNow())); raf = requestAnimationFrame(go) }
    raf = requestAnimationFrame(go)
    return () => { clearInterval(iv); cancelAnimationFrame(raf) }
  }, [running])
  useEffect(() => { if (ready) sheet.current?.focus(h0 && h0 !== 'both' && twoHands(score) ? h0 : null) }, [ready])
  useEffect(() => { void loadSamples(); return () => { timers.current.forEach(clearTimeout); player.current?.stop(); stopAll() } }, [])
  useEffect(() => { (window as unknown as { __score?: unknown }).__score = Object.assign(() => ownNotes(score), { def: score.def }) }, [score])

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
      {/* An der Trompete keine Ventile: Ein ruhendes Bild sähe aus, als wäre der Griff „ohne Ventil“ */}
      {!horn && <Keys from={range[0]} to={range[1]} marks={marks} onTap={(m) => { touch(); player.current?.note(m, 1, audioCtx().currentTime, 'tap') }} />}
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

export function MicChip({ state, level }: { state: MicState; level?: number }) {
  const use = useStore((s) => s.settings.useMic)
  const [info, setInfo] = useState(false)
  const on = state === 'on'
  const source = useMicInfo()
  const text = !use ? MIC_TEXT.off : on ? micSpeaks(source) : MIC_TEXT[state]
  const warn = on && source?.kind === 'headset'
  return (
    <>
      <button type="button" class={`mic-chip${on ? ' on' : ''}${warn ? ' warn' : ''}`} onClick={() => setInfo(true)} aria-label={`Mikrofon: ${text}`}>
        <Icon n={on ? 'mic' : 'micoff'} s={20} /><span>{text}</span>
        {on && level !== undefined && <i class="lvl"><i style={{ transform: `scaleX(${Math.max(0, Math.min(1, (level + 70) / 60))})` }} /></i>}
      </button>
      {info && (
        <Modal title="Mikrofon" onClose={() => setInfo(false)}>
          <div class="stack">
            <MicSwitch hint="Der Ton bleibt auf deinem Gerät und wird nicht gespeichert." />
            {use && <MicSource live />}
            {!use && <p>Ohne Mikrofon tippst du nach jedem Schritt auf „Gespielt, weiter“ und bewertest dich am Ende selbst.</p>}
            <p class="muted small">Werden Töne schlecht erkannt? Unter Einstellungen findest du die Mikrofon-Einrichtung.</p>
          </div>
        </Modal>
      )}
    </>
  )
}
