import { useEffect, useRef, useState } from 'preact/hooks'
import { audioCtx, click, drum, loadSamples, playChord, playNote, stopAll } from '../../audio/engine.ts'
import type { JamDef } from '../../content/index.ts'
import { chordLabel, nearestVoicing, parseChord } from '../../music/chords.ts'
import { midiName } from '../../music/pitch.ts'
import { addXp, checkBadges, count } from '../../state/game.ts'
import { useStore } from '../../state/store.ts'
import { touch } from '../../state/timer.ts'
import { Icon, Stepper, useFreshAudio, useWakeLock } from '../kit.tsx'
import { Keys, type KeyMark } from '../keys.tsx'
import { Saite } from '../saite.tsx'

/** Im Test müssen mindestens so viele Takte geklungen haben */
const JAM_BARS = 8
export function Jam({ jam, onDone, doneLabel, exam }: { jam: JamDef; onDone: () => void; doneLabel?: string; exam?: boolean }) {
  const set = useStore((s) => s.settings)
  const [on, setOn] = useState(false)
  const [bpm, setBpm] = useState(jam.tempo)
  const [pos, setPos] = useState({ bar: 0, beat: -1 })
  const [labels, setLabels] = useState(true)
  const [bars, setBars] = useState(0)
  const tempo = useRef(bpm)
  tempo.current = bpm
  useWakeLock()
  useEffect(() => { void loadSamples(); return stopAll }, [])
  useEffect(() => {
    if (!on) return
    const c = audioCtx()
    let t = c.currentTime + 0.3
    let step = -8 // ein Takt Vorzähler in Achteln
    let prev: number[] | null = null
    const swing = jam.style === 'blues' || jam.style === 'swing'
    const vis: number[] = []
    const iv = setInterval(() => {
      while (t < c.currentTime + 0.25) {
        const e = 60 / tempo.current / 2
        const beat = Math.floor((((step % 8) + 8) % 8) / 2)
        const off = ((step % 2) + 2) % 2
        const when = t
        if (step < 0) { if (!off) click(when, beat === 0) } else {
          const bi = Math.floor(step / 8) % jam.chords.length
          const name = jam.chords[bi]
          const ch = parseChord(name)
          if (step % 8 === 0) prev = nearestVoicing(name, prev, 57).slice(0, 4)
          const root = 36 + ((ch.bass + 12 - 4) % 12) + 4
          const p8 = step % 8
          const long = 60 / tempo.current
          if (jam.style === 'ballad') {
            if (p8 === 0) { playNote(root, when, long * 3.8, 0.55); playChord(prev!, when, long * 3.6, 0.22) }
            if (p8 === 4) playNote(root + 7, when, long * 1.8, 0.35)
            if (!off) drum('hat', when, 0.25)
            if (p8 === 0) drum('kick', when, 0.4)
            if (p8 === 4) drum('snare', when, 0.14)
          } else if (jam.style === 'pop') {
            if ([0, 3, 4, 7].includes(p8)) playNote(root, when, long * 0.6, 0.55)
            if (p8 === 0 || p8 === 3) playChord(prev!, when, long * 1.3, 0.2)
            if (p8 === 0 || p8 === 5) drum('kick', when, 0.55)
            if (p8 === 2 || p8 === 6) drum('snare', when, 0.3)
            drum('hat', when, off ? 0.2 : 0.32)
          } else {
            const walk = jam.style === 'blues' ? [0, 4, 7, 9] : [0, ch.intervals[1], 7, ch.intervals[3] ?? 9]
            if (!off) playNote(root + walk[beat], when, long * 0.9, 0.55)
            if (p8 === 3 || (p8 === 0 && jam.style === 'swing')) playChord(prev!, when, long * 0.35, 0.24)
            if (!off || beat % 2 === 1) drum('hat', when, beat % 2 ? 0.42 : 0.28)
            if (p8 === 2 || p8 === 6) drum('snare', when, 0.1)
            if (p8 === 0 || p8 === 4) drum('kick', when, 0.28)
          }
          if (!off) vis.push(window.setTimeout(() => { setPos({ bar: bi, beat }); if (beat === 0) setBars((x) => x + 1) }, Math.max(0, (when - c.currentTime) * 1000)))
        }
        t += swing ? (off ? e * 2 * (1 / 3) : e * 2 * (2 / 3)) : e
        step++
        touch()
      }
    }, 25)
    return () => { clearInterval(iv); vis.forEach(clearTimeout); stopAll(); setPos({ bar: 0, beat: -1 }) }
  }, [on, jam])
  useFreshAudio(() => setOn(false))
  const marks = new Map<number, KeyMark>()
  const cur = parseChord(jam.chords[pos.bar])
  const tones = cur.intervals.map((i) => (cur.root + i) % 12)
  for (let m = 60; m <= 88; m++) {
    const pc = m % 12
    if (!jam.scale.includes(pc)) continue
    marks.set(m, { cls: `scale${pos.beat >= 0 && tones.includes(pc) ? ' tone' : ''}${pc === jam.root ? ' root' : ''}`, label: labels ? midiName(m, set.names, pc !== 6) : undefined })
  }
  const finish = () => { setOn(false); if (bars >= 4) { count('jams'); addXp(Math.min(25, 5 + bars)); checkBadges() } onDone() }
  const cols = jam.chords.length > 8 ? 4 : Math.min(4, jam.chords.length)
  const wait = exam && bars < JAM_BARS
  return (
    <div class="drill jam">
      <div class="row wrap">
        <button type="button" class="btn primary" onClick={() => { setOn(!on) }}>{on ? <><Icon n="stop" s={20} />Stopp</> : <><Icon n="play" s={20} fill />Begleitung starten</>}</button>
        {!exam && <Stepper label="Tempo" value={bpm} min={50} max={160} step={4} onChange={setBpm} fmt={(v) => `${v} BPM`} />}
        <button type="button" class="btn" aria-pressed={labels} onClick={() => setLabels(!labels)}>{labels ? 'Namen ausblenden' : 'Namen zeigen'}</button>
        <span class="grow" />
        <button type="button" class={`btn${exam && !wait ? ' primary' : ''}`} disabled={wait} onClick={finish}>{wait ? `Noch ${JAM_BARS - bars} Takte` : doneLabel ?? 'Fertig'}{!wait && <Icon n="next" s={20} />}</button>
      </div>
      <div class="jam-grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
        {jam.chords.map((c, i) => { const cur = pos.beat >= 0 && i === pos.bar; return <div class={`jam-bar${cur ? ' on' : ''}`}><b>{chordLabel(c, set.names)}</b><span class="beats">{[0, 1, 2, 3].map((k) => <i class={cur && k === pos.beat ? 'on' : ''} />)}</span><Saite w={1} live={cur} /></div> })}
      </div>
      <p class="feedback">Tonvorrat: <b>{jam.scaleName}</b>. Kräftig markierte Tasten gehören zum aktuellen Akkord, dort landest du am besten.</p>
      <Keys from={60} to={88} marks={marks} tall />
    </div>
  )
}
