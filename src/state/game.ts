import { addDays, dayDiff, dayKey, store, type AppState, type Quest } from './store.ts'

/** Gesamt-XP, ab denen ein Level beginnt (Level 1 = 0) */
export const levelStart = (lvl: number) => 60 * (lvl - 1) + 30 * (lvl - 1) * (lvl - 2)
export function levelOf(xp: number): { level: number; into: number; need: number } {
  let l = 1
  while (levelStart(l + 1) <= xp) l++
  return { level: l, into: xp - levelStart(l), need: levelStart(l + 1) - levelStart(l) }
}
const TITLES = ['Tastenentdecker', 'Fünfton-Forscher', 'Melodienfinder', 'Taktgeber', 'Akkordsammler', 'Zweihänder', 'Tonleiter-Kletterer', 'Liedbegleiter', 'Pedalkünstler', 'Blues-Lehrling', 'Notenleser', 'Klangmaler', 'Salonpianist', 'Sonatinenprofi', 'Bühnenreif']
export const levelTitle = (l: number) => TITLES[Math.min(TITLES.length - 1, Math.floor((l - 1) / 2))]

export interface Badge { id: string; name: string; text: string; icon: string; test: (s: AppState) => boolean }
const lessonsDone = (s: AppState) => Object.keys(s.lessons).length
export const BADGES: Badge[] = [
  { id: 'first', name: 'Erster Ton', text: 'Erste Lektion abgeschlossen', icon: '♪', test: (s) => lessonsDone(s) >= 1 },
  { id: 'ten', name: 'Zehn Lektionen', text: '10 Lektionen abgeschlossen', icon: '10', test: (s) => lessonsDone(s) >= 10 },
  { id: 'half', name: 'Halbzeit', text: '25 Lektionen abgeschlossen', icon: '½', test: (s) => lessonsDone(s) >= 25 },
  { id: 'streak3', name: 'Dranbleiber', text: '3 Tage in Folge geübt', icon: '3', test: (s) => s.streak.best >= 3 },
  { id: 'streak7', name: 'Ganze Woche', text: '7 Tage in Folge geübt', icon: '7', test: (s) => s.streak.best >= 7 },
  { id: 'streak30', name: 'Monatsserie', text: '30 Tage in Folge geübt', icon: '30', test: (s) => s.streak.best >= 30 },
  { id: 'rep5', name: 'Kleines Repertoire', text: '5 Stücke mit mindestens 2 Sternen', icon: '♫', test: (s) => Object.values(s.pieces).filter((p) => p.stars >= 2).length >= 5 },
  { id: 'rep15', name: 'Großes Repertoire', text: '15 Stücke mit mindestens 2 Sternen', icon: '♬', test: (s) => Object.values(s.pieces).filter((p) => p.stars >= 2).length >= 15 },
  { id: 'perfect', name: 'Fehlerfrei', text: 'Ein Stück im Zieltempo mit 3 Sternen', icon: '★', test: (s) => Object.values(s.pieces).some((p) => p.stars >= 3 && p.tempo >= 100) },
  { id: 'deep3', name: 'Tiefgang', text: '3 In-Depth-Lektionen beendet', icon: '⌄', test: (s) => s.sessions.filter((x) => x.mode === 'deep').length >= 3 },
  { id: 'reader', name: 'Notenauge', text: '30 Punkte in der Notenjagd', icon: '𝄞', test: (s) => (s.highscores.notes ?? 0) >= 30 },
  { id: 'rhythm', name: 'Uhrwerk', text: '95 % im Rhythmus-Training', icon: '◷', test: (s) => (s.highscores.rhythm ?? 0) >= 95 },
  { id: 'ear', name: 'Goldenes Ohr', text: '10 richtige Antworten in Folge in der Gehörbildung', icon: '◖', test: (s) => (s.highscores.ear ?? 0) >= 10 },
  { id: 'chords', name: 'Akkordkenner', text: '50 Akkorde richtig gespielt', icon: '≡', test: (s) => (s.counters.chords ?? 0) >= 50 },
  { id: 'hours10', name: 'Zehn Stunden', text: '10 Stunden geübt', icon: '10h', test: (s) => Object.values(s.activity).reduce((a, b) => a + b, 0) >= 36000 },
  { id: 'jam', name: 'Improvisierer', text: '5 Jams gespielt', icon: '∿', test: (s) => (s.counters.jams ?? 0) >= 5 },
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

export function questsFor(day: string, lessons: number): Quest[] {
  let h = 7
  for (const c of day) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const pool = Object.keys(QUEST_DEFS).filter((q) => q !== 'lesson' && (lessons >= 14 || (q !== 'chords' && q !== 'scale')))
  const a = pool[h % pool.length]
  const rest = pool.filter((q) => q !== a)
  const b = rest[(h >> 5) % rest.length]
  return ['lesson', a, b].map((id) => ({ id, have: 0, need: QUEST_DEFS[id].need, claimed: false }))
}

export type GameEvent = { kind: 'badge'; badge: Badge } | { kind: 'level'; level: number } | { kind: 'quest'; text: string; xp: number }
const listeners = new Set<(e: GameEvent) => void>()
export const onGame = (f: (e: GameEvent) => void) => { listeners.add(f); return () => { listeners.delete(f) } }
const emit = (e: GameEvent) => listeners.forEach((f) => f(e))

export function ensureToday() {
  const today = dayKey()
  store.set((s) => (s.quests.day === today ? s : { ...s, quests: { day: today, list: questsFor(today, lessonsDone(s) + s.skipped.length * 5) } }))
}

export function addXp(n: number) {
  if (n <= 0) return
  const before = levelOf(store.get().xp).level
  store.set((s) => ({ ...s, xp: s.xp + Math.round(n) }))
  const after = levelOf(store.get().xp).level
  if (after > before) emit({ kind: 'level', level: after })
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
    emit({ kind: 'quest', text: d.text(d.need), xp: d.xp })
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
  fresh.forEach((badge) => emit({ kind: 'badge', badge }))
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

/** Übungszeit gutschreiben; ab 5 Minuten zählt der Tag für die Serie */
export function addPractice(seconds: number) {
  const today = dayKey()
  store.set((s) => {
    const sec = (s.activity[today] ?? 0) + seconds
    const st = sec >= 300 && s.streak.last !== today ? streakAfter(s.streak, today) : s.streak
    return { ...s, activity: { ...s.activity, [today]: sec }, streak: st }
  })
}

export function recordPiece(id: string, r: { accuracy: number; tempo: number; stars: number }) {
  store.set((s) => {
    const old = s.pieces[id]
    const interval = r.stars >= 3 ? Math.min(30, Math.max(2, (old?.interval ?? 1) * 2)) : r.stars === 2 ? Math.max(1, Math.min(5, old?.interval ?? 2)) : 1
    const better = !old || r.stars > old.stars || (r.stars === old.stars && r.tempo >= old.tempo)
    return {
      ...s, pieces: {
        ...s.pieces, [id]: {
          stars: Math.max(old?.stars ?? 0, r.stars), accuracy: Math.max(old?.accuracy ?? 0, r.accuracy), tempo: better ? r.tempo : old!.tempo,
          plays: (old?.plays ?? 0) + 1, last: Date.now(), interval, due: addDays(dayKey(), interval),
        },
      },
    }
  })
}

export function recordNote(midi: number, clef: 'treble' | 'bass', ok: boolean) {
  const k = `${clef}${midi}`
  store.set((s) => {
    const o = s.noteStats[k] ?? { ok: 0, bad: 0, streak: 0 }
    return { ...s, noteStats: { ...s.noteStats, [k]: { ok: o.ok + (ok ? 1 : 0), bad: o.bad + (ok ? 0 : 1), streak: ok ? o.streak + 1 : 0 } } }
  })
}
