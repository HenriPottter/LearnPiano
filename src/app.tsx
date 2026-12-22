import { useEffect, useLayoutEffect, useState } from 'preact/hooks'
import { onGame, checkBadges, ensureToday, levelTitle, type GameEvent } from './state/game.ts'
import { startClock, stopClock } from './state/timer.ts'
import { useStore } from './state/store.ts'
import { chime } from './audio/engine.ts'
import { Icon, Mus } from './ui/kit.tsx'
import { go, back, useRoute, type Route } from './ui/nav.ts'
import { Home } from './ui/home.tsx'
import { LessonPage, Library, Path, PiecePage } from './ui/pages.tsx'
import { SessionScreen } from './ui/session.tsx'
import { Tool, Training } from './ui/training.tsx'
import { ProgressPage } from './ui/progress.tsx'
import { SettingsPage } from './ui/settings.tsx'
import { MicSetup, Onboarding, Placement } from './ui/setup.tsx'

const NAV: [Route['name'], string][] = [['home', 'Heute'], ['path', 'Lehrgang'], ['library', 'Repertoire'], ['training', 'Training'], ['progress', 'Fortschritt'], ['settings', 'Einstellungen']]

export function App() {
  const onboarded = useStore((s) => s.onboarded)
  const theme = useStore((s) => s.settings.theme)
  const r = useRoute()
  const practice = ['session', 'lesson', 'piece', 'tool'].includes(r.name)
  useEffect(() => { ensureToday(); checkBadges() }, [])
  useEffect(() => { if (practice) startClock(); else stopClock(); scrollTo(0, 0) }, [practice, r])
  const focus = (r.name === 'lesson' && !!r.depth) || r.name === 'session' || r.name === 'piece' || r.name === 'tool' || r.name === 'mic' || r.name === 'placement'
  useLayoutEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'auto' && mq.matches)
      document.documentElement.dataset.theme = dark ? 'dark' : 'light'
      const plate = !onboarded || !focus
      document.documentElement.dataset.ground = plate ? 'plate' : 'paper'
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? (plate ? '#201a09' : '#15120a') : plate ? '#e8ba45' : '#ffffff')
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme, focus, onboarded])
  if (!onboarded) return <Onboarding />
  return (
    <div class={`shell${focus ? ' focus' : ''}`}>
      {!focus && <nav class="nav" aria-label="Hauptbereiche">{NAV.map(([n, t]) => <button type="button" aria-current={r.name === n || (n === 'path' && r.name === 'lesson') ? 'page' : undefined} onClick={() => go({ name: n } as Route)}>{t}</button>)}</nav>}
      <main>
        {r.name === 'home' && <Home />}
        {r.name === 'path' && <Path />}
        {r.name === 'lesson' && <LessonPage key={r.id} id={r.id} depth={r.depth} />}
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

function Toasts() {
  const [list, setList] = useState<{ id: number; e: GameEvent }[]>([])
  useEffect(() => {
    let n = 0
    return onGame((e) => {
      const id = ++n
      setList((l) => [...l, { id, e }].slice(-3))
      if (e.kind !== 'quest') chime('win')
      setTimeout(() => setList((l) => l.filter((x) => x.id !== id)), 4500)
    })
  }, [])
  return (
    <div class="toasts" role="status">
      {list.map(({ id, e }) => (
        <div class="toast" key={id}>
          <span class="medal">{e.kind === 'badge' ? <Mus>{e.badge.icon}</Mus> : e.kind === 'level' ? e.level : <Icon n="check" s={22} />}</span>
          <span><b>{e.kind === 'badge' ? `Abzeichen: ${e.badge.name}` : e.kind === 'level' ? `Level ${e.level} erreicht` : 'Tagesaufgabe erledigt'}</b><small>{e.kind === 'badge' ? e.badge.text : e.kind === 'level' ? levelTitle(e.level) : `${e.text}, +${e.xp} Punkte`}</small></span>
        </div>
      ))}
    </div>
  )
}
