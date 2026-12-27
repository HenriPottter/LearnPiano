import type { PieceDef } from '../music/score.ts'
import type { Step } from './types.ts'

const line = (id: string, title: string, tempo: number, rh: string): PieceDef => ({ id, title, key: 'C', time: [4, 4], tempo, rh })

/** Probelektion: die ersten Töne auf der B-Trompete. Die Melodie ist selbst geschrieben. */
export const TRIAL: { id: string; title: string; goal: string; steps: Step[] } = {
  id: 't-probe', title: 'Deine ersten Töne', goal: 'Du greifst C, D und E und spielst eine kleine Melodie.',
  steps: [
    { t: 'text', title: 'Stehen, halten, atmen', body: 'Stell dich locker hin oder setz dich aufrecht auf die Stuhlkante. Die Schultern hängen.\n\nDie **linke Hand** trägt die Trompete und fasst um die drei Ventile. Die **rechte Hand** trägt nicht mit: Zeige-, Mittel- und Ringfinger liegen rund auf den Knöpfen.\n\n- Steck das Mundstück mit einer kleinen Drehung ins Rohr, ohne es hineinzuschlagen.\n- Halt die Trompete fast waagerecht, die Ellbogen ein Stück vom Körper weg.\n- Atme tief durch den Mund ein. Der Bauch wird weit, die Schultern bleiben unten.' },
    { t: 'grips', title: 'Drei Griffe', body: 'Zeigefinger, Mittelfinger und Ringfinger gehören zu den Ventilen **1, 2 und 3**. Tippe sie hier an und drück sie auf deiner Trompete mit.', notes: [60, 62, 64], count: 5 },
    { t: 'tone', title: 'Der erste Ton', body: 'Leg die Lippen zusammen wie bei einem **M** und setz das Mundstück in die Mitte, ohne zu drücken. Drück kein Ventil. Atme ein und blas, bis die Lippen summen.', notes: [60, 67] },
    { t: 'text', title: 'So stehen die drei Töne in den Noten', body: 'Je höher die Note, desto höher der Ton. **C** hat eine eigene kleine Linie unter dem System, **D** hängt direkt darunter, **E** liegt auf der untersten Linie.\n\nEin schwarzer Kopf dauert **einen** Schlag, ein weißer mit Hals **zwei**, ein weißer ohne Hals **vier**.', score: line('t-lesen', 'C, D und E', 66, 'c4/4 d4 e4/2 | c4/1') },
    { t: 'play', title: 'Drei Töne', body: 'Für D und E brauchst du die Lippen nur ein wenig fester als für C. Hör dir jeden Ton vorher an, dann triffst du ihn leichter.', piece: line('t-drei', 'Drei Töne', 66, 'c4/2 d4 | e4/1 | e4/2 d4 | c4/1') },
    { t: 'play', title: 'Deine erste Melodie', body: 'Beginn jeden Ton mit der Zunge, als würdest du leise **tü** sagen. Atme nach jeder langen Note.', piece: line('t-melodie', 'Morgens am Fenster', 72, 'c4/4 d4 e4/2 | d4/4 e4 d4/2 | c4/4 d4 e4 d4 | c4/1') },
  ],
}
/** Schritte, die entfallen, wenn jemand schon Noten liest. Die Nummern der übrigen bleiben, damit eine angefangene Lektion passt. */
const READING = 3
export const trialSteps = (reads: boolean | null) => TRIAL.steps.map((step, no) => ({ step, no })).filter((x) => !(reads && x.no === READING))
