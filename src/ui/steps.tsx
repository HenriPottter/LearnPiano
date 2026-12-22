import { useEffect, useMemo, useState } from 'preact/hooks'
import { audioCtx, chime, loadSamples, playNote } from '../audio/engine.ts'
import { PIECES, defOf, lessonById, scoreOf, type KeyFig, type Question, type Step } from '../content/index.ts'
import { secondsPerTick, swingTick, type PieceDef, type Score } from '../music/score.ts'
import { addXp, checkBadges, progressQuest, recordPiece } from '../state/game.ts'
import { lessonSteps } from '../state/session.ts'
import { store, useStore } from '../state/store.ts'
import type { Result } from '../practice/player.ts'
import { ChordsDrill, EarDrill, Jam, NotesDrill, RhythmDrill } from './drills.tsx'
import { Fig } from './figs.tsx'
import { Icon, Md, Stars } from './kit.tsx'
import { Keys } from './keys.tsx'
import { Practice, useSheet } from './practice.tsx'

/** Ergebnis eines gespielten Stücks verbuchen */
export function bookResult(def: PieceDef, r: Result, stars: number, whole: boolean, allHands: boolean) {
  addXp(r.mode === 'tempo' ? stars * 5 : stars * 2)
  if (def.id.startsWith('scale-') && stars >= 1) progressQuest('scale')
  if (r.mode === 'tempo' && stars >= 1 && whole) progressQuest('piece')
  if (whole && allHands && PIECES.has(def.id)) {
    // Drei Sterne gibt es nur im Tempo-Modus
    recordPiece(def.id, { accuracy: r.selfRate ? stars * 30 : r.accuracy, tempo: r.mode === 'tempo' ? r.tempo : 0, stars: r.mode === 'tempo' ? (r.tempo >= 80 ? stars : Math.min(2, stars)) : Math.min(2, stars) })
  }
  checkBadges()
}

function playScore(s: Score) {
  const t = audioCtx().currentTime + 0.1
  const spt = secondsPerTick(s.def)
  for (const e of s.events) playNote(e.midi, t + swingTick(e.start, s.def.swing) * spt, e.dur * spt * (e.staccato ? 0.45 : 0.97), 0.65)
}
function Example({ def }: { def: PieceDef }) {
  const set = useStore((s) => s.settings)
  const score = useMemo(() => scoreOf(def), [def])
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
  return (
    <div class="quiz">
      <p class="muted">Frage {i + 1} von {qs.length}</p>
      <h2>{q.q}</h2>
      <div class="answers col">{order.map((k) => <button type="button" class={`answer${pick !== null ? (k === q.c ? ' right' : k === pick ? ' wrong' : ' dim') : ''}`} disabled={pick !== null} onClick={() => { setPick(k); if (k === q.c) { setOk(ok + 1); chime() } }}>{q.a[k]}</button>)}</div>
      <p class="feedback" role="status">{pick === null ? '' : `${pick === q.c ? 'Richtig.' : `Richtig wäre: ${q.a[q.c]}.`} ${q.why ?? ''}`}</p>
      {pick !== null && <button type="button" class="btn primary mid" onClick={() => { if (i + 1 < qs.length) { setI(i + 1); setPick(null) } else { addXp(ok * 2); onDone((ok / qs.length) * 100) } }}>Weiter<Icon n="next" s={20} /></button>}
    </div>
  )
}

function Check({ items, body, onDone }: { items: string[]; body?: string; onDone: (score: number) => void }) {
  const [on, setOn] = useState<boolean[]>(items.map(() => false))
  const n = on.filter(Boolean).length
  return (
    <div class="quiz">
      {body && <Md text={body} />}
      <div class="stack">{items.map((t, i) => <button type="button" class={`tick${on[i] ? ' on' : ''}`} role="checkbox" aria-checked={on[i]} onClick={() => setOn(on.map((x, k) => (k === i ? !x : x)))}><span class="box">{on[i] && <Icon n="check" s={20} />}</span>{t}</button>)}</div>
      <button type="button" class="btn primary mid" onClick={() => onDone((n / items.length) * 100)}>{n === items.length ? 'Alles erledigt' : 'Weiter'}<Icon n="next" s={20} /></button>
    </div>
  )
}

export const plainTitle = (t: string) => { const x = t.replace(/^Vertiefung: /, ''); return x.charAt(0).toUpperCase() + x.slice(1) }

/** Ein Lektionsschritt. Punkte 0–100 oder null, wenn nichts zu bewerten ist. */
export function StepView({ step, unit, onDone }: { step: Step; unit: number; onDone: (score: number | null) => void }) {
  const [last, setLast] = useState<number | null>(null)
  const head = <h1 class="step-title">{(step.depth ?? 1) === 3 && <span class="tag">Vertiefung</span>}{plainTitle(step.title)}</h1>
  if (step.t === 'play') {
    const def = defOf(step.piece)
    const score = scoreOf(step.piece, step.bars)
    const all = !step.hands || step.hands === 'both' || score.hands.length === 1
    return (
      <div class="step fill">
        {head}
        <Practice key={step.title} score={score} hands={step.hands} tempo={step.tempo ?? 100} body={step.body} unit={unit}
          onResult={(r, stars) => { setLast((x) => Math.max(x ?? 0, stars)); bookResult(def, r, stars, !step.bars, all) }}
          next={{ label: 'Weiter', go: () => onDone(last === null ? null : last * 33.4) }} />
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
        {step.kb && <KbFig kb={step.kb} />}
      </div>
      <button type="button" class="btn primary mid" onClick={() => onDone(null)}>Verstanden, weiter<Icon n="next" s={20} /></button>
    </div>
  )
  return (
    <div class="step">
      {head}
      {step.t === 'quiz' && <Quiz qs={step.qs} onDone={onDone} />}
      {step.t === 'check' && <Check items={step.items} body={step.body} onDone={() => onDone(null)} />}
      {step.t === 'jam' && <><Md text={step.body} /><Jam jam={step.jam} onDone={() => onDone(null)} doneLabel="Weiter" /></>}
      {step.t === 'drill' && <>
        {step.body && <Md text={step.body} />}
        {step.kind === 'notes' && <NotesDrill cfg={step.cfg} onDone={onDone} />}
        {step.kind === 'rhythm' && <RhythmDrill cfg={step.cfg} onDone={onDone} />}
        {step.kind === 'ear' && <EarDrill cfg={step.cfg} onDone={onDone} />}
        {step.kind === 'chords' && <ChordsDrill cfg={step.cfg} onDone={onDone} />}
      </>}
    </div>
  )
}

export function LessonRunner({ id, depths, unit, start = 0, onStep, onFinish, onExit }: { id: string; depths: number[]; unit: number; start?: number; onStep?: (i: number) => void; onFinish: () => void; onExit?: () => void }) {
  const steps = useMemo(() => lessonSteps(id, depths), [id, depths.join()])
  const lesson = lessonById(id)!
  const [i, setI] = useState(Math.min(start, steps.length))
  const [scores, setScores] = useState<number[]>([])
  useEffect(() => { void loadSamples() }, [])
  const move = (n: number) => { setI(n); onStep?.(n); scrollTo(0, 0) }
  const avg = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 100
  const stars = avg >= 80 ? 3 : avg >= 50 ? 2 : 1
  const save = (repeat: boolean) => {
    const depth = Math.max(...depths) as 1 | 2 | 3
    const had = store.get().lessons[id]
    store.set((s) => ({ ...s, lessons: { ...s.lessons, [id]: { done: Date.now(), depth: Math.max(depth, had?.depth ?? 0) as 1 | 2 | 3, stars: Math.max(stars, had?.stars ?? 0), repeat: repeat || undefined } } }))
    addXp(had ? 10 : 25 + depth * 5)
    progressQuest('lesson')
    checkBadges()
    onFinish()
  }
  if (i >= steps.length) return (
    <div class="finished big" role="status">
      <Stars n={stars} s={44} />
      <h1>{lesson.title} geschafft</h1>
      <p>{lesson.goal}</p>
      <p class="muted">{stars === 3 ? 'Das klingt schon richtig sicher.' : 'Wenn es sich noch wackelig anfühlt, nimm die Lektion beim nächsten Mal noch einmal dran.'}</p>
      <div class="row center wrap">
        <button type="button" class={`btn${stars < 2 ? ' primary' : ''}`} onClick={() => save(true)}><Icon n="redo" s={20} />Nächstes Mal wiederholen</button>
        <button type="button" class={`btn${stars >= 2 ? ' primary' : ''}`} onClick={() => save(false)}>Sitzt, weitergehen<Icon n="next" s={20} /></button>
      </div>
    </div>
  )
  return (
    <div class="lesson">
      <div class="lesson-bar">
        {onExit && <button type="button" class="icon-btn" aria-label="Lektion verlassen" onClick={onExit}><Icon n="x" /></button>}
        <button type="button" class="icon-btn" aria-label="Voriger Schritt" disabled={i === 0} onClick={() => move(i - 1)}><Icon n="back" /></button>
        <div class="dots" role="progressbar" aria-label="Schritte der Lektion" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={i + 1}>{steps.map((_, k) => <i class={k < i ? 'done' : k === i ? 'on' : ''} />)}</div>
        <span class="num">{i + 1}/{steps.length}</span>
        <button type="button" class="icon-btn" aria-label="Schritt überspringen" onClick={() => move(i + 1)}><Icon n="next" /></button>
      </div>
      <StepView key={`${id}-${i}`} step={steps[i]} unit={unit} onDone={(sc) => { if (sc !== null) setScores([...scores, sc]); move(i + 1) }} />
    </div>
  )
}
