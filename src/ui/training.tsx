import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { audioCtx, click, loadSamples, playChord } from '../audio/engine.ts'
import { LOW } from '../audio/detector.ts'
import { onFrame } from '../audio/mic.ts'
import { arpeggioExercise, scaleExercise } from '../music/generate.ts'
import { chordLabel, chordNoteNames, parseChord, QUALITIES, voicing } from '../music/chords.ts'
import { keyName, midiName } from '../music/pitch.ts'
import { parseScore } from '../music/score.ts'
import { chordsFor, EAR_MODES, JAMS, notesFor, rhythmFor, SCALE_KEYS, sightFor } from '../content/training.ts'
import type { EarMode } from '../content/index.ts'
import { currentUnit } from '../state/session.ts'
import { useStore } from '../state/store.ts'
import { touch } from '../state/timer.ts'
import { ChordsDrill, EarDrill, Jam, NotesDrill, RhythmDrill } from './drills.tsx'
import { Icon, Seg, Stepper, useMic, useWakeLock } from './kit.tsx'
import { Keys, type KeyMark } from './keys.tsx'
import { back, go } from './nav.ts'
import { Lauschsaite } from './saite.tsx'
import { MicChip, Practice } from './practice.tsx'
import { bookResult } from './steps.tsx'

interface Tile { id: string; title: string; text: string; hs?: string; unit?: string }
const GROUPS: { title: string; list: Tile[] }[] = [
  { title: 'Auge', list: [
    { id: 'hunt', title: 'Notenjagd', text: 'So viele Noten wie möglich in 60 Sekunden', hs: 'notes', unit: 'Noten' },
    { id: 'notes', title: 'Noten lesen', text: 'In Ruhe, schwierige Noten öfter' },
    { id: 'sight', title: 'Blattspiel', text: 'Jedes Mal neue Zeilen vom Blatt' }] },
  { title: 'Ohr', list: [
    { id: 'ear', title: 'Gehörbildung', text: 'Intervalle, Akkorde, Stufen', hs: 'ear', unit: 'in Folge' },
    { id: 'rhythm', title: 'Rhythmus', text: 'Hören, zählen, klopfen', hs: 'rhythm', unit: '%' },
    { id: 'jam', title: 'Jam-Session', text: 'Improvisieren mit Begleitung' }] },
  { title: 'Hand', list: [
    { id: 'chords', title: 'Akkorde greifen', text: 'Symbol lesen, Griff finden' },
    { id: 'scales', title: 'Tonleitern', text: 'Alle Tonarten mit Fingersatz' }] },
]
const TOOLS: Tile[] = [
  { id: 'metronome', title: 'Metronom', text: 'Mit Tap-Tempo' },
  { id: 'free', title: 'Was spiele ich?', text: 'Zeigt Töne und Akkorde an' },
  { id: 'lexicon', title: 'Akkordlexikon', text: 'Griffe und Umkehrungen' },
]
const ALL = [...GROUPS.flatMap((g) => g.list), ...TOOLS]
export function Training() {
  const hs = useStore((s) => s.highscores)
  const tile = (t: Tile) => (
    <button type="button" class="tile" onClick={() => go({ name: 'tool', id: t.id })}>
      <b>{t.title}</b><small>{t.text}</small>{t.hs && hs[t.hs] ? <span class="best num">Rekord: {hs[t.hs]} {t.unit}</span> : null}
    </button>
  )
  return (
    <div class="page training">
      <header class="page-head"><div><h1>Training</h1><p>Was soll heute besser werden? Alle Übungen richten sich nach deinem Kapitel.</p></div></header>
      <div class="senses">{GROUPS.map((g) => <section><h2>{g.title}</h2>{g.list.map(tile)}</section>)}</div>
      <section class="toolbox"><h2>Werkzeuge</h2>{TOOLS.map(tile)}</section>
    </div>
  )
}

export function Tool({ id, arg }: { id: string; arg?: string }) {
  const unit = useStore(currentUnit)
  const [round, setRound] = useState(0)
  const seed = useMemo(() => Math.floor(Math.random() * 1e6), [round, id])
  const t = ALL.find((x) => x.id === id)
  const exit = () => back({ name: 'training' })
  const notes = useMemo(() => notesFor(unit, 20), [unit])
  const rhythm = useMemo(() => rhythmFor(unit, seed), [unit, seed])
  const chords = useMemo(() => chordsFor(unit, 10), [unit])
  let body
  if (id === 'hunt') body = <Gate title="Notenjagd" text="Du hast 60 Sekunden. Nur auf Anhieb richtige Noten zählen."><NotesDrill cfg={notes} timed={60} onDone={exit} doneLabel="Fertig" /></Gate>
  else if (id === 'notes') body = <NotesDrill cfg={notes} onDone={exit} doneLabel="Fertig" />
  else if (id === 'rhythm') body = <RhythmDrill key={seed} cfg={rhythm} onDone={() => setRound(round + 1)} doneLabel="Neue Rhythmen" />
  else if (id === 'chords') body = <ChordsDrill cfg={chords} onDone={exit} doneLabel="Fertig" />
  else if (id === 'ear') body = arg ? <EarDrill cfg={{ mode: arg as EarMode, count: 10 }} onDone={exit} doneLabel="Fertig" /> : (
    <div class="tiles">{EAR_MODES.map((m) => <button type="button" class="tile" onClick={() => go({ name: 'tool', id: 'ear', arg: m.mode })}><b>{m.title}</b><small>{m.text}</small>{m.min > unit && <span class="best">ab Kapitel {m.min}</span>}</button>)}</div>)
  else if (id === 'jam') body = arg ? <Jam jam={JAMS.find((j) => j.id === arg)!} onDone={exit} /> : (
    <div class="tiles">{JAMS.map((j) => <button type="button" class="tile" onClick={() => go({ name: 'tool', id: 'jam', arg: j.id })}><b>{j.title}</b><small>{j.scaleName}, {j.tempo} BPM</small>{j.min > unit && <span class="best">ab Kapitel {j.min}</span>}</button>)}</div>)
  else if (id === 'scales') body = <Scales />
  else if (id === 'sight') body = <Sight key={seed} unit={unit} seed={seed} again={() => setRound(round + 1)} />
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

function Gate({ title, text, children }: { title: string; text: string; children: preact.ComponentChildren }) {
  const [on, setOn] = useState(false)
  useMic()
  if (on) return <>{children}</>
  return <div class="finished"><h2>{title}</h2><p>{text}</p><button type="button" class="btn primary big" onClick={() => setOn(true)}><Icon n="play" s={24} fill />Los</button></div>
}

function Scales() {
  const sys = useStore((s) => s.settings.names)
  const unit = useStore(currentUnit)
  const [key, setKey] = useState('C')
  const [kind, setKind] = useState<'scale' | 'contrary' | 'arp'>('scale')
  const [oct, setOct] = useState<'1' | '2'>(unit >= 9 ? '2' : '1')
  const def = useMemo(() => (kind === 'arp' ? arpeggioExercise(key) : scaleExercise(key, { octaves: kind === 'contrary' ? 1 : (+oct as 1 | 2), harmonic: key.endsWith('m'), contrary: kind === 'contrary' })), [key, kind, oct])
  const score = useMemo(() => parseScore(def), [def])
  return (
    <>
      <div class="row wrap tight">
        <label class="select"><span class="sr">Tonart</span><select value={key} onChange={(e) => setKey(e.currentTarget.value)}>{SCALE_KEYS.map((k) => <option value={k}>{keyName(k, sys)}</option>)}</select></label>
        <Seg label="Art" value={kind} onChange={setKind} options={[['scale', 'Tonleiter'], ['contrary', 'Gegenbewegung'], ['arp', 'Dreiklang']]} />
        {kind === 'scale' && <Seg label="Umfang" value={oct} onChange={setOct} options={[['1', '1 Oktave'], ['2', '2 Oktaven']]} />}
      </div>
      <Practice key={def.id} score={score} onResult={(r, st) => bookResult(def, r, st, false, true)} />
    </>
  )
}
function Sight({ unit, seed, again }: { unit: number; seed: number; again: () => void }) {
  const score = useMemo(() => parseScore(sightFor(unit, seed)), [unit, seed])
  return <Practice score={score} unit={Math.max(3, unit)} onResult={(r, st) => bookResult(score.def, r, st, false, true)} next={{ label: 'Neue Zeile', go: again }} />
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
  const tapTempo = () => {
    const n = performance.now()
    taps.current = [...taps.current.filter((x) => n - x < 2500), n].slice(-6)
    if (taps.current.length > 1) setBpm(Math.max(30, Math.min(220, Math.round((60000 * (taps.current.length - 1)) / (n - taps.current[0])))))
  }
  return (
    <div class="metro">
      <div class="metro-dots">{Array.from({ length: beats }, (_, i) => <i class={`${i === cur ? 'on' : ''}${i === 0 ? ' one' : ''}`} />)}</div>
      <div class="metro-num"><b>{bpm}</b><span class="muted">Schläge pro Minute</span></div>
      <input type="range" min={30} max={220} value={bpm} aria-label="Tempo" onInput={(e) => setBpm(+e.currentTarget.value)} />
      <div class="row center wrap">
        <button type="button" class="btn primary big" onClick={() => setOn(!on)}><Icon n={on ? 'stop' : 'play'} s={24} fill={!on} />{on ? 'Stopp' : 'Start'}</button>
        <button type="button" class="btn big" onClick={tapTempo}>Tempo tippen</button>
      </div>
      <div class="row center wrap"><Stepper label="Schläge pro Takt" value={beats} min={1} max={9} onChange={setBeats} fmt={(v) => (v === 1 ? 'ohne Takt' : `${v} Schläge`)} />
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
  return (
    <div class="lexicon">
      <div class="chips" role="group" aria-label="Grundton">{ROOTS.map((r) => <button type="button" class={r === root ? 'on' : ''} aria-pressed={r === root} onClick={() => setRoot(r)}>{chordLabel(r, sys)}</button>)}</div>
      <div class="chips" role="group" aria-label="Akkordart">{QORDER.map((k) => [k, QUALITIES[k]] as const).map(([k, x]) => <button type="button" class={k === q ? 'on' : ''} aria-pressed={k === q} onClick={() => setQ(k)}>{k || 'Dur'}<small>{k ? x.label : ''}</small></button>)}</div>
      <div class="chord-stage"><b>{chordLabel(name, sys)}</b><span class="muted">{names.join(' – ')}</span></div>
      <div class="row center wrap">
        <Seg label="Umkehrung" value={String(i)} onChange={(x) => setInv(+x)} options={Array.from({ length: n }, (_, k) => [String(k), k === 0 ? 'Grundstellung' : `${k}. Umkehrung`])} />
        <button type="button" class="btn primary" onClick={() => playChord(v, 0, 1.8)}><Icon n="ear" s={20} />Anhören</button>
      </div>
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
    <div class="drill">
      <div class="drill-top"><MicChip state={mic} /><span class="grow" /></div>
      <div class="chord-stage"><b>{chord ? chordLabel(chord, sys) : on.length ? on.map((m) => midiName(m, sys)).join(' ') : '–'}</b><span class="muted">{mic === 'on' ? 'Spiel etwas auf deinem Klavier.' : 'Schalte das Mikrofon ein oder tippe unten auf die Tasten.'}</span></div>
      <Lauschsaite on={mic === 'on'} level={level ?? -90} />
      <p class="log" aria-label="Zuletzt gehört">{log.map((m) => <span>{midiName(m, sys)}</span>)}</p>
      <span class="grow" />
      <Keys from={36} to={83} marks={marks} onTap={(m) => { setLog((l) => [...l, m].slice(-14)); if (mic !== 'on') { setOn((x) => [...x.filter((y) => y !== m), m].slice(-5)); setTimeout(() => setOn((x) => x.filter((y) => y !== m)), 2500) } }} />
    </div>
  )
}
