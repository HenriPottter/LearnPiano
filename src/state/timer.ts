import { addPractice, checkBadges, progressQuest } from './game.ts'
import { isCollecting } from './session.ts'
import { runOf, store, withRun } from './store.ts'

/** Übungszeit läuft nur, solange tatsächlich etwas passiert */
const IDLE = 100_000
let last = Date.now()
export const touch = () => { last = Date.now() }
if (typeof document !== 'undefined') document.addEventListener('pointerdown', touch, { capture: true, passive: true })

let carry = 0
let timer = 0
export function startClock() {
  touch()
  if (timer) return
  timer = window.setInterval(() => {
    if (document.visibilityState !== 'visible' || Date.now() - last > IDLE) return
    addPractice(5)
    // Freies Üben neben einer angefangenen Lektion zählt für sich
    store.set((s) => { const r = runOf(s); return r && isCollecting() ? withRun(s, { ...r, seconds: r.seconds + 5 }) : s })
    if ((carry += 5) >= 60) { carry = 0; progressQuest('minutes'); checkBadges() }
  }, 5000)
}
export function stopClock() {
  clearInterval(timer)
  timer = 0
}
