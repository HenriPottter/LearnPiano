import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { audioCtx, click, loadSamples, playChord } from '../audio/engine.ts'
import { LOW } from '../audio/detector.ts'
import { onFrame } from '../audio/mic.ts'
import { arpeggioExercise, scaleExercise } from '../music/generate.ts'
import { chordLabel, chordNoteNames, parseChord, QUALITIES, voicing } from '../music/chords.ts'
import { keyName, midiName } from '../music/pitch.ts'
import { parseScore } from '../music/score.ts'
import { beatsFor, chordsFor, EAR_MODES, gripsFor, JAMS, longTones, notesFor, rhythmFor, SCALE_KEYS, sightFor } from '../content/training.ts'
import type { EarMode } from '../content/index.ts'
import { skillDef, type SkillId } from '../content/skills.ts'
import { gradeOf, topicDone } from '../state/skills.ts'
import { store, useHorn, useStore, type AppState, type Instrument } from '../state/store.ts'
import { touch } from '../state/timer.ts'
import { heft } from './badge.tsx'
import { useCredit } from './credit.ts'
import { ChordsDrill } from './drills/chords.tsx'
import { EarDrill } from './drills/ear.tsx'
import { GripDrill } from './drills/grips.tsx'
import { Jam } from './drills/jam.tsx'
import { NotesDrill } from './drills/notes.tsx'
import { RhythmDrill } from './drills/rhythm.tsx'
import { Gate } from './drills/shared.tsx'
import { HoldDrill, Tuner } from './drills/tone.tsx'
import { Grifftabelle } from './grifftabelle.tsx'
import { Icon, Regler, Seg, Stepper, useMic, useFreshAudio, useWakeLock } from './kit.tsx'
import { Keys, type KeyMark } from './keys.tsx'
import { back, go } from './nav.ts'
import { Harfe, Saite, Zeile } from './saite.tsx'
import { MicChip, Practice } from './practice.tsx'
import { bookResult, starPoints } from './steps.tsx'

interface Tile { id: string; title: string; text: string; skill?: SkillId; hs?: string; unit?: string }
const GROUPS: { title: string; list: Tile[] }[] = [
  { title: 'Auge', list: [
    { id: 'hunt', title: 'Notenjagd', text: 'So viele Noten wie möglich in 60 Sekunden', skill: 'noten', hs: 'notes', unit: 'Noten' },
    { id: 'notes', title: 'Noten lesen', text: 'In Ruhe, schwierige Noten öfter', skill: 'noten' },
    { id: 'sight', title: 'Blattspiel', text: 'Jedes Mal neue Zeilen vom Blatt', skill: 'blatt' }] },
  { title: 'Ohr', list: [
    { id: 'ear', title: 'Gehörbildung', text: 'Intervalle, Akkorde, Stufen', skill: 'gehoer', hs: 'ear', unit: 'in Folge' },
    { id: 'rhythm', title: 'Rhythmus', text: 'Hören, zählen, klopfen', skill: 'rhythmus', hs: 'rhythm', unit: '%' },
    { id: 'jam', title: 'Jam-Session', text: 'Improvisieren mit Begleitung', skill: 'impro' }] },
  { title: 'Hand', list: [
    { id: 'chords', title: 'Akkorde greifen', text: 'Symbol lesen, Griff finden', skill: 'akkorde' },
    { id: 'scales', title: 'Tonleitern', text: 'Alle Tonarten mit Fingersatz', skill: 'tonleitern' }] },
]
const METRONOME: Tile = { id: 'metronome', title: 'Metronom', text: 'Mit Tap-Tempo' }
const TOOLS: Tile[] = [
  METRONOME,
  { id: 'free', title: 'Was spiele ich?', text: 'Zeigt Töne und Akkorde an' },
  { id: 'lexicon', title: 'Akkordlexikon', text: 'Griffe und Umkehrungen' },
]
const HORN_GROUPS: typeof GROUPS = [
  { title: 'Finger', list: [
    { id: 'grips', title: 'Griff-Trainer', text: 'In Ruhe, unsichere Griffe öfter', skill: 't-griffe' },
    { id: 'gripsprint', title: 'Griffe auf Zeit', text: 'So viele Noten greifen wie möglich in 60 Sekunden', skill: 't-griffe', hs: 'grips', unit: 'Griffe' }] },
  { title: 'Luft', list: [
    { id: 'long', title: 'Lange Töne', text: 'Ruhig halten, vier bis acht Schläge', skill: 't-ton' },
    { id: 'tuner', title: 'Stimmanzeige', text: 'Zeigt Ton, Höhe und Griff' }] },
]
const HORN_TOOLS: Tile[] = [
  { id: 'gripchart', title: 'Grifftabelle', text: 'Alle Töne vom tiefen Fis bis zum hohen C' },
  METRONOME,
]
const PAGES = { piano: { groups: GROUPS, tools: TOOLS }, trumpet: { groups: HORN_GROUPS, tools: HORN_TOOLS } }
const tileOf = (id: string, on: Instrument) => [...PAGES[on].groups.flatMap((g) => g.list), ...PAGES[on].tools].find((x) => x.id === id)
/** Gibt es dieses Werkzeug an dem Instrument? */
export const hasTool = (id: string, on: Instrument) => !!tileOf(id, on)
/** Stufe, ab der etwas vorgesehen ist (Schwierigkeit 1–10) */
const levelFor = (skill: SkillId, grade: number) => { const i = skillDef(skill).grades.findIndex((g) => g >= grade); return i < 0 ? 5 : i + 1 }

export function Training() {
  const hs = useStore((s) => s.highscores)
  const skills = useStore((s) => s.skills)
  const horn = useHorn()
  const { groups, tools } = PAGES[horn ? 'trumpet' : 'piano']
  const tile = (t: Tile) => (
    <button type="button" class="tile" onClick={() => go({ name: 'tool', id: t.id })}>
      <b>{t.title}</b><small>{t.text}</small>
      <span class="tile-n">{t.skill && <span>Stufe {skills[t.skill].level}</span>}{t.hs && hs[t.hs] ? <span class="num">Rekord {hs[t.hs]} {t.unit}</span> : null}</span>
      {t.skill && <Saite w={heft(skills[t.skill].level)} />}
    </button>
  )
  return (
    <div class="page training">
      <header class="page-head"><div><h1>Training</h1></div><p class="legend">Freies Üben füllt die Kreise genauso wie eine Lektion. Je dicker {horn ? 'das Rohr' : 'die Saite'}, desto höher deine Stufe in der Kompetenz dahinter.</p></header>
      <div class={`senses${groups.length < 3 ? ' zwei' : ''}`}>{groups.map((g) => <section><h2>{g.title}</h2>{g.list.map(tile)}</section>)}</div>
      <section class="toolbox"><h2>Werkzeuge</h2>{tools.map(tile)}</section>
    </div>
  )
}

export function Tool({ id, arg }: { id: string; arg?: string }) {
  const t = tileOf(id, useStore((s) => s.instrument))
  const skill = t?.skill
  const grade = useStore((s) => (skill ? gradeOf(s, skill) : 1))
  const level = useStore((s) => (skill ? s.skills[skill].level : 0))
  // Die Übung bleibt, auch wenn der Kreis währenddessen weiterwächst
  const [hard] = useState(grade)
  const [round, setRound] = useState(0)
  const seed = useMemo(() => Math.floor(Math.random() * 1e6), [round, id])
  const credit = useCredit(skill ?? null)
  const exit = () => back({ name: 'training' })
  const notes = useMemo(() => notesFor(hard, 20), [hard])
  const rhythm = useMemo(() => rhythmFor(hard, seed), [hard, seed])
  const chords = useMemo(() => chordsFor(hard, 10), [hard])
  const done = (score: number) => { credit(score, 2.5); exit() }
  const list = (items: { key: string; title: string; text: string; min: number }[]) => (
    <div class="rows two">{items.map((m) => <Zeile title={m.title} sub={m.text} w={m.min > hard ? 0 : heft(level) || 1} right={m.min > hard ? `ab Stufe ${levelFor(skill!, m.min)}` : undefined} onClick={() => go({ name: 'tool', id, arg: m.key })} />)}</div>
  )
  let body
  if (id === 'hunt') body = <Gate title="60 Sekunden" text="So viele Noten wie möglich. Nur auf Anhieb richtige zählen."><NotesDrill cfg={notes} timed={60} onDone={done} doneLabel="Fertig" /></Gate>
  else if (id === 'notes') body = <NotesDrill cfg={notes} onDone={done} doneLabel="Fertig" />
  else if (id === 'rhythm') body = <RhythmDrill key={seed} cfg={rhythm} onDone={(score) => { credit(score, 3); setRound(round + 1) }} doneLabel="Neue Rhythmen" />
  else if (id === 'chords') body = <ChordsDrill cfg={chords} onDone={done} doneLabel="Fertig" />
  else if (id === 'ear') body = arg ? <EarDrill cfg={{ mode: arg as EarMode, count: 10 }} onDone={done} doneLabel="Fertig" /> : list(EAR_MODES.map((m) => ({ ...m, key: m.mode })))
  else if (id === 'jam') body = arg ? <Jam jam={JAMS.find((j) => j.id === arg)!} onDone={() => { credit(null, 3); exit() }} /> : list(JAMS.map((j) => ({ key: j.id, title: j.title, text: `${j.scaleName}, ${j.tempo} BPM`, min: j.min })))
  else if (id === 'scales') body = <Scales two={hard >= 9} credit={credit} />
  else if (id === 'sight') body = <Sight key={seed} grade={hard} seed={seed} credit={credit} again={() => setRound(round + 1)} />
  else if (id === 'grips') body = <Grips onDone={done} />
  else if (id === 'gripsprint') body = <Gate title="60 Sekunden" text="Note sehen, Griff drücken, fertig. Nur richtige zählen."><GripDrill cfg={gripsFor(knowsFive(store.get()), true)} timed={60} onDone={done} doneLabel="Fertig" /></Gate>
  else if (id === 'long') body = <LongTones level={level} onDone={done} />
  else if (id === 'tuner') body = <Tuner />
  else if (id === 'gripchart') body = <Grifftabelle />
  else if (id === 'metronome') body = <Metronome />
  else if (id === 'lexicon') body = <Lexicon />
  else body = <FreePlay />
  const fill = id === 'scales' || id === 'sight'
  const sub = id === 'jam' ? JAMS.find((j) => j.id === arg)?.title : id === 'ear' ? EAR_MODES.find((j) => j.mode === arg)?.title : undefined
  return (
    <div class={`step solo${fill ? ' fill' : ''}`}>
      <div class="row solo-head"><button type="button" class="icon-btn" aria-label="Zurück" onClick={exit}><Icon n="back" /></button><h1 class="step-title">{sub ?? t?.title}</h1></div>
      {body}
    </div>
  )
}

const knowsFive = (s: AppState) => topicDone(s, 't-fg')
/** Griffe in Ruhe, nach dem Namen oder nach der Note */
function Grips({ onDone }: { onDone: (score: number) => void }) {
  const [five] = useState(() => knowsFive(store.get()))
  const [ask, setAsk] = useState<'name' | 'note'>(() => { const s = store.get(); return s.trumpet.reads || topicDone(s, 't-noten') ? 'note' : 'name' })
  return (
    <>
      <div class="row"><Seg label="Gefragt wird nach" value={ask} onChange={setAsk} options={[['name', 'Tonname'], ['note', 'Note']]} /></div>
      <GripDrill key={ask} cfg={gripsFor(five, ask === 'note')} onDone={onDone} doneLabel="Fertig" />
    </>
  )
}
/** Lange Töne mit wählbarer Länge; vorgeschlagen ist, was zur Stufe passt */
function LongTones({ level, onDone }: { level: number; onDone: (score: number) => void }) {
  const [beats, setBeats] = useState(() => `${beatsFor(level)}`)
  return (
    <>
      <div class="row"><Seg label="Länge" value={beats} onChange={setBeats} options={[['4', '4 Schläge'], ['6', '6 Schläge'], ['8', '8 Schläge']]} /></div>
      <HoldDrill key={beats} step={longTones(+beats)} onDone={onDone} />
    </>
  )
}

type Credit = ReturnType<typeof useCredit>
function Scales({ two, credit }: { two: boolean; credit: Credit }) {
  const sys = useStore((s) => s.settings.names)
  const [key, setKey] = useState('C')
  const [kind, setKind] = useState<'scale' | 'contrary' | 'arp'>('scale')
  const [oct, setOct] = useState<'1' | '2'>(two ? '2' : '1')
  const def = useMemo(() => (kind === 'arp' ? arpeggioExercise(key) : scaleExercise(key, { octaves: kind === 'contrary' ? 1 : (+oct as 1 | 2), harmonic: key.endsWith('m'), contrary: kind === 'contrary' })), [key, kind, oct])
  const score = useMemo(() => parseScore(def), [def])
  return (
    <>
      <div class="row wrap tight">
        <label class="select"><span class="sr">Tonart</span><select value={key} onChange={(e) => setKey(e.currentTarget.value)}>{SCALE_KEYS.map((k) => <option value={k}>{keyName(k, sys)}</option>)}</select></label>
        <Seg label="Art" value={kind} onChange={setKind} options={[['scale', 'Tonleiter'], ['contrary', 'Gegenbewegung'], ['arp', 'Dreiklang']]} />
        {kind === 'scale' && <Seg label="Umfang" value={oct} onChange={setOct} options={[['1', '1 Oktave'], ['2', '2 Oktaven']]} />}
      </div>
      <Practice key={def.id} score={score} onResult={(r, st, h) => { bookResult(def, r, st, false, h === 'both'); credit(starPoints(st), 1.5) }} />
    </>
  )
}
function Sight({ grade, seed, credit, again }: { grade: number; seed: number; credit: Credit; again: () => void }) {
  const score = useMemo(() => parseScore(sightFor(grade, seed)), [grade, seed])
  return <Practice score={score} sight onResult={(r, st) => { bookResult(score.def, r, st, false, true); credit(starPoints(st), 1.5) }} next={{ label: 'Neue Zeile', go: again }} />
}

function Metronome() {
  const [on, setOn] = useState(false)
  const [bpm, setBpm] = useState(80)
  const [beats, setBeats] = useState(4)
  const [sub, setSub] = useState<'1' | '2' | '3' | '4'>('1')
  const [cur, setCur] = useState(-1)
  const taps = useRef<number[]>([])
  const live = useRef({ bpm, beats, sub })
  live.current = { bpm, beats, sub }
  useWakeLock()
  useEffect(() => {
    if (!on) return
    const c = audioCtx()
    let t = c.currentTime + 0.1
    let k = 0
    const vis: number[] = []
    const iv = setInterval(() => {
      while (t < c.currentTime + 0.2) {
        const { bpm: b, beats: n, sub: s } = live.current
        const per = +s
        const beat = Math.floor(k / per) % n
        click(t, k % per === 0 && beat === 0)
        if (k % per === 0) vis.push(window.setTimeout(() => setCur(beat), Math.max(0, (t - c.currentTime) * 1000)))
        t += 60 / b / per
        k++
      }
    }, 25)
    return () => { clearInterval(iv); vis.forEach(clearTimeout); setCur(-1) }
  }, [on, beats, sub])
  useFreshAudio(() => setOn(false))
  const tapTempo = () => {
    const n = performance.now()
    taps.current = [...taps.current.filter((x) => n - x < 2500), n].slice(-6)
    if (taps.current.length > 1) setBpm(Math.max(30, Math.min(220, Math.round((60000 * (taps.current.length - 1)) / (n - taps.current[0])))))
  }
  return (
    <div class="metro">
      <div class="metro-dots">{Array.from({ length: beats }, (_, i) => <Saite up w={i ? 1 : 2} live={i === cur} />)}</div>
      <div class="metro-num"><b>{bpm}</b><span class="muted">Schläge pro Minute</span></div>
      <Regler label="Tempo" min={30} max={220} step={1} value={bpm} onInput={setBpm} />
      <div class="row wrap">
        <button type="button" class="btn primary big" onClick={() => setOn(!on)}><Icon n={on ? 'stop' : 'play'} s={24} fill={!on} />{on ? 'Stopp' : 'Start'}</button>
        <button type="button" class="btn big" onClick={tapTempo}>Tempo tippen</button>
      </div>
      <div class="row wrap"><Stepper label="Schläge pro Takt" value={beats} min={1} max={9} onChange={setBeats} fmt={(v) => (v === 1 ? 'ohne Takt' : `${v} Schläge`)} />
        <Seg label="Unterteilung" value={sub} onChange={setSub} options={[['1', 'Viertel'], ['2', 'Achtel'], ['3', 'Triolen'], ['4', 'Sechzehntel']]} /></div>
    </div>
  )
}

const QORDER = ['', 'm', '7', 'm7', 'maj7', 'sus2', 'sus4', '6', 'add9', '9', 'dim', 'dim7', 'm7b5', 'aug']
const ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
function Lexicon() {
  const sys = useStore((s) => s.settings.names)
  const [root, setRoot] = useState('C')
  const [q, setQ] = useState('')
  const [inv, setInv] = useState(0)
  useEffect(() => { void loadSamples() }, [])
  const name = root + q
  const c = parseChord(name)
  const n = Math.min(c.intervals.length, 4)
  const i = Math.min(inv, n - 1)
  const v = voicing(name, i, 60)
  const names = chordNoteNames(name, sys)
  const [rings, setRings] = useState(false)
  useEffect(() => {
    if (!rings) return
    const t = setTimeout(() => setRings(false), 1800)
    return () => clearTimeout(t)
  }, [rings])
  return (
    <div class="lexicon">
      <div class="chips" role="group" aria-label="Grundton">{ROOTS.map((r) => <button type="button" class={r === root ? 'on' : ''} aria-pressed={r === root} onClick={() => setRoot(r)}>{chordLabel(r, sys)}</button>)}</div>
      <div class="chips" role="group" aria-label="Akkordart">{QORDER.map((k) => [k, QUALITIES[k]] as const).map(([k, x]) => <button type="button" class={k === q ? 'on' : ''} aria-pressed={k === q} onClick={() => setQ(k)}>{k || 'Dur'}<small>{k ? x.label : ''}</small></button>)}</div>
      <div class="chord-stage"><b>{chordLabel(name, sys)}</b><span class="muted">{names.join(' – ')}</span></div>
      <div class="row wrap">
        <Seg label="Umkehrung" value={String(i)} onChange={(x) => setInv(+x)} options={Array.from({ length: n }, (_, k) => [String(k), k === 0 ? 'Grundstellung' : `${k}. Umkehrung`])} />
        <button type="button" class="btn primary" onClick={() => { playChord(v, 0, 1.8); setRings(true) }}><Icon n="ear" s={20} />Anhören</button>
      </div>
      <Harfe from={60} to={88} on={new Set(rings ? v : [])} />
      <Keys from={60} to={88} marks={new Map(v.map((m) => [m, { cls: 'rh', label: names[c.intervals.findIndex((x) => (c.root + x) % 12 === m % 12)] }]))} />
    </div>
  )
}

/** Akkordnamen aus klingenden Tasten ableiten */
export function nameChord(midis: number[]): string | null {
  const pcs = [...new Set(midis.map((m) => m % 12))]
  if (pcs.length < 3) return null
  const low = Math.min(...midis) % 12
  let best: { n: string; s: number } | null = null
  for (const r of pcs) for (const [k, q] of Object.entries(QUALITIES)) {
    const set = new Set(q.iv.map((x) => (x + r) % 12))
    if (set.size !== pcs.length || !pcs.every((p) => set.has(p))) continue
    const s = (r === low ? 2 : 0) - q.iv.length * 0.1 - (k === '6' || k.startsWith('sus') ? 0.5 : 0)
    if (!best || s > best.s) best = { n: ROOTS[r] + k + (r === low ? '' : '/' + ROOTS[low]), s }
  }
  return best?.n ?? null
}

function FreePlay() {
  const sys = useStore((s) => s.settings.names)
  const mic = useMic()
  const [level, setLevel] = useState(-90)
  const [on, setOn] = useState<number[]>([])
  const [log, setLog] = useState<number[]>([])
  const held = useRef(new Map<number, number>())
  useEffect(() => {
    if (mic !== 'on') return
    let k = 0
    return onFrame((f) => {
      const max = Math.max(...f.act, 1e-9)
      for (const o of f.onsets) if (o.strength > 0.3) { touch(); held.current.set(o.midi, f.time); setLog((l) => [...l, o.midi].slice(-14)) }
      for (const [m, t] of held.current) if (f.time - t > 0.4 && (f.act[m - LOW] < max * 0.12 || f.level < -60 || f.time - t > 6)) held.current.delete(m)
      if (k++ % 4 === 0) { setLevel(f.level); setOn([...held.current.keys()].sort((a, b) => a - b)) }
    })
  }, [mic])
  const chord = nameChord(on)
  const marks = new Map<number, KeyMark>(on.map((m) => [m, { cls: 'good', label: midiName(m, sys) }]))
  return (
    <div class="drill freeplay">
      <div class="drill-top"><MicChip state={mic} level={level} /><span class="grow" /></div>
      <div class="chord-stage"><b>{chord ? chordLabel(chord, sys) : on.map((m) => midiName(m, sys)).join(' ')}</b><span class="muted">{mic === 'on' ? 'Spiel etwas auf deinem Klavier.' : 'Schalte das Mikrofon ein oder tippe unten auf die Tasten.'}</span></div>
      <p class="log" aria-label="Zuletzt gehört">{log.map((m) => <span>{midiName(m, sys)}</span>)}</p>
      <Harfe from={36} to={83} on={new Set(on)} />
      <Keys from={36} to={83} marks={marks} onTap={(m) => { setLog((l) => [...l, m].slice(-14)); if (mic !== 'on') { setOn((x) => [...x.filter((y) => y !== m), m].slice(-5)); setTimeout(() => setOn((x) => x.filter((y) => y !== m)), 2500) } }} />
    </div>
  )
}
