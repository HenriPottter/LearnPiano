import { useEffect, useMemo, useState } from 'preact/hooks'
import { LIBRARY, PIECES, UNITS, lessonById, scoreOf } from '../content/index.ts'
import { chordsFor, earFor, JAMS, notesFor, rhythmFor, sightFor, warmups } from '../content/training.ts'
import { parseScore } from '../music/score.ts'
import { chime } from '../audio/engine.ts'
import { addXp, checkBadges, levelOf, liveStreak } from '../state/game.ts'
import { currentUnit, expressRun, EXPRESS_LIMIT, buildSession, MODES, type Block } from '../state/session.ts'
import { store, useStore, type Mode } from '../state/store.ts'
import { ChordsDrill, EarDrill, Jam, NotesDrill, RhythmDrill } from './drills.tsx'
import { Bar, Icon, Modal, Stars, plural } from './kit.tsx'
import { go } from './nav.ts'
import { Practice } from './practice.tsx'
import { bookResult, LessonRunner } from './steps.tsx'

export function startSession(mode: Mode) {
  store.set((s) => ({ ...s, running: { mode, startedAt: Date.now(), seconds: 0, xpStart: s.xp, index: 0, step: 0, blocks: buildSession(s, mode) } }))
  go({ name: 'session' })
}

const ICON: Record<Block['type'], string> = { warmup: 'flame', lesson: 'path', notes: 'eye', rhythm: 'drum', ear: 'ear', chords: 'chord', piece: 'note', sight: 'book', jam: 'wave' }
export const blockIcon = (b: Block) => ICON[b.type]

export function PiecePicker({ onPick, current }: { onPick: (id: string) => void; current?: string }) {
  const unit = useStore(currentUnit)
  const pieces = useStore((s) => s.pieces)
  return (
    <div class="pick-list">
      {LIBRARY.filter((l) => l.level <= Math.min(10, unit + 1)).sort((a, b) => b.level - a.level).map((l) => {
        const p = PIECES.get(l.id)!
        return <button type="button" class={`pick${l.id === current ? ' on' : ''}`} onClick={() => onPick(l.id)}><span><b>{p.title}</b><small>{p.composer ?? l.genre} · Stufe {l.level}</small></span><Stars n={pieces[l.id]?.stars ?? 0} s={16} /></button>
      })}
    </div>
  )
}

function Warmup({ b, onDone }: { b: Extract<Block, { type: 'warmup' }>; onDone: () => void }) {
  const list = useMemo(() => warmups(b.unit, b.seed, b.n).map(parseScore), [b])
  const [i, setI] = useState(0)
  const s = list[i]
  return (
    <div class="step fill">
      <h1 class="step-title">{s.def.title} <span class="muted small">Aufwärmen {i + 1} von {list.length}</span></h1>
      <Practice key={i} score={s} unit={b.unit} onResult={(r, st) => bookResult(s.def, r, st, true, true)} next={{ label: i + 1 < list.length ? 'Nächste Übung' : 'Weiter', go: () => (i + 1 < list.length ? setI(i + 1) : onDone()) }} />
    </div>
  )
}

function Piece({ b, unit, onDone }: { b: Extract<Block, { type: 'piece' }>; unit: number; onDone: () => void }) {
  const [id, setId] = useState(b.piece)
  const [pick, setPick] = useState(false)
  const def = PIECES.get(id)!
  const score = scoreOf(id)
  return (
    <div class="step fill">
      <h1 class="step-title">{def.title}{def.composer && <span class="muted small"> {def.composer}</span>}</h1>
      <Practice key={id} score={score} unit={unit} onResult={(r, st) => bookResult(def, r, st, true, true)} next={{ label: 'Weiter', go: onDone }}
        extra={<button type="button" class="btn small" onClick={() => setPick(true)}>Anderes Stück</button>} />
      {pick && <Modal title="Stück wählen" onClose={() => setPick(false)}><PiecePicker current={id} onPick={(x) => { setId(x); setPick(false) }} /></Modal>}
    </div>
  )
}

function BlockView({ b, unit, step, onDone }: { b: Block; unit: number; step: number; onDone: () => void }) {
  const cfg = useMemo(() => (b.type === 'notes' ? notesFor(b.unit, b.minutes * 4) : b.type === 'rhythm' ? rhythmFor(b.unit, b.seed) : b.type === 'ear' ? earFor(b.unit, b.seed) : b.type === 'chords' ? chordsFor(b.unit) : null), [b])
  const sight = useMemo(() => (b.type === 'sight' ? parseScore(sightFor(b.unit, b.seed)) : null), [b])
  switch (b.type) {
    case 'warmup': return <Warmup b={b} onDone={onDone} />
    case 'lesson': return <LessonRunner id={b.lesson} depths={b.depths} unit={UNITS.indexOf(lessonById(b.lesson)!.unit) + 1} start={step} onStep={(n) => store.set((s) => (s.running ? { ...s, running: { ...s.running, step: n } } : s))} onFinish={onDone} />
    case 'piece': return <Piece b={b} unit={unit} onDone={onDone} />
    case 'jam': return <div class="step"><h1 class="step-title">Improvisieren: {JAMS.find((j) => j.id === b.jam)!.title}</h1><Jam jam={JAMS.find((j) => j.id === b.jam)!} onDone={onDone} doneLabel="Weiter" /></div>
    case 'sight': return <div class="step fill"><h1 class="step-title">Blattspiel <span class="muted small">Schau dir die Zeile kurz an und spiel sie dann ohne anzuhalten.</span></h1><Practice score={sight!} unit={Math.max(3, unit)} onResult={(r, st) => bookResult(sight!.def, r, st, false, true)} next={{ label: 'Weiter', go: onDone }} /></div>
  }
  return (
    <div class="step"><h1 class="step-title">{b.title}</h1>
      {b.type === 'notes' && <NotesDrill cfg={cfg as never} onDone={onDone} />}
      {b.type === 'rhythm' && <RhythmDrill cfg={cfg as never} onDone={onDone} />}
      {b.type === 'ear' && <EarDrill cfg={cfg as never} onDone={onDone} />}
      {b.type === 'chords' && <ChordsDrill cfg={cfg as never} onDone={onDone} />}
    </div>
  )
}

export function SessionScreen() {
  const run = useStore((s) => s.running)
  const unit = useStore(currentUnit)
  const [leave, setLeave] = useState(false)
  const [done, setDone] = useState<{ mode: Mode; seconds: number; xp: number; blocks: Block[] } | null>(null)
  const [unitAt] = useState(unit)
  const [late, setLate] = useState(false)
  useEffect(() => { if (!run && !done) go({ name: 'home' }, true) }, [])
  if (done) return <Summary d={done} />
  if (!run) return null
  const m = MODES[run.mode]
  const b = run.blocks[run.index]
  const finish = () => {
    const bonus = { express: 15, standard: 35, deep: 60 }[run.mode]
    addXp(bonus)
    const s = store.get()
    const d = { mode: run.mode, seconds: s.running!.seconds, xp: s.xp - run.xpStart, blocks: run.blocks }
    store.set((x) => ({ ...x, running: null, sessions: [...x.sessions, { at: Date.now(), mode: d.mode, seconds: d.seconds, xp: d.xp }].slice(-1000) }))
    checkBadges()
    chime('win')
    setDone(d)
  }
  const advance = () => {
    if (run.index + 1 >= run.blocks.length) { finish(); return }
    store.set((s) => (s.running ? { ...s, running: { ...s.running, index: run.index + 1, step: 0 } } : s))
    scrollTo(0, 0)
  }
  const min = Math.floor(run.seconds / 60)
  const over = run.seconds > m.minutes * 60 && !late && run.index < run.blocks.length - 1
  return (
    <div class="session">
      <header class="s-top">
        <button type="button" class="icon-btn" aria-label="Einheit pausieren oder beenden" onClick={() => setLeave(true)}><Icon n="x" /></button>
        <ol class="s-blocks">{run.blocks.map((x, i) => <li class={i < run.index ? 'done' : i === run.index ? 'on' : ''} aria-current={i === run.index ? 'step' : undefined}><Icon n={i < run.index ? 'check' : blockIcon(x)} s={18} /><span>{x.type === 'lesson' && !x.catchUp ? 'Lektion' : x.title}</span></li>)}</ol>
        <span class="s-time num" title="Übungszeit"><Icon n="clock" s={18} />{min} / {m.minutes} Min.</span>
        <button type="button" class="btn small ghost" onClick={advance}>{run.index + 1 < run.blocks.length ? 'Abschnitt überspringen' : 'Abschließen'}</button>
      </header>
      {over && <div class="note"><Icon n="clock" s={20} /><span>Deine {m.minutes} Minuten sind um. Du kannst jetzt abschließen oder in Ruhe weitermachen.</span><button type="button" class="btn small" onClick={finish}>Abschließen</button><button type="button" class="icon-btn" aria-label="Hinweis schließen" onClick={() => setLate(true)}><Icon n="x" s={20} /></button></div>}
      <BlockView key={`${run.startedAt}-${run.index}`} b={b} unit={unitAt} step={run.step} onDone={advance} />
      {leave && (
        <Modal title="Pause?" onClose={() => setLeave(false)}>
          <p>Dein Stand bleibt gespeichert. Du kannst später genau hier weitermachen.</p>
          <div class="row wrap end">
            <button type="button" class="btn ghost" onClick={() => { store.set((s) => ({ ...s, running: null })); go({ name: 'home' }, true) }}>Einheit verwerfen</button>
            {run.index > 0 && <button type="button" class="btn" onClick={() => { setLeave(false); finish() }}>Hier abschließen</button>}
            <button type="button" class="btn primary" onClick={() => go({ name: 'home' }, true)}>Pausieren</button>
          </div>
        </Modal>
      )}
    </div>
  )
}

function Summary({ d }: { d: { mode: Mode; seconds: number; xp: number; blocks: Block[] } }) {
  const streak = useStore((s) => liveStreak(s.streak))
  const lv = levelOf(useStore((s) => s.xp))
  const exp = useStore((s) => expressRun(s.sessions))
  return (
    <div class="finished big summary">
      <h1>Einheit abgeschlossen</h1>
      <div class="stats">
        <div><b>{Math.max(1, Math.round(d.seconds / 60))}</b><span>Minuten geübt</span></div>
        <div><b>{d.xp}</b><span>Punkte</span></div>
        <div><b>{streak}</b><span>{streak === 1 ? 'Tag in Folge' : 'Tage in Folge'}</span></div>
      </div>
      <div class="lvl-row"><span>Level {lv.level}</span><Bar v={lv.into} max={lv.need} label="Fortschritt zum nächsten Level" /><span class="muted">noch {lv.need - lv.into}</span></div>
      {d.seconds < 300 && streak === 0 && <p class="muted">Ab fünf Minuten Übungszeit zählt der Tag für deine Serie.</p>}
      {exp >= EXPRESS_LIMIT && <ExpressNote n={exp} />}
      <button type="button" class="btn primary mid" onClick={() => go({ name: 'home' }, true)}>Fertig</button>
    </div>
  )
}

export function ExpressNote({ n }: { n: number }) {
  return <div class="note warn"><Icon n="clock" s={22} /><span><b>{plural(n, 'Express-Einheit', 'Express-Einheiten')} in Folge.</b> Express hält dich im Rhythmus, aber Training und Repertoire kommen dabei zu kurz. Plane als Nächstes eine Standard-Einheit ein.</span></div>
}
