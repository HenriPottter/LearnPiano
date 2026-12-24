import { useEffect, useLayoutEffect, useState } from 'preact/hooks'
import { skillDef } from './content/skills.ts'
import { onGame, checkBadges, ensureToday, levelTitle, type GameEvent } from './state/game.ts'
import { startClock, stopClock } from './state/timer.ts'
import { useStore } from './state/store.ts'
import { chime } from './audio/engine.ts'
import { go, back, onPlate, useRoute, type Route } from './ui/nav.ts'
import { Home } from './ui/home.tsx'
import { Library, PiecePage } from './ui/pages.tsx'
import { Saite } from './ui/saite.tsx'
import { SessionScreen } from './ui/session.tsx'
import { Converted, SkillPage, Skills, TestPage, TopicPage, TrainPage } from './ui/skills.tsx'
import { Tool, Training } from './ui/training.tsx'
import { ProgressPage } from './ui/progress.tsx'
import { SettingsPage } from './ui/settings.tsx'
import { MicSetup, Onboarding, Placement } from './ui/setup.tsx'

const NAV: [Route['name'], string][] = [['home', 'Heute'], ['skills', 'Kompetenzen'], ['library', 'Repertoire'], ['training', 'Training'], ['progress', 'Fortschritt'], ['settings', 'Einstellungen']]

export function App() {
  const onboarded = useStore((s) => s.onboarded)
  const theme = useStore((s) => s.settings.theme)
  const r = useRoute()
  const converted = useStore((s) => s.converted)
  const practice = ['session', 'train', 'test', 'piece', 'tool'].includes(r.name) || (r.name === 'topic' && !!r.depth)
  useEffect(() => { ensureToday(); checkBadges() }, [])
  useEffect(() => { if (practice) startClock(); else stopClock(); scrollTo(0, 0) }, [practice, r])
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
        {r.name === 'session' && <SessionScreen />}
        {r.name === 'mic' && <MicSetup onDone={() => back({ name: 'settings' })} onSkip={() => back({ name: 'settings' })} />}
        {r.name === 'placement' && <Placement onDone={() => back({ name: 'home' })} />}
      </main>
      <Toasts />
    </div>
  )
}

/** Überschrift und Unterzeile einer Meldung */
function wording(e: GameEvent): [string, string] {
  switch (e.kind) {
    case 'badge': return [`Erfolg: ${e.badge.name}`, e.badge.text]
    case 'level': return [`Level ${e.level} erreicht`, levelTitle(e.level)]
    case 'quest': return ['Tagesaufgabe erledigt', `${e.text}, +${e.xp} Punkte`]
    case 'gain': return [`${skillDef(e.skill).name} ${Math.floor(e.from)} → ${Math.floor(e.to)} %`, e.to >= 100 ? 'Kreis voll, der Test ist bereit' : 'Freies Üben zählt mit']
  }
}
function Toasts() {
  const [list, setList] = useState<{ id: number; e: GameEvent }[]>([])
  useEffect(() => {
    let n = 0
    return onGame((e) => {
      const id = ++n
      setList((l) => [...l, { id, e }].slice(-3))
      if (e.kind === 'badge' || e.kind === 'level') chime('win')
      setTimeout(() => setList((l) => l.filter((x) => x.id !== id)), 4500)
    })
  }, [])
  return (
    <div class="toasts" role="status">
      {list.map(({ id, e }) => {
        const [title, sub] = wording(e)
        return <div class="toast" key={id}><b>{title}</b><small>{sub}</small><Saite w={2} style={e.kind === 'gain' ? { width: `${Math.max(3, e.to)}%` } : undefined} /></div>
      })}
    </div>
  )
}
