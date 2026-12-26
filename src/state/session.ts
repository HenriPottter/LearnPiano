import { defOf, LIBRARY, type Step } from '../content/index.ts'
import { skillDef, SKILL_IDS, topicSteps, TOPICS, type SkillId, type Topic } from '../content/skills.ts'
import { paceOf, planTasks, taskSteps } from '../content/tasks.ts'
import { addPoints, canTrain, gainOf, gradeOf, isOpen, nextTopic, toFinish, topicDone, toRefresh, working } from './skills.ts'
import { dayKey, emptyPart, store, type AppState, type Heard, type Mode, type SessionRecord } from './store.ts'

/** Ein Abschnitt der Lektion. Muss sich als JSON speichern lassen. */
export type Block = { id: string; title: string; minutes: number; skill: SkillId } & (
  | { type: 'topic'; topic: string; depths: number[]; catchUp?: boolean }
  | { type: 'train'; level: number; seed: number; tasks: string[]; warm?: boolean }
  | { type: 'piece'; piece: string; review: boolean; /** Stück mit beiden Händen: zählt zum Teil auch dort */ also?: SkillId }
)

export const MODES: Record<Mode, { name: string; minutes: number; depth: 1 | 2 | 3; text: string }> = {
  express: { name: 'Express', minutes: 15, depth: 1, text: 'Aufwärmen, ein Thema im Kern, ein Stück' },
  standard: { name: 'Standard', minutes: 30, depth: 2, text: 'Ein ganzes Thema, Übungen und Repertoire' },
  deep: { name: 'In-Depth', minutes: 50, depth: 3, text: 'Ein Thema mit Vertiefung und mehrere Kompetenzen' },
}

/** So viele Express-Lektionen hintereinander lösen den Hinweis aus */
export const EXPRESS_LIMIT = 3
export function expressRun(sessions: SessionRecord[]): number {
  let n = 0
  for (let i = sessions.length - 1; i >= 0 && sessions[i].mode === 'express'; i--) n++
  return n
}

/** Themen, die bisher nur im Express-Umfang bearbeitet wurden */
export const openDepth = (s: AppState) => TOPICS.filter((t) => { const r = s.topics[t.id]; return r?.depth === 1 && !r.repeat && !r.known })

export const blockSteps = (b: Block): Step[] => (b.type === 'topic' ? topicSteps(b.topic, b.depths) : b.type === 'train' ? taskSteps(b.tasks, b.seed, paceOf(b.level)) : [])

export function pickPiece(s: AppState, avoid: string[] = [], today = dayKey()): { id: string; review: boolean } {
  const grade = gradeOf(s, 'repertoire')
  const due = Object.entries(s.pieces)
    .filter(([id, p]) => p.due <= today && !avoid.includes(id) && LIBRARY.some((l) => l.id === id))
    .sort((a, b) => a[1].due.localeCompare(b[1].due))
  if (due.length) return { id: due[0][0], review: true }
  const fit = LIBRARY.filter((l) => l.level <= grade && !avoid.includes(l.id))
  const fresh = fit.filter((l) => (s.pieces[l.id]?.stars ?? 0) < 3).sort((a, b) => b.level - a.level || (s.pieces[a.id]?.last ?? 0) - (s.pieces[b.id]?.last ?? 0))
  if (fresh.length) return { id: fresh[0].id, review: !!s.pieces[fresh[0].id] }
  const old = fit.sort((a, b) => (s.pieces[a.id]?.last ?? 0) - (s.pieces[b.id]?.last ?? 0))
  return { id: (old[0] ?? LIBRARY[0]).id, review: true }
}

/** Ein einzelner Übungsabschnitt, auch außerhalb der Lektion */
export function trainBlock(s: AppState, skill: SkillId, seed: number, minutes: number, seen = (id: string) => topicDone(s, id)): Block | null {
  const level = working(s, skill)
  const tasks = planTasks(skill, level, seed, minutes, seen, s.skills[skill].weak)
  return tasks.length ? { id: `train-${skill}`, type: 'train', skill, level, seed, tasks, minutes, title: skillDef(skill).name } : null
}

/**
 * Lektion zusammenstellen: Aufwärmen, Hauptteil, Nebenkompetenzen, Repertoire.
 * Hauptteil ist erst ein vorgemerktes Thema, dann der Schwerpunkt, dann das nächste neue Thema.
 * Gibt es gerade kein neues Thema, übt die Lektion die Kompetenz, die es am nötigsten hat.
 */
export function buildSession(s: AppState, mode: Mode, seed = s.sessions.length, today = dayKey(), now = Date.now()): Block[] {
  const { depth } = MODES[mode]
  const out: Block[] = []
  const planned = new Set<string>()
  const used = new Set<SkillId>()
  const pieces: string[] = []
  const seen = (id: string) => planned.has(id) || topicDone(s, id)
  const add = (b: Block) => { used.add(b.skill); out.push({ ...b, id: `${out.length}-${b.id}` }) }

  const piece = (minutes: number) => {
    const p = pickPiece(s, pieces, today)
    pieces.push(p.id)
    const both = defOf(p.id).lh && isOpen(s, 'haende') && canTrain(s, 'haende')
    add({ id: `piece-${p.id}`, type: 'piece', skill: 'repertoire', piece: p.id, review: p.review, minutes, title: p.review ? 'Wiederholung' : 'Repertoire', ...(both ? { also: 'haende' as const } : {}) })
  }
  const topic = (t: Topic, minutes: number, depths: number[], catchUp = false) => {
    planned.add(t.id)
    for (const x of topicSteps(t.id, depths)) if (x.t === 'play' && typeof x.piece === 'string') pieces.push(x.piece)
    add({ id: `topic-${t.id}`, type: 'topic', skill: t.skill, topic: t.id, depths, minutes, title: t.title, ...(catchUp ? { catchUp: true } : {}) })
  }
  const train = (id: SkillId, minutes: number) => {
    if (id === 'repertoire') { piece(minutes); return true }
    const b = trainBlock(s, id, seed, minutes, seen)
    if (b) add(b)
    return !!b
  }
  /** Nebenkompetenz: die dringendste, die heute noch nicht dran war */
  const side = (minutes: number) => {
    const free = (id: SkillId) => !used.has(id) && id !== 'repertoire'
    if (toRefresh(s, now).filter(free).some((id) => train(id, minutes))) return
    // Ganz am Anfang ist noch nichts da, was sich üben ließe: dann ein zweites neues Thema
    const next = nextTopic(s, undefined, seen)
    if (next && minutes >= 5) { topic(next, minutes, [1]); return }
    const rest = SKILL_IDS.filter((id) => id !== 'repertoire' && id !== 'technik' && (canTrain(s, id) || used.has(id))).sort((a, b) => +used.has(a) - +used.has(b) || s.skills[a].last - s.skills[b].last)
    if (!rest.some((id) => train(id, minutes))) piece(minutes)
  }

  const focus = s.focus && isOpen(s, s.focus) && s.skills[s.focus].points < 100 ? s.focus : undefined
  const main = TOPICS.find((t) => s.topics[t.id]?.repeat) ?? nextTopic(s, focus)

  // Aufwärmen: Fingerübungen, später im Wechsel mit Tonleitern. In der allerersten Lektion entfällt es.
  const warmMin = { express: 3, standard: 4, deep: 6 }[mode]
  const warm = (['technik', 'tonleitern'] as const).filter((id) => canTrain(s, id) && id !== main?.skill && (id !== focus || !!main))
  const wid = warm.length > 1 ? warm[seed % 2] : warm[0] ?? (canTrain(s, 'technik') ? 'technik' : undefined)
  const w = wid && trainBlock(s, wid, seed + 50, warmMin - 0.5)
  if (w && w.type === 'train') add({ ...w, id: 'warm', minutes: warmMin, title: 'Aufwärmen', warm: true })
  const spare = out.length ? 0 : warmMin

  const open = mode === 'express' ? undefined : openDepth(s).find((t) => t.id !== main?.id)
  if (main) {
    topic(main, { express: 8, standard: 13, deep: 19 }[mode] + (mode === 'express' ? spare : 0), [1, 2, 3].filter((d) => d <= depth))
    // Stücke brauchen Zeit: erst jede Hand einzeln, dann zusammen
    if (mode === 'express') piece(4)
    else {
      if (mode === 'deep') side(6)
      if (open) topic(open, 6, [2], true)
      else side(mode === 'deep' ? 6 : 5 + spare)
      piece(mode === 'deep' ? 9 : open ? 7 : 8)
      if (mode === 'deep') side(4 + spare)
    }
  } else {
    const first = focus ?? toFinish(s).find((id) => id !== 'repertoire' && !used.has(id))
    const minutes = { express: 8, standard: 8, deep: 10 }[mode]
    if (!first || !train(first, minutes)) side(minutes)
    if (mode !== 'express') {
      if (open) topic(open, 6, [2], true)
      else side(mode === 'deep' ? 8 : 6)
      if (mode === 'deep') side(6)
      side(mode === 'deep' ? 6 : 5)
    }
    piece({ express: 4, standard: 7, deep: 9 }[mode])
    if (mode === 'deep') side(5)
  }
  return out
}

// ------------------------------------------------------------ Laufende Lektion
/** Nur der Lektionsbildschirm sammelt; freies Üben während einer Pause zählt für sich */
let collecting = false
export const collect = (on: boolean) => { collecting = on; buffer = [] }
export const isCollecting = () => collecting
let buffer: Heard[] = []
/** Gespielten Ton für den Abschluss vormerken */
export function hear(midi: number, hand: Heard[1]) { if (collecting) buffer.push([midi, hand]) }

const KEEP = 24
/** Gleichmäßig ausdünnen, damit Anfang und Ende vertreten bleiben */
const thin = (a: Heard[]) => (a.length <= KEEP ? a : Array.from({ length: KEEP }, (_, i) => a[Math.floor((i * a.length) / KEEP)]))

/** Schritt fertig: Ergebnis und gespielte Töne im laufenden Abschnitt ablegen */
export function noteStep(score: number | null, skipped = false) {
  if (!collecting) return
  const fresh = buffer
  buffer = []
  store.set((s) => {
    const r = s.running
    const b = r?.blocks[r.index]
    if (!r || !b) return s
    const p = r.part
    const part = skipped ? { ...p, skipped: p.skipped + 1 } : { ...p, done: p.done + 1, ...(score === null ? {} : { sum: p.sum + Math.max(0, Math.min(100, score)), n: p.n + 1 }) }
    return { ...s, running: { ...r, part, heard: { ...r.heard, [b.skill]: thin([...(r.heard[b.skill] ?? []), ...fresh]) } } }
  })
}

/** Laufenden Abschnitt abrechnen und zum nächsten gehen */
export function closeBlock(s: AppState, completed = true): AppState {
  const r = s.running
  const b = r?.blocks[r.index]
  if (!r || !b) return s
  const gain = { ...r.gain }
  const also = b.type === 'piece' ? b.also : undefined
  for (const [skill, share] of (also ? [[b.skill, 0.65], [also, 0.35]] : [[b.skill, 1]]) as [SkillId, number][]) {
    gain[skill] = (gain[skill] ?? 0) + share * gainOf(working(s, skill), b.minutes, r.seconds - r.mark, r.part, completed)
  }
  return { ...s, running: { ...r, index: r.index + 1, step: 0, mark: r.seconds, part: emptyPart(), gain } }
}

/** Zuwachs einer Kompetenz am Ende der Lektion */
export interface Gained { skill: SkillId; level: number; from: number; to: number; heard: Heard[] }
/** Neue Lektion anfangen */
export const beginSession = (s: AppState, mode: Mode, now = Date.now()): AppState =>
  ({ ...s, running: { mode, startedAt: now, seconds: 0, xpStart: s.xp, index: 0, step: 0, blocks: buildSession(s, mode, s.sessions.length, dayKey(new Date(now)), now), mark: 0, part: emptyPart(), gain: {}, heard: {} } })

/** Punkte der Lektion gutschreiben. Die Reihenfolge folgt dem Ablauf der Lektion. */
export function creditSession(s: AppState, completed: boolean, now = Date.now()): { state: AppState; gained: Gained[] } {
  if (!s.running) return { state: s, gained: [] }
  const closed = closeBlock(s, completed)
  const r = closed.running!
  let state = closed
  const gained: Gained[] = []
  for (const skill of new Set(r.blocks.flatMap((b) => (b.type === 'piece' && b.also ? [b.skill, b.also] : [b.skill])))) {
    const g = r.gain[skill] ?? 0
    if (g < 0.5) continue
    const from = s.skills[skill].points
    state = addPoints(state, skill, g, now)
    gained.push({ skill, level: s.skills[skill].level, from, to: state.skills[skill].points, heard: r.heard[skill] ?? [] })
  }
  return { state: { ...state, running: null }, gained }
}
