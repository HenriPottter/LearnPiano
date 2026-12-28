import { hornOnly, lastLevel, skillDef, skillsOf, TOP, topicById, topicsFor, topicsOf, type SkillId, type Topic } from '../content/skills.ts'
import type { AppState, Part, SkillRecord } from './model.ts'

/** Punkte je Übungsminute auf Stufe 1–5, danach 1: rund 30 Minuten füllen den ersten Kreis, rund 100 den fünften */
const PER_MINUTE = [3.5, 2.6, 2, 1.5, 1.1]
/** Solange ein Thema der Stufe fehlt, wird der Kreis nicht voll */
export const CAP_OPEN = 90
/** So weit fällt der Kreis nach einem nicht bestandenen Test */
export const AFTER_FAIL = 75
/** Bestanden ab diesem Schnitt, und keine Aufgabe darf unter FLOOR liegen */
export const PASS = 80
export const FLOOR = 60

/** Stufe, an der gerade gearbeitet wird */
export const working = (s: AppState, id: SkillId) => s.skills[id].level + 1
/** Fehlende Voraussetzung für die nächste Stufe */
export function lockOf(s: AppState, id: SkillId): [SkillId, number] | null {
  return skillDef(id).needs?.[working(s, id)]?.find(([o, level]) => s.skills[o].level < level) ?? null
}
export const isOpen = (s: AppState, id: SkillId) => !lockOf(s, id)
/** Bearbeitet, übersprungen oder durch eine bestandene Stufe abgedeckt. Kam das Thema erst später zu der Stufe dazu, zählt nur es selbst. */
export function topicDone(s: AppState, id: string): boolean {
  const t = topicById(id)
  return !!t && (!!s.topics[id] || (s.skills[t.skill].level >= t.level && !t.late))
}
/** Themen der aktuellen Stufe, die noch nicht dran waren */
export const openTopics = (s: AppState, id: SkillId) => topicsOf(id, working(s, id), s.instrument).filter((t) => !topicDone(s, t.id))
/** Alle Stufen bestanden, für die es am gewählten Instrument Inhalte gibt */
export const isEnd = (s: AppState, id: SkillId) => working(s, id) > lastLevel(id, s.instrument)
/** Bestandene Stufen am gewählten Instrument und wie viele es dort gibt */
export function stagesOf(s: AppState): { have: number; all: number } {
  const most = skillsOf(s.instrument).map((id): [SkillId, number] => [id, Math.min(TOP, lastLevel(id, s.instrument))])
  return { have: most.reduce((a, [id, n]) => a + Math.min(n, s.skills[id].level), 0), all: most.reduce((a, [, n]) => a + n, 0) }
}
/** Der Kreis einer Trompetenkompetenz ruht nach ihrer letzten Stufe */
export const capOf = (s: AppState, id: SkillId) => (hornOnly(id) && isEnd(s, id) ? 0 : openTopics(s, id).length ? CAP_OPEN : 100)
/** Kreis voll: Der Test kann beginnen */
export const isReady = (s: AppState, id: SkillId) => s.skills[id].points >= 100 && isOpen(s, id) && !isEnd(s, id)
export const readySkills = (s: AppState) => skillsOf(s.instrument).filter((id) => isReady(s, id))
/** Kam schon etwas dran, das sich üben lässt? */
export const canTrain = (s: AppState, id: SkillId) => s.skills[id].level > 0 || topicsOf(id, 1).some((t) => topicDone(s, t.id))

/** Schwierigkeit 1–10 aus Stufe und Kreis, für Stückauswahl und freies Training */
export function gradeOf(s: AppState, id: SkillId): number {
  const { level, points } = s.skills[id]
  const g = skillDef(id).grades
  if (level >= g.length) return 10
  const lo = level ? g[level - 1] : g[0] - 1
  // Solange die nächste Stufe noch gesperrt ist, bleibt es bei der bestandenen
  return isOpen(s, id) ? lo + Math.floor((g[level] - lo) * (0.5 + points / 200)) : lo
}

/**
 * Das nächste neue Thema, in der bewährten Reihenfolge. Wartet ein Kreis nur noch auf sein Thema,
 * rückt es etwas vor.
 */
export function nextTopic(s: AppState, skill?: SkillId, skip: (id: string) => boolean = () => false): Topic | undefined {
  const due = (t: Topic) => t.level === working(s, t.skill) || (!!t.late && t.level < working(s, t.skill))
  const free = topicsFor(s.instrument).filter((t) => (!skill || t.skill === skill) && due(t) && !topicDone(s, t.id) && isOpen(s, t.skill) && !skip(t.id))
  const rank = (t: Topic) => t.order - (s.skills[t.skill].points >= CAP_OPEN ? 1.5 : 0)
  return free.sort((a, b) => rank(a) - rank(b))[0]
}

const DAY = 86400000
/** Wartet eine andere Kompetenz darauf, dass diese Stufe bestanden wird? */
const unlocks = (s: AppState, id: SkillId) => skillsOf(s.instrument).some((o) => { const n = lockOf(s, o); return n?.[0] === id && n[1] === working(s, id) })
const daysSince = (s: AppState, id: SkillId, now: number) => (s.skills[id].last ? Math.min(14, (now - s.skills[id].last) / DAY) : 4)
/** Nicht bestandenes zuerst, dann was andere Kompetenzen öffnet */
const extra = (s: AppState, id: SkillId) => (s.skills[id].weak?.length ? 150 : 0) + (unlocks(s, id) ? 40 : 0)

/** Kompetenzen, die sich üben lassen und noch Platz im Kreis haben */
const trainable = (s: AppState) => skillsOf(s.instrument).filter((id) => isOpen(s, id) && canTrain(s, id) && s.skills[id].points < capOf(s, id))
const by = (f: (id: SkillId) => number) => (a: SkillId, b: SkillId) => f(a) - f(b)
/** Für den Hauptteil: niedrige Stufe, aber dem nächsten Test am nächsten */
export const toFinish = (s: AppState) => trainable(s).sort(by((id) => s.skills[id].level * 100 - s.skills[id].points - extra(s, id)))
/** Für nebenbei: niedrige Stufe, leerer Kreis, lange nicht geübt */
export const toRefresh = (s: AppState, now = Date.now()) => trainable(s).sort(by((id) => s.skills[id].level * 100 + s.skills[id].points - daysSince(s, id, now) * 12 - extra(s, id)))

export const perMinute = (level: number) => PER_MINUTE[level - 1] ?? 1
/**
 * Punkte für einen Abschnitt. Fertige Abschnitte zählen mindestens ein Drittel und höchstens das
 * 1,3-Fache der geplanten Zeit, abgebrochene nur die Zeit, die wirklich geübt wurde.
 */
export function gainOf(level: number, plan: number, seconds: number, part: Part, completed: boolean): number {
  const all = part.done + part.skipped
  const share = all ? part.done / all : 1
  const least = completed ? 0.35 * plan * share : 0
  const minutes = Math.min(1.3 * plan, Math.max(least, seconds / 60))
  const quality = part.n ? 0.6 + 0.5 * (part.sum / part.n / 100) : 0.9
  return minutes * quality * perMinute(level)
}

const patch = (s: AppState, id: SkillId, p: Partial<SkillRecord>): AppState => ({ ...s, skills: { ...s.skills, [id]: { ...s.skills[id], ...p } } })
export function addPoints(s: AppState, id: SkillId, gain: number, now = Date.now()): AppState {
  if (!(gain > 0)) return s
  const k = s.skills[id]
  return patch(s, id, { points: Math.max(k.points, Math.min(capOf(s, id), k.points + gain)), last: now })
}

export interface TestScore { tag: string; score: number }
const mean = (r: TestScore[]) => (r.length ? r.reduce((a, x) => a + x.score, 0) / r.length : 0)
/** Schnitt zum Anzeigen. Abgerundet, damit 79,7 nicht wie bestandene 80 aussieht */
export const average = (r: TestScore[]) => Math.floor(mean(r))
export const passed = (r: TestScore[]) => r.length > 0 && mean(r) >= PASS && r.every((x) => x.score >= FLOOR)
/** Ergebnis eines Tests eintragen: Aufstieg oder Kreis zurück auf 75 % */
export function applyTest(s: AppState, id: SkillId, r: TestScore[], now = Date.now()): AppState {
  const k = s.skills[id]
  if (passed(r)) return patch(s, id, { level: k.level + 1, points: 0, tries: 0, weak: undefined, last: now })
  const weak = [...new Set(r.filter((x) => x.score < PASS).sort((a, b) => a.score - b.score).map((x) => x.tag))]
  return patch(s, id, { points: Math.min(k.points, AFTER_FAIL), tries: k.tries + 1, weak, last: now })
}
