import { LESSONS, UNITS } from '../content/index.ts'
import { skillDef, SKILL_IDS, TOP, topicById, topicsOf, type SkillId } from '../content/skills.ts'
import { planTasks } from '../content/tasks.ts'
import { emptyPart, emptySkills, initialState, normalize, pickMap, readShared, readTopic, type AppState, type Mode, type RunningSession, type TopicRecord } from './model.ts'
import { CAP_OPEN, topicDone, working } from './skills.ts'
import type { Block } from './session.ts'

/**
 * Bis Version 1 führte die App durch 60 feste Lektionen in 10 Kapiteln.
 * Hier werden solche Stände in Kompetenzen umgerechnet.
 */
type Topics = Record<string, TopicRecord>
const isOld = (id: string) => LESSONS.some((l) => l.id === id)

/** Vollständig erledigte Kapitel vom Anfang an, mit dem Anteil des angefangenen als Nachkomma */
function chaptersDone(topics: Topics): number {
  let n = 0
  for (const u of UNITS) {
    const ls = LESSONS.filter((l) => l.unit === u)
    const done = ls.filter((l) => topics[l.id]).length
    if (done < ls.length) return n + done / ls.length
    n++
  }
  return n
}

/**
 * Eine Stufe gilt als erreicht, wenn alle ihre alten Lektionen erledigt sind. Stufen ohne alte
 * Lektion richten sich nach dem erreichten Kapitel. Stufen zählen nur ohne Lücke.
 */
function levelFrom(id: SkillId, topics: Topics, chapters: number): number {
  let k = 0
  while (k < TOP) {
    const old = topicsOf(id, k + 1).filter((t) => isOld(t.id))
    if (old.length ? !old.every((t) => topics[t.id]) : Math.floor(chapters) < skillDef(id).grades[k]) break
    k++
  }
  return k
}

/** Anteil der angefangenen Stufe, dazu was Stücke, Statistik und Rekorde schon zeigen */
function pointsFrom(id: SkillId, level: number, topics: Topics, chapters: number, s: AppState): number {
  if (level >= TOP) return 0
  const list = topicsOf(id, level + 1)
  const old = list.filter((t) => isOld(t.id))
  const g = skillDef(id).grades
  const from = level ? g[level - 1] : 0
  const share = old.length ? old.filter((t) => topics[t.id]).length / old.length : Math.max(0, Math.min(1, (chapters - from) / (g[level] - from)))
  const best = (k: string) => s.highscores[k] ?? 0
  const some = (k: string) => s.counters[k] ?? 0
  const read = Object.values(s.noteStats).reduce((a, x) => a + x.ok, 0)
  const extra: Partial<Record<SkillId, number>> = {
    noten: Math.min(30, read / 12 + best('notes') / 3),
    rhythmus: Math.max(0, (best('rhythm') - 50) / 2),
    gehoer: Math.min(25, best('ear') * 2),
    akkorde: Math.min(30, some('chords') / 2),
    impro: Math.min(30, some('jams') * 5),
    repertoire: Math.min(35, Object.values(s.pieces).filter((p) => p.stars >= 2).length * 5),
  }
  // Boni zählen erst, wenn die Kompetenz überhaupt begonnen hat
  return Math.round(Math.min(CAP_OPEN, share * 60 + (level || share ? extra[id] ?? 0 : 0)))
}

/** Fähigkeiten aus den erledigten Lektionen ableiten; senkt nie eine schon erreichte Stufe */
function derive(s: AppState): AppState {
  const chapters = chaptersDone(s.topics)
  const skills = { ...s.skills }
  for (const id of SKILL_IDS) {
    const level = levelFrom(id, s.topics, chapters)
    if (level < skills[id].level) continue
    const points = pointsFrom(id, level, s.topics, chapters, s)
    skills[id] = level > skills[id].level ? { ...skills[id], level, points, tries: 0, weak: undefined } : { ...skills[id], points: Math.max(points, skills[id].points) }
  }
  return { ...s, skills }
}

/** Einstufung: Wer die ersten `chapters` Kapitel beherrscht, startet mit den passenden Stufen */
export function place(s: AppState, chapters: number): AppState {
  const topics = { ...s.topics }
  for (const l of LESSONS) if (UNITS.indexOf(l.unit) < chapters) topics[l.id] ??= { done: 0, depth: 3, stars: 0, known: true }
  return derive({ ...s, topics })
}

/** Angefangene Einheit übernehmen: Lektionen werden Themen, Training wird Übung der passenden Kompetenz */
function convertRunning(raw: unknown, s: AppState): RunningSession | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as { mode?: Mode; startedAt?: number; seconds?: number; xpStart?: number; index?: number; step?: number; blocks?: Record<string, unknown>[] }
  if (!Array.isArray(r.blocks) || !['express', 'standard', 'deep'].includes(r.mode as string)) return null
  const SKILL: Record<string, SkillId> = { warmup: 'technik', notes: 'noten', rhythm: 'rhythmus', ear: 'gehoer', chords: 'akkorde', sight: 'blatt', jam: 'impro' }
  const blocks = r.blocks.map((b): Block | null => {
    const base = { id: String(b.id), title: String(b.title), minutes: typeof b.minutes === 'number' ? b.minutes : 5 }
    const t = b.type === 'lesson' ? topicById(String(b.lesson)) : undefined
    if (t && Array.isArray(b.depths)) return { ...base, type: 'topic', topic: t.id, skill: t.skill, depths: b.depths as number[], ...(b.catchUp ? { catchUp: true } : {}) }
    if (b.type === 'piece') return { ...base, type: 'piece', piece: String(b.piece), review: b.review === true, skill: 'repertoire' }
    const skill = SKILL[String(b.type)]
    if (!skill) return null
    const seed = typeof b.seed === 'number' ? b.seed : 1
    const level = working(s, skill)
    const tasks = planTasks(skill, level, seed, base.minutes, (id) => topicDone(s, id))
    return tasks.length ? { ...base, id: `${b.id}-${skill}`, type: 'train', skill, level, seed, tasks, ...(b.type === 'warmup' ? { warm: true } : {}) } : null
  })
  const at = Math.max(0, r.index ?? 0)
  const kept = blocks.filter((b): b is Block => !!b)
  const index = blocks.slice(0, at).filter(Boolean).length
  if (index >= kept.length) return null
  const seconds = r.seconds ?? 0
  // Der Schritt gilt nur, wenn der laufende Abschnitt ein Thema geblieben ist
  return { mode: r.mode!, startedAt: r.startedAt ?? Date.now(), seconds, xpStart: r.xpStart ?? s.xp, index, step: blocks[at]?.type === 'topic' ? r.step ?? 0 : 0, blocks: kept, mark: seconds, part: emptyPart(), gain: {}, heard: {} }
}

export function convert(raw: Record<string, unknown>): AppState {
  const topics: Topics = pickMap(raw.lessons, (v, id) => (isOld(id) ? readTopic(v) : undefined))
  const skipped = Array.isArray(raw.skipped) ? raw.skipped : []
  for (const l of LESSONS) if (skipped.includes(l.unit.id)) topics[l.id] ??= { done: 0, depth: 3, stars: 0, known: true }
  const base = { ...initialState(), ...readShared(raw), topics, skills: emptySkills() }
  // „Zuletzt geübt“ aus dem jüngsten Lektionsdatum, damit Altes zuerst drankommt
  for (const id of SKILL_IDS) {
    const at = Object.entries(topics).filter(([k]) => topicById(k)?.skill === id).map(([, t]) => t.done)
    base.skills[id].last = Math.max(0, ...at.filter((x) => x > 1e12))
  }
  const s = derive(base)
  return { ...s, converted: s.onboarded, running: convertRunning(raw.running, s) }
}

/** Gespeicherten Stand oder Sicherungsdatei lesen, gleich welcher Version. Wirft bei allem anderen. */
export function readState(raw: unknown): AppState {
  if (raw && typeof raw === 'object' && (raw as { version?: unknown }).version === 1) return convert(raw as Record<string, unknown>)
  return normalize(raw)
}
