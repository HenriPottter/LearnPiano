import { arpeggioExercise, progression, scaleExercise, seeded, sightReading } from '../music/generate.ts'
import type { PieceDef } from '../music/score.ts'
import { ex, exL, type KeyFig, type Lesson } from './types.ts'

/** Feste, aber unbekannte Zeile fürs Blattspiel */
const line = (seed: number, level: number, hand: 'R' | 'L' | 'both', title: string): PieceDef => ({ ...sightReading(seeded(seed * 7919 + 5), { level, hand }), id: `zeile-${level}-${seed}`, title })

const PENTA: KeyFig = { from: 60, to: 76, keys: [[60, 'C'], [62, 'D'], [64, 'E'], [67, 'G'], [69, 'A'], [72, 'C'], [74, 'D'], [76, 'E']].map(([m, label]) => ({ m: m as number, label: label as string })) }

/** Themen, die es im alten Lehrgang nicht gab. Sie füllen die Lücken in den Kompetenzen. */
export const NEW_TOPICS: Lesson[] = [
  // ------------------------------------------------------------ Notenlesen
  {
    id: 'noten-3', title: 'Hilfslinien lesen', goal: 'Du liest hohe und tiefe Töne, ohne Linien abzuzählen.',
    steps: [
      { t: 'text', title: 'Drei Anker statt Abzählen', body: 'Hilfslinien verlängern das Notensystem nach oben und unten. Statt jedes Mal zu zählen, merkst du dir drei Anker:\n\n- **Mittleres C:** eine Hilfslinie unter dem Violinschlüssel, eine über dem Bassschlüssel\n- **Hohes C:** zwei Hilfslinien über dem Violinschlüssel\n- **Tiefes C:** zwei Hilfslinien unter dem Bassschlüssel\n\nDas Bild ist spiegelbildlich. Von jedem Anker aus gehst du nur noch ein, zwei Schritte.', score: ex('Die drei C', 'C', [4, 4], 60, 'c4/2 c6 | r/1', 'r/1 | c4/2 c2') },
      { t: 'drill', title: 'Oben: vom C zum hohen C', kind: 'notes', cfg: { clef: 'treble', from: 72, to: 84, count: 12 } },
      { t: 'drill', title: 'Unten: vom C zum tiefen C', kind: 'notes', cfg: { clef: 'bass', from: 36, to: 48, count: 12 } },
      { t: 'play', depth: 2, title: 'Über den Rand hinaus', body: 'Lies zuerst nur die Töne auf Hilfslinien laut vor. Dann spielst du.', piece: ex('Über den Rand', 'C', [4, 4], 66, 'c5/4@1 e5@2 g5@3 c6@5 | b5/2@4 g5@2 | a5/4@3 g5@2 f5@1 a5@3 | g5/1@2', 'c3/1@1 | g2@4 | f2@5 | c2@5') },
      { t: 'quiz', depth: 2, title: 'Anker abrufen', qs: [
        { q: 'Welcher Ton liegt auf der zweiten Hilfslinie über dem Violinschlüssel?', a: ['Das hohe A', 'Das hohe C', 'Das hohe E'], c: 1 },
        { q: 'Welcher Ton liegt auf der ersten Hilfslinie unter dem Bassschlüssel?', a: ['E', 'G', 'C'], c: 0, why: 'Die unterste Linie ist G, darunter kommen F und E.' },
        { q: 'Wo steht das mittlere C im Bassschlüssel?', a: ['Auf der obersten Linie', 'Im zweiten Zwischenraum', 'Auf der ersten Hilfslinie darüber'], c: 2 },
      ] },
      { t: 'drill', depth: 3, title: 'Vertiefung: Alles gemischt', kind: 'notes', cfg: { clef: 'both', from: 36, to: 84, count: 18 } },
    ],
  },
  {
    id: 'noten-4', title: 'Griffe als Bild lesen', goal: 'Du erkennst Intervalle und Akkorde an ihrer Form.',
    steps: [
      { t: 'text', title: 'Formen statt Einzeltöne', body: 'Wer flüssig liest, buchstabiert Akkorde nicht. Er erkennt ihre **Form**:\n\n- **Terz:** zwei benachbarte Linien oder zwei benachbarte Zwischenräume\n- **Quinte:** dasselbe, aber eine Linie oder ein Zwischenraum bleibt frei\n- **Oktave:** die eine Note auf einer Linie, die andere im Zwischenraum\n- **Grundstellung:** drei Noten dicht übereinander, alle auf Linien oder alle in Zwischenräumen\n- **Umkehrung:** Zwischen zwei Noten klafft eine Lücke. Der Ton **über** der Lücke ist der Grundton.', score: ex('Lage erkennen', 'C', [4, 4], 60, '[c4 e4 g4]/2 [e4 g4 c5] | [g4 c5 e5]/1') },
      { t: 'quiz', title: 'Lücke suchen', qs: [
        { q: 'Drei Noten liegen auf drei benachbarten Linien. Was ist das?', a: ['Eine Umkehrung', 'Ein Dreiklang in Grundstellung', 'Ein Ausschnitt einer Tonleiter'], c: 1 },
        { q: 'Im Akkord ist eine Lücke. Wo liegt der Grundton?', a: ['Direkt über der Lücke', 'Direkt unter der Lücke', 'Immer ganz unten'], c: 0 },
        { q: 'Zwei Noten: eine auf einer Linie, eine sieben Schritte höher im Zwischenraum. Was ist das?', a: ['Eine Quinte', 'Eine Sexte', 'Eine Oktave'], c: 2 },
      ] },
      { t: 'play', title: 'Griffe vom Blatt', body: 'Sag vor jedem Griff, ob er in Grundstellung steht oder umgekehrt ist.', piece: ex('Griffe vom Blatt', 'C', [4, 4], 60, '[c4 e4 g4]/2@1.3.5 [c4 f4 a4]@1.3.5 | [d4 g4 b4]@1.3.5 [e4 g4 c5]@1.2.5 | [f4 a4 c5]@1.3.5 [e4 g4 c5]@1.2.5 | [d4 g4 b4]@1.3.5 [c4 e4 g4]@1.3.5', 'c3/2 f3 | g3 c3 | f3 c3 | g3 c3') },
      { t: 'drill', depth: 2, title: 'Dieselben Akkorde nach Symbol', kind: 'chords', cfg: { names: ['C', 'F', 'G', 'Am', 'Dm', 'Em'], inversions: true, count: 10 } },
      { t: 'drill', depth: 2, title: 'Einzeltöne im großen Bereich', kind: 'notes', cfg: { clef: 'both', from: 40, to: 81, black: true, count: 16 } },
      { t: 'play', depth: 3, title: 'Vertiefung: Vierstimmig lesen', body: 'Lies jeden Klang von unten nach oben. Zwischen zwei Klängen bewegt sich oft nur ein Finger.', piece: ex('Kleiner Choral', 'C', [4, 4], 54, '[e4 g4]/4 [f4 a4] [e4 g4]/2 | [d4 f4]/4 [e4 g4] [d4 f4]/2 | [c4 e4]/4 [e4 g4] [f4 a4] [e4 g4] | [d4 g4]/2 [c4 e4]', '[c3 g3]/4 [c3 a3] [c3 g3]/2 | [b2 g3]/4 [c3 g3] [b2 g3]/2 | [a2 a3]/4 [g2 g3] [f3 c4] [e3 c4] | [g3 b3]/2 [c3 g3]') },
    ],
  },
  {
    id: 'noten-5', title: 'Vier Oktaven, jede Tonart', goal: 'Du liest Vorzeichen als Tonart statt als Einzelfälle.',
    steps: [
      { t: 'text', title: 'Die Tonart zuerst', body: 'Vorzeichen am Zeilenanfang kommen immer in derselben Reihenfolge:\n\n- **Kreuze:** Fis – Cis – Gis – Dis – Ais\n- **B:** B – Es – As – Des – Ges\n\nDaraus liest du die Dur-Tonart ab:\n\n- Bei Kreuzen liegt sie **einen Halbton über dem letzten Kreuz**. Fis, Cis, Gis: also A-Dur.\n- Bei mehreren B ist sie **das vorletzte B**. B, Es, As: also Es-Dur.\n\nEin Vorzeichen mitten im Takt gilt nur bis zum Taktstrich und nur in seiner Oktave.' },
      { t: 'drill', title: 'Vier Oktaven', kind: 'notes', cfg: { clef: 'both', from: 36, to: 88, black: true, count: 16 } },
      { t: 'play', title: 'Drei Kreuze', body: 'Fis, Cis und Gis gelten in jeder Oktave. Leg die Hand einmal stumm auf die Töne.', piece: ex('In A-Dur', 'A', [4, 4], 72, 'a4/4@1 c#5@3 e5@5 c#5@3 | d5@4 b4@2 g#4@1 b4@2 | c#5@4 a4@2 b4@3 g#4@1 | a4/1@2', 'a2/2@5 e3@1 | e3@1 b2@4 | f#3@1 e3@2 | a2/1@5') },
      { t: 'play', depth: 2, title: 'Drei B', piece: ex('In Es-Dur', 'Eb', [4, 4], 72, 'g4/4@3 ab4@4 bb4@5 g4@3 | f4/2@2 eb4@1 | ab4/4@4 g4@3 f4@2 ab4@4 | g4/1@3', 'eb3/2@5 bb3@1 | bb2@5 eb3@2 | f3@2 bb2@5 | eb3/1@2') },
      { t: 'quiz', depth: 2, title: 'Tonart ablesen', qs: [
        { q: 'Am Zeilenanfang stehen drei Kreuze. Welche Dur-Tonart ist das?', a: ['D-Dur', 'E-Dur', 'A-Dur'], c: 2, why: 'Das letzte Kreuz ist Gis, einen Halbton darüber liegt A.' },
        { q: 'Am Zeilenanfang stehen zwei B. Welche Dur-Tonart ist das?', a: ['B-Dur', 'F-Dur', 'Es-Dur'], c: 0, why: 'Bei B und Es ist das vorletzte ein B.' },
        { q: 'Mitten im Takt steht ein Kreuz. Wie lange gilt es?', a: ['Nur für diese eine Note', 'Bis zum Taktstrich', 'Bis zum Ende der Zeile'], c: 1 },
      ] },
      { t: 'play', depth: 3, title: 'Vertiefung: Dichte Akkorde', body: 'Chopins c-Moll-Prélude ist voller Vorzeichen. Lies jeden Akkord in Ruhe, das Tempo ist hier unwichtig.', piece: 'chopin-20', bars: [0, 3], tempo: 50 },
    ],
  },
  // ------------------------------------------------------------ Blattspiel
  {
    id: 'blatt-1', title: 'Nicht anhalten', goal: 'Du spielst eine neue Zeile bis zum Ende durch.',
    steps: [
      { t: 'text', title: 'Was Blattspiel ist', body: 'Blattspiel heißt: Noten sehen und sofort spielen, ohne sie vorher zu üben. Hier zählt nicht jeder Ton. Es zählt, dass du **im Takt bleibst**.\n\n- Schau vor dem Start auf Schlüssel, Taktart und ersten Ton\n- Leg die Hand in Lage und zähl einen ganzen Takt vor\n- Falscher Ton? **Weiterspielen.** Zurückgehen gilt nicht\n- Schau auf die Noten, nicht auf die Hände' },
      { t: 'play', title: 'Neue Zeile, rechte Hand', body: 'Geh die Zeile erst in Ruhe durch. Beim Vorspielen zählt, dass du nicht anhältst, auch wenn ein Ton danebengeht.', piece: line(1, 1, 'R', 'Neue Zeile'), tempo: 80 },
      { t: 'play', title: 'Neue Zeile, Hände im Wechsel', piece: line(4, 1, 'both', 'Neue Zeile'), tempo: 80 },
      { t: 'play', depth: 2, title: 'Noch eine Zeile', piece: line(9, 2, 'both', 'Neue Zeile'), tempo: 80 },
      { t: 'check', depth: 2, title: 'Ehrlich geantwortet', items: ['Ich habe vor dem Start einen Takt vorgezählt', 'Nach einem Fehler bin ich nicht zurückgegangen', 'Meine Augen waren fast immer auf den Noten'] },
      { t: 'play', depth: 3, title: 'Vertiefung: Bass zuerst', piece: line(3, 2, 'L', 'Neue Zeile links'), tempo: 80 },
    ],
  },
  {
    id: 'blatt-2', title: 'Einen Takt voraus', goal: 'Deine Augen sind weiter als deine Finger.',
    steps: [
      { t: 'text', title: 'Voraus schauen', body: 'Die Note, die gerade klingt, brauchst du nicht mehr anzusehen. Gute Blattspieler lesen mindestens **einen Schlag voraus**, bei langen Noten einen ganzen Takt.\n\nSo übst du das:\n\n- Während eine Halbe klingt, liest du schon den nächsten Takt\n- Erkenne **Gruppen**: ein Stück Tonleiter, ein Sprung, eine Wiederholung\n- Deck den Takt, den du gerade spielst, mit einem Zettel ab. Dann musst du vorauslesen' },
      { t: 'play', title: 'Mit Achteln', piece: line(12, 3, 'both', 'Neue Zeile'), tempo: 75 },
      { t: 'play', title: 'Und gleich die nächste', piece: line(21, 3, 'both', 'Neue Zeile'), tempo: 75 },
      { t: 'drill', depth: 2, title: 'Schneller erkennen', kind: 'notes', cfg: { clef: 'both', from: 48, to: 74, black: true, count: 16 } },
      { t: 'play', depth: 2, title: 'Eine dritte Zeile', piece: line(30, 3, 'both', 'Neue Zeile'), tempo: 80 },
      { t: 'play', depth: 3, title: 'Vertiefung: Etwas mehr Bewegung', piece: line(6, 4, 'both', 'Neue Zeile'), tempo: 70 },
    ],
  },
  {
    id: 'blatt-3', title: 'Melodie über Haltetönen', goal: 'Du liest zwei Systeme gleichzeitig.',
    steps: [
      { t: 'text', title: 'Von unten nach oben', body: 'Zwei Systeme auf einmal liest du nicht nacheinander, sondern als **senkrechte Schnitte**: erst der Bass, dann die Melodie darüber.\n\nDie linke Hand hat in diesen Zeilen lange Quinten. Du schaust also nur zu Beginn jedes Takts nach unten und hast danach Zeit für rechts.\n\nWird es zu viel, lass lieber links einen Klang weg, als den Takt zu verlieren.' },
      { t: 'play', title: 'In zwei Systemen', piece: line(2, 4, 'both', 'Neue Zeile'), tempo: 75 },
      { t: 'play', title: 'Andere Tonart', piece: line(17, 4, 'both', 'Neue Zeile'), tempo: 75 },
      { t: 'quiz', depth: 2, title: 'Vor dem Losspielen', qs: [
        { q: 'Eine Stelle wird zu schwer. Was machst du?', a: ['Anhalten und die Töne suchen', 'Links einen Klang weglassen und im Takt bleiben', 'Noch einmal von vorn beginnen'], c: 1 },
        { q: 'Woran orientierst du dein Tempo?', a: ['Am leichtesten Takt', 'Am ersten Takt', 'Am schwersten Takt'], c: 2 },
      ] },
      { t: 'play', depth: 2, title: 'Noch eine Zeile', piece: line(33, 4, 'both', 'Neue Zeile'), tempo: 80 },
      { t: 'play', depth: 3, title: 'Vertiefung: Links bewegt sich auch', piece: line(8, 5, 'both', 'Neue Zeile'), tempo: 65 },
    ],
  },
  {
    id: 'blatt-4', title: 'Vorzeichen zuerst', goal: 'Du spielst neue Zeilen mit zwei und drei Vorzeichen.',
    steps: [
      { t: 'text', title: 'Die zehn Sekunden vor dem Start', body: 'Was du vorher klärst, musst du unterwegs nicht mehr entscheiden:\n\n1. **Tonart:** Welche Töne sind schwarz? Drück sie einmal stumm hinunter\n2. **Taktart** und kürzester Notenwert. Klopf den schwersten Rhythmus einmal\n3. **Größter Sprung:** Wo ist er, und mit welchem Finger landest du?\n4. **Tempo** nach der schwersten Stelle wählen\n\nErst danach zählst du vor.' },
      { t: 'play', title: 'Zwei Vorzeichen', piece: line(5, 5, 'both', 'Neue Zeile'), tempo: 70 },
      { t: 'play', title: 'Und noch einmal neu', piece: line(14, 5, 'both', 'Neue Zeile'), tempo: 70 },
      { t: 'quiz', depth: 2, title: 'Vorbereitet?', qs: [
        { q: 'Die Zeile hat zwei Kreuze. Welche Töne spielst du auf schwarzen Tasten?', a: ['Fis und Cis', 'Fis und Gis', 'Cis und Dis'], c: 0 },
        { q: 'Die Zeile hat zwei B. Welche Töne spielst du auf schwarzen Tasten?', a: ['Es und As', 'B und As', 'B und Es'], c: 2 },
      ] },
      { t: 'play', depth: 2, title: 'Dritte Zeile', piece: line(26, 5, 'both', 'Neue Zeile'), tempo: 75 },
      { t: 'play', depth: 3, title: 'Vertiefung: Größerer Umfang', piece: line(11, 6, 'both', 'Neue Zeile'), tempo: 65 },
    ],
  },
  // ------------------------------------------------------------ Rhythmus
  {
    id: 'rhythmus-3', title: 'Sechs Achtel, zwei Wellen', goal: 'Du fühlst den 6/8-Takt in zwei großen Schlägen.',
    steps: [
      { t: 'text', title: 'Zwei statt sechs', body: 'Im **6/8-Takt** stehen sechs Achtel, aber dein Fuß tippt nur zweimal:\n\n**EINS** zwei drei **VIER** fünf sechs\n\nJeder große Schlag ist eine **punktierte Viertel**, also drei Achtel. Deshalb wiegt dieser Takt wie ein Boot, während der 3/4-Takt dreht.\n\nZähl am Anfang alle sechs. Sobald es fließt, zählst du nur noch die beiden Wellen.' },
      { t: 'drill', title: 'Wellen klopfen', kind: 'rhythm', cfg: { time: [6, 8], tempo: 48, patterns: ['4. 4.', '8 8 8 4.', '4 8 4 8', '8 8 8 8 8 8'] } },
      { t: 'play', title: 'Wiegenschritt', piece: ex('Wiegenschritt', 'C', [6, 8], 50, 'g4/4@5 e4/8@3 g4/4@5 e4/8@3 | f4/4@4 d4/8@2 f4/4.@4 | e4/8@3 f4@4 g4@5 e4/4@3 c4/8@1 | d4/4.@2 c4@1', 'c3/4.@5 g3@1 | b2@5 g3@1 | c3@5 g3@1 | g3@1 c3@5') },
      { t: 'drill', depth: 2, title: 'Mit punktierten Achteln', kind: 'rhythm', cfg: { time: [6, 8], tempo: 50, patterns: ['8. 16 8 4.', '4 8 8 8 8', '8. 16 8 4 8', '4. 8 8 8'] } },
      { t: 'quiz', depth: 2, title: 'Große und kleine Schläge', qs: [
        { q: 'Wie viele große Schläge hat ein 6/8-Takt?', a: ['Drei', 'Zwei', 'Sechs'], c: 1 },
        { q: 'Welche Note füllt einen großen Schlag genau?', a: ['Eine punktierte Viertel', 'Eine Viertel', 'Eine Halbe'], c: 0 },
      ] },
      { t: 'drill', depth: 3, title: 'Vertiefung: Dreimal zwei statt zweimal drei', body: 'Drei Viertel füllen denselben Takt, liegen aber quer zu den Wellen. Diese Verschiebung heißt **Hemiole**.', kind: 'rhythm', cfg: { time: [6, 8], tempo: 48, patterns: ['4. 4.', '4 4 4', '8 8 8 4 8', '4 4 8 8'] } },
    ],
  },
  {
    id: 'rhythmus-5', title: 'Zwei, drei, vier pro Schlag', goal: 'Du wechselst sicher zwischen Achteln, Triolen und Sechzehnteln.',
    steps: [
      { t: 'text', title: 'Der Wechsel ist das Schwere', body: 'Ein Schlag lässt sich in zwei, drei oder vier gleiche Teile schneiden. Jede Teilung für sich ist leicht. Schwer ist der **Wechsel**, weil die Finger gern im alten Tempo weiterlaufen.\n\nSprich dir Silben vor, dann stimmt die Teilung von selbst:\n\n- Achtel: **ta-ke**\n- Triole: **ta-ke-ti**\n- Sechzehntel: **ta-ka-di-mi**\n\nDie erste Silbe fällt immer genau auf den Klick.' },
      { t: 'drill', title: 'Teilungen klopfen', kind: 'rhythm', cfg: { time: [2, 4], tempo: 58, patterns: ['8 8 8t 8t 8t', '4 16 16 16 16', '8t 8t 8t 16 16 16 16', '16 16 16 16 8 8'] } },
      { t: 'play', title: 'Zwei, drei, vier am Klavier', piece: ex('Zwei, drei, vier', 'C', [4, 4], 56, 'c4/4@1 e4/8@3 g4@5 {3 e4/8@3 f4@4 g4@5 } e4/4@3 | g4/16@5 f4@4 e4@3 d4@2 c4/4@1 {3 d4/8@2 e4@3 f4@4 } e4/4@3 | d4/8@2 f4@4 {3 e4/8@3 d4@2 c4@1 } d4/16@2 e4@3 f4@4 d4@2 g4/4@5 | c4/1@1', 'c3/1@5 | g3@1 | g3 | c3@5') },
      { t: 'drill', depth: 2, title: 'Synkopen in Sechzehnteln', kind: 'rhythm', cfg: { time: [2, 4], tempo: 58, patterns: ['16 8 16 4', '16 8 16 8 8', '8. 16 16 8 16', '8 16 16 16 8 16'] } },
      { t: 'drill', depth: 3, title: 'Vertiefung: Alles in einem Takt', kind: 'rhythm', cfg: { time: [3, 4], tempo: 66, patterns: ['8t 8t 8t 8 8 4', '16 16 16 16 4 8t 8t 8t', '4. 16 16 8 8', '8. 16 8t 8t 8t 4'] } },
    ],
  },
  // ------------------------------------------------------------ Gehör
  {
    id: 'gehoer-1', title: 'Höher, tiefer, Schritt, Sprung', goal: 'Du hörst, wohin eine Melodie geht.',
    steps: [
      { t: 'text', title: 'Erst summen, dann entscheiden', body: 'Dein Ohr lernt über deine Stimme. Summ den ersten Ton mit, dann den zweiten: Muss die Stimme **hinauf** oder **hinunter**?\n\nDanach hörst du auf die Entfernung:\n\n- **Schritt:** die Nachbartaste, wie am Anfang von *Alle meine Entchen*\n- **Sprung:** Dazwischen bleiben Tasten frei, wie am Anfang von *Hänschen klein*' },
      { t: 'drill', title: 'Höher oder tiefer?', kind: 'ear', cfg: { mode: 'direction', count: 8 } },
      { t: 'drill', title: 'Schritt oder Sprung?', kind: 'ear', cfg: { mode: 'steps', count: 8 } },
      { t: 'play', depth: 2, title: 'Hören, dann spielen', body: 'Tippe auf „Anhören“ und schau dabei nicht in die Noten. Wo springt die Melodie? Spiel sie danach.', piece: 'haenschen', bars: [0, 3] },
      { t: 'drill', depth: 3, title: 'Vertiefung: Länger dranbleiben', kind: 'ear', cfg: { mode: 'steps', count: 14 } },
    ],
  },
  {
    id: 'gehoer-3', title: 'Hell oder dunkel', goal: 'Du erkennst Dur und Moll an der Farbe.',
    steps: [
      { t: 'text', title: 'Eine Taste macht den Unterschied', body: 'Dur und Moll unterscheiden sich nur im **mittleren Ton**. Vom Grundton bis dorthin sind es in Dur vier Halbtöne, in Moll drei.\n\nViele hören Dur als hell und Moll als dunkel. Verlass dich aber nicht auf die Stimmung allein: Summ den mittleren Ton heraus und vergleiche ihn mit dem Grundton.', kb: { from: 60, to: 72, keys: [{ m: 60, label: 'C' }, { m: 63, label: 'Es', hand: 'L' }, { m: 64, label: 'E' }, { m: 67, label: 'G' }] } },
      { t: 'drill', title: 'Dur oder Moll?', kind: 'ear', cfg: { mode: 'majmin', count: 8 } },
      { t: 'play', title: 'Selbst verwandeln', body: 'Nur der mittlere Finger rutscht. Hör nach jedem Wechsel kurz hin.', piece: ex('Hell und dunkel im Wechsel', 'C', [4, 4], 58, '[c4 e4 g4]/2@1.3.5 [c4 eb4 g4]@1.3.5 | [f4 a4 c5]@1.3.5 [f4 ab4 c5]@1.3.5 | [g4 b4 d5]@1.3.5 [g4 bb4 d5]@1.3.5 | [c4 e4 g4]/1@1.3.5', 'c3/1 | f3 | g3 | c3') },
      { t: 'drill', depth: 2, title: 'Und wieder das Ohr', kind: 'ear', cfg: { mode: 'majmin', count: 12 } },
      { t: 'drill', depth: 2, title: 'Paare greifen', kind: 'chords', cfg: { names: ['C', 'Cm', 'F', 'Fm', 'G', 'Gm'], count: 8 } },
      { t: 'drill', depth: 3, title: 'Vertiefung: Intervalle auffrischen', kind: 'ear', cfg: { mode: 'intervals', count: 10 } },
    ],
  },
  {
    id: 'gehoer-4', title: 'Eins, Vier oder Fünf', goal: 'Du hörst, auf welcher Stufe ein Lied gerade steht.',
    steps: [
      { t: 'text', title: 'Drei Orte im Lied', body: 'Die meisten Lieder bewegen sich zwischen drei Akkorden. Sie heißen nach ihrer Stufe in der Tonleiter:\n\n- **Eins** ist zu Hause. Hier könnte das Lied enden\n- **Vier** öffnet sich, ohne zu drängen\n- **Fünf** zieht zurück nach Hause\n\nHör auf den **Bass**: Von der Eins aus steigt er zur Vier um eine Quarte und zur Fünf um eine Quinte.' },
      { t: 'play', title: 'Den Weg spielen', piece: progression('hoer-145', 'Eins, Vier, Fünf', 'C', ['C', 'F', 'C', 'G', 'C'], 'half', 66) },
      { t: 'drill', title: 'Welche Stufe folgt?', kind: 'ear', cfg: { mode: 'function', count: 8 } },
      { t: 'play', depth: 2, title: 'Derselbe Weg in G', piece: progression('hoer-145g', 'Eins, Vier, Fünf in G', 'G', ['G', 'C', 'G', 'D', 'G'], 'half', 66) },
      { t: 'drill', depth: 2, title: 'Noch zwölf Fragen', kind: 'ear', cfg: { mode: 'function', count: 12 } },
      { t: 'jam', depth: 3, title: 'Vertiefung: Nur der Grundton', body: 'Schau nicht auf das Raster. Hör auf den Bass und spiel nur den Grundton mit, sobald du den Wechsel erkennst.', jam: { chords: ['C', 'F', 'C', 'G'], style: 'ballad', tempo: 66, scale: [0, 5, 7], scaleName: 'die Grundtöne C, F und G', root: 0 } },
    ],
  },
  {
    id: 'gehoer-5', title: 'Drei Septakkorde', goal: 'Du unterscheidest Dominant-, Moll- und großen Septakkord.',
    steps: [
      { t: 'text', title: 'Ein vierter Ton, drei Farben', body: 'Kommt zum Dreiklang die **Septime** dazu, entsteht eine eigene Farbe:\n\n- **C7** drängt weiter. So klingt der Blues\n- **Cm7** ist weich und gelassen\n- **Cmaj7** schwebt, mit einer feinen Reibung zwischen H und C\n\nHör zuerst auf die Terz: hell oder dunkel? Dunkel ist m7. Bei hell entscheidet der oberste Ton: Reibt er am Grundton, ist es maj7.' },
      { t: 'play', title: 'Farben nacheinander', body: 'Von Akkord zu Akkord bewegt sich nur ein Finger.', piece: ex('Drei Farben', 'C', [4, 4], 58, '[c4 e4 g4 b4]/1@1.2.3.5 | [c4 e4 g4 bb4]@1.2.3.5 | [c4 eb4 g4 bb4]@1.2.3.5 | [c4 e4 g4 b4]@1.2.3.5', 'c3/1 | c3 | c3 | c3') },
      { t: 'drill', title: 'Welche Farbe?', kind: 'ear', cfg: { mode: 'sevenths', count: 8 } },
      { t: 'drill', depth: 2, title: 'Dieselben Farben greifen', kind: 'chords', cfg: { names: ['C7', 'Cm7', 'Cmaj7', 'F7', 'Fmaj7', 'Dm7', 'G7'], count: 8 } },
      { t: 'drill', depth: 2, title: 'Zwölf weitere', kind: 'ear', cfg: { mode: 'sevenths', count: 12 } },
      { t: 'drill', depth: 3, title: 'Vertiefung: Stufen auffrischen', kind: 'ear', cfg: { mode: 'function', count: 12 } },
    ],
  },
  // ------------------------------------------------------------ Technik
  {
    id: 'technik-2', title: 'Jeder Finger für sich', goal: 'Der dritte, vierte und fünfte Finger bewegen sich unabhängig.',
    steps: [
      { t: 'text', title: 'Warum der Vierte klemmt', body: 'Der vierte Finger hängt über Sehnenbrücken an seinen Nachbarn. Er wird nie so frei wie der Zeigefinger, aber er lernt, sich **gezielt** zu bewegen.\n\n- Lass ruhende Finger auf den Tasten liegen\n- Spiel langsam und leise, aus dem Fingergrund\n- Hebt sich ein Nachbar mit? Halte an und beginn den Ton neu\n\n**Zieht es im Unterarm, machst du Pause.** Durchhalten bringt hier nichts.' },
      { t: 'play', title: 'Paare rechts', piece: ex('Fingerpaare rechts', 'C', [4, 4], 60, 'c4/8@1 d4@2 c4@1 d4@2 e4@3 f4@4 e4@3 f4@4 | g4@5 f4@4 g4@5 f4@4 e4@3 d4@2 e4@3 d4@2 | c4/1@1') },
      { t: 'play', title: 'Paare links', piece: exL('Fingerpaare links', 'C', [4, 4], 60, 'c3/8@5 d3@4 c3@5 d3@4 e3@3 f3@2 e3@3 f3@2 | g3@1 f3@2 g3@1 f3@2 e3@3 d3@4 e3@3 d3@4 | c3/1@5') },
      { t: 'play', depth: 2, title: 'Beide Hände gespiegelt', body: 'Gleiche Finger spielen gleichzeitig. Die Hände bewegen sich aufeinander zu und voneinander weg.', piece: ex('Gespiegelt', 'C', [4, 4], 56, 'c4/8@1 d4@2 e4@3 d4@2 e4@3 f4@4 g4@5 f4@4 | e4@3 f4@4 e4@3 d4@2 c4/2@1', 'g3/8@1 f3@2 e3@3 f3@2 e3@3 d3@4 c3@5 d3@4 | e3@3 d3@4 e3@3 f3@2 g3/2@1') },
      { t: 'play', depth: 2, title: 'Der Daumen bleibt liegen', body: 'Halte das C mit dem Daumen, während die anderen Finger spielen.', piece: ex('Liegender Daumen', 'C', [4, 4], 58, 'e4/4@3 f4@4 g4@5 f4@4 & c4/1@1 | e4/4@3 f4@4 e4@3 d4@2 & c4/1@1 | e4/4@3 g4@5 f4@4 d4@2 & c4/1@1 | c4/1@1') },
      { t: 'play', depth: 3, title: 'Vertiefung: Akzente auf den schwachen Fingern', piece: ex('Verschobene Akzente', 'C', [4, 4], 60, 'c4/8@1 d4>@2 e4@3 f4>@4 g4@5 f4>@4 e4@3 d4>@2 | c4@1 d4>@2 e4@3 f4>@4 e4@3 d4>@2 c4/4@1', 'c3/8@5 d3>@4 e3@3 f3>@2 g3@1 f3>@2 e3@3 d3>@4 | c3@5 d3>@4 e3@3 f3>@2 e3@3 d3>@4 c3/4@5') },
    ],
  },
  {
    id: 'technik-3', title: 'Doppelgriffe und schnelle Wiederholungen', goal: 'Du spielst Terzen und Tonwiederholungen ohne festen Arm.',
    steps: [
      { t: 'text', title: 'Fallen lassen, nicht drücken', body: 'Bei **Doppelgriffen** sollen beide Töne im selben Moment klingen. Forme den Griff über den Tasten und lass das Gewicht des Arms hineinfallen. Zwischen zwei Griffen löst du kurz.\n\nBei **schnellen Wiederholungen** wechselst du den Finger: **3-2-1**. Jeder Finger wischt leicht zur Handfläche und macht Platz für den nächsten. Das Handgelenk bleibt weich.' },
      { t: 'play', title: 'Terzen rechts', piece: ex('Terzen rechts', 'C', [4, 4], 63, '[c4 e4]/4@1.3 [d4 f4]@2.4 [e4 g4]@3.5 [d4 f4]@2.4 | [c4 e4]@1.3 [e4 g4]@3.5 [d4 f4]@2.4 [c4 e4]@1.3 | [d4 f4]/2@2.4 [e4 g4]@3.5 | [c4 e4]/1@1.3') },
      { t: 'play', title: 'Drei Finger, ein Ton', piece: ex('Fingerwechsel', 'C', [4, 4], 63, 'c5/8@3 c5@2 c5@1 r c5@3 c5@2 c5@1 r | b4@3 b4@2 b4@1 r a4@3 a4@2 a4@1 r | g4@3 g4@2 g4@1 r a4@3 a4@2 b4@3 b4@2 | c5/1@3') },
      { t: 'play', depth: 2, title: 'Terzen links', piece: exL('Terzen links', 'C', [4, 4], 60, '[e3 g3]/4@3.1 [d3 f3]@4.2 [c3 e3]@5.3 [d3 f3]@4.2 | [e3 g3]@3.1 [c3 e3]@5.3 [d3 f3]@4.2 [e3 g3]@3.1 | [d3 f3]/2@4.2 [e3 g3]@3.1 | [c3 e3]/1@5.3') },
      { t: 'play', depth: 2, title: 'Zusammen', piece: ex('Terzen und Puls', 'C', [4, 4], 58, '[e4 g4]/4@3.5 [d4 f4]@2.4 [c4 e4]/2@1.3 | [d4 f4]/4@2.4 [e4 g4]@3.5 [d4 f4]/2@2.4 | [e4 g4]/4@3.5 [d4 f4]@2.4 [c4 e4]@1.3 [d4 f4]@2.4 | [c4 e4]/1@1.3', 'c3/4@5 c3 g3@1 g3 | g3 g3 b2@5 b2 | c3 c3 g3 g3 | c3/1') },
      { t: 'play', depth: 3, title: 'Vertiefung: Sexten', body: 'Sexten öffnen die Hand weiter. Bei Müdigkeit sofort lösen.', piece: ex('Sexten', 'C', [4, 4], 56, '[c4 a4]/2@1.5 [d4 b4]@1.5 | [e4 c5]@1.5 [d4 b4]@1.5 | [c4 a4]@1.5 [b3 g4]@1.5 | [c4 a4]/1@1.5', 'f3/2 g3 | c3 g3 | a2 e3 | f3/1') },
    ],
  },
  // ------------------------------------------------------------ Tonleitern
  {
    id: 'tonleitern-4', title: 'D, A und B über zwei Oktaven', goal: 'Der Daumen wandert zweimal, ohne dass man es hört.',
    steps: [
      { t: 'text', title: 'Weiter wandern', body: 'Über zwei Oktaven setzt der Daumen rechts nach 1-2-3 und nach 1-2-3-4 unter, dann beginnt alles von vorn. Den fünften Finger brauchst du nur ganz oben.\n\n- **D-Dur:** Fis und Cis\n- **A-Dur:** Fis, Cis und Gis\n- **B-Dur:** B und Es. Rechts beginnst du mit dem **zweiten** Finger, denn der Daumen meidet schwarze Tasten\n\nGleichmäßig wird es, wenn du nach jedem Untersatz bewusst **leiser** spielst.' },
      { t: 'play', title: 'D-Dur', piece: scaleExercise('D', { octaves: 2, tempo: 60 }) },
      { t: 'play', title: 'A-Dur', piece: scaleExercise('A', { octaves: 2, tempo: 60 }) },
      { t: 'play', depth: 2, title: 'B-Dur', piece: scaleExercise('Bb', { octaves: 2, tempo: 56 }) },
      { t: 'play', depth: 2, title: 'Dreiklang in D', piece: arpeggioExercise('D', 'both', 80) },
      { t: 'quiz', depth: 2, title: 'Fingersatz', qs: [
        { q: 'Warum beginnt B-Dur rechts mit dem zweiten Finger?', a: ['Weil der Daumen schwarze Tasten meidet', 'Weil es lauter klingt', 'Weil die Tonleiter kürzer ist'], c: 0 },
        { q: 'Welche schwarzen Tasten hat A-Dur?', a: ['Fis und Cis', 'Fis, Cis und Gis', 'Cis, Gis und Dis'], c: 1 },
      ] },
      { t: 'play', depth: 3, title: 'Vertiefung: A-Dur in Gegenbewegung', piece: scaleExercise('A', { contrary: true, tempo: 72 }) },
    ],
  },
  {
    id: 'tonleitern-5', title: 'Einmal um den Quintenzirkel', goal: 'Du kennst die Ordnung hinter allen Tonarten.',
    steps: [
      { t: 'text', title: 'Von Quinte zu Quinte', body: 'Gehst du fünf Töne nach oben, kommt **ein Kreuz** dazu:\n\nC – G – D – A – E – H\n\nGehst du fünf Töne nach unten, kommt **ein B** dazu:\n\nC – F – B – Es – As – Des\n\nZu jeder Dur-Tonart gehört eine Moll-Tonart mit denselben Vorzeichen. Sie liegt **drei Halbtöne tiefer**: C-Dur und a-Moll, D-Dur und h-Moll, Es-Dur und c-Moll.' },
      { t: 'play', title: 'E-Dur, vier Kreuze', piece: scaleExercise('E', { octaves: 2, tempo: 60 }) },
      { t: 'play', title: 'Es-Dur, drei B', piece: scaleExercise('Eb', { octaves: 2, tempo: 56 }) },
      { t: 'play', depth: 2, title: 'c-Moll harmonisch', piece: scaleExercise('Cm', { octaves: 2, harmonic: true, tempo: 56 }) },
      { t: 'quiz', depth: 2, title: 'Im Kreis gedacht', qs: [
        { q: 'Welche Tonart hat ein Kreuz mehr als D-Dur?', a: ['E-Dur', 'G-Dur', 'A-Dur'], c: 2 },
        { q: 'Welche Moll-Tonart teilt ihre Vorzeichen mit Es-Dur?', a: ['c-Moll', 'g-Moll', 'es-Moll'], c: 0 },
        { q: 'Wie viele B hat As-Dur?', a: ['Drei', 'Vier', 'Fünf'], c: 1 },
      ] },
      { t: 'play', depth: 3, title: 'Vertiefung: h-Moll harmonisch', piece: scaleExercise('Bm', { octaves: 2, harmonic: true, tempo: 56 }) },
    ],
  },
  // ------------------------------------------------------------ Akkorde
  {
    id: 'akkorde-3', title: 'Umkehrungen in jeder Lage', goal: 'Du greifst jeden Dreiklang dort, wo deine Hand gerade ist.',
    steps: [
      { t: 'text', title: 'Drei Lagen, ein Akkord', body: 'Jeden Dreiklang gibt es in drei Lagen. Welche du nimmst, entscheidet der **kürzeste Weg** vom vorigen Griff.\n\n- **Grundstellung:** C–E–G, Finger 1-3-5\n- **Erste Umkehrung:** E–G–C, Finger 1-2-5\n- **Zweite Umkehrung:** G–C–E, Finger 1-3-5\n\nDazu kommen jetzt **D7, E7 und A7**. Ein Septakkord zieht zu dem Akkord, der eine Quinte tiefer liegt: D7 nach G, E7 nach a-Moll, A7 nach D.' },
      { t: 'play', title: 'C-Dur in drei Lagen', piece: ex('Drei Lagen', 'C', [4, 4], 60, '[c4 e4 g4]/4@1.3.5 [e4 g4 c5]@1.2.5 [g4 c5 e5]@1.3.5 [e4 g4 c5]@1.2.5 | [c4 e4 g4]/2@1.3.5 [c4 f4 a4]@1.3.5 | [d4 g4 b4]@1.3.5 [c4 e4 g4]@1.3.5', 'c3/1 | c3/2 f3 | g3 c3') },
      { t: 'drill', title: 'Jede Lage zählt', kind: 'chords', cfg: { names: ['C', 'F', 'G', 'Am', 'Dm', 'Em'], inversions: true, count: 10 } },
      { t: 'play', depth: 2, title: 'Septakkorde lösen sich auf', piece: progression('sept-weg', 'Septakkorde lösen sich auf', 'C', ['D7', 'G', 'E7', 'Am', 'A7', 'D', 'G7', 'C'], 'half', 60) },
      { t: 'drill', depth: 2, title: 'Dominanten greifen', kind: 'chords', cfg: { names: ['D7', 'E7', 'A7', 'G7', 'D', 'A', 'E'], count: 10 } },
      { t: 'play', depth: 3, title: 'Vertiefung: F und G in drei Lagen', piece: ex('Lagen von F und G', 'C', [4, 4], 58, '[f4 a4 c5]/4@1.3.5 [a4 c5 f5]@1.2.5 [c5 f5 a5]@1.3.5 [a4 c5 f5]@1.2.5 | [g4 b4 d5]@1.3.5 [b4 d5 g5]@1.2.5 [d5 g5 b5]@1.3.5 [b4 d5 g5]@1.2.5 | [c5 e5 g5]/1@1.3.5', 'f3/1 | g3 | c3') },
    ],
  },
  // ------------------------------------------------------------ Improvisieren
  {
    id: 'impro-1', title: 'Fünf Töne, keiner ist falsch', goal: 'Du erfindest kurze Melodien über einer Begleitung.',
    steps: [
      { t: 'text', title: 'Beim Spielen erfinden', body: 'Improvisieren beginnt mit wenig Material. Die **Pentatonik** hat nur fünf Töne: C, D, E, G und A. Über C, a-Moll, F und G passt fast jeder davon, du kannst also kaum danebengreifen.\n\nFang klein an:\n\n- Nimm nur **zwei** Töne und erfinde einen Rhythmus\n- Mach **Pausen**. Sie gehören zur Melodie\n- Wiederhole, was dir gefällt', kb: PENTA },
      { t: 'play', title: 'Die fünf Töne', piece: ex('Pentatonik in C', 'C', [4, 4], 80, 'c4/4@1 d4@2 e4@3 g4@4 | a4@5 g4@4 e4@3 d4@2 | e4@3 g4@4 a4/2@5 | c4/1@1') },
      { t: 'jam', title: 'Zwei Töne reichen', body: 'Erste Runde: nur C und D. Zweite Runde: E dazu. Danach alle fünf.', jam: { chords: ['C', 'Am', 'F', 'G'], style: 'ballad', tempo: 72, scale: [0, 2, 4, 7, 9], scaleName: 'C-Dur-Pentatonik', root: 0 } },
      { t: 'drill', depth: 2, title: 'Rhythmen als Bausteine', body: 'Jeder dieser Rhythmen ist ein fertiger Baustein für eine Melodie.', kind: 'rhythm', cfg: { time: [4, 4], tempo: 76, patterns: ['4 4 2', '2 4 4', '4 r4 4 4', '2. 4'] } },
      { t: 'jam', depth: 2, title: 'Ein Rhythmus, viele Töne', body: 'Wähl einen Rhythmus von eben und behalte ihn. Ändere nur die Töne.', jam: { chords: ['F', 'C', 'G', 'Am'], style: 'pop', tempo: 80, scale: [0, 2, 4, 7, 9], scaleName: 'C-Dur-Pentatonik', root: 0 } },
      { t: 'jam', depth: 3, title: 'Vertiefung: Dieselben Tasten in a-Moll', body: 'Dieselben fünf Töne, aber mit A als Zuhause. Hör, wie sich die Stimmung dreht.', jam: { chords: ['Am', 'F', 'C', 'G'], style: 'ballad', tempo: 72, scale: [9, 0, 2, 4, 7], scaleName: 'a-Moll-Pentatonik', root: 9 } },
    ],
  },
  {
    id: 'impro-2', title: 'Frage und Antwort', goal: 'Du baust Melodien, die aufeinander reagieren.',
    steps: [
      { t: 'text', title: 'Zwei Takte Frage, zwei Takte Antwort', body: 'Eine Melodie wirkt erzählt, wenn sie in **Paaren** denkt:\n\n- Die **Frage** endet offen, zum Beispiel auf D oder G\n- Die **Antwort** beginnt ähnlich und endet auf C, dem Grundton\n\nAm leichtesten gelingt das, wenn die Antwort den **Rhythmus** der Frage übernimmt.' },
      { t: 'play', title: 'Ein Beispiel', piece: ex('Frage und Antwort in C', 'C', [4, 4], 76, 'e4/4@3 g4@5 e4@3 d4@2 | c4/4@1 e4@3 d4/2@2 | e4/4@3 g4@5 e4@3 d4@2 | c4/4@1 d4@2 c4/2@1', 'c3/1 | g3 | c3 | c3') },
      { t: 'jam', title: 'Du fragst, du antwortest', body: 'Zwei Takte Frage, zwei Takte Antwort. Zähl die Takte im Raster mit.', jam: { chords: ['C', 'G', 'Am', 'F'], style: 'pop', tempo: 80, scale: [0, 2, 4, 7, 9], scaleName: 'C-Dur-Pentatonik', root: 0 } },
      { t: 'play', depth: 2, title: 'Ein Motiv verschieben', body: 'Dieselben drei Töne wandern eine Stufe tiefer. So wird aus einer Idee eine ganze Phrase.', piece: ex('Motiv auf Wanderschaft', 'C', [4, 4], 76, 'g4/8@5 f4@4 e4/4@3 r/2 | f4/8@4 e4@3 d4/4@2 r/2 | e4/8@3 d4@2 c4/4@1 d4@2 e4@3 | c4/1@1', 'c3/1 | g3 | c3 | c3') },
      { t: 'jam', depth: 2, title: 'In G-Dur', body: 'Gleiche Aufgabe, neue Lage. Das Zuhause ist jetzt G.', jam: { chords: ['G', 'D', 'Em', 'C'], style: 'pop', tempo: 88, scale: [7, 9, 11, 2, 4], scaleName: 'G-Dur-Pentatonik', root: 7 } },
      { t: 'jam', depth: 3, title: 'Vertiefung: Dunkler in d-Moll', body: 'Lass nach jeder Frage einen ganzen Takt frei, bevor du antwortest.', jam: { chords: ['Dm', 'Bb', 'F', 'C'], style: 'pop', tempo: 84, scale: [2, 5, 7, 9, 0], scaleName: 'd-Moll-Pentatonik', root: 2 } },
    ],
  },
  // ------------------------------------------------------------ Repertoire
  {
    id: 'repertoire-2', title: 'Stücke behalten', goal: 'Du hältst gelernte Lieder frisch und spielst eins auswendig.',
    steps: [
      { t: 'text', title: 'Vergessen gehört dazu', body: 'Ein Stück, das du nicht wiederholst, ist nach ein paar Wochen weg. Die App legt dir gelernte Stücke deshalb in wachsenden Abständen wieder vor: nach zwei Tagen, nach vier, nach acht und so weiter.\n\nSo frischst du ein Stück auf:\n\n- Einmal **langsam durch**, ohne anzuhalten\n- Die zwei wackligsten Takte einzeln\n- Noch einmal im Tempo' },
      { t: 'play', title: 'Auffrischen: Hänschen klein', piece: 'haenschen-2' },
      { t: 'play', title: 'Ein Lied zum Behalten', body: 'Der Kanon beginnt rechts, links folgt. Wenn du ihn schon kennst, reicht ein Durchgang.', piece: 'bruder-jakob' },
      { t: 'text', depth: 2, title: 'Auswendig in vier Schritten', body: '1. Spiel zwei Takte dreimal mit Noten\n2. Schließ die Augen und stell dir die Tasten vor\n3. Spiel die zwei Takte ohne hinzusehen\n4. Häng die nächsten zwei Takte an\n\nMerk dir außerdem den **ersten Ton jeder Zeile**. Dort kannst du wieder einsteigen, wenn du hängen bleibst.' },
      { t: 'check', depth: 2, title: 'Die ersten vier Takte auswendig', body: 'Klapp das Tablet um oder schau weg und spiel den Anfang von *Hänschen klein*.', items: ['Rechte Hand ohne Noten', 'Linke Hand ohne Noten', 'Beide Hände zusammen'] },
      { t: 'play', depth: 3, title: 'Vertiefung: Die Ode mit beiden Händen', piece: 'ode' },
    ],
  },
]
