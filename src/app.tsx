import { useEffect, useLayoutEffect, useState } from 'preact/hooks'
import { piecesOn } from './content/index.ts'
import { skillDef, skillsOf, topicsFor } from './content/skills.ts'
import { onGame, checkBadges, ensureToday, levelTitle, type GameEvent } from './state/game.ts'
import { startClock, stopClock } from './state/timer.ts'
import { useHorn, useStore, type Instrument } from './state/store.ts'
import { chime } from './audio/engine.ts'
import { micInfo, onMicState } from './audio/mic.ts'
import { micSpeaks } from './audio/device.ts'
import { go, back, onPlate, useRoute, type Route } from './ui/nav.ts'
import { Home } from './ui/home.tsx'
import { Library, PiecePage } from './ui/pages.tsx'
import { Saite } from './ui/saite.tsx'
import { SessionScreen } from './ui/session.tsx'
import { Converted, SkillPage, Skills, TestPage, TopicPage, TrainPage } from './ui/skills.tsx'
import { hasTool, Tool, Training } from './ui/training.tsx'
import { TrumpetSession } from './ui/trumpet.tsx'
import { ProgressPage } from './ui/progress.tsx'
import { SettingsPage } from './ui/settings.tsx'
import { MicSetup, Onboarding, Placement } from './ui/setup.tsx'

const NAV: [Route['name'], string][] = [['home', 'Heute'], ['skills', 'Kompetenzen'], ['library', 'Repertoire'], ['training', 'Training'], ['progress', 'Fortschritt'], ['settings', 'Einstellungen']]

/** Nach einem Wechsel des Instruments führt „Zurück“ womöglich zu etwas, das es hier nicht gibt. Dann geht es zur Übersicht darüber. */
function here(r: Route, on: Instrument): Route {
  switch (r.name) {
    case 'skill': case 'train': case 'test': return skillsOf(on).some((id) => id === r.id) ? r : { name: 'skills' }
    case 'topic': return topicsFor(on).some((t) => t.id === r.id) ? r : { name: 'skills' }
    case 'piece': return piecesOn(on).has(r.id) ? r : { name: 'library' }
    case 'tool': return hasTool(r.id, on) ? r : { name: 'training' }
    // Eine Einstufung gibt es nur am Klavier
    case 'placement': return on === 'piano' ? r : { name: 'home' }
    default: return r
  }
}

export function App() {
  const onboarded = useStore((s) => s.onboarded)
  const theme = useStore((s) => s.settings.theme)
  const route = useRoute()
  const converted = useStore((s) => s.converted)
  const horn = useHorn()
  const r = here(route, horn ? 'trumpet' : 'piano')
  const practice = ['session', 'train', 'test', 'piece', 'tool'].includes(r.name) || (r.name === 'topic' && !!r.depth)
  useEffect(() => { ensureToday(); checkBadges() }, [])
  useEffect(() => { if (practice) startClock(); else stopClock(); scrollTo(0, 0) }, [practice, route])
  const focus = practice || r.name === 'mic' || r.name === 'placement'
  const plate = !onboarded || converted || !focus || onPlate()
  useLayoutEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'auto' && mq.matches)
      document.documentElement.dataset.theme = dark ? 'dark' : 'light'
      document.documentElement.dataset.ground = plate ? 'plate' : 'paper'
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? (plate ? '#201a09' : '#15120a') : plate ? '#e8ba45' : '#ffffff')
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme, plate])
  useLayoutEffect(() => { document.documentElement.classList.toggle('horn', horn) }, [horn])
  if (!onboarded) return <Onboarding />
  if (converted) return <main><Converted /></main>
  return (
    <div class={`shell${focus ? ' focus' : ''}`}>
      {!focus && <nav class="nav" aria-label="Hauptbereiche">{NAV.map(([n, t]) => <button type="button" aria-current={r.name === n || (n === 'skills' && (r.name === 'skill' || r.name === 'topic')) ? 'page' : undefined} onClick={() => go({ name: n } as Route)}>{t}</button>)}</nav>}
      <main>
        {r.name === 'home' && <Home />}
        {r.name === 'skills' && <Skills />}
        {r.name === 'skill' && <SkillPage key={r.id} id={r.id} />}
        {r.name === 'topic' && <TopicPage key={`${r.id}-${r.depth}`} id={r.id} depth={r.depth} />}
        {r.name === 'train' && <TrainPage key={r.id} id={r.id} />}
        {r.name === 'test' && <TestPage key={r.id} id={r.id} />}
        {r.name === 'library' && <Library />}
        {r.name === 'piece' && <PiecePage key={r.id} id={r.id} />}
        {r.name === 'training' && <Training />}
        {r.name === 'tool' && <Tool key={`${r.id}-${r.arg}`} id={r.id} arg={r.arg} />}
        {r.name === 'progress' && <ProgressPage />}
        {r.name === 'settings' && <SettingsPage />}
        {r.name === 'session' && (horn ? <TrumpetSession /> : <SessionScreen />)}
        {r.name === 'mic' && <MicSetup onDone={() => back({ name: 'settings' })} onSkip={() => back({ name: 'settings' })} />}
        {r.name === 'placement' && <Placement onDone={() => back({ name: 'home' })} />}
      </main>
      <Toasts />
    </div>
  )
}

type Notice = GameEvent | { kind: 'headset'; title: string }
/** Überschrift und Unterzeile einer Meldung */
function wording(e: Notice, horn: boolean): [string, string] {
  switch (e.kind) {
    case 'badge': return [`Erfolg: ${e.badge.name}`, e.badge.text]
    case 'level': return [`Level ${e.level} erreicht`, levelTitle(e.level)]
    case 'quest': return ['Tagesaufgabe erledigt', `${e.text}, +${e.xp} Punkte`]
    case 'headset': return [e.title, `Das Mikrofon darin unterdrückt ${horn ? 'die Trompete' : 'das Klavier'}. Tippe auf die Mikrofon-Anzeige, dort steht, was hilft.`]
    case 'gain': return [`${skillDef(e.skill).name} ${Math.floor(e.from)} → ${Math.floor(e.to)} %`, e.to >= 100 ? 'Kreis voll, der Test ist bereit' : 'Freies Üben zählt mit']
  }
}
function Toasts() {
  const horn = useHorn()
  const [list, setList] = useState<{ id: number; e: Notice }[]>([])
  useEffect(() => {
    let n = 0
    const show = (e: Notice, ms = 4500) => {
      const id = ++n
      setList((l) => [...l, { id, e }].slice(-3))
      setTimeout(() => setList((l) => l.filter((x) => x.id !== id)), ms)
    }
    const offGame = onGame((e) => {
      show(e)
      if (e.kind === 'badge' || e.kind === 'level') chime('win')
    })
    // Einmal warnen, wenn ein Headset zuhört; danach erst wieder, wenn zwischendurch ein anderes Mikrofon dran war.
    // Wo die Erklärung schon zu sehen ist, braucht es keine Meldung.
    let warned = false
    const offMic = onMicState((st) => {
      if (st !== 'on') return
      const headset = micInfo()?.kind === 'headset'
      if (headset && !warned && !document.querySelector('.mic-source')) show({ kind: 'headset', title: micSpeaks(micInfo()) }, 9000)
      warned = headset
    })
    return () => { offGame(); offMic() }
  }, [])
  return (
    <div class="toasts" role="status">
      {list.map(({ id, e }) => {
        const [title, sub] = wording(e, horn)
        return <div class="toast" key={id}><b>{title}</b><small>{sub}</small><Saite w={2} style={e.kind === 'gain' ? { width: `${Math.max(3, e.to)}%` } : undefined} /></div>
      })}
    </div>
  )
}
