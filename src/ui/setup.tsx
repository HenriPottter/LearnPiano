import { useEffect, useRef, useState } from 'preact/hooks'
import { chime } from '../audio/engine.ts'
import { applyMicSettings, measurePitch, onFrame, startMic } from '../audio/mic.ts'
import { UNITS, scoreOf, type Question } from '../content/index.ts'
import { ex } from '../content/types.ts'
import { midiName } from '../music/pitch.ts'
import { setSettings, store, useStore, type Settings } from '../state/store.ts'
import { Bar, Icon, Seg, useMic } from './kit.tsx'
import { Keys } from './keys.tsx'
import { go } from './nav.ts'
import { useSheet } from './practice.tsx'
import { playNote, audioCtx } from '../audio/engine.ts'
import { secondsPerTick } from '../music/score.ts'

/** Mikrofon einrichten: Erlaubnis, Raumgeräusch, Stimmung, Probe */
export function MicSetup({ onDone, onSkip }: { onDone: () => void; onSkip?: () => void }) {
  const [step, setStep] = useState(0)
  const sys = useStore((s) => s.settings.names)
  const mic = useMic(step > 0)
  const [level, setLevel] = useState(-90)
  const [prog, setProg] = useState(0)
  const [tune, setTune] = useState<number | null>(null)
  const [heard, setHeard] = useState<number[]>([])
  const data = useRef<number[]>([])
  const TEST = [60, 62, 64, 65, 67]
  const TESTL = heard.length

  useEffect(() => {
    if (step < 1 || step > 3 || mic !== 'on') return
    data.current = []
    setProg(0)
    let k = 0
    let last = 0
    return onFrame((f) => {
      if (k++ % 3 === 0) setLevel(f.level)
      if (step === 1) {
        data.current.push(f.level)
        const n = data.current.length
        if (n % 5 === 0) setProg(n / 130)
        if (n >= 130) {
          const s = data.current.slice(15).sort((a, b) => a - b)
          const noise = s[Math.floor(s.length * 0.9)]
          setSettings({ gate: Math.round(Math.max(-70, Math.min(-38, noise + 7))) })
          applyMicSettings()
          setStep(2)
        }
      }
      if (step === 2 && f.time - last > 0.06 && f.level > store.get().settings.gate + 3) {
        last = f.time
        const hz = measurePitch(69)
        if (hz) {
          data.current.push(hz)
          setProg(data.current.length / 10)
          if (data.current.length >= 10) {
            const s = data.current.slice().sort((a, b) => a - b)
            const a4 = Math.round(s[5] * 2) / 2
            setTune(a4)
            setSettings({ a4 })
            applyMicSettings()
            chime()
            setTimeout(() => setStep(3), 900)
            data.current = []
          }
        }
      }
      if (step === 3) for (const o of f.onsets) setHeard((h) => (h.length < TEST.length && o.midi === TEST[h.length] ? [...h, o.midi] : h))
    })
  }, [step, mic])
  useEffect(() => { if (step === 3 && TESTL === TEST.length) { chime('win'); setStep(4) } }, [TESTL, step])

  const problem = step > 0 && (mic === 'denied' || mic === 'unavailable')
  const ask = async () => { setSettings({ useMic: true }); if (await startMic()) setStep(1); else setStep(1) }
  return (
    <div class="setup">
      {step === 0 && <>
        <span class="setup-ic"><Icon n="mic" s={56} /></span>
        <h1>Mikrofon einrichten</h1>
        <p>Die App hört dir beim Spielen zu und erkennt die Töne deines Klaviers. Die Auswertung läuft vollständig auf deinem Gerät. Es wird nichts aufgenommen oder verschickt.</p>
        <p class="muted">Stell das Tablet auf den Notenständer. Dauert etwa eine Minute.</p>
        <div class="row center wrap">{onSkip && <button type="button" class="btn" onClick={() => { setSettings({ useMic: false }); onSkip() }}>Ohne Mikrofon üben</button>}<button type="button" class="btn primary big" onClick={ask}>Mikrofon erlauben</button></div>
      </>}
      {problem && <>
        <h1>Kein Zugriff auf das Mikrofon</h1>
        <p>{mic === 'denied' ? 'Erlaube das Mikrofon in den Browser-Einstellungen für diese Seite und versuch es noch einmal.' : 'Auf diesem Gerät wurde kein Mikrofon gefunden, oder die Seite läuft nicht über HTTPS.'} Alle Übungen funktionieren auch ohne.</p>
        <div class="row center wrap"><button type="button" class="btn" onClick={() => void startMic()}>Noch einmal versuchen</button><button type="button" class="btn primary" onClick={() => { setSettings({ useMic: false }); (onSkip ?? onDone)() }}>Ohne Mikrofon weiter</button></div>
      </>}
      {!problem && step === 1 && <><h1>Einen Moment still sein</h1><p>Ich messe, wie laut es im Raum ist.</p><Bar v={prog} max={1} label="Messung" /></>}
      {!problem && step === 2 && <>
        <h1>Spiel das eingestrichene A</h1>
        <p>Das ist das A rechts neben dem mittleren C. Schlag es kräftig an und halte es. Falls der Balken stehen bleibt, schlag es noch einmal an. So stelle ich mich auf die Stimmung deines Klaviers ein.</p>
        <Keys from={60} to={76} marks={new Map([[69, { cls: 'rh', label: 'A' }]])} sound={false} />
        <Bar v={prog} max={1} label="Messung" /><Level v={level} />
        {tune !== null ? <p role="status">Dein Klavier ist auf {tune.toLocaleString('de-DE')} Hz gestimmt.</p> : <button type="button" class="btn ghost" onClick={() => setStep(3)}>Überspringen</button>}
      </>}
      {!problem && step === 3 && <>
        <h1>Kurze Probe</h1><p>Spiel langsam die fünf Töne nacheinander, beginnend beim mittleren C.</p>
        <div class="probe">{TEST.map((m, i) => <span class={i < heard.length ? 'ok' : i === heard.length ? 'cur' : ''}>{midiName(m, sys)}</span>)}</div>
        <Keys from={60} to={76} marks={new Map([[TEST[Math.min(heard.length, 4)], { cls: 'rh', label: midiName(TEST[Math.min(heard.length, 4)], sys) }]])} sound={false} />
        <Level v={level} />
        <p class="muted small">Es reagiert nicht? Rück das Tablet näher ans Klavier oder spiel etwas kräftiger.</p>
        <button type="button" class="btn ghost" onClick={() => setStep(4)}>Probe überspringen</button>
      </>}
      {step === 4 && <>
        <span class="setup-ic ok"><Icon n="check" s={56} /></span>
        <h1>{heard.length === TEST.length ? 'Ich höre dich gut' : 'Einrichtung gespeichert'}</h1>
        <p>{heard.length === TEST.length ? 'Alle fünf Töne wurden erkannt.' : 'Du kannst die Einrichtung jederzeit in den Einstellungen wiederholen.'}</p>
        <button type="button" class="btn primary big" onClick={onDone}>Weiter</button>
      </>}
    </div>
  )
}
function Level({ v }: { v: number }) {
  return <div class="level" aria-label="Lautstärke"><Icon n="mic" s={20} /><Bar v={Math.max(0, v + 75)} max={70} /></div>
}

interface Stage { units: string[]; title: string; qs: Question[]; def: ReturnType<typeof ex> }
const STAGES: Stage[] = [
  { units: ['u1'], title: 'Erste Töne', qs: [
    { q: 'Welche Note liegt auf der zweiten Linie von unten im Violinschlüssel?', a: ['G', 'E', 'H'], c: 0 },
    { q: 'Wie viele Schläge dauert eine halbe Note?', a: ['Einen', 'Zwei', 'Vier'], c: 1 },
    { q: 'Welche Fingernummer hat der Daumen?', a: ['1', '5'], c: 0 }],
  def: ex('Probestück 1', 'C', [4, 4], 80, 'e4/4 e4 f4 g4 | g4 f4 e4 d4 | c4 c4 d4 e4 | d4/2 c4') },
  { units: ['u2'], title: 'Beide Hände', qs: [
    { q: 'Welchen Ton umschließen die Punkte des Bassschlüssels?', a: ['C', 'F', 'A'], c: 1 },
    { q: 'Welche Note liegt im zweiten Zwischenraum von unten im Bassschlüssel?', a: ['C', 'E', 'G'], c: 0 },
    { q: 'Zwei Noten stehen genau untereinander. Das bedeutet:', a: ['Nacheinander spielen', 'Gleichzeitig spielen'], c: 1 }],
  def: ex('Probestück 2', 'C', [4, 4], 76, 'c4/4 d4 e4 c4 | d4 e4 f4 d4 | e4 f4 g4 e4 | d4/2 c4', 'c3/1 | g3 | c3 | g3/2 c3') },
  { units: ['u3'], title: 'Achtel und Vorzeichen', qs: [
    { q: 'Eine punktierte Viertel dauert …', a: ['anderthalb Schläge', 'zwei Schläge', 'einen halben Schlag'], c: 0 },
    { q: 'Was macht ein Kreuz vor einer Note?', a: ['Einen Halbton höher', 'Einen Halbton tiefer', 'Doppelt so lang'], c: 0 },
    { q: 'Welches Intervall ist C–G?', a: ['Terz', 'Quarte', 'Quinte'], c: 2 }],
  def: ex('Probestück 3', 'G', [4, 4], 84, 'd4/8 e4 f#4 g4 a4/4. g4/8 | f#4/4 a4 g4/2 | b4/8 a4 g4 a4 b4/4 g4 | a4/4. f#4/8 g4/2', '[g3 b3]/2 [d3 a3] | [d3 a3] [g3 b3] | [g3 b3]/1 | [d3 c4]/2 [g3 b3]') },
  { units: ['u4'], title: 'Akkorde und Begleitung', qs: [
    { q: 'Welche Töne hat F-Dur?', a: ['F–A–C', 'F–As–C', 'F–G–C'], c: 0 },
    { q: 'Was bedeutet das Symbol Dm?', a: ['D-Dur', 'd-Moll', 'Des-Dur'], c: 1 },
    { q: 'C–F–A ist eine Umkehrung von …', a: ['C-Dur', 'F-Dur', 'a-Moll'], c: 1 }],
  def: ex('Probestück 4', 'C', [3, 4], 108, 'g4/4 c5 b4 | a4/2 g4/4 | f4 a4 g4 | e4/2. | d4/4 f4 b4 | a4 g4 f4 | e4 d4 e4 | c4/2.', 'c3/4 [e3 g3] [e3 g3] | c3 [f3 a3] [f3 a3] | b2 [f3 g3] [f3 g3] | c3 [e3 g3] [e3 g3] | b2 [f3 g3] [f3 g3] | b2 [f3 g3] [f3 g3] | c3 [e3 g3] [e3 g3] | [c3 e3 g3]/2.') },
]

export function Placement({ onDone }: { onDone: () => void }) {
  const [st, setSt] = useState(0)
  const [i, setI] = useState(-1)
  const [ok, setOk] = useState(0)
  const [passed, setPassed] = useState<string[]>([])
  const [end, setEnd] = useState(false)
  const finish = (p: string[]) => {
    store.set((s) => ({ ...s, skipped: p }))
    setPassed(p)
    setEnd(true)
  }
  if (end) {
    const u = UNITS[passed.length]
    return <div class="setup"><span class="setup-ic ok"><Icon n="check" s={56} /></span><h1>Du startest bei Kapitel {passed.length + 1}</h1><p><b>{u.title}.</b> {u.sub}.</p><p class="muted">Frühere Kapitel bleiben offen, falls du etwas auffrischen willst.</p><button type="button" class="btn primary big" onClick={onDone}>Los geht’s</button></div>
  }
  const s = STAGES[st]
  if (i < 0) return (
    <div class="setup">
      <h1>Wo steigst du ein?</h1>
      <p>Bis zu vier kurze Stufen mit je drei Fragen und einem Probestück. Sobald es schwierig wird, hören wir auf, und genau dort beginnt dein Lehrgang.</p>
      <div class="row center wrap"><button type="button" class="btn" onClick={() => finish([])}>Ganz von vorn beginnen</button><button type="button" class="btn primary big" onClick={() => setI(0)}>Einstufung starten</button></div>
    </div>
  )
  if (i < s.qs.length) {
    const q = s.qs[i]
    return (
      <div class="setup"><p class="muted">Stufe {st + 1}: {s.title}</p><h1>{q.q}</h1>
        <div class="answers col">{[...q.a.map((a, k) => [a, k] as const)].map(([a, k]) => <button type="button" class="answer" onClick={() => { if (k === q.c) setOk(ok + 1); setI(i + 1) }}>{a}</button>)}
          <button type="button" class="answer quiet" onClick={() => setI(i + 1)}>Weiß ich nicht</button></div>
      </div>
    )
  }
  const rate = (r: number) => {
    const p = [...passed, ...s.units]
    if (ok >= 2 && r === 2) {
      if (st + 1 >= STAGES.length) { finish(p); return }
      setPassed(p); setSt(st + 1); setOk(0); setI(0)
    } else finish(passed)
  }
  return <div class="setup wide"><p class="muted">Stufe {st + 1}: {s.title}</p><h1>Probier diese Zeile am Klavier</h1><Probe key={st} def={s.def} /><p>Wie gut klappt sie nach zwei, drei Versuchen?</p>
    <div class="row center wrap"><button type="button" class="btn" onClick={() => rate(0)}>Zu schwer</button><button type="button" class="btn" onClick={() => rate(1)}>Mit etwas Übung</button><button type="button" class="btn primary" onClick={() => rate(2)}>Sicher und flüssig</button></div></div>
}
function Probe({ def }: { def: Stage['def'] }) {
  const score = scoreOf(def)
  const { ref } = useSheet(score, { names: false, fingers: false, zoom: 1.25 })
  const play = () => { const t = audioCtx().currentTime + 0.1; const k = secondsPerTick(def); for (const e of score.events) playNote(e.midi, t + e.start * k, e.dur * k, 0.6) }
  return <div class="example"><div ref={ref} class="ex-sheet" /><button type="button" class="btn small" onClick={play}><Icon n="ear" s={18} />Anhören</button></div>
}

export function Onboarding() {
  const [p, setP] = useState(0)
  const set = useStore((s) => s.settings)
  const done = () => { store.set((s) => ({ ...s, onboarded: true })); go({ name: 'home' }, true) }
  if (p === 0) return (
    <main class="hello"><div class="hello-in">
      <h1>Klavier spielen lernen, Schritt für Schritt</h1>
      <p>Sechzig Lektionen, echte Noten, 45 Stücke. Die App hört über das Mikrofon zu, ein Kabel oder MIDI brauchst du nicht.</p>
      <button type="button" class="btn primary big" onClick={() => setP(1)}>Einrichten<Icon n="next" s={24} /></button>
    </div><div class="hello-keys" aria-hidden="true"><Keys from={48} to={83} sound={false} cNames={false} marks={new Map([[60, { cls: 'rh' }], [64, { cls: 'rh' }], [67, { cls: 'rh' }], [48, { cls: 'lh' }], [55, { cls: 'lh' }]])} /></div></main>
  )
  return (
    <main class="onb">
      {p === 1 && <div class="setup">
        <h1>Zwei kurze Fragen</h1>
        <div class="stack left">
          <div class="field"><span>Wie viel möchtest du an einem normalen Tag üben?</span><Seg label="Tagesziel" value={String(set.goalMinutes)} onChange={(v) => setSettings({ goalMinutes: +v })} options={[['15', '15 Min.'], ['30', '30 Min.'], ['50', '50 Min.']]} /></div>
          <div class="field"><span>Welche Tonnamen kennst du?</span><Seg label="Notennamen" value={set.names} onChange={(names: Settings['names']) => setSettings({ names })} options={[['de', 'C D E F G A H'], ['int', 'C D E F G A B']]} /></div>
        </div>
        <button type="button" class="btn primary big" onClick={() => setP(2)}>Weiter</button>
      </div>}
      {p === 2 && <MicSetup onDone={() => setP(3)} onSkip={() => setP(3)} />}
      {p === 3 && <Placement onDone={done} />}
    </main>
  )
}
