import { useEffect, useRef, useState } from 'preact/hooks'
import { chime, loadSamples, playNote } from '../../audio/engine.ts'
import { onFrame } from '../../audio/mic.ts'
import { midiName } from '../../music/pitch.ts'
import { gripOf, sounding, withGrip, written } from '../../music/trumpet.ts'
import { touch } from '../../state/timer.ts'
import { useStore } from '../../state/store.ts'
import { Icon, useMic, useWakeLock } from '../kit.tsx'
import { MicChip } from '../practice.tsx'
import { Lauschsaite } from '../saite.tsx'
import { Ventile } from '../valves.tsx'

/** So lange (s) muss der Ton stehen, bis er zählt */
const STAND = 0.8
/** Bis zu so viel Cent daneben heißt „stimmt“ */
const FINE = 20
type Heard = { note: number; cents: number }

/** Stimmanzeige: links zu tief, rechts zu hoch, in der Mitte stimmt es */
export function Stimmung({ cents }: { cents: number | null }) {
  const x = Math.max(-50, Math.min(50, cents ?? 0))
  return (
    <div class={`stimmung${cents === null ? ' still' : Math.abs(cents) <= FINE ? ' gut' : ''}`} role="img" aria-label={cents === null ? 'Stimmanzeige, noch kein Ton' : `${Math.abs(cents)} Cent zu ${cents < 0 ? 'tief' : 'hoch'}`}>
      <span>tiefer</span><div><i style={{ left: `${x + 50}%` }} /></div><span>höher</span>
    </div>
  )
}

/** Den ersten Ton anblasen. Jeder aus `notes` zählt, denn welcher zuerst kommt, ist bei jedem Menschen anders. */
export function ToneDrill({ notes, onDone }: { notes: number[]; onDone: () => void }) {
  const sys = useStore((s) => s.settings.names)
  const mic = useMic()
  const on = mic === 'on'
  useWakeLock()
  const [heard, setHeard] = useState<Heard | null>(null)
  const [last, setLast] = useState<number | null>(null)
  const [got, setGot] = useState<number | null>(null)
  const [level, setLevel] = useState(-90)
  const [loud, setLoud] = useState(false)
  const since = useRef<{ note: number; t: number } | null>(null)
  useEffect(() => { void loadSamples() }, [])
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
      if (f.time - since.current.t < STAND) return
      setLast(note)
      if (notes.includes(note)) setGot((g) => g ?? note)
    })
  }, [on])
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
  if (gripOf(note) !== '') return `${what} Ohne Ventil kommen ${notes.map(name).join(' oder ')} heraus.`
  return `${what} Auch das geht ${withGrip('')}, liegt aber höher. Lass die Lippen lockerer.`
}
