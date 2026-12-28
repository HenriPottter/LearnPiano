import { useEffect, useRef, useState } from 'preact/hooks'
import { chime } from '../audio/engine.ts'
import { applyMicSettings, measurePitch, onFrame, startMic } from '../audio/mic.ts'
import { scoreOf, type Question } from '../content/index.ts'
import { skillDef, SKILL_IDS } from '../content/skills.ts'
import { ex } from '../content/types.ts'
import { midiName } from '../music/pitch.ts'
import { written } from '../music/trumpet.ts'
import { place } from '../state/migrate.ts'
import { nextTopic } from '../state/skills.ts'
import { setSettings, setTuning, store, tuningOf, useHorn, useStore, type Settings } from '../state/store.ts'
import { Mini } from './badge.tsx'
import { Bar, Foot, Icon, LoadState, MicSource, Seg, useMic } from './kit.tsx'
import { Keys } from './keys.tsx'
import { go } from './nav.ts'
import { Antwort, Bezug, Lauschsaite } from './saite.tsx'
import { useSheet } from './practice.tsx'
import { playNote, audioCtx } from '../audio/engine.ts'
import { secondsPerTick } from '../music/score.ts'

/** Mikrofon einrichten: Erlaubnis, Raumgeräusch, Stimmung, Probe. An der Trompete genügt nach dem Raumgeräusch ein Ton. */
export function MicSetup({ onDone, onSkip }: { onDone: () => void; onSkip?: () => void }) {
  const [step, setStep] = useState(0)
  const sys = useStore((s) => s.settings.names)
  const horn = useHorn()
  const mic = useMic(step > 0)
  const [blown, setBlown] = useState<number | null>(null)
  const [loud, setLoud] = useState(false)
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
          // Trompeten sind viel lauter als ein Klavier, die Schwelle darf mehr Abstand zum Raum halten
          setTuning({ gate: horn ? Math.round(Math.max(-60, Math.min(-38, noise + 10))) : Math.round(Math.max(-70, Math.min(-38, noise + 7))) })
          applyMicSettings()
          setStep(2)
        }
      }
      if (step === 2 && horn) {
        if (f.clipped) setLoud(true)
        // Ein ruhiger Ton von einer halben Sekunde genügt, gleich welcher
        data.current = f.pitch ? [...data.current.filter((m) => m === f.pitch!.midi), f.pitch.midi] : []
        if (data.current.length < 20) return
        setBlown(written(data.current[0]))
        chime('win')
        setStep(4)
        return
      }
      if (step === 2 && f.time - last > 0.06 && f.level > tuningOf(store.get()).gate + 3) {
        last = f.time
        const hz = measurePitch(69)
        if (hz) {
          data.current.push(hz)
          setProg(data.current.length / 10)
          if (data.current.length >= 10) {
            const s = data.current.slice().sort((a, b) => a - b)
            const a4 = Math.round(s[5] * 2) / 2
            setTune(a4)
            setTuning({ a4 })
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

  const problem = step > 0 && (mic === 'denied' || mic === 'lost' || mic === 'unavailable')
  const ask = async () => { setSettings({ useMic: true }); await startMic(); setStep(1) }
  return (
    <div class="setup">
      {step === 0 && <>
        <div class="setup-in">
          <h1>Mikrofon einrichten</h1>
          <p>Die App hört dir beim Spielen zu und erkennt die Töne {horn ? 'deiner Trompete' : 'deines Klaviers'}. Die Auswertung läuft vollständig auf deinem Gerät. Es wird nichts aufgenommen oder verschickt.</p>
          <p class="muted">Stell das Tablet auf den Notenständer. Es dauert etwa eine Minute.</p>
        </div>
        <Foot>{onSkip && <button type="button" class="btn" onClick={() => { setSettings({ useMic: false }); onSkip() }}>Ohne Mikrofon üben</button>}<button type="button" class="btn primary big" onClick={ask}><Icon n="mic" s={24} />Mikrofon erlauben</button></Foot>
      </>}
      {problem && <>
        <div class="setup-in">
          <h1>Kein Zugriff auf das Mikrofon</h1>
          <p>{mic === 'denied' ? 'Das Mikrofon ist nicht freigegeben. Versuch es noch einmal. Kommt keine Nachfrage, schließ die App ganz und öffne sie neu.' : mic === 'lost' ? 'Das Gerät gibt das Mikrofon gerade nicht her, vielleicht nutzt es eine andere App.' : 'Auf diesem Gerät wurde kein Mikrofon gefunden, oder die Seite läuft nicht über HTTPS.'} Alle Übungen funktionieren auch ohne.</p>
        </div>
        <Foot><button type="button" class="btn" onClick={() => void startMic()}>Noch einmal versuchen</button><button type="button" class="btn primary big" onClick={() => { setSettings({ useMic: false }); (onSkip ?? onDone)() }}>Ohne Mikrofon weiter</button></Foot>
      </>}
      {!problem && step === 1 && <>
        <div class="setup-in"><h1>Einen Moment still sein</h1><p>Ich messe, wie laut es im Raum ist.</p><Bar v={prog} max={1} label="Messung" /><Level v={level} /><MicSource live /></div>
        <Foot />
      </>}
      {!problem && step === 2 && horn && <>
        <div class="setup-in">
          <h1>Blas einen Ton</h1>
          <p>Welcher, ist egal. Halt ihn etwa eine Sekunde, so laut, wie du auch beim Üben spielst.</p>
          <Level v={level} />
          <MicSource live />
          <p class="muted small">{loud ? 'Das Mikrofon ist übersteuert. Stell das Tablet etwas weiter weg oder spiel daran vorbei.' : 'Es reagiert nicht? Halt den Ton etwas länger oder dreh den Schalltrichter mehr zum Tablet.'}</p>
        </div>
        <Foot><button type="button" class="btn" onClick={() => setStep(4)}>Überspringen</button></Foot>
      </>}
      {!problem && step === 2 && !horn && <>
        <div class="setup-in">
          <h1>Spiel das eingestrichene A</h1>
          <p>Das ist das A rechts neben dem mittleren C. Schlag es kräftig an und halte es. Falls der Balken stehen bleibt, schlag es noch einmal an. So stelle ich mich auf die Stimmung deines Klaviers ein.</p>
          <Bar v={prog} max={1} label="Messung" /><Level v={level} />
          <Keys from={60} to={76} marks={new Map([[69, { cls: 'rh', label: 'A' }]])} sound={false} />
        </div>
        <Foot>{tune !== null ? <p role="status">Dein Klavier ist auf {tune.toLocaleString('de-DE')} Hz gestimmt.</p> : <button type="button" class="btn" onClick={() => setStep(3)}>Überspringen</button>}</Foot>
      </>}
      {!problem && step === 3 && <>
        <div class="setup-in">
          <h1>Kurze Probe</h1><p>Spiel langsam die fünf Töne nacheinander, beginnend beim mittleren C.</p>
          <div class="probe">{TEST.map((m, i) => <span class={i < heard.length ? 'ok' : i === heard.length ? 'cur' : ''}>{midiName(m, sys)}</span>)}</div>
          <Level v={level} />
          <Keys from={60} to={76} marks={new Map([[TEST[Math.min(heard.length, 4)], { cls: 'rh', label: midiName(TEST[Math.min(heard.length, 4)], sys) }]])} sound={false} />
          <MicSource live />
          <p class="muted small">Es reagiert nicht? Rück das Tablet näher ans Klavier oder spiel etwas kräftiger.</p>
        </div>
        <Foot><button type="button" class="btn" onClick={() => setStep(4)}>Probe überspringen</button></Foot>
      </>}
      {step === 4 && <>
        <div class="setup-in">
          <h1>{heard.length === TEST.length || blown !== null ? 'Ich höre dich gut' : 'Einrichtung gespeichert'}</h1>
          <p>{blown !== null ? `Das klang wie ${midiName(blown, sys)}.${loud ? ' Der Ton war fast zu laut für das Mikrofon. Stell das Tablet beim Üben etwas weiter weg.' : ''}` : heard.length === TEST.length ? 'Alle fünf Töne wurden erkannt.' : 'Du kannst die Einrichtung jederzeit in den Einstellungen wiederholen.'}</p>
          <Level v={level} />
        </div>
        <Foot><button type="button" class="btn primary big" onClick={onDone}>Weiter<Icon n="next" s={24} /></button></Foot>
      </>}
    </div>
  )
}
function Level({ v }: { v: number }) {
  return <Lauschsaite on level={v} />
}

interface Stage { title: string; qs: Question[]; def: ReturnType<typeof ex> }
const STAGES: Stage[] = [
  { title: 'Erste Töne', qs: [
    { q: 'Welche Note liegt auf der zweiten Linie von unten im Violinschlüssel?', a: ['G', 'E', 'H'], c: 0 },
    { q: 'Wie viele Schläge dauert eine halbe Note?', a: ['Einen', 'Zwei', 'Vier'], c: 1 },
    { q: 'Welche Fingernummer hat der Daumen?', a: ['1', '5'], c: 0 }],
  def: ex('Probestück 1', 'C', [4, 4], 80, 'e4/4 e4 f4 g4 | g4 f4 e4 d4 | c4 c4 d4 e4 | d4/2 c4') },
  { title: 'Beide Hände', qs: [
    { q: 'Welchen Ton umschließen die Punkte des Bassschlüssels?', a: ['C', 'F', 'A'], c: 1 },
    { q: 'Welche Note liegt im zweiten Zwischenraum von unten im Bassschlüssel?', a: ['C', 'E', 'G'], c: 0 },
    { q: 'Zwei Noten stehen genau untereinander. Das bedeutet:', a: ['Nacheinander spielen', 'Gleichzeitig spielen'], c: 1 }],
  def: ex('Probestück 2', 'C', [4, 4], 76, 'c4/4 d4 e4 c4 | d4 e4 f4 d4 | e4 f4 g4 e4 | d4/2 c4', 'c3/1 | g3 | c3 | g3/2 c3') },
  { title: 'Achtel und Vorzeichen', qs: [
    { q: 'Eine punktierte Viertel dauert …', a: ['anderthalb Schläge', 'zwei Schläge', 'einen halben Schlag'], c: 0 },
    { q: 'Was macht ein Kreuz vor einer Note?', a: ['Einen Halbton höher', 'Einen Halbton tiefer', 'Doppelt so lang'], c: 0 },
    { q: 'Welches Intervall ist C–G?', a: ['Terz', 'Quarte', 'Quinte'], c: 2 }],
  def: ex('Probestück 3', 'G', [4, 4], 84, 'd4/8 e4 f#4 g4 a4/4. g4/8 | f#4/4 a4 g4/2 | b4/8 a4 g4 a4 b4/4 g4 | a4/4. f#4/8 g4/2', '[g3 b3]/2 [d3 a3] | [d3 a3] [g3 b3] | [g3 b3]/1 | [d3 c4]/2 [g3 b3]') },
  { title: 'Akkorde und Begleitung', qs: [
    { q: 'Welche Töne hat F-Dur?', a: ['F–A–C', 'F–As–C', 'F–G–C'], c: 0 },
    { q: 'Was bedeutet das Symbol Dm?', a: ['D-Dur', 'd-Moll', 'Des-Dur'], c: 1 },
    { q: 'C–F–A ist eine Umkehrung von …', a: ['C-Dur', 'F-Dur', 'a-Moll'], c: 1 }],
  def: ex('Probestück 4', 'C', [3, 4], 108, 'g4/4 c5 b4 | a4/2 g4/4 | f4 a4 g4 | e4/2. | d4/4 f4 b4 | a4 g4 f4 | e4 d4 e4 | c4/2.', 'c3/4 [e3 g3] [e3 g3] | c3 [f3 a3] [f3 a3] | b2 [f3 g3] [f3 g3] | c3 [e3 g3] [e3 g3] | b2 [f3 g3] [f3 g3] | b2 [f3 g3] [f3 g3] | c3 [e3 g3] [e3 g3] | [c3 e3 g3]/2.') },
]

/** Einstufung: Jede geschaffte Stufe entspricht einem Kapitel des alten Lehrgangs */
export function Placement({ onDone }: { onDone: () => void }) {
  const [st, setSt] = useState(0)
  const [i, setI] = useState(-1)
  const [ok, setOk] = useState(0)
  const [end, setEnd] = useState(false)
  const s = useStore((x) => x)
  const finish = (n: number) => { store.set((x) => place(x, n)); setEnd(true); scrollTo(0, 0) }
  if (end) {
    const have = SKILL_IDS.filter((id) => s.skills[id].level > 0)
    const first = nextTopic(s)
    return (
      <div class="setup">
        <div class="setup-in">
          <h1>{have.length ? 'Das kannst du schon' : 'Du beginnst ganz von vorn'}</h1>
          {have.length > 0 && <ul class="starts">{have.map((id) => <li><Mini id={id} level={s.skills[id].level} p={s.skills[id].points / 100} size={56} /><span><b>{skillDef(id).name}</b><small>Stufe {s.skills[id].level}</small></span></li>)}</ul>}
          {first && <p>Als Nächstes: <b>{first.title}</b>. {first.goal}</p>}
          <p class="muted">Alle Themen und Stücke sind offen, auch die früheren.</p>
        </div>
        <Foot><button type="button" class="btn primary big" onClick={onDone}>Los geht’s<Icon n="next" s={24} /></button></Foot>
      </div>
    )
  }
  const stage = STAGES[st]
  if (i < 0) return (
    <div class="setup">
      <div class="setup-in">
        <h1>Wo steigst du ein?</h1>
        <p>Vier kurze Runden mit je drei Fragen und einem Probestück. Sobald es schwierig wird, hören wir auf, und deine Kompetenzen starten auf der passenden Stufe.</p>
      </div>
      <Foot><button type="button" class="btn" onClick={() => finish(0)}>Ganz von vorn beginnen</button><button type="button" class="btn primary big" onClick={() => setI(0)}>Einstufung starten<Icon n="next" s={24} /></button></Foot>
    </div>
  )
  const round = <p class="kick">Runde {st + 1} von {STAGES.length}: {stage.title}</p>
  if (i < stage.qs.length) {
    const q = stage.qs[i]
    return (
      <div class="setup" key={`${st}-${i}`}>
        <div class="setup-in">
          {round}<h1>{q.q}</h1>
          <div class="answers col">{q.a.map((a, k) => <Antwort onClick={() => { if (k === q.c) setOk(ok + 1); setI(i + 1) }}>{a}</Antwort>)}</div>
        </div>
        <Foot><button type="button" class="btn" onClick={() => setI(i + 1)}>Weiß ich nicht</button></Foot>
      </div>
    )
  }
  const rate = (r: number) => {
    if (ok >= 2 && r === 2) {
      if (st + 1 >= STAGES.length) { finish(st + 1); return }
      setSt(st + 1)
      setOk(0)
      setI(0)
    } else finish(st)
  }
  return (
    <div class="setup" key={`${st}-p`}>
      <div class="setup-in">{round}<h1>Probier diese Zeile am Klavier</h1><Probe def={stage.def} /><p>Wie gut klappt sie nach zwei, drei Versuchen?</p></div>
      <Foot><button type="button" class="btn" onClick={() => rate(0)}>Zu schwer</button><button type="button" class="btn" onClick={() => rate(1)}>Mit etwas Übung</button><button type="button" class="btn primary" onClick={() => rate(2)}>Sicher und flüssig</button></Foot>
    </div>
  )
}
function Probe({ def }: { def: Stage['def'] }) {
  const score = scoreOf(def)
  const { ref } = useSheet(score, { names: false, fingers: false, zoom: 1.25 })
  const play = () => { const t = audioCtx().currentTime + 0.1; const k = secondsPerTick(def); for (const e of score.events) playNote(e.midi, t + e.start * k, e.dur * k, 0.6) }
  return <div class="example"><div ref={ref} class="ex-sheet" /><button type="button" class="btn small" onClick={play}><Icon n="ear" s={18} />Anhören</button></div>
}

export function Onboarding() {
  const [p, setP] = useState(0)
  const [msg, setMsg] = useState('')
  const set = useStore((s) => s.settings)
  const done = () => { store.set((s) => ({ ...s, onboarded: true })); go({ name: 'home' }, true) }
  if (p === 0) return (
    <main class="hello"><div class="hello-in">
      <h1>Diese App hört dein Klavier.</h1>
      <p>Stell das Tablet auf den Notenständer und spiel. Das Mikrofon erkennt die Töne, ein Kabel oder MIDI brauchst du nicht. In täglichen Lektionen wachsen zwölf Kompetenzen, vom ersten Ton bis zu Chopin.</p>
      {/* Nach dem Laden geht es ohne Einrichtung auf „Heute“ weiter, zu sehen ist hier also nur eine Absage */}
      <div class="row wrap"><button type="button" class="btn primary big" onClick={() => setP(1)}>Einrichten<Icon n="next" s={24} /></button><LoadState big say={setMsg} /></div>
      {msg && <p role="status">{msg}</p>}
      <p class="small">Streich über die Saiten, wenn du sie hören willst.</p>
    </div><Bezug /></main>
  )
  return (
    <main class="onb">
      {p === 1 && <div class="setup">
        <div class="setup-in">
          <h1>Zwei kurze Fragen</h1>
          <div class="field"><span>Wie viel möchtest du an einem normalen Tag üben?</span><Seg label="Tagesziel" value={String(set.goalMinutes)} onChange={(v) => setSettings({ goalMinutes: +v })} options={[['15', '15 Min.'], ['30', '30 Min.'], ['50', '50 Min.']]} /></div>
          <div class="field"><span>Welche Tonnamen kennst du?</span><Seg label="Notennamen" value={set.names} onChange={(names: Settings['names']) => setSettings({ names })} options={[['de', 'C D E F G A H'], ['int', 'C D E F G A B']]} /></div>
        </div>
        <Foot><button type="button" class="btn primary big" onClick={() => setP(2)}>Weiter<Icon n="next" s={24} /></button></Foot>
      </div>}
      {p === 2 && <MicSetup onDone={() => setP(3)} onSkip={() => setP(3)} />}
      {p === 3 && <Placement onDone={done} />}
    </main>
  )
}
