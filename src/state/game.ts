import { SKILL_IDS, type SkillId } from '../content/skills.ts'
import { addPoints, applyTest, gainOf, isOpen, passed, topicDone, working, type TestScore } from './skills.ts'
import { addDays, dayDiff, dayKey, piecesOf, store, withPieces, type AppState, type Instrument, type NoteStats, type Quest } from './store.ts'

/** Gesamt-XP, ab denen ein Level beginnt (Level 1 = 0) */
export const levelStart = (lvl: number) => 60 * (lvl - 1) + 30 * (lvl - 1) * (lvl - 2)
export function levelOf(xp: number): { level: number; into: number; need: number } {
  let l = 1
  while (levelStart(l + 1) <= xp) l++
  return { level: l, into: xp - levelStart(l), need: levelStart(l + 1) - levelStart(l) }
}
/** Das Level zählt für beide Instrumente, deshalb spricht kein Titel nur vom Klavier */
const TITLES = ['Tonentdecker', 'Fünfton-Forscher', 'Melodienfinder', 'Taktgeber', 'Klangsammler', 'Notenkenner', 'Tonleiter-Kletterer', 'Liedbegleiter', 'Klangkünstler', 'Blues-Lehrling', 'Notenleser', 'Klangmaler', 'Kammermusiker', 'Solist', 'Bühnenreif']
export const levelTitle = (l: number) => TITLES[Math.min(TITLES.length - 1, Math.floor((l - 1) / 2))]

export interface Badge { id: string; name: string; text: string; test: (s: AppState) => boolean }
/** Stücke beider Instrumente mit mindestens zwei Sternen */
const played = (s: AppState) => [...Object.values(s.pieces), ...Object.values(s.trumpet.pieces)]
const solid = (s: AppState) => played(s).filter((p) => p.stars >= 2).length
const levels = (s: AppState) => SKILL_IDS.map((id) => s.skills[id].level)
export const BADGES: Badge[] = [
  { id: 'first', name: 'Erster Ton', text: 'Erste Lektion abgeschlossen', test: (s) => s.sessions.length >= 1 },
  { id: 'ten', name: 'Zehn Lektionen', text: '10 Lektionen abgeschlossen', test: (s) => s.sessions.length >= 10 },
  { id: 'half', name: 'Fünfundzwanzig', text: '25 Lektionen abgeschlossen', test: (s) => s.sessions.length >= 25 },
  { id: 'step1', name: 'Erste Windung', text: 'Einen Test bestanden', test: (s) => (s.counters.tests ?? 0) >= 1 },
  { id: 'all1', name: 'Zwölf Anfänge', text: 'Jede Kompetenz am Klavier mindestens auf Stufe 1', test: (s) => Math.min(...levels(s)) >= 1 },
  { id: 'top', name: 'Stufe fünf', text: 'Eine Kompetenz auf Stufe 5', test: (s) => Math.max(...levels(s)) >= 5 },
  { id: 'streak3', name: 'Dranbleiber', text: '3 Tage in Folge geübt', test: (s) => s.streak.best >= 3 },
  { id: 'streak7', name: 'Ganze Woche', text: '7 Tage in Folge geübt', test: (s) => s.streak.best >= 7 },
  { id: 'streak30', name: 'Monatsserie', text: '30 Tage in Folge geübt', test: (s) => s.streak.best >= 30 },
  { id: 'rep5', name: 'Kleines Repertoire', text: '5 Stücke mit mindestens 2 Sternen', test: (s) => solid(s) >= 5 },
  { id: 'rep15', name: 'Großes Repertoire', text: '15 Stücke mit mindestens 2 Sternen', test: (s) => solid(s) >= 15 },
  { id: 'perfect', name: 'Fehlerfrei', text: 'Ein Stück im Zieltempo mit 3 Sternen', test: (s) => played(s).some((p) => p.stars >= 3 && p.tempo >= 100) },
  { id: 'deep3', name: 'Tiefgang', text: '3 In-Depth-Lektionen beendet', test: (s) => s.sessions.filter((x) => x.mode === 'deep').length >= 3 },
  { id: 'reader', name: 'Notenauge', text: '30 Punkte in der Notenjagd am Klavier', test: (s) => (s.highscores.notes ?? 0) >= 30 },
  { id: 'rhythm', name: 'Uhrwerk', text: '95 % im Rhythmus-Training', test: (s) => (s.highscores.rhythm ?? 0) >= 95 },
  { id: 'ear', name: 'Goldenes Ohr', text: '10 richtige Antworten in Folge in der Gehörbildung', test: (s) => (s.highscores.ear ?? 0) >= 10 },
  { id: 'chords', name: 'Akkordkenner', text: '50 Akkorde am Klavier richtig gespielt', test: (s) => (s.counters.chords ?? 0) >= 50 },
  { id: 'hours10', name: 'Zehn Stunden', text: '10 Stunden geübt', test: (s) => Object.values(s.activity).reduce((a, b) => a + b, 0) >= 36000 },
  { id: 'jam', name: 'Improvisierer', text: '5 Jams am Klavier gespielt', test: (s) => (s.counters.jams ?? 0) >= 5 },
]

export const QUEST_DEFS: Record<string, { text: (n: number) => string; need: number; xp: number }> = {
  lesson: { text: () => 'Schließe eine Lektion ab', need: 1, xp: 25 },
  notes: { text: (n) => `Lies ${n} Noten richtig`, need: 25, xp: 20 },
  ear: { text: (n) => `Beantworte ${n} Gehörfragen richtig`, need: 8, xp: 20 },
  piece: { text: (n) => `Spiele ${n} Stücke im Tempo durch`, need: 2, xp: 25 },
  minutes: { text: (n) => `Übe ${n} Minuten`, need: 20, xp: 25 },
  chords: { text: (n) => `Greife ${n} Akkorde richtig`, need: 10, xp: 20 },
  rhythm: { text: (n) => `Schaffe ${n} Rhythmen mit mindestens 80 %`, need: 3, xp: 20 },
  scale: { text: () => 'Spiele eine Tonleiter', need: 1, xp: 15 },
}

/** Aufgaben des Tages; Akkorde und Tonleitern erst, wenn sie schon dran waren */
export function questsFor(day: string, knows: { chords: boolean; scale: boolean }): Quest[] {
  let h = 7
  for (const c of day) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const pool = Object.keys(QUEST_DEFS).filter((q) => q !== 'lesson' && (q !== 'chords' || knows.chords) && (q !== 'scale' || knows.scale))
  const a = pool[h % pool.length]
  const rest = pool.filter((q) => q !== a)
  // `>>>` statt `>>`: Große Werte würden sonst negativ, und der Tag hätte keine Aufgabe
  const b = rest[(h >>> 5) % rest.length]
  return ['lesson', a, b].map((id) => ({ id, have: 0, need: QUEST_DEFS[id].need, claimed: false }))
}

/** Tagesaufgaben, die sich auch an der Trompete erledigen lassen */
const HORN_QUESTS = ['lesson', 'minutes', 'rhythm', 'ear']
/**
 * Wer zur Trompete wechselt, bekommt nur erreichbare Aufgaben. Was am Klavier schon angefangen
 * oder erledigt ist, bleibt stehen. Zurück am Klavier ändert sich nichts, denn dort gehen alle.
 */
export function questsOn(on: Instrument, list: Quest[], songs = false): Quest[] {
  // Stücke erst, wenn die ersten Melodien gelernt sind
  const can = songs ? [...HORN_QUESTS, 'piece'] : HORN_QUESTS
  if (on === 'piano' || list.every((q) => can.includes(q.id) || q.have > 0)) return list
  const spare = can.filter((id) => !list.some((q) => q.id === id))
  return list.map((q) => {
    const id = can.includes(q.id) || q.have > 0 ? undefined : spare.shift()
    return id ? { id, have: 0, need: QUEST_DEFS[id].need, claimed: false } : q
  })
}

export type GameEvent = { kind: 'badge'; badge: Badge } | { kind: 'level'; level: number } | { kind: 'quest'; text: string; xp: number } | { kind: 'gain'; skill: SkillId; from: number; to: number }
const listeners = new Set<(e: GameEvent) => void>()
export const onGame = (f: (e: GameEvent) => void) => { listeners.add(f); return () => { listeners.delete(f) } }
let held: GameEvent[] | null = null
export const announce = (e: GameEvent) => { if (held) held.push(e); else listeners.forEach((f) => f(e)) }
/** Meldungen, die währenddessen anfallen, zurückgeben statt anzeigen: Lektionsende und Testergebnis nennen sie selbst */
export function hold(f: () => void): GameEvent[] {
  const own: GameEvent[] = []
  held = own
  try { f() } finally { held = null }
  return own
}

export function ensureToday() {
  const today = dayKey()
  store.set((s) => {
    const old = s.quests.day === today ? s.quests.list : questsFor(today, { chords: topicDone(s, 'u4-1'), scale: topicDone(s, 'u5-1') })
    const list = questsOn(s.instrument, old, topicDone(s, 't-melodien'))
    return s.quests.day === today && list === old ? s : { ...s, quests: { day: today, list } }
  })
}

export function addXp(n: number) {
  if (n <= 0) return
  const before = levelOf(store.get().xp).level
  store.set((s) => ({ ...s, xp: s.xp + Math.round(n) }))
  const after = levelOf(store.get().xp).level
  if (after > before) announce({ kind: 'level', level: after })
}

export function progressQuest(id: string, n = 1) {
  ensureToday()
  let won: string | null = null
  store.set((s) => {
    const q = s.quests.list.find((x) => x.id === id)
    if (!q || q.claimed) return s
    const have = Math.min(q.need, q.have + n)
    const claimed = have >= q.need
    if (claimed) won = id
    return { ...s, quests: { ...s.quests, list: s.quests.list.map((x) => (x.id === id ? { ...x, have, claimed } : x)) } }
  })
  if (won) {
    const d = QUEST_DEFS[won]
    addXp(d.xp)
    announce({ kind: 'quest', text: d.text(d.need), xp: d.xp })
  }
}

export function count(key: string, n = 1) {
  store.set((s) => ({ ...s, counters: { ...s.counters, [key]: (s.counters[key] ?? 0) + n } }))
}
export function highscore(key: string, v: number): boolean {
  if ((store.get().highscores[key] ?? 0) >= v) return false
  store.set((s) => ({ ...s, highscores: { ...s.highscores, [key]: v } }))
  return true
}

export function checkBadges() {
  const s = store.get()
  const fresh = BADGES.filter((b) => !s.badges[b.id] && b.test(s))
  if (!fresh.length) return
  store.set((x) => ({ ...x, badges: { ...x.badges, ...Object.fromEntries(fresh.map((b) => [b.id, Date.now()])) } }))
  fresh.forEach((badge) => announce({ kind: 'badge', badge }))
}

/** Tag als geübt werten; ein Schutztag überbrückt genau einen verpassten Tag */
export function streakAfter(st: AppState['streak'], today: string): AppState['streak'] {
  if (st.last === today) return st
  const gap = st.last ? dayDiff(st.last, today) : 0
  let { count: c, shields } = st
  if (gap === 1) c++
  else if (st.last && gap > 1 && gap - 1 <= shields) { shields -= gap - 1; c++ }
  else c = 1
  if (c > 0 && c % 7 === 0) shields = Math.min(2, shields + 1)
  return { count: c, best: Math.max(st.best, c), last: today, shields }
}
/** Serie, wie sie heute angezeigt wird (0, wenn sie bereits gerissen ist) */
export function liveStreak(st: AppState['streak'], today = dayKey()): number {
  if (!st.last) return 0
  return dayDiff(st.last, today) - 1 <= st.shields ? st.count : 0
}

/** Übungssekunden je Tag an einem Instrument. `activity` enthält beide, die der Trompete stehen zusätzlich für sich. */
export function timeOn(s: AppState, on: Instrument): Record<string, number> {
  if (on === 'trumpet') return s.trumpet.activity
  return Object.fromEntries(Object.entries(s.activity).map(([k, v]): [string, number] => [k, Math.max(0, v - (s.trumpet.activity[k] ?? 0))]).filter(([, v]) => v > 0))
}
/** Ab so vielen Tagen ohne ein Instrument erinnert „Heute“ daran */
const RESTED = 4
/** Kürzer (s) war nur ein Versehen, kein Üben */
const REAL = 60
/** Liegt das andere Instrument schon länger? Nur, wenn beide begonnen sind. Liefert die Tage seit dem letzten Üben. */
export function restedOther(s: AppState, today = dayKey()): { on: Instrument; days: number } | null {
  const on = s.instrument === 'trumpet' ? 'piano' : 'trumpet'
  const lastOn = (x: Instrument) => Object.entries(timeOn(s, x)).filter(([, v]) => v >= REAL).map(([k]) => k).sort().at(-1)
  const last = lastOn(on)
  const days = last && lastOn(s.instrument) ? dayDiff(last, today) : 0
  return days >= RESTED ? { on, days } : null
}

/** Übungszeit gutschreiben; ab 5 Minuten zählt der Tag für die Serie, gleich an welchem Instrument */
export function addPractice(seconds: number) {
  const today = dayKey()
  store.set((s) => {
    const sec = (s.activity[today] ?? 0) + seconds
    const st = sec >= 300 && s.streak.last !== today ? streakAfter(s.streak, today) : s.streak
    const t = s.trumpet
    const trumpet = s.instrument === 'trumpet' ? { ...t, begun: t.begun || today, activity: { ...t.activity, [today]: (t.activity[today] ?? 0) + seconds } } : t
    return { ...s, activity: { ...s.activity, [today]: sec }, streak: st, trumpet }
  })
}

/** Gespieltes Stück beim gewählten Instrument eintragen */
export function recordPiece(id: string, r: { accuracy: number; tempo: number; stars: number }) {
  store.set((s) => {
    const pieces = piecesOf(s)
    const old = pieces[id]
    const interval = r.stars >= 3 ? Math.min(30, Math.max(2, (old?.interval ?? 1) * 2)) : r.stars === 2 ? Math.max(1, Math.min(5, old?.interval ?? 2)) : 1
    const better = !old || r.stars > old.stars || (r.stars === old.stars && r.tempo >= old.tempo)
    return withPieces(s, {
      ...pieces, [id]: {
        stars: Math.max(old?.stars ?? 0, r.stars), accuracy: Math.max(old?.accuracy ?? 0, r.accuracy), tempo: better ? r.tempo : old!.tempo,
        plays: (old?.plays ?? 0) + 1, last: Date.now(), interval, due: addDays(dayKey(), interval),
      },
    })
  })
}

export function recordNote(midi: number, clef: 'treble' | 'bass', ok: boolean) {
  store.set((s) => ({ ...s, noteStats: tally(s.noteStats, `${clef}${midi}`, ok) }))
}
/** Dasselbe für einen Griff an der Trompete */
export const recordGrip = (note: number, ok: boolean) => store.set((s) => ({ ...s, trumpet: { ...s.trumpet, noteStats: tally(s.trumpet.noteStats, `${note}`, ok) } }))
/** Wie dringend etwas wieder dran sein sollte: Neues und Unsicheres öfter als Sicheres */
export const needOf = (s: NoteStats[string] | undefined) => (!s ? 1.6 : 1 + (3 * s.bad) / (s.ok + s.bad) + (s.streak < 3 ? 0.8 : 0))
function tally(stats: NoteStats, k: string, ok: boolean): NoteStats {
  const o = stats[k] ?? { ok: 0, bad: 0, streak: 0 }
  return { ...stats, [k]: { ok: o.ok + (ok ? 1 : 0), bad: o.bad + (ok ? 0 : 1), streak: ok ? o.streak + 1 : 0 } }
}

/** Freies Üben außerhalb der Lektion füllt den Kreis sofort. Ist die Kompetenz noch nicht offen, geschieht das still. */
export function creditFree(skill: SkillId, seconds: number, score: number | null, plan = 4, quiet = false) {
  const from = store.get().skills[skill].points
  store.set((s) => addPoints(s, skill, gainOf(working(s, skill), plan, seconds, { sum: score ?? 0, n: score === null ? 0 : 1, done: 1, skipped: 0 }, true)))
  const to = store.get().skills[skill].points
  if (!quiet && Math.floor(to) > Math.floor(from) && isOpen(store.get(), skill)) announce({ kind: 'gain', skill, from, to })
}

/** Testergebnis eintragen. Liefert, ob die Stufe erreicht ist. */
export function recordTest(skill: SkillId, r: TestScore[]): boolean {
  const ok = passed(r)
  store.set((s) => applyTest(s, skill, r))
  if (ok) { count('tests'); addXp(40 + 10 * store.get().skills[skill].level); checkBadges() }
  return ok
}
