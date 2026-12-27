import type { ComponentChildren } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import { loadSamples } from '../audio/engine.ts'
import { applyMicSettings } from '../audio/mic.ts'
import { TRIAL, trialSteps } from '../content/trumpet.ts'
import { midiName } from '../music/pitch.ts'
import { gripOf, withGrip } from '../music/trumpet.ts'
import { addXp, checkBadges, hold, progressQuest, type GameEvent } from '../state/game.ts'
import type { Instrument } from '../state/model.ts'
import { setTrumpet, store, useStore } from '../state/store.ts'
import { Foot, Icon, Seg } from './kit.tsx'
import { go, usePlate } from './nav.ts'
import { Saite } from './saite.tsx'
import { News } from './session.tsx'
import { Runner } from './steps.tsx'
import { Griff } from './valves.tsx'

function choose(instrument: Instrument) {
  store.set((s) => ({ ...s, instrument }))
  // Ein offenes Mikrofon hört ab jetzt auf das andere Instrument
  applyMicSettings()
  void loadSamples()
}
const InstrumentSeg = () => <Seg label="Instrument" value={useStore((s) => s.instrument)} onChange={choose} options={[['piano', 'Klavier'], ['trumpet', 'Trompete']]} />

/** Zeile über dem Titel von „Heute“: links der Umschalter, daneben, was ansteht */
export const Kick = ({ children }: { children?: ComponentChildren }) => <div class="kicker"><InstrumentSeg />{children && <p class="kick">{children}</p>}</div>

/** Kopf und Plan auf „Heute“, solange die Trompete gewählt ist */
export function TrumpetToday() {
  const t = useStore((s) => s.trumpet)
  const done = useStore((s) => !!s.topics[TRIAL.id])
  if (t.reads === null) return (
    <header class="home-head">
      <div>
        <Kick />
        <h1>Kannst du schon Noten lesen?</h1>
        <p>Dann lasse ich die Erklärungen dazu weg. Die Griffe lernst du so oder so.</p>
      </div>
      <div class="home-go">
        <button type="button" class="btn primary big" onClick={() => setTrumpet({ reads: true })}>Ja, im Violinschlüssel</button>
        <button type="button" class="btn big" onClick={() => setTrumpet({ reads: false })}>Nein, noch nicht</button>
      </div>
    </header>
  )
  const steps = trialSteps(t.reads)
  const at = t.running ? steps.findIndex((x) => x.no >= t.running!.step) : -1
  const start = () => { if (!t.running) setTrumpet({ running: { step: 0 } }); go({ name: 'session' }) }
  return (
    <>
      <header class="home-head">
        <div>
          <Kick>{at >= 0 ? `Angefangene Lektion, Schritt ${at + 1} von ${steps.length}` : done ? 'Schon geschafft' : 'Erste Lektion auf der Trompete'}</Kick>
          <h1>{TRIAL.title}</h1>
          <p>{done && at < 0 ? 'Weitere Lektionen für die Trompete folgen. Bis dahin kannst du diese wiederholen.' : TRIAL.goal}</p>
        </div>
        <div class="home-go"><button type="button" class="btn primary big" onClick={start}><Icon n={done && at < 0 ? 'redo' : 'play'} s={24} fill={!done || at >= 0} />{at >= 0 ? 'Weitermachen' : done ? 'Noch einmal' : 'Lektion starten'}</button></div>
      </header>
      <ol class="step-list">{steps.map(({ step }, i) => <li aria-current={i === at ? 'step' : undefined}><Saite w={i < at || (done && at < 0) ? 2 : 0} live={i === at} /><span>{step.title}</span></li>)}</ol>
    </>
  )
}

export function TrumpetLesson() {
  const t = useStore((s) => s.trumpet)
  const [steps] = useState(() => trialSteps(t.reads))
  const [news, setNews] = useState<GameEvent[] | null>(null)
  const home = () => go({ name: 'home' }, true)
  // Nach einem Neuladen auf der Schlussseite gibt es nichts mehr fortzusetzen
  useEffect(() => { if (!t.running) home() }, [])
  const finish = () => {
    const first = !store.get().topics[TRIAL.id]
    store.set((s) => ({ ...s, topics: { ...s.topics, [TRIAL.id]: { done: Date.now(), depth: 1, stars: 3 } }, trumpet: { ...s.trumpet, running: null } }))
    setNews(hold(() => { addXp(first ? 30 : 10); progressQuest('lesson'); checkBadges() }))
    scrollTo(0, 0)
  }
  if (news) return <Learned news={news} onDone={home} />
  return <Runner steps={steps.map((x) => x.step)} start={Math.max(0, steps.findIndex((x) => x.no >= (t.running?.step ?? 0)))} name="Lektion" onExit={home} onEnd={finish}
    onStep={(n) => { if (n < steps.length) setTrumpet({ running: { step: steps[n].no } }) }} />
}

/** Schlussseite: die gelernten Griffe */
function Learned({ news, onDone }: { news: GameEvent[]; onDone: () => void }) {
  usePlate()
  const sys = useStore((s) => s.settings.names)
  return (
    <div class="finished big" role="status">
      <h1>Erste Lektion geschafft</h1>
      <Saite w={2} live style={{ width: '100%' }} />
      <p>Diese drei Griffe kennst du jetzt:</p>
      <ul class="starts">{[60, 62, 64].map((n) => <li><Griff grip={gripOf(n)!} /><span><b>{midiName(n, sys)}</b><small>{withGrip(gripOf(n)!)}</small></span></li>)}</ul>
      <News list={news} />
      <p class="muted">Weitere Lektionen für die Trompete folgen. Bis dahin kannst du diese wiederholen.</p>
      <Foot><button type="button" class="btn primary big" onClick={onDone}>Fertig</button></Foot>
    </div>
  )
}

/** Bereiche, die es bisher nur für das Klavier gibt */
export const OnlyPiano = () => (
  <div class="page">
    <header class="page-head"><div><h1>Das gibt es für die Trompete noch nicht</h1><p>Bisher hat sie nur ihre erste Lektion auf „Heute“. Dieser Bereich kommt in einer der nächsten Versionen dazu.</p></div></header>
    <div class="row wrap"><button type="button" class="btn primary" onClick={() => go({ name: 'home' })}>Zu „Heute“</button><button type="button" class="btn" onClick={() => choose('piano')}>Zum Klavier wechseln</button></div>
  </div>
)
