import { LESSONS, stepsFor, UNITS, type Lesson, type Step } from './index.ts'
import { NEW_TOPICS } from './topics.ts'

export type SkillId = 'noten' | 'blatt' | 'rhythmus' | 'gehoer' | 'technik' | 'tonleitern' | 'haende' | 'akkorde' | 'begleiten' | 'impro' | 'ausdruck' | 'repertoire'

export interface SkillDef {
  id: SkillId
  name: string
  /** Worum es geht, in einem Satz */
  text: string
  /** Schwierigkeit der Stufen 1–5 auf der alten Kapitelskala 1–10 */
  grades: number[]
  /** Was du auf der jeweiligen Stufe kannst */
  can: string[]
  /** Themen je Stufe */
  topics: string[][]
  /** Voraussetzungen je Stufe: [Kompetenz, bestandene Stufe] */
  needs?: Partial<Record<number, [SkillId, number][]>>
}

export const TOP = 5

export const SKILLS: SkillDef[] = [
  {
    id: 'noten', name: 'Notenlesen', text: 'Du siehst eine Note und deine Hand weiß, wohin.', grades: [2, 4, 6, 8, 10],
    can: ['C bis G in beiden Schlüsseln', 'Zwei Oktaven mit schwarzen Tasten', 'Hilfslinien über und unter dem System', 'Intervalle und Akkorde auf einen Blick', 'Vier Oktaven in jeder Tonart'],
    topics: [['u1-2', 'u2-1'], ['u3-6'], ['noten-3'], ['noten-4'], ['noten-5']],
  },
  {
    id: 'blatt', name: 'Blattspiel', text: 'Du spielst neue Noten sofort, ohne sie vorher zu üben.', grades: [2, 4, 6, 8, 10],
    can: ['Eine neue Zeile im Fünftonraum ohne Anhalten', 'Achtel über liegenden Bässen', 'Zwei Systeme in vier Tonarten', 'Zeilen mit bis zu drei Vorzeichen', 'Unbekannte Stücke selbst erschließen'],
    topics: [['blatt-1'], ['blatt-2'], ['blatt-3'], ['blatt-4'], ['u10-4']],
    needs: { 1: [['noten', 1]], 3: [['noten', 2]], 4: [['noten', 3]], 5: [['noten', 4]] },
  },
  {
    id: 'rhythmus', name: 'Rhythmus', text: 'Du hältst den Puls und triffst jede Dauer.', grades: [2, 4, 6, 8, 10],
    can: ['Viertel, Halbe, Ganze und Pausen', 'Achtel und punktierte Viertel', 'Der 6/8-Takt in zwei Wellen', 'Synkopen und Ragtime', 'Sechzehntel, Triolen und der Wechsel'],
    topics: [['u1-3', 'u1-4'], ['u3-1', 'u3-2'], ['rhythmus-3'], ['u7-4', 'u8-6'], ['rhythmus-5']],
  },
  {
    id: 'gehoer', name: 'Gehör', text: 'Du erkennst, was klingt, ohne auf die Tasten zu schauen.', grades: [2, 4, 6, 8, 10],
    can: ['Höher oder tiefer, Schritt oder Sprung', 'Sekunde, Terz, Quinte und Oktave', 'Dur und Moll', 'Eins, Vier und Fünf im Lied', 'Drei Arten von Septakkorden'],
    topics: [['gehoer-1'], ['u3-4'], ['gehoer-3'], ['gehoer-4'], ['gehoer-5']],
  },
  {
    id: 'technik', name: 'Technik', text: 'Deine Finger tun locker und gleichmäßig, was du willst.', grades: [2, 4, 6, 8, 10],
    can: ['Lockere Haltung, fünf Finger je Hand', 'Jeder Finger für sich', 'Doppelgriffe und Tonwiederholungen', 'Sechzehntel ohne Anspannung', 'Schnelle Läufe in beiden Händen'],
    topics: [['u1-1', 'u2-2'], ['technik-2'], ['technik-3'], ['u9-1'], ['u10-1']],
    needs: { 4: [['tonleitern', 1]], 5: [['tonleitern', 3]] },
  },
  {
    id: 'tonleitern', name: 'Tonleitern', text: 'Du kennst die Tonarten in den Fingern, nicht nur auf dem Papier.', grades: [5, 6, 7, 8, 10],
    can: ['C-Dur mit beiden Händen', 'G-Dur und F-Dur', 'a-, d- und g-Moll', 'D, A und B über zwei Oktaven', 'Einmal um den Quintenzirkel'],
    topics: [['u5-1', 'u5-2'], ['u5-3', 'u5-4'], ['u6-1', 'u6-5'], ['tonleitern-4'], ['tonleitern-5']],
    needs: { 1: [['haende', 1]] },
  },
  {
    id: 'haende', name: 'Beide Hände', text: 'Deine Hände spielen Verschiedenes und bleiben zusammen.', grades: [2, 4, 6, 8, 10],
    can: ['Melodie über liegenden Bässen', 'Parallel- und Gegenbewegung', 'Eine linke Hand, die sich bewegt', 'Variationen über einem festen Bass', 'Zwei unabhängige Stimmen'],
    topics: [['u2-3', 'u2-4', 'u2-5'], ['u3-3'], ['u5-5'], ['u7-6'], ['u9-6']],
    needs: { 1: [['noten', 1]], 3: [['noten', 2]], 5: [['noten', 3]] },
  },
  {
    id: 'akkorde', name: 'Akkorde', text: 'Du liest ein Symbol und greifst den Klang.', grades: [4, 5, 7, 8, 10],
    can: ['C-, F- und G-Dur', 'Dur und Moll mit kurzen Wegen', 'Umkehrungen, D7, E7 und A7', 'Vorhalte, Nonen und Slash-Akkorde', 'Zwei – fünf – eins'],
    topics: [['u4-1'], ['u4-2', 'u4-3'], ['akkorde-3'], ['u7-5'], ['u8-5']],
    needs: { 1: [['haende', 1]] },
  },
  {
    id: 'begleiten', name: 'Begleiten', text: 'Du trägst ein Lied, ohne dass jede Note dasteht.', grades: [4, 5, 7, 8, 10],
    can: ['Walzerbass und gebrochene Akkorde', 'Begleiten nach Akkordsymbolen', 'Arpeggien und die vier Pop-Akkorde', 'Pop-Groove und Balladenbass', 'Einen Song frei begleiten'],
    topics: [['u4-4', 'u4-5'], ['u4-6'], ['u6-3', 'u7-1'], ['u7-2', 'u7-3'], ['u7-7']],
    needs: { 1: [['akkorde', 1]], 2: [['akkorde', 2]], 4: [['akkorde', 3]] },
  },
  {
    id: 'impro', name: 'Improvisieren', text: 'Du erfindest beim Spielen, und es passt zur Begleitung.', grades: [4, 6, 8, 9, 10],
    can: ['Fünf Töne über einer Begleitung', 'Frage und Antwort', 'Der 12-Takt-Blues', 'Blues-Tonleiter und Shuffle-Bass', 'Walking Bass und eigene Soli'],
    topics: [['impro-1'], ['impro-2'], ['u8-1'], ['u8-2', 'u8-3'], ['u8-4']],
    needs: { 1: [['akkorde', 1]], 3: [['akkorde', 3]] },
  },
  {
    id: 'ausdruck', name: 'Ausdruck', text: 'Du entscheidest, wie es klingt: laut, leise, gebunden, mit Pedal.', grades: [3, 6, 7, 9, 10],
    can: ['Laut, leise, gebunden und kurz', 'Das Pedal sauber wechseln', 'Ein Charakterstück gestalten', 'Klangflächen mit Pedal', 'Leise Akkorde unter einer langen Melodie'],
    topics: [['u3-5'], ['u6-2'], ['u6-6'], ['u9-5', 'u10-2'], ['u10-3', 'u10-5']],
    needs: { 1: [['haende', 1]], 2: [['akkorde', 1]], 4: [['haende', 3]], 5: [['haende', 4]] },
  },
  {
    id: 'repertoire', name: 'Repertoire', text: 'Du hast Stücke, die du jederzeit spielen kannst.', grades: [2, 4, 6, 9, 10],
    can: ['Eine Melodie in Abschnitten lernen', 'Lieder mit beiden Händen behalten', 'Ganze Stücke wie das Menuett in G', 'Mozart und Für Elise', 'Eine Sonatine und dein eigenes Programm'],
    topics: [['u1-5'], ['repertoire-2'], ['u5-6', 'u6-4'], ['u9-2', 'u9-3', 'u9-4'], ['u9-7', 'u10-6']],
    needs: { 2: [['haende', 1]], 3: [['haende', 2]], 4: [['haende', 3], ['noten', 3]], 5: [['haende', 4], ['noten', 4]] },
  },
]
export const SKILL_IDS = SKILLS.map((s) => s.id)
const byId = new Map(SKILLS.map((s) => [s.id, s]))
export const skillDef = (id: SkillId) => byId.get(id)!
export const isSkill = (id: unknown): id is SkillId => typeof id === 'string' && byId.has(id as SkillId)

export interface Topic extends Lesson {
  skill: SkillId
  level: number
  /** Platz in der bewährten Reihenfolge des alten Lehrgangs: Kapitel und Nachkomma */
  order: number
  /** Schwierigkeit 1–10 für Hilfen und Tonnamen */
  grade: number
}

/** Platz der neuen Themen zwischen den alten Lektionen (Kapitel 3, Lektion 4 = 3.4) */
const ORDER: Record<string, number> = {
  'gehoer-1': 1.25, 'blatt-1': 2.6, 'technik-2': 3.65, 'gehoer-3': 4.25, 'blatt-2': 4.35, 'impro-1': 4.65, 'repertoire-2': 4.7, 'rhythmus-3': 5.45, 'technik-3': 5.65,
  'impro-2': 6.15, 'noten-3': 6.25, 'akkorde-3': 6.35, 'gehoer-4': 6.45, 'blatt-3': 6.55, 'noten-4': 7.45, 'tonleitern-4': 7.75, 'blatt-4': 8.45, 'gehoer-5': 8.55,
  'rhythmus-5': 9.25, 'noten-5': 9.55, 'tonleitern-5': 9.65,
}

export const TOPICS: Topic[] = SKILLS.flatMap((s) => s.topics.flatMap((ids, k) => ids.map((id): Topic => {
  const old = LESSONS.find((l) => l.id === id)
  if (old) {
    const unit = UNITS.indexOf(old.unit) + 1
    return { id, title: old.title, goal: old.goal, steps: old.steps, skill: s.id, level: k + 1, order: unit + old.no / 10, grade: unit }
  }
  const t = NEW_TOPICS.find((x) => x.id === id)
  if (!t) throw new Error(`Thema fehlt: ${id}`)
  return { ...t, skill: s.id, level: k + 1, order: ORDER[id], grade: s.grades[k] }
}))).sort((a, b) => a.order - b.order)

const topicMap = new Map(TOPICS.map((t) => [t.id, t]))
export const topicById = (id: string) => topicMap.get(id)
export const topicsOf = (skill: SkillId, level: number) => (skillDef(skill).topics[level - 1] ?? []).map((id) => topicMap.get(id)!)

export const topicSteps = (id: string, depths: number[]): Step[] => {
  const t = topicMap.get(id)
  return t ? stepsFor(t, 3).filter((x) => depths.includes(x.depth ?? 1)) : []
}
