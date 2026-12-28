import { useEffect, useRef, useState } from 'preact/hooks'
import { chime, loadSamples, playNote } from '../../audio/engine.ts'
import { onFrame } from '../../audio/mic.ts'
import { midiName } from '../../music/pitch.ts'
import { gripOf, pressGrip, sounding, withGrip, written } from '../../music/trumpet.ts'
import { holdScore, measureOf, startScore, ToneTracker, type Tone } from '../../practice/tones.ts'
import type { Step } from '../../content/index.ts'
import { OPEN } from '../../content/trumpet.ts'
import { hear } from '../../state/session.ts'
import { touch } from '../../state/timer.ts'
import { store, useStore } from '../../state/store.ts'
import { Bar, Icon, useMic, useWakeLock } from '../kit.tsx'
import { MicChip } from '../practice.tsx'
import { Lauschsaite, Saite } from '../saite.tsx'
import { Ventile } from '../valves.tsx'
import { Guide, SelfRate } from './breath.tsx'
import { Finished } from './shared.tsx'

/** So lange (s) muss der Ton stehen, bis er zählt */
const STAND = 0.8
/** Der Maßstab zum Können. Er bleibt während einer Übung gleich, auch wenn sich der Kreis dabei füllt. */
const useMeasure = () => useState(() => measureOf(store.get().skills['t-ton']))[0]
type Heard = { note: number; cents: number }

/** Stimmanzeige: links zu tief, rechts zu hoch, in der Mitte stimmt es */
export function Stimmung({ cents }: { cents: number | null }) {
  const { fine } = useMeasure()
  const x = Math.max(-50, Math.min(50, cents ?? 0))
  return (
    <div class={`stimmung${cents === null ? ' still' : Math.abs(cents) <= fine ? ' gut' : ''}`} role="img" aria-label={cents === null ? 'Stimmanzeige, noch kein Ton' : `${Math.abs(cents)} Cent zu ${cents < 0 ? 'tief' : 'hoch'}`}>
      <span>tiefer</span><div><i style={{ left: `${x + 50}%` }} /></div><span>höher</span>
    </div>
  )
}

/** Der Ton, der gerade klingt. `onStand` meldet ihn, sobald er ruhig steht. */
function useHeard(on: boolean, onStand?: (note: number) => void) {
  const [heard, setHeard] = useState<Heard | null>(null)
  const [level, setLevel] = useState(-90)
  const [loud, setLoud] = useState(false)
  const since = useRef<{ note: number; t: number } | null>(null)
  const stand = useRef(onStand)
  stand.current = onStand
  useEffect(() => {
    if (!on) return
    let k = 0
    let gone = 0
    return onFrame((f) => {
      if (k++ % 4 === 0) setLevel(f.level)
      if (f.clipped) setLoud(true)
      if (!f.pitch) {
        // Kurze Aussetzer überbrücken, damit die Anzeige nicht flackert
        if (f.time - gone > 0.25) { setHeard(null); since.current = null }
        return
      }
      gone = f.time
      touch()
      const note = written(f.pitch.midi)
      if (since.current?.note !== note) since.current = { note, t: f.time }
      if (k % 3 === 0) setHeard({ note, cents: f.pitch.cents })
      if (f.time - since.current.t >= STAND) stand.current?.(note)
    })
  }, [on])
  return { heard, level, loud }
}

/** Den ersten Ton anblasen. Jeder aus `notes` zählt, denn welcher zuerst kommt, ist bei jedem Menschen anders. */
export function ToneDrill({ notes, onDone }: { notes: number[]; onDone: () => void }) {
  const sys = useStore((s) => s.settings.names)
  const mic = useMic()
  const on = mic === 'on'
  useWakeLock()
  const [last, setLast] = useState<number | null>(null)
  const [got, setGot] = useState<number | null>(null)
  const { heard, level, loud } = useHeard(on, (note) => { setLast(note); if (notes.includes(note)) setGot((g) => g ?? note) })
  useEffect(() => { void loadSamples() }, [])
  // Erst nach dem Ausklingen bestätigen: Solange die App selbst klingt, hört sie nicht zu, und die Anzeige bliebe stehen
  const rung = useRef(false)
  useEffect(() => { if (got !== null && !heard && !rung.current) { rung.current = true; chime() } }, [got, heard])

  const name = (n: number) => midiName(n, sys)
  const choice = notes.map(name).join(' oder ')
  const say = !on ? `Hör dir ${choice} an und versuch, den Ton zu treffen. Welcher von beiden zuerst kommt, ist egal.`
    : heard && !notes.includes(heard.note) ? help(heard.note, notes, name)
      : got !== null ? `Das war ein ${name(got)}. Beide Töne gehen ohne Ventil, ${name(notes[1])} liegt nur höher. ${got === notes[0] ? `Dafür spannst du die Lippen fester.` : `Für ${name(notes[0])} lässt du die Lippen lockerer.`}`
        : last !== null && !heard ? help(last, notes, name) : `Halt den Ton, bis er zählt. ${choice}, beides ist richtig.`
  return (
    <div class="drill">
      <div class="drill-top"><MicChip state={mic} /><span class="grow" />
        {notes.map((n) => <button type="button" class="btn small" onClick={() => playNote(sounding(n), 0, 2.5, 0.7, 'trumpet')}><Icon n="ear" s={18} />{name(n)} anhören</button>)}
      </div>
      <div class="ton"><b class={heard ? notes.includes(heard.note) ? 'good' : '' : got === null ? 'frei' : ''}>{heard ? name(heard.note) : got !== null ? name(got) : choice}</b>
        {on && <Stimmung cents={heard?.cents ?? null} />}</div>
      <Lauschsaite on={on} level={level} />
      <div class="p-status">
        <p class="feedback" role="status">{say}{loud && ' Das Mikrofon ist übersteuert, stell das Tablet etwas weiter weg.'}</p>
        <button type="button" class={`btn${!on || got !== null ? ' primary' : ''}`} onClick={onDone}>{on ? got !== null ? 'Weiter' : 'Ohne Treffer weiter' : 'Ein Ton kam heraus, weiter'}<Icon n="next" s={20} /></button>
      </div>
      <Ventile grip="" />
    </div>
  )
}
/** Was tun, wenn ein anderer Ton herauskam? Das Mikrofon hört nur die Höhe, nicht den Griff. */
function help(note: number, notes: number[], name: (n: number) => string): string {
  const what = `Das klingt wie ${name(note)}.`
  const want = notes.reduce((a, b) => (Math.abs(b - note) < Math.abs(a - note) ? b : a))
  if (gripOf(note) !== gripOf(want)) return `${what} Für ${notes.map(name).join(' oder ')}: ${pressGrip(gripOf(want)!)}`
  return `${what} Dieser Ton hat denselben Griff, liegt aber ${note > want ? 'höher. Lass die Lippen lockerer.' : 'tiefer. Spann die Lippen fester und blas schneller.'}`
}

/** Stimmanzeige ohne Aufgabe: nennt jeden Ton, wie genau er liegt und wie man ihn greift */
export function Tuner() {
  const sys = useStore((s) => s.settings.names)
  const mic = useMic()
  const on = mic === 'on'
  useWakeLock()
  const { fine } = useMeasure()
  const [last, setLast] = useState<number | null>(null)
  const { heard, level, loud } = useHeard(on, setLast)
  useEffect(() => { void loadSamples() }, [])
  const note = heard?.note ?? last
  const grip = note === null ? undefined : gripOf(note)
  const name = note === null ? '' : midiName(note, sys)
  return (
    <div class="drill">
      <div class="drill-top"><MicChip state={mic} /><span class="grow" />
        {OPEN.map((n) => <button type="button" class="btn small" onClick={() => playNote(sounding(n), 0, 2.5, 0.7, 'trumpet')}><Icon n="ear" s={18} />{midiName(n, sys)} anhören</button>)}
      </div>
      <div class="ton"><b class={heard ? (Math.abs(heard.cents) <= fine ? 'good' : '') : 'frei'}>{name}</b><Stimmung cents={heard?.cents ?? null} /></div>
      <Lauschsaite on={on} level={level} />
      <div class="p-status"><p class="feedback" role="status">{!on ? 'Schalte das Mikrofon ein, dann siehst du hier, ob dein Ton zu hoch oder zu tief liegt. Ohne Mikrofon hilft das Ohr: Hör dir einen Ton an und spiel ihn nach.'
        : note === null ? 'Blas einen Ton und halt ihn.'
          : `${grip === undefined ? `Das klingt wie ${name}.` : `Das klingt wie ${name}, das geht ${withGrip(grip)}.`} Liegen alle Töne zu hoch, zieh den Stimmzug ein Stück heraus. Liegen sie zu tief, schieb ihn hinein.`}{loud && tooLoud}</p></div>
      <Ventile grip={grip} />
    </div>
  )
}

// ------------------------------------------------------------ Ansetzen und Halten
/** So lange (s) muss ein Ton klingen, damit er als angesprochen zählt. Gemessen fehlt vorn immer etwa 0,15 s, bis die Höhe sicher ist. */
const SPOKE = 0.5
/** Kürzere Fetzen (s) sind kein Versuch: Geräusche, Husten, ein Klopfen ans Instrument */
const TRIED = 0.18

/** Hört auf einzelne Töne. `onTone` meldet jeden fertigen, `onNow` läuft mit; `take()` beendet den laufenden vorzeitig. */
function useTones(on: boolean, notes: number[], cb: { onTone: (x: Tone) => void; onNow: (x: Tone | null, take: () => Tone | null) => void }) {
  const [level, setLevel] = useState(-90)
  const [loud, setLoud] = useState(false)
  const live = useRef(cb)
  live.current = cb
  useEffect(() => {
    if (!on) return
    const tones = new ToneTracker(notes)
    let k = 0
    return onFrame((f) => {
      if (k++ % 4 === 0) setLevel(f.level)
      if (f.clipped) setLoud(true)
      if (f.pitch) touch()
      const done = tones.feed(f.time, f.pitch ? f.pitch.midi + f.pitch.cents / 100 : null)
      if (done) live.current.onTone(done)
      live.current.onNow(tones.now, () => tones.take())
    })
  }, [on])
  return { level, loud }
}
/** Das Mikrofon lag falsch: Statt der Messung zählt, wie man das eben Gespielte selbst einschätzt */
const Own = ({ texts, onDone }: { texts: [string, string, string]; onDone: (score: number) => void }) => (
  <div class="drill"><div class="takt"><span>Dann zählt dein eigener Eindruck.</span></div><SelfRate texts={texts} onDone={onDone} /></div>
)
const HELD: [string, string, string] = ['Die Töne brachen früh ab', 'Sie hielten fast bis zum Schluss', 'Sie hielten ruhig bis zum Schluss']
const tooLoud = ' Das Mikrofon ist übersteuert, stell das Tablet etwas weiter weg.'

interface HornDrill<T extends Step['t']> { step: Extract<Step, { t: T }>; exam?: boolean; onDone: (score: number) => void }

/** Mehrmals neu ansetzen. Gezählt wird, wie viele Versuche es für `times` Töne braucht. */
export function StartDrill({ step: { notes, times = 1 }, exam, onDone }: HornDrill<'tone'>) {
  const sys = useStore((s) => s.settings.names)
  const mic = useMic()
  // Hört das Mikrofon nichts Brauchbares, zählt man selbst
  const [self, setSelf] = useState(false)
  const [wrong, setWrong] = useState(false)
  const on = mic === 'on' && !self
  useWakeLock()
  const [good, setGood] = useState(0)
  const [tries, setTries] = useState(0)
  const [heard, setHeard] = useState<Tone | null>(null)
  const [say, setSay] = useState('')
  // Im Test ist nach doppelt so vielen Versuchen Schluss
  const over = good >= times || (!!exam && tries >= times * 2)
  const name = (n: number) => midiName(n, sys)
  const choice = notes.map(name).join(' oder ')
  useEffect(() => { void loadSamples() }, [])
  const book = (ok: boolean, text: string) => { setTries((n) => n + 1); if (ok) setGood((n) => n + 1); setSay(text) }
  const { level, loud } = useTones(on && !over, notes, {
    onTone: (x) => {
      setHeard(null)
      if (x.secs < TRIED) return
      book(false, x.note === null ? `${help(x.heard, notes, name)} Setz neu an.` : 'Der Ton brach gleich wieder ab. Atme tiefer ein und blas sofort weiter.')
    },
    onNow: (x, take) => {
      setHeard((h) => (x && h && x.note === h.note && x.heard === h.heard && Math.abs(x.cents - h.cents) < 3 ? h : x))
      if (!x || x.note === null || x.secs < SPOKE) return
      take()
      hear(sounding(x.note), 'R')
      book(true, `${name(x.note)} war sofort da. Setz ab und atme neu ein.`)
    },
  })
  const again = (alone = self) => { setSelf(alone); setGood(0); setTries(0); setSay('') }
  const score = startScore(good, tries)
  useEffect(() => { if (over && good >= times) chime() }, [over])
  if (wrong) return <Own texts={['Kaum ein Ton kam gleich', 'Die meisten Töne kamen gleich', 'Fast jeder Ton kam gleich']} onDone={onDone} />
  if (over) return (
    <Finished score={score} title={exam ? `${score} von 100 Punkten` : `${times} Töne mit ${tries} Versuchen`}
      text={score >= 80 ? 'Deine Töne sprechen an.' : 'Atme vor jedem Ton neu ein und halt die Mundwinkel fest. Dann kommt er leichter.'}
      onAgain={exam ? undefined : () => again()} onDone={() => onDone(score)} extra={on && score < 80 && <button type="button" class="btn" onClick={() => setWrong(true)}>Mikrofon lag falsch</button>} />
  )
  return (
    <div class="drill">
      <div class="drill-top"><MicChip state={mic} /><Bar v={good} max={times} label="Angesprochene Töne" /><span class="num">{good}/{times}</span>
        {!exam && notes.map((n) => <button type="button" class="btn small" onClick={() => playNote(sounding(n), 0, 1.5, 0.7, 'trumpet')}><Icon n="ear" s={18} />{name(n)}</button>)}
      </div>
      <div class="ton"><b class={heard ? (heard.note !== null ? 'good' : '') : 'frei'}>{heard ? name(heard.note ?? heard.heard) : choice}</b>
        {on && <Stimmung cents={heard?.cents ?? null} />}</div>
      <Lauschsaite on={on} level={level} />
      <div class="p-status">
        <p class="feedback" role="status">{on ? say || (notes.length > 1 ? `Blas ${choice}, beides ist richtig.` : `Blas ${choice}, ${withGrip(gripOf(notes[0])!)}.`) : `Blas einen Ton und tipp an, ob er gleich kam. ${tries ? `Bisher ${tries} ${tries === 1 ? 'Versuch' : 'Versuche'}.` : ''}`}{on && loud && tooLoud}</p>
        {on ? <button type="button" class="btn ghost small" onClick={() => again(true)}>Selbst zählen</button> : <>
          <button type="button" class="btn" onClick={() => book(false, '')}>Noch nicht</button>
          <button type="button" class="btn primary" onClick={() => book(true, '')}><Icon n="check" s={20} />Der Ton war da</button>
        </>}
      </div>
      <Ventile grip={gripOf(notes[0])!} />
    </div>
  )
}

/** Lange Töne. Mit Mikrofon zählen Länge und ruhige Tonhöhe, ohne führt die Uhr und man schätzt sich selbst ein. */
export function HoldDrill({ step, exam, onDone }: HornDrill<'hold'>) {
  const { notes, beats, rounds, tempo } = step
  const sys = useStore((s) => s.settings.names)
  const mic = useMic()
  const [self, setSelf] = useState(false)
  const [wrong, setWrong] = useState(false)
  const on = mic === 'on' && !self
  useWakeLock()
  const measure = useMeasure()
  const target = (beats * 60) / tempo
  const enough = target * measure.length
  const [list, setList] = useState<{ secs: number; spread: number; score: number }[]>([])
  const [now, setNow] = useState<Tone | null>(null)
  const [say, setSay] = useState('')
  const over = list.length >= rounds
  const name = (n: number) => midiName(n, sys)
  const choice = notes.map(name).join(' oder ')
  const book = (x: Tone) => {
    const whole = x.secs >= enough
    setList((l) => [...l, { secs: x.secs, spread: x.spread, score: holdScore(x.secs, target, x.spread, measure) }])
    hear(sounding(x.note!), 'R')
    setSay(!whole ? `${Math.min(beats - 1, Math.round((x.secs * tempo) / 60))} von ${beats} Schlägen. Atme tiefer ein und teil dir die Luft ein.`
      : x.spread <= measure.steady ? 'Ganz gehalten, und die Höhe blieb ruhig. Setz ab und atme ein.' : 'Ganz gehalten. Die Höhe schwankte noch, lass die Luft gleichmäßiger fließen.')
  }
  const { loud } = useTones(on && !over, notes, {
    onTone: (x) => {
      setNow(null)
      if (x.secs < TRIED) return
      if (x.note === null) setSay(help(x.heard, notes, name))
      else if (x.secs < SPOKE) setSay('Der Ton brach gleich wieder ab. Das zählt nicht, setz neu an.')
      else book(x)
    },
    onNow: (x, take) => {
      setNow((h) => (x && h && x.note === h.note && x.heard === h.heard && x.secs - h.secs < 0.06 ? h : x))
      if (x && x.note !== null && x.secs >= target) book(take()!)
    },
  })
  const again = (alone = self) => { setSelf(alone); setList([]); setSay('') }
  const score = Math.round(list.reduce((a, x) => a + x.score, 0) / (list.length || 1))
  useEffect(() => { if (over && score >= 80) chime() }, [over])
  if (wrong) return <Own texts={HELD} onDone={onDone} />
  if (over) {
    const whole = list.filter((x) => x.secs >= enough).length
    const spread = Math.round(list.reduce((a, x) => a + x.spread, 0) / rounds)
    const calm = spread <= measure.steady
    return (
      <Finished score={score} title={exam ? `${score} von 100 Punkten` : `${whole} von ${rounds} Tönen ganz gehalten`}
        text={`${whole < rounds ? 'Atme tief ein und fang sofort an, dann reicht die Luft länger.' : calm ? 'Deine Luft reicht, und der Ton bleibt ruhig.' : 'Deine Luft reicht. Blas jeden Ton bis zum Schluss gleich stark, dann wird er ruhiger.'} Die Höhe schwankte um ${spread} Cent. Bei deinem Stand gelten bis ${measure.steady} Cent als ruhig, mit jeder Stufe etwas weniger.`}
        onAgain={exam ? undefined : () => again()} onDone={() => onDone(score)} extra={score < 80 && <button type="button" class="btn" onClick={() => setWrong(true)}>Mikrofon lag falsch</button>} />
    )
  }
  if (!on) return (
    <Guide phases={[{ word: 'Einatmen', beats: 4, from: 0, to: 1 }, { word: 'Blasen', beats, from: 1, to: 0 }, { word: 'Absetzen', beats: 4 }]} rounds={rounds} tempo={tempo}
      hint={`Ohne Mikrofon zählt der Klick. Blas ${choice}, bis das Rohr leer ist.`} end={(more) => <SelfRate texts={HELD} again={exam ? undefined : more} onDone={onDone} />}>
      <Ventile grip={gripOf(notes[0])!} />
    </Guide>
  )
  const held = now && now.note !== null ? now.secs : 0
  return (
    <div class="drill">
      <div class="drill-top"><MicChip state={mic} /><Bar v={list.length} max={rounds} label="Gehaltene Töne" /><span class="num">{list.length + 1}/{rounds}</span></div>
      <div class="ton"><b class={now ? (now.note !== null ? 'good' : '') : 'frei'}>{now ? name(now.note ?? now.heard) : choice}</b><Stimmung cents={now?.cents ?? null} /></div>
      <div class="lausch"><i />{held > 0 && <Saite live style={{ width: `${Math.min(100, (held / target) * 100)}%` }} />}</div>
      <div class="p-status">
        <p class="feedback" role="status">{held > 0 ? `Schlag ${Math.min(beats, Math.floor((held * tempo) / 60) + 1)} von ${beats}` : say || `Blas ${choice} und halt den Ton, bis das Rohr voll ist.`}{loud && tooLoud}</p>
        <button type="button" class="btn ghost small" onClick={() => again(true)}>Ohne Mikrofon</button>
      </div>
      <Ventile grip={gripOf(notes[0])!} />
    </div>
  )
}
