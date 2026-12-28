import { useEffect, useState } from 'preact/hooks'
import { loadSamples, playNote } from '../audio/engine.ts'
import { isBlack, midiName, type NameSystem } from '../music/pitch.ts'
import { gripOf, HIGHEST, LOWEST, sounding, withGrip } from '../music/trumpet.ts'
import { useStore } from '../state/store.ts'
import { NoteCard } from './drills/notes.tsx'
import { Icon } from './kit.tsx'
import { Ventile } from './valves.tsx'

const ALL = Array.from({ length: HIGHEST - LOWEST + 1 }, (_, i) => LOWEST + i)
/** Von unten nach oben, getrennt an jedem C. Gleiche Tonnamen stehen untereinander. */
const ROWS: [string, number[]][] = [['Tief', ALL.filter((n) => n < 60)], ['Mitte', ALL.filter((n) => n >= 60 && n < 72)], ['Hoch', ALL.filter((n) => n >= 72)]]
/** „Fis oder Ges“ */
const both = (n: number, sys: NameSystem) => (isBlack(n) ? `${midiName(n, sys)} oder ${midiName(n, sys, true)}` : midiName(n, sys))

/** Alle Töne mit ihrem Griff; der gewählte steht groß da, mit Note, Klang und Ventilen */
export function Grifftabelle() {
  const sys = useStore((s) => s.settings.names)
  const [note, setNote] = useState(60)
  useEffect(() => { void loadSamples() }, [])
  const grip = gripOf(note)!
  const play = (n: number) => playNote(sounding(n), 0, 1.6, 0.7, 'trumpet')
  return (
    <div class="lexicon tabelle">
      {ROWS.map(([name, list], r) => (
        <div class="chips" role="group" aria-label={name}>{!r && <p>Die Zahl ist der Griff, 0 heißt ohne Ventil. Umrandete Töne haben denselben Griff.</p>}{list.map((n) => (
          <button type="button" class={n === note ? 'on' : gripOf(n) === grip ? 'gleich' : ''} aria-pressed={n === note} aria-label={`${both(n, sys)}, ${withGrip(gripOf(n)!)}`} onClick={() => { setNote(n); play(n) }}>{midiName(n, sys)}<small>{gripOf(n) || '0'}</small></button>
        ))}</div>
      ))}
      <div class="tafel">
        <NoteCard midi={note} />
        <div><b>{both(note, sys)}</b><p>Geht {withGrip(grip)}.</p><button type="button" class="btn" onClick={() => play(note)}><Icon n="ear" s={20} />Anhören</button></div>
      </div>
      <Ventile grip={grip} />
    </div>
  )
}
