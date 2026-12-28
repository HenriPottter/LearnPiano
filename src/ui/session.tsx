import { useEffect, useMemo, useState } from 'preact/hooks'
import { chime } from '../audio/engine.ts'
import { defOf, libraryOn, scoreOf } from '../content/index.ts'
import { REPERTOIRE_OF, skillDef, type SkillId } from '../content/skills.ts'
import { addXp, announce, checkBadges, hold, levelOf, levelTitle, liveStreak, progressQuest, type GameEvent } from '../state/game.ts'
import { beginSession, blockSteps, closeBlock, collect, creditSession, EXPRESS_LIMIT, expressRun, MODES, noteStep, type Block, type Gained } from '../state/session.ts'
import { canTrain, gradeOf, isOpen } from '../state/skills.ts'
import { piecesOf, runOf, sessionsOf, store, useStore, withRun, type Mode, type RunningSession } from '../state/store.ts'
import { Finale } from './finale.tsx'
import { Foot, Icon, Modal, Stars, plural, useMic } from './kit.tsx'
import { go, usePlate } from './nav.ts'
import { handPart } from '../practice/hands.ts'
import { Practice, type PracticeProps } from './practice.tsx'
import { Saite, Zeile, type Weight } from './saite.tsx'
import { bookResult, Runner, starPoints, TopicRun, type StepResult } from './steps.tsx'

export function startSession(mode: Mode) {
  store.set((s) => beginSession(s, mode))
  go({ name: 'session' })
}
/** Angefangene Lektion aufgeben. Was schon geübt ist, füllt die Kreise trotzdem. */
export const dropSession = () => store.set((s) => creditSession(s, false).state)

/** Kurzer Name eines Abschnitts: die Kompetenz, bei Aufwärmen und Wiederholung die Rolle */
export const blockName = (b: Block) => (b.type === 'piece' || (b.type === 'train' && b.warm) ? b.title : skillDef(b.skill).name)

export function PiecePicker({ onPick, current }: { onPick: (id: string) => void; current?: string }) {
  const on = useStore((s) => s.instrument)
  const grade = useStore((s) => gradeOf(s, REPERTOIRE_OF[on]))
  const pieces = useStore(piecesOf)
  return (
    <div class="rows">
      {libraryOn(on).filter((l) => l.level <= Math.min(10, grade + 1)).sort((a, b) => b.level - a.level).map((l) => {
        const p = defOf(l.id)
        const stars = pieces[l.id]?.stars ?? 0
        return <Zeile cur={l.id === current} title={p.title} sub={`${p.composer ?? l.genre} · Schwierigkeit ${l.level}`} right={<Stars n={stars} s={16} />} w={stars as Weight} onClick={() => onPick(l.id)} />
      })}
    </div>
  )
}

function Piece({ b, from, onDone }: { b: Extract<Block, { type: 'piece' }>; from: number; onDone: () => void }) {
  const [pick, setPick] = useState(false)
  const [best, setBest] = useState<number | null>(null)
  const [turn] = useState(() => store.get().sessions.length)
  const on = useStore((s) => s.instrument)
  // Erst jede Hand einzeln, dann zusammen; die Station übersteht eine Pause
  const gate: PracticeProps['gate'] = { open: false, onPass: () => {}, path: ['R', 'L', 'both'], part: handPart(b.piece, undefined, turn), from, onStation: (step) => store.set((s) => { const r = runOf(s); return r ? withRun(s, { ...r, step }) : s }) }
  const def = defOf(b.piece)
  const choose = (id: string) => {
    setPick(false)
    if (id === b.piece) return
    setBest(null)
    store.set((s) => {
      const r = runOf(s)
      if (!r) return s
      const { also: _, ...rest } = b
      const both = on === 'piano' && !!defOf(id).lh && isOpen(s, 'haende') && canTrain(s, 'haende')
      return withRun(s, { ...r, step: 0, blocks: r.blocks.map((x, i) => (i === r.index ? { ...rest, piece: id, ...(both ? { also: 'haende' as const } : {}) } : x)) })
    })
  }
  return (
    <div class="step fill">
      <div class="row between"><h1 class="step-title">{def.title}{def.composer && <span class="muted small"> {def.composer}</span>}</h1><button type="button" class="btn small ghost" onClick={() => setPick(true)}>Anderes Stück</button></div>
      <Practice key={b.piece} score={scoreOf(b.piece, undefined, on)} onResult={(r, st, h) => { if (h === 'both') setBest((x) => Math.max(x ?? 0, st)); bookResult(def, r, st, true, h === 'both') }}
        gate={gate} next={{ label: 'Weiter', go: () => { noteStep(starPoints(best)); onDone() } }} />
      {pick && <Modal title="Stück wählen" onClose={() => setPick(false)}><PiecePicker current={b.piece} onPick={choose} /></Modal>}
    </div>
  )
}

function BlockView({ b, run, onDone }: { b: Block; run: RunningSession; onDone: () => void }) {
  const on = useStore((s) => s.instrument)
  const steps = useMemo(() => blockSteps(b, on), [b])
  const mark = (n: number, done?: StepResult) => {
    if (done) noteStep(done.score, done.skipped)
    store.set((s) => { const r = runOf(s); return r ? withRun(s, { ...r, step: n }) : s })
  }
  if (b.type === 'piece') return <Piece b={b} from={run.step} onDone={onDone} />
  if (b.type === 'topic') return <TopicRun id={b.topic} depths={b.depths} reads={b.reads} start={run.step} part={run.part} onStep={mark} onFinish={onDone} />
  return <Runner steps={steps} start={run.step} onStep={mark} onEnd={onDone} />
}

interface Done { mode: Mode; minutes: number; xp: number; gained: Gained[]; news: GameEvent[] }
const BONUS: Record<Mode, number> = { express: 15, standard: 35, deep: 60 }

export function SessionScreen() {
  const run = useStore(runOf)
  const on = useStore((s) => s.instrument)
  const [leave, setLeave] = useState(false)
  const [done, setDone] = useState<Done | null>(null)
  const [seen, setSeen] = useState(false)
  const [late, setLate] = useState(false)
  // Über die ganze Lektion halten, sonst gibt das Gerät es nach längeren Gehörübungen nicht mehr her
  useMic(!!run && !done)
  useEffect(() => { collect(true); return () => collect(false) }, [])
  useEffect(() => { if (!run && !done) go({ name: 'home' }, true) }, [])
  if (done) {
    const leaveTo = (id: SkillId) => { done.news.forEach(announce); go({ name: 'test', id }, true) }
    return !seen && done.gained.length ? <Finale gained={done.gained} sub={`${MODES[done.mode].name}-Lektion, ${plural(done.minutes, 'Minute', 'Minuten')}`} onDone={() => setSeen(true)} onTest={leaveTo} /> : <Summary d={done} />
  }
  if (!run) return null
  const m = MODES[run.mode]
  const b = run.blocks[run.index]
  const finish = (completed: boolean) => {
    // Erst gutschreiben, dann zeigen: Beim Schließen der App geht nichts verloren
    const { state, gained } = creditSession(store.get(), completed)
    const all = run.blocks.reduce((a, x) => a + x.minutes, 0)
    const through = run.blocks.slice(0, run.index + (completed ? 1 : 0)).reduce((a, x) => a + x.minutes, 0)
    let xp = 0
    const news = hold(() => {
      store.set(() => state)
      addXp(BONUS[run.mode] * (through / all))
      progressQuest('lesson')
      xp = store.get().xp - run.xpStart
      store.set((s) => ({ ...s, sessions: [...s.sessions, { at: Date.now(), mode: run.mode, seconds: run.seconds, xp, ...(on === 'trumpet' ? { on } : {}) }].slice(-1000) }))
      checkBadges()
    })
    if (!gained.length) chime('win')
    setLeave(false)
    setDone({ mode: run.mode, minutes: Math.max(1, Math.round(run.seconds / 60)), xp, gained, news })
    scrollTo(0, 0)
  }
  const advance = (completed: boolean) => {
    if (run.index + 1 >= run.blocks.length) { finish(completed); return }
    store.set((s) => closeBlock(s, completed))
    scrollTo(0, 0)
  }
  const over = run.seconds > m.minutes * 60 && !late && run.index < run.blocks.length - 1
  const last = run.index + 1 >= run.blocks.length
  // Abschnitte mit Stücken enden erst, wenn alles einmal im Tempo gelungen ist
  const bound = b.type === 'piece' || blockSteps(b, on).some((x) => x.t === 'play')
  return (
    <div class="session">
      <header class="s-top">
        <button type="button" class="icon-btn" aria-label="Lektion pausieren oder beenden" onClick={() => setLeave(true)}><Icon n="x" /></button>
        <ol class="s-blocks">{run.blocks.map((x, i) => <li style={{ flexGrow: x.minutes }} class={i < run.index ? 'done' : i === run.index ? 'on' : ''} aria-current={i === run.index ? 'step' : undefined}><span>{blockName(x)}</span><Saite w={i < run.index ? 2 : i === run.index ? 1 : 0} live={i === run.index} /></li>)}</ol>
        <span class="s-time num" title="Übungszeit"><b>{Math.floor(run.seconds / 60)}</b> / {m.minutes} Min.</span>
        {(last || !bound) && <button type="button" class="btn small ghost s-skip" aria-label={last ? 'Abschließen' : 'Abschnitt überspringen'} onClick={() => advance(false)}><span>{last ? 'Abschließen' : 'Abschnitt überspringen'}</span><Icon n={last ? 'check' : 'skip'} /></button>}
      </header>
      {over && <div class="note"><Icon n="clock" s={20} /><span>Deine {m.minutes} Minuten sind um. Du kannst jetzt abschließen oder in Ruhe weitermachen.</span><button type="button" class="btn small" onClick={() => finish(false)}>Abschließen</button><button type="button" class="icon-btn" aria-label="Hinweis schließen" onClick={() => setLate(true)}><Icon n="x" s={20} /></button></div>}
      <BlockView key={`${run.startedAt}-${run.index}`} b={b} run={run} onDone={() => advance(true)} />
      {leave && (
        <Modal title="Pause?" onClose={() => setLeave(false)}>
          <p>Dein Stand bleibt gespeichert, du kannst später genau hier weitermachen. Auch wenn du aufhörst, zählt alles, was du schon geübt hast.</p>
          <div class="row wrap end">
            {run.index > 0 || run.seconds >= 120
              ? <button type="button" class="btn" onClick={() => finish(false)}>Hier abschließen</button>
              : <button type="button" class="btn ghost" onClick={() => { dropSession(); go({ name: 'home' }, true) }}>Lektion verwerfen</button>}
            <button type="button" class="btn primary" onClick={() => go({ name: 'home' }, true)}>Pausieren</button>
          </div>
        </Modal>
      )}
    </div>
  )
}

/** Eine Zahl als Saite: so lang wie ihr Anteil am Ziel */
function Tally({ n, text, len, w = 2, live }: { n: number; text: string; len: number; w?: Weight; live?: boolean }) {
  return <div class="tally"><p><b class="num">{n}</b> {text}</p><Saite w={w} live={live} style={{ width: `${Math.max(3, Math.min(100, len))}%` }} /></div>
}
const newsText = (e: GameEvent): [string, string] => (e.kind === 'badge' ? [e.badge.name, e.badge.text] : e.kind === 'level' ? [`Level ${e.level}`, levelTitle(e.level)] : e.kind === 'quest' ? [e.text, `Tagesaufgabe, +${e.xp} Punkte`] : [skillDef(e.skill).name, `${Math.floor(e.from)} → ${Math.floor(e.to)} %`])
export function News({ list }: { list: GameEvent[] }) {
  return list.length ? <div class="rows news">{list.map((e) => { const [t, sub] = newsText(e); return <Zeile title={t} sub={sub} w={2} /> })}</div> : null
}

function Summary({ d }: { d: Done }) {
  usePlate()
  const streak = useStore((s) => liveStreak(s.streak))
  const xp = useStore((s) => s.xp)
  const lv = levelOf(xp)
  const exp = useStore((s) => expressRun(sessionsOf(s)))
  return (
    <div class="finished big summary">
      <h1>Lektion abgeschlossen</h1>
      <div class="tallys">
        <Tally n={d.minutes} text={d.minutes === 1 ? 'Minute geübt' : 'Minuten geübt'} len={(d.minutes / 50) * 100} live />
        <Tally n={d.xp} text={`Punkte, noch ${lv.need - lv.into} bis Level ${lv.level + 1}`} len={(lv.into / lv.need) * 100} />
        <Tally n={streak} text={streak === 1 ? 'Tag in Folge' : 'Tage in Folge'} len={((((streak || 1) - 1) % 7) + 1) * 14.3} w={streak ? 2 : 0} />
      </div>
      <News list={d.news} />
      {streak === 0 && <p class="muted">Ab fünf Minuten Übungszeit zählt der Tag für deine Serie.</p>}
      {exp >= EXPRESS_LIMIT && <ExpressNote n={exp} />}
      <Foot><button type="button" class="btn primary big" onClick={() => go({ name: 'home' }, true)}>Fertig</button></Foot>
    </div>
  )
}

export function ExpressNote({ n }: { n: number }) {
  return <div class="note warn"><Icon n="clock" s={22} /><span><b>{plural(n, 'Express-Lektion', 'Express-Lektionen')} in Folge.</b> Express hält dich im Rhythmus, aber Übungen und Repertoire kommen dabei zu kurz. Plane als Nächstes eine Standard-Lektion ein.</span></div>
}
