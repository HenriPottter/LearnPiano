import type { ComponentChildren } from 'preact'
import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { audioCtx, chime, loadSamples, playNote } from '../audio/engine.ts'
import { defOf, libraryOn, piecesOn, scoreOf, type KeyFig, type Question, type Step } from '../content/index.ts'
import { topicById, topicSteps } from '../content/skills.ts'
import { secondsPerTick, swingTick, type PieceDef, type Score } from '../music/score.ts'
import { addXp, checkBadges, progressQuest, recordPiece } from '../state/game.ts'
import { hear } from '../state/session.ts'
import { piecesOf, store, useStore, type Part } from '../state/store.ts'
import { handPart, handPath, twoHands, type HandSel } from '../practice/hands.ts'
import type { Result } from '../practice/player.ts'
import { BreathDrill, PauseStep } from './drills/breath.tsx'
import { ChordsDrill } from './drills/chords.tsx'
import { DynamicsDrill } from './drills/dynamics.tsx'
import { EarDrill } from './drills/ear.tsx'
import { GripDrill } from './drills/grips.tsx'
import { Jam } from './drills/jam.tsx'
import { NotesDrill } from './drills/notes.tsx'
import { RhythmDrill } from './drills/rhythm.tsx'
import { Gate } from './drills/shared.tsx'
import { HoldDrill, StartDrill, ToneDrill } from './drills/tone.tsx'
import { Fig } from './figs.tsx'
import { Foot, Icon, Md, Stars, useMic } from './kit.tsx'
import { Keys } from './keys.tsx'
import { ExamPlay, Practice, useSheet, type PracticeProps } from './practice.tsx'
import { Antwort, Saite, Zeile, type Weight } from './saite.tsx'
import { Griffe } from './valves.tsx'

/** Ergebnis eines gespielten Stücks verbuchen */
export function bookResult(def: PieceDef, r: Result, stars: number, whole: boolean, allHands: boolean) {
  addXp(r.mode === 'tempo' ? stars * 5 : stars * 2)
  if (def.id.startsWith('scale-') && stars >= 1) progressQuest('scale')
  if (r.mode === 'tempo' && stars >= 1 && whole && allHands) progressQuest('piece')
  if (whole && allHands && piecesOn(store.get().instrument).has(def.id)) {
    // Drei Sterne gibt es nur im Tempo-Modus
    recordPiece(def.id, { accuracy: r.selfRate ? stars * 30 : r.accuracy, tempo: r.mode === 'tempo' ? r.tempo : 0, stars: r.mode === 'tempo' ? (r.tempo >= 80 ? stars : Math.min(2, stars)) : Math.min(2, stars) })
  }
  checkBadges()
}
/** Sterne als Punkte 0–100 */
export const starPoints = (stars: number | null) => (stars === null ? null : Math.min(100, stars * 33.4))

function playScore(s: Score) {
  const t = audioCtx().currentTime + 0.1
  const spt = secondsPerTick(s.def)
  for (const e of s.events) playNote(e.midi, t + swingTick(e.start, s.def.swing) * spt, e.dur * spt * (e.staccato ? 0.45 : 0.97), 0.65, s.offset ? 'trumpet' : 'piano')
}
function Example({ def }: { def: PieceDef }) {
  const set = useStore((s) => s.settings)
  const on = useStore((s) => s.instrument)
  const score = useMemo(() => scoreOf(def, undefined, on), [def, on])
  const { ref } = useSheet(score, { names: set.noteNames !== 'off', fingers: true, zoom: 1.15 })
  return <div class="example"><div ref={ref} class="ex-sheet" /><button type="button" class="btn small" onClick={() => playScore(score)}><Icon n="ear" s={18} />Anhören</button></div>
}
function KbFig({ kb }: { kb: KeyFig }) {
  return <Keys from={kb.from} to={kb.to} marks={new Map(kb.keys.map((k) => [k.m, { cls: k.hand === 'L' ? 'lh' : 'rh', label: k.label ?? (k.finger ? String(k.finger) : undefined) }]))} cNames={false} />
}

function Quiz({ qs, onDone }: { qs: Question[]; onDone: (score: number) => void }) {
  const [i, setI] = useState(0)
  const [pick, setPick] = useState<number | null>(null)
  const [ok, setOk] = useState(0)
  const q = qs[i]
  // Reihenfolge mischen, damit die Position nichts verrät
  const order = useMemo(() => q.a.map((_, k) => k).sort((a, b) => ((a * 7 + i * 5 + q.q.length) % 3) - ((b * 7 + i * 5 + q.q.length) % 3)), [i])
  const next = () => { if (i + 1 < qs.length) { setI(i + 1); setPick(null) } else { addXp(ok * 2); onDone((ok / qs.length) * 100) } }
  return (
    <div class="quiz">
      <p class="muted">Frage {i + 1} von {qs.length}</p>
      <h2>{q.q}</h2>
      <div class="answers col">{order.map((k) => <Antwort key={`${i}-${k}`} how={pick === null ? '' : k === q.c ? 'right' : k === pick ? 'wrong' : 'dim'} disabled={pick !== null} onClick={() => { setPick(k); hear(72 - k * 5, 'n'); if (k === q.c) { setOk(ok + 1); chime() } }}>{q.a[k]}</Antwort>)}</div>
      <p class="feedback" role="status">{pick === null ? '' : `${pick === q.c ? 'Richtig.' : `Richtig wäre: ${q.a[q.c]}.`} ${q.why ?? ''}`}</p>
      <Foot>{pick !== null && <button type="button" class="btn primary" onClick={next}>Weiter<Icon n="next" s={20} /></button>}</Foot>
    </div>
  )
}

function Check({ items, body, onDone }: { items: string[]; body?: string; onDone: (score: number) => void }) {
  const [on, setOn] = useState<boolean[]>(items.map(() => false))
  const n = on.filter(Boolean).length
  return (
    <div class="quiz">
      {body && <Md text={body} />}
      <div class="ticks">{items.map((t, i) => <button type="button" class={`tick${on[i] ? ' on' : ''}`} role="checkbox" aria-checked={on[i]} onClick={() => { if (!on[i]) hear(60 + i * 4, 'n'); setOn(on.map((x, k) => (k === i ? !x : x))) }}><span class="box">{on[i] && <Icon n="check" s={20} />}</span><span>{t}</span><Saite w={on[i] ? 2 : 0} /></button>)}</div>
      <Foot><button type="button" class="btn primary" onClick={() => onDone((n / items.length) * 100)}>{n === items.length ? 'Alles geschafft' : 'Weiter'}<Icon n="next" s={20} /></button></Foot>
    </div>
  )
}

/** Stück für den Repertoire-Test wählen */
function Pick({ ids, body, onPick }: { ids: string[]; body?: string; onPick: (id: string) => void }) {
  const pieces = useStore(piecesOf)
  const list = libraryOn(useStore((s) => s.instrument)).filter((l) => ids.includes(l.id)).sort((a, b) => (pieces[b.id]?.stars ?? 0) - (pieces[a.id]?.stars ?? 0) || (pieces[b.id]?.last ?? 0) - (pieces[a.id]?.last ?? 0))
  return (
    <div class="quiz">
      {body && <Md text={body} />}
      <div class="rows">{list.map((l) => <Zeile title={defOf(l.id).title} sub={defOf(l.id).composer ?? l.genre} right={<Stars n={pieces[l.id]?.stars ?? 0} s={18} />} w={(pieces[l.id]?.stars ?? 0) as Weight} onClick={() => onPick(l.id)} />)}</div>
    </div>
  )
}

export const plainTitle = (t: string) => { const x = t.replace(/^Vertiefung: /, ''); return x.charAt(0).toUpperCase() + x.slice(1) }

export interface StepProps {
  step: Step
  /** Punkte 0–100 oder null, wenn nichts zu bewerten ist */
  onDone: (score: number | null) => void
  /** Im Test: ohne Hilfen, mit fester Zahl von Versuchen */
  exam?: { tries: number; used: string[]; onPiece: (id: string) => void }
  /** Spielschritte geben den Weg erst nach einem gelungenen Durchgang im Tempo frei */
  gate?: PracticeProps['gate']
}
export function StepView({ step, onDone, exam, gate }: StepProps) {
  const [last, setLast] = useState<number | null>(null)
  const [piece, setPiece] = useState<string | null>(null)
  const [played, setPlayed] = useState(false)
  const on = useStore((s) => s.instrument)
  const head = <h1 class="step-title">{step.depth === 3 && <span class="tag">Vertiefung</span>}{plainTitle(step.title)}</h1>
  if (step.t === 'pick' && !piece) return <div class="step">{head}<Pick ids={step.ids.filter((id) => !exam?.used.includes(id))} body={step.body} onPick={setPiece} /></div>
  if (step.t === 'play' || step.t === 'pick') {
    const src = step.t === 'play' ? step.piece : piece!
    const bars = step.t === 'play' ? step.bars : undefined
    const hands = step.t === 'play' ? step.hands : undefined
    const def = defOf(src)
    const score = scoreOf(src, bars, on)
    const all = !hands || hands === 'both' || !twoHands(score)
    const book = (r: Result, stars: number, h: HandSel = 'both') => {
      setPlayed(true)
      if (h === (hands ?? 'both')) setLast((x) => Math.max(x ?? 0, stars))
      bookResult(def, r, stars, !bars, all && h === 'both')
    }
    return (
      <div class="step fill">
        {step.t === 'play' ? head : <div class="row between"><h1 class="step-title">{def.title}{def.composer && <span class="muted small"> {def.composer}</span>}</h1>{!played && <button type="button" class="btn small ghost" onClick={() => setPiece(null)}>Anderes Stück</button>}</div>}
        {exam || step.t === 'pick'
          ? <ExamPlay key={def.id} score={score} hands={hands} tempo={step.tempo} tries={exam?.tries} onResult={book} onDone={(p) => { if (step.t === 'pick') exam?.onPiece(def.id); onDone(p) }} />
          : <Practice key={step.title} score={score} hands={hands} tempo={step.tempo ?? 100} body={step.body} onResult={book} gate={gate} next={{ label: 'Weiter', go: () => onDone(starPoints(last)) }} />}
      </div>
    )
  }
  if (step.t === 'text') return (
    <div class="step read">
      <div class="read-in">
        {head}
        {step.fig && <Fig name={step.fig} />}
        <Md text={step.body} />
        {step.score && <Example def={step.score} />}
        {step.tones && <Griffe notes={step.tones} />}
        {step.kb && <KbFig kb={step.kb} />}
      </div>
      <Foot><button type="button" class="btn primary" onClick={() => onDone(null)}>Verstanden, weiter<Icon n="next" s={20} /></button></Foot>
    </div>
  )
  const x = !!exam
  return (
    <div class="step">
      {head}
      {step.t === 'quiz' && <Quiz qs={step.qs} onDone={onDone} />}
      {/* Selbst abgehakt: zählt nur im Test, sonst bleibt es ein Merkzettel */}
      {step.t === 'check' && <Check items={step.items} body={step.body} onDone={(p) => onDone(x ? p : null)} />}
      {step.t === 'grips' && <><Md text={step.body ?? ''} />{step.limit
        ? <Gate title={`${step.count} Griffe`} text={`Für jeden hast du ${step.limit} Sekunden.`}><GripDrill cfg={step} onDone={onDone} exam={x} /></Gate>
        : <GripDrill cfg={step} onDone={onDone} exam={x} />}</>}
      {step.t === 'tone' && <><Md text={step.body} />{step.times ? <StartDrill step={step} exam={x} onDone={onDone} /> : <ToneDrill notes={step.notes} onDone={() => onDone(null)} />}</>}
      {step.t === 'hold' && <><Md text={step.body} /><HoldDrill step={step} exam={x} onDone={onDone} /></>}
      {step.t === 'breath' && <><Md text={step.body} /><BreathDrill step={step} onDone={onDone} /></>}
      {step.t === 'pause' && <><Md text={step.body} /><PauseStep seconds={step.seconds} onDone={() => onDone(null)} /></>}
      {step.t === 'jam' && <><Md text={step.body} /><Jam jam={step.jam} exam={x} onDone={() => onDone(null)} doneLabel="Weiter" /></>}
      {step.t === 'drill' && <>
        {step.body && <Md text={step.body} />}
        {step.kind === 'notes' && (x
          ? <Gate title={`${step.cfg.count} Noten`} text={`Für jede hast du ${step.cfg.limit} Sekunden. Auf Anhieb richtig zählt voll, korrigiert zur Hälfte.`}><NotesDrill cfg={step.cfg} onDone={onDone} exam /></Gate>
          : <NotesDrill cfg={step.cfg} onDone={onDone} />)}
        {step.kind === 'rhythm' && <RhythmDrill cfg={step.cfg} onDone={onDone} exam={x} />}
        {step.kind === 'ear' && <EarDrill cfg={step.cfg} onDone={onDone} exam={x} />}
        {step.kind === 'chords' && (x
          ? <Gate title={`${step.cfg.count} Akkorde`} text="Für jeden hast du zwölf Sekunden. Lage und Umkehrung sind frei."><ChordsDrill cfg={step.cfg} onDone={onDone} exam /></Gate>
          : <ChordsDrill cfg={step.cfg} onDone={onDone} />)}
        {step.kind === 'dynamics' && <DynamicsDrill cfg={step.cfg} onDone={onDone} exam={x} />}
      </>}
    </div>
  )
}

export interface StepResult { score: number | null; skipped: boolean }
/** Schritte nacheinander, mit Zurück und Überspringen */
export function Runner({ steps, start = 0, name = 'Übung', onStep, onEnd, onExit, side }: {
  steps: Step[]; start?: number; name?: string; onStep?: (n: number, done?: StepResult) => void; onEnd: () => void; onExit?: () => void; side?: ComponentChildren
}) {
  const [i, setI] = useState(Math.min(start, steps.length - 1))
  useMic()
  useEffect(() => { void loadSamples() }, [])
  // Was einmal geschafft ist, bleibt offen, auch beim Zurückblättern
  const [far, setFar] = useState(i)
  const [passed, setPassed] = useState<number[]>([])
  const step = steps[i]
  const [turn] = useState(() => store.get().sessions.length)
  const open = step.t !== 'play' || i < far || passed.includes(i)
  const move = (n: number, done?: StepResult) => {
    setFar(Math.max(far, n))
    onStep?.(n, done)
    scrollTo(0, 0)
    if (n >= steps.length) onEnd()
    else setI(n)
  }
  return (
    <div class="lesson">
      <div class="lesson-bar">
        {onExit && <button type="button" class="icon-btn" aria-label={`${name} verlassen`} onClick={onExit}><Icon n="x" /></button>}
        <button type="button" class="icon-btn" aria-label="Voriger Schritt" disabled={i === 0} onClick={() => move(i - 1)}><Icon n="back" /></button>
        <div class="dots" role="progressbar" aria-label="Schritte" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={i + 1}>{steps.map((_, k) => <i class={k < i ? 'done' : k === i ? 'on' : ''} />)}</div>
        <span class="num">{i + 1}/{steps.length}</span>
        <button type="button" class="icon-btn" aria-label="Schritt überspringen" disabled={!open} title={open ? undefined : 'Spiel es erst einmal im Tempo mit zwei Sternen'} onClick={() => move(i + 1, { score: null, skipped: true })}><Icon n="next" /></button>
        {side}
      </div>
      <StepView key={i} step={step} gate={{ open, onPass: () => setPassed([...passed, i]), path: handPath(steps, i), part: step.t === 'play' ? handPart(step.piece, step.bars, turn) : undefined }} onDone={(score) => move(i + 1, { score, skipped: false })} />
    </div>
  )
}

/** Ein Thema bearbeiten und am Ende entscheiden, ob es sitzt */
export function TopicRun({ id, depths, reads, start = 0, part, onStep, onFinish, onExit }: {
  id: string; depths: number[]; /** Ohne die Lesehilfen */ reads?: boolean; start?: number; /** Ergebnisse aus der laufenden Lektion, überstehen ein Neuladen */ part?: Part
  onStep?: (n: number, done?: StepResult) => void; onFinish: (score: number | null) => void; onExit?: () => void
}) {
  const on = useStore((s) => s.instrument)
  const topic = topicById(id, on)!
  const steps = useMemo(() => topicSteps(id, depths, on, reads), [id, depths.join()])
  const [end, setEnd] = useState(start >= steps.length)
  const own = useRef<number[]>([])
  const [sum, n] = part ? [part.sum, part.n] : [own.current.reduce((a, b) => a + b, 0), own.current.length]
  const avg = n ? sum / n : null
  const stars = avg === null || avg >= 80 ? 3 : avg >= 50 ? 2 : 1
  const save = (repeat: boolean) => {
    const depth = Math.max(...depths) as 1 | 2 | 3
    const had = store.get().topics[id]
    store.set((s) => ({ ...s, topics: { ...s.topics, [id]: { done: Date.now(), depth: Math.max(depth, had?.depth ?? 0) as 1 | 2 | 3, stars: Math.max(stars, had?.stars ?? 0), ...(repeat ? { repeat: true } : {}) } } }))
    addXp(had && !had.known ? 10 : 25 + depth * 5)
    checkBadges()
    onFinish(avg)
  }
  if (!end) return <Runner steps={steps} start={start} name="Thema" onExit={onExit} onEnd={() => setEnd(true)} onStep={(k, done) => { if (done && done.score !== null) own.current.push(done.score); onStep?.(k, done) }} />
  return (
    <div class="finished big" role="status">
      <h1>{topic.title} geschafft</h1>
      <Saite w={(avg === null ? 1 : stars) as Weight} live={avg !== null && stars === 3} style={{ width: `${Math.max(10, avg ?? 100)}%` }} />
      <p>{topic.goal}</p>
      <p class="muted">{avg === null ? 'Hier wurde nichts gemessen. Du entscheidest, ob es schon sitzt.' : stars === 3 ? 'Das klingt schon richtig sicher.' : 'Wenn es sich noch wackelig anfühlt, nimm das Thema beim nächsten Mal noch einmal dran.'}</p>
      <Foot>
        <button type="button" class={`btn${stars < 2 ? ' primary' : ''}`} onClick={() => save(true)}><Icon n="redo" s={20} />Nächstes Mal wiederholen</button>
        <button type="button" class={`btn${stars >= 2 ? ' primary' : ''}`} onClick={() => save(false)}>Sitzt, weitergehen<Icon n="next" s={20} /></button>
      </Foot>
    </div>
  )
}
