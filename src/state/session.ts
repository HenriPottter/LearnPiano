import { defOf, libraryOn, type Step } from '../content/index.ts'
import { REPERTOIRE_OF, skillDef, SKILL_IDS, topicById, topicsFor, topicSteps, type SkillId, type Topic } from '../content/skills.ts'
import { paceOf, planTasks, taskSteps, warmUp } from '../content/tasks.ts'
import { BLOW_MAX, blows, lips, totalMinutes, withRests } from '../content/trumpet.ts'
import { addPoints, canTrain, gainOf, gradeOf, isEnd, isOpen, nextTopic, toFinish, topicDone, toRefresh, working } from './skills.ts'
import { dayKey, emptyPart, focusOf, piecesOf, runOf, sessionsOf, store, withRun, type AppState, type Heard, type Instrument, type Mode, type SessionRecord } from './store.ts'

/** Ein Abschnitt der Lektion. Muss sich als JSON speichern lassen. */
export type Block = { id: string; title: string; minutes: number; skill: SkillId } & (
  | { type: 'topic'; topic: string; depths: number[]; catchUp?: boolean; /** An der Trompete ohne die Lesehilfen. Steht hier, damit eine angefangene Lektion ihre Schritte behält. */ reads?: true }
  | { type: 'train'; level: number; seed: number; tasks: string[]; warm?: boolean }
  | { type: 'piece'; piece: string; review: boolean; /** Stück mit beiden Händen: zählt zum Teil auch dort */ also?: SkillId }
)

export const MODES: Record<Mode, { name: string; minutes: number; depth: 1 | 2 | 3; text: string }> = {
  express: { name: 'Express', minutes: 15, depth: 1, text: 'Aufwärmen, ein Thema im Kern, ein Stück' },
  standard: { name: 'Standard', minutes: 30, depth: 2, text: 'Ein ganzes Thema, Übungen und Repertoire' },
  deep: { name: 'In-Depth', minutes: 50, depth: 3, text: 'Ein Thema mit Vertiefung und mehrere Kompetenzen' },
}

/** Dasselbe an der Trompete, wo Blasen und Ausruhen sich abwechseln */
export const HORN_TEXT: Record<Mode, string> = {
  express: 'Aufwärmen und ein Thema',
  standard: 'Ein ganzes Thema, Übungen und Repertoire',
  deep: 'Dazu Vertiefung und Wiederholung',
}

/** So viele Express-Lektionen hintereinander lösen den Hinweis aus */
export const EXPRESS_LIMIT = 3
export function expressRun(sessions: SessionRecord[]): number {
  let n = 0
  for (let i = sessions.length - 1; i >= 0 && sessions[i].mode === 'express'; i--) n++
  return n
}

/** Themen, die bisher nur im Express-Umfang bearbeitet wurden */
export const openDepth = (s: AppState) => topicsFor(s.instrument).filter((t) => { const r = s.topics[t.id]; return r?.depth === 1 && !r.repeat && !r.known })

export function blockSteps(b: Block, on: Instrument = 'piano'): Step[] {
  if (b.type === 'topic') return topicSteps(b.topic, b.depths, on, b.reads)
  const steps = b.type === 'train' ? taskSteps(b.tasks, b.seed, paceOf(b.level)) : []
  return on === 'trumpet' ? withRests(steps) : steps
}

export function pickPiece(s: AppState, avoid: string[] = [], today = dayKey()): { id: string; review: boolean } {
  const all = libraryOn(s.instrument), pieces = piecesOf(s)
  const grade = gradeOf(s, REPERTOIRE_OF[s.instrument])
  const due = Object.entries(pieces)
    .filter(([id, p]) => p.due <= today && !avoid.includes(id) && all.some((l) => l.id === id))
    .sort((a, b) => a[1].due.localeCompare(b[1].due))
  if (due.length) return { id: due[0][0], review: true }
  const fit = all.filter((l) => l.level <= grade && !avoid.includes(l.id))
  const fresh = fit.filter((l) => (pieces[l.id]?.stars ?? 0) < 3).sort((a, b) => b.level - a.level || (pieces[a.id]?.last ?? 0) - (pieces[b.id]?.last ?? 0))
  if (fresh.length) return { id: fresh[0].id, review: !!pieces[fresh[0].id] }
  const old = fit.sort((a, b) => (pieces[a.id]?.last ?? 0) - (pieces[b.id]?.last ?? 0))
  return { id: (old[0] ?? all[0]).id, review: true }
}

/** Ein einzelner Übungsabschnitt, auch außerhalb der Lektion */
export function trainBlock(s: AppState, skill: SkillId, seed: number, minutes: number, seen = (id: string) => topicDone(s, id), lips?: boolean): Block | null {
  const level = working(s, skill)
  const tasks = planTasks(skill, level, seed, minutes, seen, s.skills[skill].weak, lips)
  return tasks.length ? { id: `train-${skill}`, type: 'train', skill, level, seed, tasks, minutes, title: skillDef(skill).name } : null
}

/**
 * Lektion zusammenstellen: Aufwärmen, Hauptteil, Nebenkompetenzen, Repertoire.
 * Hauptteil ist erst ein vorgemerktes Thema, dann der Schwerpunkt, dann das nächste neue Thema.
 * Gibt es gerade kein neues Thema, übt die Lektion die Kompetenz, die es am nötigsten hat.
 */
export function buildSession(s: AppState, mode: Mode, seed = sessionsOf(s).length, today = dayKey(), now = Date.now()): Block[] {
  if (s.instrument === 'trumpet') return buildHorn(s, mode, seed, today, now)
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
  const main = topicsFor('piano').find((t) => s.topics[t.id]?.repeat) ?? nextTopic(s, focus)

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

/** So viele neue Themen mit Blasen verträgt eine Lektion */
const FRESH: Record<Mode, number> = { express: 1, standard: 2, deep: 3 }
/** Kompetenzen mit Übungen, bei denen die Lippen ausruhen, und mit solchen, bei denen sie arbeiten. Griffe gehen beides. */
const LIPFREE: SkillId[] = ['rhythmus', 'gehoer', 't-griffe']
const BLOWN: SkillId[] = ['t-ton', 't-griffe', 't-zunge', 't-repertoire']
/**
 * Lektion für die Trompete: Aufwärmen, Hauptthema, danach im Wechsel Blasen und etwas ohne Blasen,
 * bis die Zeit um ist. Der nächste Abschnitt richtet sich danach, ob die Lippen gerade gearbeitet haben.
 * Sobald es die ersten Melodien gab, kommt ein Stück dazu, wenn die Zeit dafür reicht.
 */
function buildHorn(s: AppState, mode: Mode, seed: number, today: string, now: number): Block[] {
  const { depth, minutes: total } = MODES[mode]
  const out: Block[] = []
  const planned = new Set<string>()
  const seen = (id: string) => planned.has(id) || topicDone(s, id)
  let tired = 0
  const left = () => total - out.reduce((a, b) => a + b.minutes, 0)
  const add = (b: Block) => {
    // Ein Rest von zwei Minuten reicht für keinen eigenen Abschnitt mehr
    const minutes = left() - b.minutes < 3 ? left() : b.minutes
    out.push({ ...b, id: `${out.length}-${b.id}`, minutes })
    tired = b.type === 'piece' ? tired + minutes : lips(blockSteps(b, 'trumpet'), tired).now
  }
  let fresh = 0
  const reads = s.trumpet.reads === true
  const stepsOf = (t: Topic, depths: number[]) => topicSteps(t.id, depths, 'trumpet', reads)
  const topic = (t: Topic, depths: number[], catchUp = false) => {
    planned.add(t.id)
    const steps = stepsOf(t, depths)
    for (const x of steps) if (x.t === 'play' && !x.bars) pieces.push(defOf(x.piece).id)
    if (!catchUp && steps.some(blows)) fresh++
    add({ id: `topic-${t.id}`, type: 'topic', skill: t.skill, topic: t.id, depths, minutes: Math.max(3, Math.round(totalMinutes(steps))), title: t.title, ...(catchUp ? { catchUp: true } : {}), ...(reads ? { reads } : {}) })
  }
  const upTo = (d: number) => [1, 2, 3].filter((x) => x <= d)
  /** Stücke dieser Lektion, auch die aus ihren Themen */
  const pieces: string[] = []
  // Stücke gibt es auch, wenn die nächste Stufe noch gesperrt ist. In der kurzen Lektion ist aber nur für einmal Blasen
  // Platz: Dann wechseln sie mit den Übungen ab, die diese Stufe öffnen.
  const songs = canTrain(s, 't-repertoire') && (mode !== 'express' || isOpen(s, 't-repertoire') || seed % 2 === 0)
  /** Ein Stück hat innen keine Pausen: Es kommt nur, wenn die Lippen ausgeruht sind und danach kein kurzer Rest bleibt, der es verlängern würde */
  const fits = (room: number) => room >= 3 && (room <= BLOW_MAX || room >= BLOW_MAX + 3)
  const piece = () => {
    if (!songs || tired > 0 || !fits(left())) return false
    const minutes = Math.min(BLOW_MAX, left())
    const p = pickPiece(s, pieces, today)
    pieces.push(p.id)
    add({ id: `piece-${p.id}`, type: 'piece', skill: 't-repertoire', piece: p.id, review: p.review, minutes, title: p.review ? 'Wiederholung' : 'Repertoire' })
    return true
  }
  const train = (id: SkillId, minutes: number, blown: boolean) => {
    if (id === 't-repertoire') return piece()
    // Beim Blasen kommen Pausen dazu, mehr als sechs Minuten Übungen sprengen den Abschnitt
    const b = trainBlock(s, id, seed + out.length * 17, blown ? Math.min(6, minutes) : minutes, seen, blown)
    if (b) add(b)
    return !!b
  }

  const pick = focusOf(s)
  const focus = pick && isOpen(s, pick) && s.skills[pick].points < 100 ? pick : undefined
  const again = topicsFor('trumpet').find((t) => s.topics[t.id]?.repeat)
  const main = again ?? (focus && nextTopic(s, focus)) ?? (focus && canTrain(s, focus) && !isEnd(s, focus) ? undefined : nextTopic(s))
  const open = mode === 'express' ? undefined : openDepth(s).find((t) => t.id !== main?.id)
  let late = !!open

  const blown = (t: Topic, depths: number[]) => stepsOf(t, depths).some(blows)
  const side = upTo(Math.min(depth, 2))
  /** Erst der Schwerpunkt, dann was heute noch nicht dran war, dann das Dringendere */
  const urgent = (ids: SkillId[]) => {
    const due = toRefresh(s, now)
    const rank = (id: SkillId) => out.filter((b) => b.skill === id).length * 10 - (id === focus ? 5 : 0) + (due.includes(id) ? due.indexOf(id) : due.length + ids.length)
    return ids.slice().sort((a, b) => rank(a) - rank(b))
  }
  /** Etwas für die Lippen: ein neues Thema, solange die Zeit dafür reicht, sonst Töne und kurze Zeilen */
  const blow = (minutes: number): boolean => {
    if (late && open && blown(open, [2])) { late = false; topic(open, [2], true); return true }
    const next = nextTopic(s, undefined, (id) => seen(id) || !BLOWN.includes(topicById(id)!.skill))
    if (next && fresh < FRESH[mode] && minutes >= 4 && totalMinutes(stepsOf(next, side)) < left() + 2) { topic(next, side); return true }
    if (!out.some((b) => b.type === 'piece') && piece()) return true
    return urgent(BLOWN).some((id) => train(id, minutes, true))
  }
  /** Etwas ohne Blasen. Griffe sind schnell durch, davon genügen drei Minuten am Stück. */
  const free = (minutes: number): boolean => {
    if (late && open && !blown(open, [2])) { late = false; topic(open, [2], true); return true }
    return urgent(LIPFREE).some((id) => {
      if (train(id, id === 't-griffe' ? Math.min(3, minutes) : minutes, false)) return true
      // Gemeinsame Themen enden im Standard-Umfang mit Blasen: Dann kommt hier nur der Kern dran, der Rest wird nachgeholt
      const next = nextTopic(s, id, seen)
      const depths = next && [side, [1]].find((d) => !blown(next, d))
      if (!depths) return false
      topic(next, depths)
      return true
    })
  }

  const warm = canTrain(s, 't-ton') ? warmUp(seed, seen) : []
  if (warm.length) add({ id: 'warm', type: 'train', skill: 't-ton', level: working(s, 't-ton'), seed: seed + 50, tasks: warm, minutes: { express: 3, standard: 3, deep: 4 }[mode], title: 'Aufwärmen', warm: true })
  if (main) topic(main, upTo(depth))
  while (left() > 0) {
    let minutes = Math.round(left() / Math.max(1, Math.round(left() / 5)))
    // Solange noch ein Stück aussteht, bekommt das Ausruhen davor so viel Zeit, dass es danach hineinpasst
    if (songs && tired > 0 && !out.some((b) => b.type === 'piece')) minutes = [0, -1, 1, -2, 2, -3, -4].map((d) => minutes + d).find((m) => m >= 3 && fits(left() - m)) ?? minutes
    const [first, second] = tired > 0 ? [free, blow] : [blow, free]
    if (!first(minutes) && !second(minutes)) break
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
    const r = runOf(s)
    const b = r?.blocks[r.index]
    if (!r || !b) return s
    const p = r.part
    const part = skipped ? { ...p, skipped: p.skipped + 1 } : { ...p, done: p.done + 1, ...(score === null ? {} : { sum: p.sum + Math.max(0, Math.min(100, score)), n: p.n + 1 }) }
    return withRun(s, { ...r, part, heard: { ...r.heard, [b.skill]: thin([...(r.heard[b.skill] ?? []), ...fresh]) } })
  })
}

/** Laufenden Abschnitt abrechnen und zum nächsten gehen */
export function closeBlock(s: AppState, completed = true): AppState {
  const r = runOf(s)
  const b = r?.blocks[r.index]
  if (!r || !b) return s
  const gain = { ...r.gain }
  const also = b.type === 'piece' ? b.also : undefined
  for (const [skill, share] of (also ? [[b.skill, 0.65], [also, 0.35]] : [[b.skill, 1]]) as [SkillId, number][]) {
    gain[skill] = (gain[skill] ?? 0) + share * gainOf(working(s, skill), b.minutes, r.seconds - r.mark, r.part, completed)
  }
  return withRun(s, { ...r, index: r.index + 1, step: 0, mark: r.seconds, part: emptyPart(), gain })
}

/** Zuwachs einer Kompetenz am Ende der Lektion */
export interface Gained { skill: SkillId; level: number; from: number; to: number; heard: Heard[] }
/** Neue Lektion anfangen */
export const beginSession = (s: AppState, mode: Mode, now = Date.now()): AppState =>
  withRun(s, { mode, startedAt: now, seconds: 0, xpStart: s.xp, index: 0, step: 0, blocks: buildSession(s, mode, sessionsOf(s).length, dayKey(new Date(now)), now), mark: 0, part: emptyPart(), gain: {}, heard: {} })

/** Punkte der Lektion gutschreiben. Die Reihenfolge folgt dem Ablauf der Lektion. */
export function creditSession(s: AppState, completed: boolean, now = Date.now()): { state: AppState; gained: Gained[] } {
  if (!runOf(s)) return { state: s, gained: [] }
  const closed = closeBlock(s, completed)
  const r = runOf(closed)!
  let state = closed
  const gained: Gained[] = []
  for (const skill of new Set(r.blocks.flatMap((b) => (b.type === 'piece' && b.also ? [b.skill, b.also] : [b.skill])))) {
    const g = r.gain[skill] ?? 0
    if (g < 0.5) continue
    const from = s.skills[skill].points
    state = addPoints(state, skill, g, now)
    gained.push({ skill, level: s.skills[skill].level, from, to: state.skills[skill].points, heard: r.heard[skill] ?? [] })
  }
  return { state: withRun(state, null), gained }
}
