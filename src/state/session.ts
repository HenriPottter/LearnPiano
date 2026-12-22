import { LESSONS, LIBRARY, UNITS, lessonById, stepsFor, type Step } from '../content/index.ts'
import { JAMS } from '../content/training.ts'
import { dayKey, type AppState, type Mode, type SessionRecord } from './store.ts'

/** Ein Abschnitt der Übungseinheit. Muss sich als JSON speichern lassen. */
export type Block = { id: string; title: string; minutes: number } & (
  | { type: 'warmup'; unit: number; seed: number; n: number }
  | { type: 'lesson'; lesson: string; depths: number[]; catchUp?: boolean }
  | { type: 'notes' | 'rhythm' | 'ear' | 'chords'; unit: number; seed: number }
  | { type: 'piece'; piece: string; review: boolean }
  | { type: 'sight'; unit: number; seed: number }
  | { type: 'jam'; jam: string }
)

export const MODES: Record<Mode, { name: string; minutes: number; depth: 1 | 2 | 3; text: string }> = {
  express: { name: 'Express', minutes: 15, depth: 1, text: 'Aufwärmen, Kern der Lektion, kurze Wiederholung' },
  standard: { name: 'Standard', minutes: 30, depth: 2, text: 'Ganze Lektion, Training und Repertoire' },
  deep: { name: 'In-Depth', minutes: 50, depth: 3, text: 'Mit Vertiefung, Gehör, Blattspiel und Improvisation' },
}

/** So viele Express-Einheiten hintereinander lösen den Hinweis aus */
export const EXPRESS_LIMIT = 3
export function expressRun(sessions: SessionRecord[]): number {
  let n = 0
  for (let i = sessions.length - 1; i >= 0 && sessions[i].mode === 'express'; i--) n++
  return n
}

export const isPassed = (s: AppState, id: string) => {
  const l = LESSONS.find((x) => x.id === id)!
  return !!s.lessons[id] || s.skipped.includes(l.unit.id)
}
export function nextLesson(s: AppState) {
  return LESSONS.find((l) => s.lessons[l.id]?.repeat) ?? LESSONS.find((l) => !isPassed(s, l.id))
}
/** Kapitel 1–10, in dem der Nutzer gerade steht */
export function currentUnit(s: AppState): number {
  const n = LESSONS.find((l) => !isPassed(s, l.id))
  return n ? UNITS.indexOf(n.unit) + 1 : UNITS.length
}
/** Lektionen, die bisher nur im Express-Umfang bearbeitet wurden */
export const openDepth = (s: AppState) => LESSONS.filter((l) => s.lessons[l.id]?.depth === 1 && !s.lessons[l.id].repeat)

export const lessonSteps = (lesson: string, depths: number[]): Step[] => {
  const l = lessonById(lesson)
  return l ? stepsFor(l, 3).filter((x) => depths.includes(x.depth ?? 1)) : []
}

export function pickPiece(s: AppState, avoid: string[] = [], today = dayKey()): { id: string; review: boolean } {
  const unit = currentUnit(s)
  const due = Object.entries(s.pieces)
    .filter(([id, p]) => p.due <= today && !avoid.includes(id) && LIBRARY.some((l) => l.id === id))
    .sort((a, b) => a[1].due.localeCompare(b[1].due))
  if (due.length) return { id: due[0][0], review: true }
  const fit = LIBRARY.filter((l) => l.level <= unit && !avoid.includes(l.id))
  const fresh = fit.filter((l) => (s.pieces[l.id]?.stars ?? 0) < 3).sort((a, b) => b.level - a.level || (s.pieces[a.id]?.last ?? 0) - (s.pieces[b.id]?.last ?? 0))
  if (fresh.length) return { id: fresh[0].id, review: !!s.pieces[fresh[0].id] }
  const old = fit.sort((a, b) => (s.pieces[a.id]?.last ?? 0) - (s.pieces[b.id]?.last ?? 0))
  return { id: (old[0] ?? LIBRARY[0]).id, review: true }
}

export function buildSession(s: AppState, mode: Mode, seed = s.sessions.length, today = dayKey()): Block[] {
  const unit = currentUnit(s)
  const lesson = nextLesson(s)
  const { depth } = MODES[mode]
  const depths = [1, 2, 3].filter((d) => d <= depth)
  const out: Block[] = []
  const used: string[] = lesson ? stepsFor(lesson, depth).flatMap((x) => (x.t === 'play' && typeof x.piece === 'string' ? [x.piece] : [])) : []
  const first = unit === 1 && !Object.keys(s.lessons).length
  const piece = (minutes: number) => {
    const p = pickPiece(s, used, today)
    used.push(p.id)
    out.push({ id: `piece-${p.id}`, type: 'piece', piece: p.id, review: p.review, minutes, title: p.review ? 'Wiederholung' : 'Repertoire' })
  }
  const train = (type: 'notes' | 'rhythm' | 'ear' | 'chords', minutes: number) =>
    out.push({ id: type, type, unit, seed, minutes, title: { notes: 'Noten lesen', rhythm: 'Rhythmus', ear: 'Gehörbildung', chords: 'Akkorde greifen' }[type] })

  // In der allerersten Einheit kommt vor der Haltung kein Aufwärmen
  if (!first) out.push({ id: 'warmup', type: 'warmup', unit, seed, n: depth, minutes: mode === 'express' ? 3 : mode === 'standard' ? 4 : 6, title: 'Aufwärmen' })
  if (lesson) out.push({ id: `lesson-${lesson.id}`, type: 'lesson', lesson: lesson.id, depths, minutes: mode === 'express' ? 9 : mode === 'standard' ? 14 : 20, title: lesson.title })
  const open = mode === 'express' ? undefined : openDepth(s).find((l) => l.id !== lesson?.id)
  const catchUp = (minutes: number) => out.push({ id: `catch-${open!.id}`, type: 'lesson', lesson: open!.id, depths: [2], catchUp: true, minutes, title: `Nachholen: ${open!.title}` })

  if (mode === 'express') {
    if (lesson) piece(3)
    else { train('notes', 4); piece(8) }
  } else if (mode === 'standard') {
    if (open) catchUp(6)
    else train((unit >= 4 ? ['notes', 'rhythm', 'chords', 'ear'] as const : ['notes', 'rhythm', 'ear'] as const)[seed % (unit >= 4 ? 4 : 3)], 4)
    piece(open ? 6 : 8)
    if (!lesson) { out.push({ id: 'sight', type: 'sight', unit, seed, minutes: 5, title: 'Blattspiel' }); piece(9) }
  } else {
    train('notes', 5)
    if (open) catchUp(6)
    else train(seed % 2 ? 'ear' : 'rhythm', 5)
    piece(10)
    if (!lesson) { train('chords', 5); piece(12) }
    const jams = JAMS.filter((j) => j.min <= unit).map((j) => j.id)
    if (seed % 2 && jams.length) out.push({ id: 'jam', type: 'jam', jam: jams[seed % jams.length], minutes: 4, title: 'Improvisieren' })
    else out.push({ id: 'sight', type: 'sight', unit, seed, minutes: 4, title: 'Blattspiel' })
  }
  return out
}
