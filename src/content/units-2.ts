import { ex, exL, type Unit } from './types.ts'
import { arpeggioExercise, progression, scaleExercise } from '../music/generate.ts'

const BLUES = [0, 3, 5, 6, 7, 10]
const BLUES12 = ['C7', 'F7', 'C7', 'C7', 'F7', 'F7', 'C7', 'C7', 'G7', 'F7', 'C7', 'G7']

export const UNITS_2: Unit[] = [
  {
    id: 'u6', title: 'Moll, Pedal, Ausdruck', sub: 'Dunkle Farben und klingende Bögen',
    lessons: [
      {
        id: 'u6-1', title: 'a-Moll', goal: 'Du spielst die a-Moll-Tonleiter und verstehst den Leitton.',
        steps: [
          { t: 'text', title: 'Die dunkle Schwester von C-Dur', body: '**a-Moll** benutzt dieselben Töne wie C-Dur, hat aber einen anderen Mittelpunkt. Solche Paare heißen **Paralleltonarten**.\n\nIn der **harmonischen** Molltonleiter wird der siebte Ton erhöht: Aus G wird **Gis**. Er liegt nur einen Halbton unter dem A und führt zu ihm hin, darum heißt er **Leitton**.', kb: { from: 57, to: 69, keys: [57, 59, 60, 62, 64, 65, 68, 69].map((m, i) => ({ m, finger: [1, 2, 3, 1, 2, 3, 4, 5][i] })) } },
          { t: 'play', title: 'a-Moll harmonisch', piece: scaleExercise('Am', { harmonic: true, hands: 'both', tempo: 69 }) },
          { t: 'play', title: 'a-Moll-Dreiklang', body: 'A, C und E. Der erhöhte siebte Ton gehört nur zur Tonleiter.', piece: arpeggioExercise('Am') },
          { t: 'play', title: 'Akkorde in a-Moll', body: 'Achte auf das Gis im E-Dur-Akkord.', piece: progression('am-kad', 'Akkorde in a-Moll', 'Am', ['Am', 'Dm', 'Am', 'E7', 'Am', 'F', 'E', 'Am'], 'half', 69) },
          { t: 'drill', depth: 2, title: 'Dur oder Moll?', kind: 'ear', cfg: { mode: 'majmin', count: 8 } },
          { t: 'play', depth: 2, title: 'Kleine Mollmelodie', piece: ex('Novemberlied', 'Am', [3, 4], 88, 'a4/4@1( b4 c5 | e5/2@5 d5/4 | c5 b4 a4 | b4/2.) | a4/4( b4 c5 | d5/2 c5/4 | b4 g#4@2 b4 | a4/2.@1)', 'a2/4@5 e3@2 a3@1 | a2 e3 a3 | d3@5 f3 a3 | e3@5 g#3 b3 | a2 e3 a3 | d3 f3 a3 | e3@5 b3@1 d3 | [a2 e3]/2.') },
          { t: 'jam', depth: 3, title: 'Vertiefung: Improvisieren in a-Moll', body: 'Beginne und beende jede Idee auf A. Nimm das Gis nur über dem E-Akkord dazu.', jam: { chords: ['Am', 'Dm', 'E', 'Am'], style: 'ballad', tempo: 76, scale: [9, 11, 0, 2, 4, 5, 8], scaleName: 'a-Moll harmonisch', root: 9 } },
        ],
      },
      {
        id: 'u6-2', title: 'Das rechte Pedal', goal: 'Du wechselst das Pedal sauber.',
        steps: [
          { t: 'text', title: 'Pedal nach dem Ton', fig: 'pedal', body: 'Das **rechte Pedal** hebt alle Dämpfer ab. Töne klingen weiter und verbinden sich.\n\nDer wichtigste Trick heißt **Nachtreten**: Die Hand spielt den neuen Akkord, **genau dann** geht der Fuß hoch und **kurz danach** wieder runter. Also: *Hand runter – Fuß hoch – Fuß runter*.\n\nDie Ferse bleibt immer am Boden.' },
          { t: 'play', title: 'Akkorde verbinden', body: 'Spiel die Akkorde mit Pausen dazwischen. Das Pedal hält sie zusammen. Zähl: Akkord auf *eins*, Pedal wieder treten auf *zwei*.', piece: progression('ped-1', 'Pedalübung', 'C', ['C', 'Am', 'F', 'G', 'Em', 'F', 'G', 'C'], 'block', 60) },
          { t: 'play', title: 'Largo aus der Neuen Welt', body: 'Dvořáks berühmte Melodie, ursprünglich vom Englischhorn gespielt. Pedal bei jedem Akkordwechsel erneuern.', piece: 'largo' },
          { t: 'check', depth: 2, title: 'Pedal-Check', items: ['Beim Akkordwechsel verschwimmt nichts.', 'Zwischen den Akkorden entsteht keine Lücke.', 'Meine Ferse bleibt stehen.', 'Ich höre das Pedal nicht klappern.'] },
          { t: 'text', depth: 3, title: 'Vertiefung: Das Ohr steuert den Fuß', body: 'Wie lange du das Pedal hältst, hängt vom Klavier, vom Raum und von der Lage ab. **Tiefe Töne** verschwimmen schneller als hohe.\n\nExperiment: Halte einen C-Dur-Akkord mit Pedal und spiel darüber langsam die C-Dur-Tonleiter. Ab wann stört es dich? Versuch dann, das Pedal nur **halb** loszulassen: Der Klang wird klarer, ohne abzureißen.' },
          { t: 'play', depth: 3, title: 'Vertiefung: Gebrochene Akkorde mit Pedal', piece: progression('ped-2', 'Fließend', 'C', ['C', 'G', 'Am', 'Em', 'F', 'C', 'G', 'C'], 'broken', 69) },
        ],
      },
      {
        id: 'u6-3', title: 'Arpeggien im 6/8-Takt', goal: 'Du begleitest House of the Rising Sun.',
        steps: [
          { t: 'text', title: 'Hände wechseln sich ab', body: 'Bei diesem Klassiker schlägt die linke Hand auf die Eins eine **Oktave** an, danach rollt die rechte den Akkord auf und ab.\n\nMit dem Pedal verschmilzt alles zu einer Fläche. Wechsle das Pedal auf jede Eins.\n\nOktaven greifst du mit **5 und 1**. Das Handgelenk bleibt weich. Wenn es spannt, spiel nur den unteren Ton.' },
          { t: 'play', title: 'Dreiklänge aufrollen', piece: arpeggioExercise('Am', 'both', 72) },
          { t: 'play', title: 'House of the Rising Sun – Begleitung', piece: 'rising-sun' },
          { t: 'drill', depth: 2, title: 'Akkorde der Folge', kind: 'chords', cfg: { names: ['Am', 'C', 'D', 'F', 'E'], count: 10 } },
          { t: 'play', depth: 2, title: 'Arpeggien in C und G', piece: arpeggioExercise('G', 'both', 76) },
          { t: 'jam', depth: 3, title: 'Vertiefung: Melodie darüber', body: 'Die App übernimmt die Begleitung. Erfinde eine Melodie mit den markierten Tönen, lang gehaltene Noten klingen hier am besten.', jam: { chords: ['Am', 'C', 'D', 'F', 'Am', 'E', 'Am', 'E'], style: 'ballad', tempo: 80, scale: [9, 0, 2, 4, 7], scaleName: 'a-Moll-Pentatonik', root: 9 } },
        ],
      },
      {
        id: 'u6-4', title: 'Greensleeves', goal: 'Du spielst ein ganzes Stück in Moll mit weiter Begleitung.',
        steps: [
          { t: 'text', title: 'Zwischen Moll und Dur', body: 'Die Melodie aus dem 16. Jahrhundert beginnt in a-Moll. Der Refrain öffnet sich nach **C-Dur**, das hörst du sofort als Aufhellung.\n\nLinks spielst du immer **Grundton – Quinte – Oktave** (5-2-1). Die Handform bleibt gleich, nur die Position wandert.' },
          { t: 'play', title: 'Linke Hand: die Form verschieben', piece: 'greensleeves', hands: 'L', bars: [1, 8], tempo: 75 },
          { t: 'play', title: 'Strophe', piece: 'greensleeves', bars: [0, 16], tempo: 75 },
          { t: 'play', depth: 2, title: 'Greensleeves vollständig', piece: 'greensleeves' },
          { t: 'drill', depth: 2, title: 'Tiefe Bassnoten', kind: 'notes', cfg: { clef: 'bass', from: 40, to: 57, count: 16 } },
          { t: 'text', depth: 3, title: 'Vertiefung: Phrasen atmen lassen', body: 'Sing eine Zeile und achte darauf, wo du Luft holst. Genau dort darf auch die Musik atmen: ein winziges Absetzen der rechten Hand vor der nächsten Phrase.\n\nJede Phrase hat außerdem ein **Ziel**, meist einen langen oder hohen Ton. Spiel dorthin leicht anschwellend und danach zurück. So wird aus Tönen eine Geschichte.' },
        ],
      },
      {
        id: 'u6-5', title: 'd-Moll und g-Moll', goal: 'Du lernst das zweite Menuett von Petzold.',
        steps: [
          { t: 'text', title: 'Mehr Bes', body: '**d-Moll** gehört zu F-Dur (ein B), **g-Moll** zu B-Dur (B und Es). In beiden kommt der erhöhte siebte Ton als Vorzeichen dazu: **Cis** in d-Moll, **Fis** in g-Moll.\n\nLass die Hand in g-Moll weiter in die Tasten hineinrutschen. Lange Finger auf schwarze, kurze auf weiße Tasten.' },
          { t: 'play', title: 'd-Moll harmonisch', piece: scaleExercise('Dm', { harmonic: true, tempo: 69 }) },
          { t: 'play', title: 'g-Moll harmonisch', piece: scaleExercise('Gm', { harmonic: true, tempo: 66 }) },
          { t: 'play', depth: 2, title: 'Dreiklang in d-Moll', piece: arpeggioExercise('Dm') },
          { t: 'play', title: 'Menuett g-Moll, Takte 1 bis 8', body: 'Fingersatz zum Start: rechts 5-4-3, dann 4-1-1.', piece: 'petzold-gm', bars: [0, 7], tempo: 65 },
          { t: 'play', depth: 2, title: 'Takte 9 bis 16', piece: 'petzold-gm', bars: [8, 15], tempo: 65 },
          { t: 'play', depth: 3, title: 'Vertiefung: Menuett vollständig', body: 'Spiel es anschließend direkt nach dem G-Dur-Menuett und dann noch einmal das erste. So wurde es im Barock gemacht.', piece: 'petzold-gm' },
        ],
      },
      {
        id: 'u6-6', title: 'Altfranzösisches Lied', goal: 'Du gestaltest ein romantisches Charakterstück.',
        steps: [
          { t: 'text', title: 'Tschaikowskis Kinderalbum', body: '1878 schrieb Tschaikowski 24 kleine Stücke für seinen Neffen. Dieses Lied in g-Moll steht über einem **liegenden Basston G**, darüber bewegt sich eine Mittelstimme.\n\nDie linke Hand hat also **zwei Stimmen**: Der fünfte Finger hält, die anderen spielen. Im Notenbild zeigen die Hälse der Unterstimme nach unten.' },
          { t: 'play', title: 'Zwei Stimmen in einer Hand', piece: exL('Festhalten', 'Gm', [2, 4], 56, 'bb3/8@3 c4@2 d4@1 c4@2 & g3/2@5 | bb3@3 & g3 | eb4/4@1 c4@2 & g3/2@5 | bb3@3 & g3') },
          { t: 'play', title: 'Takte 1 bis 16', piece: 'tschaikowski-lied', bars: [0, 16], tempo: 75 },
          { t: 'play', depth: 2, title: 'Mittelteil: Staccato-Bass', body: 'Ein klarer Kontrast: links federnd kurz, rechts weiter gesanglich.', piece: 'tschaikowski-lied', bars: [17, 24], tempo: 70 },
          { t: 'play', depth: 3, title: 'Vertiefung: Das ganze Stück', piece: 'tschaikowski-lied' },
          { t: 'quiz', depth: 2, title: 'Was ist hängen geblieben?', qs: [
            { q: 'Was ist der Leitton in a-Moll?', a: ['G', 'Gis', 'As'], c: 1 },
            { q: 'Wann trittst du beim Nachtreten das Pedal?', a: ['Vor dem Akkord', 'Kurz nach dem Akkord', 'Gleichzeitig mit dem Akkord'], c: 1 },
            { q: 'Welche Dur-Tonart gehört zu a-Moll?', a: ['A-Dur', 'C-Dur', 'G-Dur'], c: 1 },
          ] },
        ],
      },
    ],
  },
  {
    id: 'u7', title: 'Pop und Liedbegleitung', sub: 'Akkordfolgen, Patterns, eigene Begleitungen',
    lessons: [
      {
        id: 'u7-1', title: 'Die vier Akkorde', goal: 'Du spielst die bekannteste Akkordfolge der Popmusik.',
        steps: [
          { t: 'text', title: 'I – V – vi – IV', body: 'Hunderte Hits benutzen dieselben vier Akkorde. In C-Dur sind das **C – G – Am – F**.\n\nDie römischen Zahlen nennen die **Stufe** in der Tonleiter: C ist die Erste, G die Fünfte, a-Moll die Sechste, F die Vierte. Kleinbuchstaben stehen für Moll. Wer in Stufen denkt, kann jeden Song in jeder Tonart spielen.' },
          { t: 'play', title: 'Vier Akkorde mit kurzen Wegen', piece: progression('pop-1', 'Vier Akkorde', 'C', ['C', 'G', 'Am', 'F', 'C', 'G', 'Am', 'F', 'C'], 'half', 76) },
          { t: 'jam', title: 'Mit Band spielen', body: 'Schlagzeug und Bass laufen. Spiel dazu die Akkorde in Halben. Sobald es sicher ist, wechselst du zu Vierteln.', jam: { chords: ['C', 'G', 'Am', 'F'], style: 'pop', tempo: 84, scale: [0, 2, 4, 7, 9], scaleName: 'C-Dur-Pentatonik', root: 0 } },
          { t: 'play', depth: 2, title: 'Dieselbe Folge in G', piece: progression('pop-1g', 'Vier Akkorde in G', 'G', ['G', 'D', 'Em', 'C', 'G', 'D', 'Em', 'C', 'G'], 'half', 76) },
          { t: 'drill', depth: 2, title: 'Akkorde auf Zuruf', kind: 'chords', cfg: { names: ['C', 'G', 'Am', 'F', 'D', 'Em'], count: 12 } },
          { t: 'text', depth: 3, title: 'Vertiefung: Andere Folgen, andere Stimmung', body: 'Dieselben Akkorde in anderer Reihenfolge erzählen etwas anderes:\n\n- **Am – F – C – G** beginnt nachdenklich\n- **C – Am – F – G** klingt nach den 50er-Jahren\n- **F – G – Em – Am** wirkt sehnsüchtig und ist im J-Pop beliebt\n\nSpiel jede Folge viermal und entscheide, welche dir am besten gefällt.' },
        ],
      },
      {
        id: 'u7-2', title: 'Rhythmus in die Akkorde', goal: 'Du spielst einen echten Pop-Groove.',
        steps: [
          { t: 'text', title: 'Bass und Akkord verzahnen', body: 'Ein Groove entsteht, wenn sich beide Hände **ergänzen**. Das Grundmuster:\n\n- Rechts: gleichmäßige **Viertel**\n- Links: **lang, kurz, lang** (punktierte Viertel, Achtel, Halbe)\n\nDie kurze Bassnote auf der *Zwei-und* gibt den Schub nach vorn.' },
          { t: 'drill', title: 'Bassrhythmus klopfen', kind: 'rhythm', cfg: { time: [4, 4], tempo: 80, patterns: ['4. 8 2', '4. 8 4 4', '4. 8 4. 8'] } },
          { t: 'play', title: 'Pop-Groove', piece: progression('groove', 'Pop-Groove', 'C', ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'C'], 'pop', 80) },
          { t: 'play', depth: 2, title: 'Groove in G', piece: progression('groove-g', 'Pop-Groove in G', 'G', ['Em', 'C', 'G', 'D', 'Em', 'C', 'D', 'G'], 'pop', 84) },
          { t: 'jam', depth: 3, title: 'Vertiefung: Groove halten', body: 'Bleib vier Minuten im Pattern, ohne auszusetzen. Wer durchhält, hat das Muster im Körper.', jam: { chords: ['Em', 'C', 'G', 'D'], style: 'pop', tempo: 88, scale: [4, 7, 9, 11, 2], scaleName: 'e-Moll-Pentatonik', root: 4 } },
        ],
      },
      {
        id: 'u7-3', title: 'Die Balladen-Begleitung', goal: 'Links fließen Achtel, rechts singt die Melodie.',
        steps: [
          { t: 'text', title: 'Eins – fünf – acht – fünf', body: 'Für Balladen spielt links **Grundton – Quinte – Oktave – Quinte** in Achteln. Fingersatz **5-2-1-2**.\n\nDie Hand rollt dabei leicht nach rechts und zurück. Mit Pedal, das du auf jede Eins erneuerst, klingt das sofort voll und rund.' },
          { t: 'play', title: 'Das Muster links', piece: exL('Balladenbass', 'C', [4, 4], 69, 'c3/8@5 g3@2 c4@1 g3 c3 g3 c4 g3 | g2@5 d3@2 g3@1 d3 g2 d3 g3 d3 | a2@5 e3 a3 e3 a2 e3 a3 e3 | f2@5 c3 f3 c3 f2 c3 f3 c3 | [c3 g3 c4]/1', { chords: 'C | G | Am | F | C' }) },
          { t: 'play', title: 'Regenlichter, erste Hälfte', piece: 'pop-regenlichter', bars: [0, 7], tempo: 75 },
          { t: 'play', depth: 2, title: 'Regenlichter vollständig', body: 'Ab Takt 9 beginnt der Refrain: lauter, freier, mit mehr Pedal.', piece: 'pop-regenlichter' },
          { t: 'text', depth: 3, title: 'Vertiefung: Spannung aufbauen', body: 'So steigerst du eine Ballade über drei Minuten:\n\n- **Strophe:** nur Grundtöne links, Melodie leise\n- **Zweite Strophe:** fließende Achtel dazu\n- **Refrain:** Oktaven im Bass, Akkorde unter der Melodie\n- **Schluss:** zurück zum Anfang, langsamer werden\n\nProbier diese vier Stufen mit Regenlichter aus.' },
        ],
      },
      {
        id: 'u7-4', title: 'Synkopen', goal: 'Du spielst Betonungen zwischen den Schlägen.',
        steps: [
          { t: 'text', title: 'Gegen den Strich', body: 'Eine **Synkope** betont einen Ton, wo man ihn nicht erwartet: zwischen den Schlägen. Oft wird er über die Zählzeit **hinübergebunden**.\n\nKlopf mit dem Fuß die Viertel. Der Akkord kommt auf *eins*, dann auf *zwei-und*, und bleibt über die Drei hinweg liegen.' },
          { t: 'drill', title: 'Synkopen klopfen', kind: 'rhythm', cfg: { time: [4, 4], tempo: 80, patterns: ['4. 8~4 4', '8 4 8 4 4', '4. 4. 4', '8 8~4 4 4'] } },
          { t: 'play', title: 'Fahrtwind, das Muster', piece: 'pop-fahrtwind', bars: [0, 3], tempo: 70 },
          { t: 'play', title: 'Fahrtwind, die Melodie', piece: 'pop-fahrtwind', bars: [4, 11], tempo: 70 },
          { t: 'play', depth: 2, title: 'Fahrtwind vollständig', piece: 'pop-fahrtwind' },
          { t: 'drill', depth: 3, title: 'Vertiefung: schnellere Synkopen', kind: 'rhythm', cfg: { time: [4, 4], tempo: 100, patterns: ['4. 8~8 8 4', '8 4 4 4 8', 'r8 4. 8 8 4', '4. 4. 8 8'] } },
        ],
      },
      {
        id: 'u7-5', title: 'Farbige Akkorde', goal: 'Du benutzt sus-, add9- und Slash-Akkorde.',
        steps: [
          { t: 'text', title: 'Kleine Änderung, große Wirkung', body: '- **sus4**: Die Terz wird durch die Quarte ersetzt (C-F-G). Klingt offen und will sich auflösen.\n- **sus2**: Sekunde statt Terz (C-D-G). Klingt weit und modern.\n- **add9**: Dreiklang plus None (C-E-G-D). Weich und glänzend.\n- **C/E**: C-Dur mit **E im Bass**. Der Buchstabe hinter dem Strich gehört der linken Hand.', kb: { from: 60, to: 74, keys: [{ m: 60 }, { m: 65, label: 'sus4' }, { m: 67 }] } },
          { t: 'play', title: 'Vorhalt und Auflösung', piece: ex('Vorhalte', 'C', [4, 4], 72, '[c4 f4 g4]/2@1.4.5 [c4 e4 g4]@1.3.5 | [d4 g4 a4] [d4 f4 a4] | [c4 f4 g4] [c4 e4 g4] | [b3 d4 g4]/1@1.2.5', 'c3/1@5 | d3 | c3/2 a2 | g2/1', { chords: 'Csus4 C | Dsus4 Dm | Csus4 C | G' }) },
          { t: 'play', title: 'Laufender Bass mit Slash-Akkorden', body: 'Der Bass geht Schritt für Schritt abwärts, die Akkorde bleiben fast stehen.', piece: ex('Treppab', 'C', [4, 4], 72, '[e4 g4 c5]/2@1.2.5 [e4 g4 c5] | [d4 g4 b4]@1.2.4 [d4 g4 b4] | [c4 e4 a4]@1.2.5 [c4 e4 a4] | [c4 e4 g4]@1.3.5 [c4 e4 g4] | [c4 f4 a4]@1.3.5 [c4 f4 a4] | [c4 e4 g4] [c4 e4 g4] | [c4 f4 g4] [b3 d4 g4] | [c4 e4 g4]/1', 'c3/1 | b2 | a2 | g2 | f2 | e2 | g2 | c3', { chords: 'C | G/B | Am | C/G | F | C/E | Gsus4 G | C' }) },
          { t: 'drill', depth: 2, title: 'Farbakkorde greifen', kind: 'chords', cfg: { names: ['Csus4', 'Csus2', 'Gsus4', 'Dsus4', 'Asus2', 'C', 'G'], count: 10 } },
          { t: 'jam', depth: 3, title: 'Vertiefung: Klangflächen', body: 'Spiel gehaltene sus2- und add9-Akkorde über die Begleitung. Weniger ist mehr.', jam: { chords: ['Cadd9', 'G', 'Am7', 'Fadd9'], style: 'ballad', tempo: 70, scale: [0, 2, 4, 7, 9], scaleName: 'C-Dur-Pentatonik', root: 0 } },
        ],
      },
      {
        id: 'u7-6', title: 'Der ewige Kanon', goal: 'Du spielst Variationen über einen gleichbleibenden Bass.',
        steps: [
          { t: 'text', title: 'Der Ur-Popsong', body: 'Pachelbels Kanon aus dem 17. Jahrhundert wiederholt acht Basstöne, darüber werden die Stimmen immer lebendiger. Seine Akkordfolge steckt bis heute in vielen Popsongs.\n\nHier in C-Dur: **C – G – Am – Em – F – C – F – G**. Die rechte Hand beginnt in Halben, dann Doppelgriffe, dann Viertel, dann Achtel.' },
          { t: 'play', title: 'Der Bass', piece: 'canon', hands: 'L', bars: [0, 3], tempo: 80 },
          { t: 'play', title: 'Variation 1 und 2', piece: 'canon', bars: [0, 7], tempo: 80 },
          { t: 'play', depth: 2, title: 'Variation 3 und 4', piece: 'canon', bars: [8, 16], tempo: 65 },
          { t: 'play', depth: 3, title: 'Vertiefung: Kanon vollständig', piece: 'canon' },
          { t: 'jam', depth: 3, title: 'Vertiefung: Eigene Variation', body: 'Jetzt bist du dran: Erfinde deine fünfte Variation über dieselben Akkorde.', jam: { chords: ['C', 'G', 'Am', 'Em', 'F', 'C', 'F', 'G'], style: 'ballad', tempo: 72, scale: [0, 2, 4, 5, 7, 9, 11], scaleName: 'C-Dur', root: 0 } },
        ],
      },
      {
        id: 'u7-7', title: 'Deinen Lieblingssong begleiten', goal: 'Du weißt, wie du mit Akkorden aus dem Netz einen Song spielst.',
        steps: [
          { t: 'text', title: 'In fünf Schritten zum Song', body: 'Akkorde zu fast jedem Song findest du in Songbüchern und Akkordsammlungen. So gehst du vor:\n\n- **Akkorde sichten:** Unbekannte im Akkordlexikon dieser App nachschlagen\n- **Grundgerüst:** nur Grundtöne links, einmal zum Song mitspielen\n- **Akkorde rechts** in der nächstliegenden Umkehrung, erst in Ganzen\n- **Pattern wählen:** Pop-Groove für schnelle, Balladenbass für langsame Songs\n- **Dynamik:** Strophe leise, Refrain laut' },
          { t: 'play', title: 'Trockenübung: Strophe und Refrain', piece: ex('Songgerüst', 'G', [4, 4], 80, '[d4 g4 b4]/1@1.3.5 | [d4 f#4 a4] | [e4 g4 b4] | [e4 g4 c5] | [d4 g4 b4]/4 [d4 g4 b4] [d4 g4 b4] [d4 g4 b4] | [d4 f#4 a4] [d4 f#4 a4] [d4 f#4 a4] [d4 f#4 a4] | [e4 g4 b4] [e4 g4 b4] [e4 g4 b4] [e4 g4 b4] | [e4 g4 c5] [e4 g4 c5] [d4 f#4 c5] [d4 f#4 c5] | [d4 g4 b4]/1', '!p g2/1 | d3 | e3 | c3 | !f g2/4. g2/8 g2/2 | d3/4. d3/8 d3/2 | e3/4. e3/8 e3/2 | c3/2 d3 | g2/1', { chords: 'G | D | Em | C | G | D | Em | C D7 | G' }) },
          { t: 'quiz', depth: 2, title: 'Transponieren', qs: [
            { q: 'I–V–vi–IV in G-Dur ist …', a: ['G–D–Em–C', 'G–C–Am–D', 'G–A–Hm–C'], c: 0 },
            { q: 'Der Song ist dir zu hoch zum Singen. Was tust du?', a: ['Lauter singen', 'Alle Akkorde um den gleichen Abstand nach unten verschieben', 'Nur die Melodie tiefer spielen'], c: 1 },
            { q: 'Was bedeutet G/H?', a: ['G-Dur mit H im Bass', 'Erst G, dann H spielen', 'G-Dur oder H-Dur, je nach Wahl'], c: 0 },
          ] },
          { t: 'play', depth: 3, title: 'Vertiefung: Folge in D-Dur', piece: progression('song-d', 'In D-Dur', 'D', ['D', 'A', 'Bm', 'G', 'D', 'A', 'G', 'D'], 'pop', 76) },
          { t: 'play', depth: 3, title: 'Vertiefung: D-Dur-Tonleiter', piece: scaleExercise('D', { tempo: 76 }) },
        ],
      },
    ],
  },
  {
    id: 'u8', title: 'Blues, Boogie, Jazz', sub: 'Swing, Septakkorde, Walking Bass, Improvisation',
    lessons: [
      {
        id: 'u8-1', title: 'Der 12-Takt-Blues', goal: 'Du kennst das Schema auswendig und spielst deinen ersten Blues.',
        steps: [
          { t: 'text', title: 'Zwölf Takte, drei Akkorde', body: 'Fast jeder Blues folgt diesem Schema:\n\n- Takte 1–4: **C7 – F7 – C7 – C7**\n- Takte 5–8: **F7 – F7 – C7 – C7**\n- Takte 9–12: **G7 – F7 – C7 – G7**\n\nAlle Akkorde sind **Septakkorde**: Dreiklang plus kleine Septime. C7 hat also zusätzlich ein **B**. Der letzte Takt heißt **Turnaround** und führt zurück zum Anfang.', kb: { from: 60, to: 72, keys: [{ m: 60, label: 'C' }, { m: 64, label: 'E' }, { m: 67, label: 'G' }, { m: 70, label: 'B' }] } },
          { t: 'drill', title: 'Septakkorde greifen', kind: 'chords', cfg: { names: ['C7', 'F7', 'G7'], count: 8 } },
          { t: 'play', title: 'Montagsblues', body: 'Links leere Quinten, rechts kurze Antworten. Lass die Pausen wirklich leer.', piece: 'blues-1' },
          { t: 'quiz', depth: 2, title: 'Schema-Check', qs: [
            { q: 'Welcher Akkord steht in Takt 5?', a: ['C7', 'F7', 'G7'], c: 1 },
            { q: 'Welcher Akkord steht in Takt 9?', a: ['C7', 'F7', 'G7'], c: 2 },
            { q: 'Welcher Ton macht aus C-Dur ein C7?', a: ['H', 'B', 'A'], c: 1 },
          ] },
          { t: 'drill', depth: 3, title: 'Vertiefung: Septakkorde hören', kind: 'ear', cfg: { mode: 'sevenths', count: 8 } },
        ],
      },
      {
        id: 'u8-2', title: 'Swing und die Blues-Tonleiter', goal: 'Du improvisierst deinen ersten Blues-Chorus.',
        steps: [
          { t: 'text', title: 'Lang-kurz, lang-kurz', body: 'Im **Swing** werden Achtel nicht gleichmäßig gespielt: Die erste ist doppelt so lang wie die zweite. Sprich *duu-ba-duu-ba*. Notiert werden trotzdem normale Achtel.\n\nDie **Blues-Tonleiter** auf C: **C – Es – F – Fis – G – B**. Das Fis ist die **Blue Note**. Sie reibt sich und will schnell weiter.', kb: { from: 60, to: 72, keys: [0, 3, 5, 6, 7, 10, 12].map((x, i) => ({ m: 60 + x, finger: [1, 2, 3, 4, 1, 3, 4][i] })) } },
          { t: 'drill', title: 'Swing klopfen', kind: 'rhythm', cfg: { time: [4, 4], tempo: 88, swing: true, patterns: ['8 8 8 8 4 4', '4 8 8 4 8 8', '8 8 4 8 8 4', '4 4 8 8 8 8'] } },
          { t: 'play', title: 'Blues-Tonleiter', piece: ex('Blues-Tonleiter', 'C', [4, 4], 88, 'c4/8@1 eb4@2 f4@3 f#4@4 g4@1 bb4@3 c5/4@4 | c5/8@4 bb4@3 g4@1 f#4@4 f4@3 eb4@2 c4/4@1 | c4/8 eb4 f4 eb4 f4 f#4 g4/4 | g4/8@1 f#4@4 f4 eb4 c4/2', '[c3 g3]/1@5.1 | [c3 g3] | [c3 g3] | [c3 g3]', { swing: true, chords: 'C7 | C7 | C7 | C7' }) },
          { t: 'jam', title: 'Dein erster Chorus', body: 'Die Begleitung spielt das ganze Schema. Nimm am Anfang **nur drei Töne**: C, Es und F. Zwei Takte spielen, zwei Takte Pause.', jam: { chords: BLUES12, style: 'blues', tempo: 92, scale: BLUES, scaleName: 'C-Blues', root: 0 } },
          { t: 'play', depth: 2, title: 'Drei Licks zum Klauen', body: 'Kurze Floskeln, die jeder Bluespianist kennt. Lern sie auswendig und bau sie in deinen Jam ein.', piece: ex('Drei Licks', 'C', [4, 4], 88, 'eb4/8@2 e4@3 g4@5 c4@1 r/2 | c5/8@5 bb4@4 g4@2 f4@1 g4/2 | f#4/8@3 g4@4 bb4@5 g4 f4@3 eb4@2 c4/4@1 | c4/1', 'c3/1@5 | c3 | c3 | c3', { swing: true }) },
          { t: 'text', depth: 3, title: 'Vertiefung: Ruf und Antwort', body: 'Blues ist ein Gespräch. Die ersten vier Takte stellen eine Frage, die nächsten vier **wiederholen** sie, die letzten vier geben die Antwort.\n\nMach das genau so: Erfinde einen kurzen Satz, spiel ihn **unverändert** noch einmal und antworte dann mit etwas Neuem. Wiederholung klingt nicht langweilig, sondern absichtlich.' },
        ],
      },
      {
        id: 'u8-3', title: 'Boogie-Woogie links', goal: 'Du spielst den Shuffle-Bass durch das ganze Schema.',
        steps: [
          { t: 'text', title: 'Der Motor', body: 'Der Boogie-Bass wechselt zwischen **Quinte und Sexte**: C-G, C-G, C-A, C-A. Der fünfte Finger bleibt auf dem Grundton, oben wechseln Daumen und Zeigefinger.\n\nHalte den Arm locker. Wenn es im Unterarm zieht: **sofort ausschütteln** und langsamer weitermachen.' },
          { t: 'play', title: 'Shuffle auf C, F und G', piece: exL('Shuffle', 'C', [4, 4], 80, '[c3 g3]/8@5.2 [c3 g3] [c3 a3]@5.1 [c3 a3] [c3 g3] [c3 g3] [c3 a3] [c3 a3] | [f2 c3]@5.2 [f2 c3] [f2 d3]@5.1 [f2 d3] [f2 c3] [f2 c3] [f2 d3] [f2 d3] | [g2 d3] [g2 d3] [g2 e3] [g2 e3] [g2 d3] [g2 d3] [g2 e3] [g2 e3] | [c3 g3]/1', { swing: true, chords: 'C7 | F7 | G7 | C7' }) },
          { t: 'play', title: 'Boogie im Treppenhaus, Takte 1 bis 4', piece: 'boogie', bars: [0, 3], tempo: 65 },
          { t: 'play', depth: 2, title: 'Boogie vollständig', piece: 'boogie', tempo: 70 },
          { t: 'jam', depth: 3, title: 'Vertiefung: Bass gegen Band', body: 'Spiel nur deine linke Hand zum Schlagzeug, den ganzen Durchlauf. Danach nimmst du rechts einzelne Töne dazu.', jam: { chords: BLUES12, style: 'blues', tempo: 104, scale: BLUES, scaleName: 'C-Blues', root: 0 } },
        ],
      },
      {
        id: 'u8-4', title: 'Walking Bass', goal: 'Die linke Hand geht spazieren, rechts kommen Akkorde.',
        steps: [
          { t: 'text', title: 'Ein Schritt pro Schlag', body: 'Der **Walking Bass** spielt Viertel und verbindet die Akkorde wie ein Kontrabass. Rezept:\n\n- Schlag 1: **Grundton**\n- Schlag 2 und 3: Akkordtöne\n- Schlag 4: ein **Nachbarton** des nächsten Grundtons\n\nRechts spielst du **Shell Voicings**: nur Terz und Septime. Mehr braucht ein Akkord nicht, um erkennbar zu sein.', kb: { from: 60, to: 72, keys: [{ m: 64, label: '3' }, { m: 70, label: '7' }] } },
          { t: 'play', title: 'Nur der Bass', piece: 'walking', hands: 'L', tempo: 75 },
          { t: 'play', title: 'Nur die Akkorde', body: 'Der Rhythmus „lang, kurz“ heißt **Charleston**.', piece: 'walking', hands: 'R', tempo: 75 },
          { t: 'play', depth: 2, title: 'Spaziergang um den Block', piece: 'walking', tempo: 70 },
          { t: 'text', depth: 3, title: 'Vertiefung: Eigene Basslinien', body: 'Schreib für zwei Takte C7 und zwei Takte F7 eine eigene Linie. Einzige Regel: Auf der Eins steht der Grundton, auf der Vier ein Ton **direkt neben** dem nächsten Grundton, von oben oder unten.\n\nZum Beispiel C–E–G–**Ges** und dann F. Dieser Halbtonschritt klingt sofort nach Jazz.' },
          { t: 'drill', depth: 3, title: 'Vertiefung: Septakkorde mischen', kind: 'chords', cfg: { names: ['C7', 'F7', 'G7', 'Dm7', 'Am7', 'Cmaj7'], count: 12 } },
        ],
      },
      {
        id: 'u8-5', title: 'Zwei – fünf – eins', goal: 'Du spielst die wichtigste Jazz-Verbindung und die Ballade Nachtlicht.',
        steps: [
          { t: 'text', title: 'Der Kern des Jazz', body: 'Die Folge **ii – V – I**, in C-Dur **Dm7 – G7 – Cmaj7**, steckt in fast jedem Jazzstandard.\n\n- **Dm7**: Moll mit kleiner Septime\n- **G7**: Dominante, will nach Hause\n- **Cmaj7**: Dur mit **großer** Septime (H), entspannt und warm\n\nBei Shell Voicings bewegt sich von Akkord zu Akkord nur **ein** Finger.' },
          { t: 'play', title: 'ii – V – I mit Shells', piece: ex('Zwei fünf eins', 'C', [4, 4], 72, '[f4 c5]/1@1.5 | [f4 b4]@1.4 | [e4 b4]@1.5 | [e4 a4]@1.4 | [f4 c5] | [f4 b4] | [e4 b4]', 'd3/1 | g2 | c3 | c3 | d3 | g2 | c3', { chords: 'Dm7 | G7 | Cmaj7 | C6 | Dm7 | G7 | Cmaj7' }) },
          { t: 'drill', title: 'Vierklänge greifen', kind: 'chords', cfg: { names: ['Dm7', 'G7', 'Cmaj7', 'Am7', 'Fmaj7', 'Em7'], count: 8 } },
          { t: 'play', title: 'Nachtlicht, erste Hälfte', body: 'Links liegen Septimen. Wenn deine Hand sie nicht greifen kann, roll sie von unten nach oben an.', piece: 'nachtlicht', bars: [0, 7], tempo: 80 },
          { t: 'play', depth: 2, title: 'Nachtlicht vollständig', piece: 'nachtlicht' },
          { t: 'jam', depth: 3, title: 'Vertiefung: Jazz-Improvisation', body: 'Über ii–V–I passt die ganze C-Dur-Tonleiter. Ziele auf die **Terz** jedes Akkords: F über Dm7, H über G7, E über Cmaj7.', jam: { chords: ['Dm7', 'G7', 'Cmaj7', 'Am7'], style: 'swing', tempo: 108, scale: [0, 2, 4, 5, 7, 9, 11], scaleName: 'C-Dur', root: 0 } },
        ],
      },
      {
        id: 'u8-6', title: 'The Entertainer', goal: 'Du spielst Scott Joplins Ragtime-Thema.',
        steps: [
          { t: 'text', title: 'Ragtime', body: '**Ragtime** heißt „zerrissene Zeit“: Links marschiert der Bass streng im Takt, rechts tanzen die Synkopen dagegen. Joplin schrieb 1902 selbst dazu, man solle Ragtime **nie schnell** spielen.\n\nDie linke Hand springt zwischen Bass und Akkord. Schau beim Üben nur auf diese Sprünge. Diese Fassung verzichtet auf die Oktaven des Originals und ist mit geraden Achteln notiert.' },
          { t: 'play', title: 'Linke Hand: Sprünge', piece: 'entertainer', hands: 'L', bars: [1, 4], tempo: 65 },
          { t: 'play', title: 'Rechte Hand: Synkopen', piece: 'entertainer', hands: 'R', bars: [0, 4], tempo: 65 },
          { t: 'play', title: 'Takte 1 bis 8', piece: 'entertainer', bars: [0, 8], tempo: 60 },
          { t: 'play', depth: 2, title: 'Das ganze Thema', piece: 'entertainer', tempo: 75 },
          { t: 'drill', depth: 3, title: 'Vertiefung: Ragtime-Rhythmen', kind: 'rhythm', cfg: { time: [4, 4], tempo: 112, patterns: ['8 4 8 4 8 8~', '8 8 8 8~8 8 4', '8 4 8 2'].map((p) => p.replace(/~$/, '')) } },
          { t: 'quiz', depth: 2, title: 'Was ist hängen geblieben?', qs: [
            { q: 'Welche Töne enthält ein Shell Voicing?', a: ['Grundton und Quinte', 'Terz und Septime', 'Alle vier Töne'], c: 1 },
            { q: 'Wie heißt die ii–V–I-Verbindung in C-Dur?', a: ['Dm7–G7–Cmaj7', 'Em7–A7–Cmaj7', 'F7–G7–C7'], c: 0 },
            { q: 'Was ist die Blue Note in C?', a: ['Fis', 'E', 'A'], c: 0 },
          ] },
        ],
      },
    ],
  },
  {
    id: 'u9', title: 'Klassik-Werkstatt', sub: 'Mozart, Beethoven, Bach und Clementi im Original',
    lessons: [
      {
        id: 'u9-1', title: 'Sechzehntel und Geläufigkeit', goal: 'Du spielst schnelle Töne locker und gleichmäßig.',
        steps: [
          { t: 'text', title: 'Vier pro Schlag', body: '**Sechzehntel** teilen einen Schlag in vier Teile: *eins-e-und-e*. Zwei Balken verbinden sie.\n\nTempo entsteht nicht durch Kraft, sondern durch **kleine Bewegungen**: Finger nah an den Tasten, Handgelenk frei, Arm trägt die Hand seitlich mit. Sobald etwas fest wird, bist du zu schnell.' },
          { t: 'drill', title: 'Sechzehntel klopfen', kind: 'rhythm', cfg: { time: [2, 4], tempo: 66, patterns: ['4 16 16 16 16', '16 16 16 16 4', '8 16 16 8 8', '8 8 16 16 16 16'] } },
          { t: 'play', title: 'Fünf Finger schnell', piece: ex('Geläufig', 'C', [2, 4], 60, 'c4/16@1 d4 e4 f4 g4 f4 e4 d4 | c4 d4 e4 f4 g4/4 | g4/16@5 f4 e4 d4 c4 d4 e4 f4 | g4 f4 e4 d4 c4/4', '[c3 g3]/2@5.1 | [c3 g3] | [c3 g3] | [c3 g3]') },
          { t: 'play', title: 'C-Dur über zwei Oktaven', piece: scaleExercise('C', { octaves: 2, tempo: 66 }) },
          { t: 'play', depth: 2, title: 'G-Dur über zwei Oktaven', piece: scaleExercise('G', { octaves: 2, tempo: 66 }) },
          { t: 'play', depth: 3, title: 'Vertiefung: Läufe links', piece: exL('Geläufig links', 'C', [2, 4], 56, 'c3/16@5 d3 e3 f3 g3 f3 e3 d3 | c3 d3 e3 f3 g3/4 | g3/16@1 f3 e3 d3 c3 d3 e3 f3 | g3 f3 e3 d3 c3/4') },
          { t: 'play', depth: 3, title: 'Vertiefung: a-Moll über zwei Oktaven', piece: scaleExercise('Am', { octaves: 2, harmonic: true, tempo: 63 }) },
        ],
      },
      {
        id: 'u9-2', title: 'Mozart mit sechs Jahren', goal: 'Du spielst das Menuett F-Dur KV 2.',
        steps: [
          { t: 'text', title: 'Ein Motiv, 24 Takte', body: 'Mozart war **fast sechs**, als er dieses Menuett 1762 komponierte. Fast jeder Takt benutzt dasselbe Motiv: zwei gebundene Achtel, zwei Viertel.\n\nBinde die beiden Achtel und lass die zweite leicht ausklingen. Die Viertel dürfen luftig sein.\n\nIn Takt 7 kommt eine **Triole** vor: drei Töne auf einen Schlag.' },
          { t: 'play', title: 'Takte 1 bis 8', piece: 'kv2', bars: [0, 7], tempo: 70 },
          { t: 'play', title: 'Takte 9 bis 16', piece: 'kv2', bars: [8, 15], tempo: 70 },
          { t: 'play', depth: 2, title: 'Menuett vollständig', piece: 'kv2' },
          { t: 'drill', depth: 2, title: 'Triolen klopfen', kind: 'rhythm', cfg: { time: [3, 4], tempo: 80, patterns: ['4 4 4', '8t 8t 8t 4 4', '4 8t 8t 8t 4', '8 8 8t 8t 8t 4'] } },
          { t: 'text', depth: 3, title: 'Vertiefung: Überraschung kurz vor Schluss', body: 'In Takt 20 erwartet dein Ohr den Schlussakkord F-Dur, aber Mozart setzt **D** in den Bass und eine Fermate darauf. Das nennt man **Trugschluss**. Danach kommen die letzten vier Takte noch einmal, jetzt mit echtem Schluss.\n\nHalte die Fermate ruhig etwas länger aus. Die Überraschung wirkt nur, wenn du ihr Zeit gibst.' },
        ],
      },
      {
        id: 'u9-3', title: 'Für Elise, der Anfang', goal: 'Du spielst das berühmte Hauptthema.',
        steps: [
          { t: 'text', title: 'Das bekannteste Motiv der Klaviermusik', body: 'Beethoven notierte das Stück 1810. Wer Elise war, ist bis heute ungeklärt.\n\nDas Motiv pendelt zwischen **E und Dis**. Fingersatz: **5-4-5-4-5**, dann **2-4-3** auf H-D-C und **1** auf A.\n\nDie Hände lösen sich ab: Die Begleitung steigt links auf und wird rechts weitergeführt. Es soll klingen wie **eine** Hand. Pedal nur, wo links gespielt wird.' },
          { t: 'play', title: 'Das Motiv, rechts', piece: 'elise-a', hands: 'R', bars: [0, 4], tempo: 60 },
          { t: 'play', title: 'Beide Hände, Takte 1 bis 8', piece: 'elise-a', bars: [0, 8], tempo: 60 },
          { t: 'play', depth: 2, title: 'Übergabe zwischen den Händen', body: 'Langsam in der Schleife, bis keine Lücke mehr zu hören ist.', piece: 'elise-a', bars: [2, 4], tempo: 50 },
          { t: 'play', depth: 3, title: 'Vertiefung: a-Moll- und E-Dur-Griffe', piece: ex('Elise-Griffe', 'Am', [3, 8], 100, 'r/8 r/16 c4@1 e4@2 a4@5 | b4/8@4 r/16 e4@1 g#4@2 b4@5 | c5/8@5 r/4 | r/8 r/16 e4@1 g#4@2 b4@4 | a4/4@3 r/8', 'a2/16@5 e3@2 a3@1 r r/8 | e2/16@5 e3@2 g#3@1 r r/8 | a2/16 e3 a3 r r/8 | e2/16 e3 g#3 r r/8 | a2/16 e3 a3 r r/8') },
        ],
      },
      {
        id: 'u9-4', title: 'Für Elise, der Mittelteil', goal: 'Du verbindest das Hauptthema zu einem Ganzen.',
        steps: [
          { t: 'text', title: 'Aufhellung nach C-Dur', body: 'Ab Takt 9 steigt die Musik nach **C-Dur** auf und fällt dann stufenweise zurück. Danach wandert das E durch drei Oktaven, zwischen beiden Händen verteilt.\n\nZähl an dieser Stelle weiter. Viele spielen hier zu viele oder zu wenige Töne.' },
          { t: 'play', title: 'Takte 9 bis 12', piece: 'elise-a', bars: [8, 12], tempo: 60 },
          { t: 'play', title: 'Die wandernden E', piece: 'elise-a', bars: [12, 15], tempo: 50 },
          { t: 'play', title: 'Das Hauptthema vollständig', piece: 'elise-a', tempo: 75 },
          { t: 'check', depth: 2, title: 'Klang-Check', items: ['Der Anfang ist wirklich leise (pp).', 'Die Übergaben zwischen den Händen sind nicht zu hören.', 'Der C-Dur-Teil blüht etwas auf.', 'Das Pedal verwischt die Dis-Töne nicht.'] },
          { t: 'text', depth: 3, title: 'Vertiefung: Wie es weitergeht', body: 'Das vollständige Stück liegt im Repertoire. Es ist ein **Rondo**: Das Thema kehrt zweimal zurück, dazwischen liegen ein F-Dur-Teil mit schnellen Läufen und ein dramatischer Teil über pochenden Bässen.\n\nBeide sind deutlich schwerer. Nimm dir pro Woche acht Takte vor, dann hast du es in zwei bis drei Monaten.' },
          { t: 'play', depth: 3, title: 'Vertiefung: Pochender Bass', body: 'Ein Vorgeschmack auf den dritten Teil.', piece: 'elise', bars: [58, 65], tempo: 55 },
        ],
      },
      {
        id: 'u9-5', title: 'Bachs Präludium C-Dur', goal: 'Du spielst Harmonien als ruhigen Klangstrom.',
        steps: [
          { t: 'text', title: 'Ein Akkord pro Takt', body: 'Das Präludium eröffnet das **Wohltemperierte Klavier** (1722). Jeder Takt ist **ein Akkord**, in immer gleicher Weise zerlegt: links zwei Töne, rechts drei, das Ganze zweimal.\n\nLern es deshalb **akkordweise**: Greif jeden Takt zuerst als Block. Wenn du die Griffe kennst, kommt das Muster von allein.' },
          { t: 'play', title: 'Die ersten Griffe als Block', piece: ex('Präludium als Akkorde', 'C', [4, 4], 60, '[g4 c5 e5]/1@1.2.4 | [a4 d5 f5]@1.3.5 | [g4 d5 f5]@1.3.5 | [g4 c5 e5] | [a4 e5 a5]@1.3.5 | [f#4 a4 d5]@1.2.5 | [g4 d5 g5]@1.3.5 | [e4 g4 c5]@1.2.5', '[c4 e4]/1@4.2 | [c4 d4]@3.2 | [b3 d4]@4.2 | [c4 e4] | [c4 e4] | [c4 d4] | [b3 d4] | [b3 c4]@2.1') },
          { t: 'play', title: 'Takte 1 bis 8', piece: 'bach-prelude', bars: [0, 7], tempo: 60 },
          { t: 'play', depth: 2, title: 'Takte 9 bis 19', piece: 'bach-prelude', bars: [8, 18], tempo: 60 },
          { t: 'play', depth: 3, title: 'Vertiefung: Takte 20 bis 35', body: 'Über dem langen **Orgelpunkt G** baut sich die größte Spannung auf. Werde hier allmählich lauter.', piece: 'bach-prelude', bars: [19, 34], tempo: 55 },
          { t: 'text', depth: 3, title: 'Vertiefung: Vom Ave Maria', body: 'Charles Gounod hörte in diesem Stück eine Begleitung und schrieb 1853 eine Melodie darüber: das berühmte **Ave Maria**.\n\nFalls jemand mitsingt oder ein Instrument spielt, hast du jetzt die Begleitung dafür.' },
        ],
      },
      {
        id: 'u9-6', title: 'Unabhängige Stimmen', goal: 'Beide Hände erzählen in der Musette verschiedene Dinge.',
        steps: [
          { t: 'text', title: 'Der Dudelsack im Klavier', body: 'Eine **Musette** ist ein kleiner Dudelsack. Die linke Hand ahmt seinen Bordun mit **Oktavsprüngen** nach, rechts wirbelt die Melodie.\n\nD-Dur hat zwei Kreuze: **Fis und Cis**. In den Takten 3 und 4 laufen beide Hände plötzlich **parallel**. Dort üben sich die Hände am besten gemeinsam.' },
          { t: 'play', title: 'D-Dur-Tonleiter', piece: scaleExercise('D', { tempo: 80 }) },
          { t: 'play', title: 'Takte 1 bis 8', piece: 'musette', bars: [0, 7], tempo: 65 },
          { t: 'play', depth: 2, title: 'Mittelteil', piece: 'musette', bars: [8, 19], tempo: 55 },
          { t: 'play', depth: 3, title: 'Vertiefung: Musette vollständig', body: 'Traditionell wiederholst du am Ende die ersten acht Takte.', piece: 'musette' },
          { t: 'drill', depth: 3, title: 'Vertiefung: Lesen mit Kreuzen', kind: 'notes', cfg: { clef: 'both', from: 40, to: 81, black: true, count: 20 } },
        ],
      },
      {
        id: 'u9-7', title: 'Clementi: Sonatine in C', goal: 'Du spielst die Exposition deiner ersten Sonatine.',
        steps: [
          { t: 'text', title: 'Eine kleine Sonate', body: 'Der erste Satz hat drei Teile: Die **Exposition** (Takt 1–15) stellt das Thema vor und wandert nach G-Dur. Die **Durchführung** (16–23) färbt es nach c-Moll. Die **Reprise** (24–38) bringt es eine Oktave tiefer zurück.\n\nDas Tempo heißt *Allegro*. Fang aber mit der Hälfte an. Die Tonleitern in Takt 8 und 10 sind reine C- und G-Dur-Läufe, die du schon kannst.' },
          { t: 'play', title: 'Takte 1 bis 8', piece: 'clementi', bars: [0, 7], tempo: 55 },
          { t: 'play', title: 'Takte 9 bis 15', piece: 'clementi', bars: [8, 14], tempo: 50 },
          { t: 'play', depth: 2, title: 'Exposition im Ganzen', piece: 'clementi', bars: [0, 14], tempo: 65 },
          { t: 'play', depth: 3, title: 'Vertiefung: Durchführung', piece: 'clementi', bars: [15, 22], tempo: 55 },
          { t: 'play', depth: 3, title: 'Vertiefung: Reprise', piece: 'clementi', bars: [23, 37], tempo: 55 },
          { t: 'quiz', depth: 2, title: 'Was ist hängen geblieben?', qs: [
            { q: 'Was ist eine Reprise?', a: ['Die Wiederkehr des Themas', 'Ein langsamer Satz', 'Ein Fingersatz'], c: 0 },
            { q: 'Wie lernst du Bachs Präludium am schnellsten?', a: ['Ton für Ton', 'Als Folge von Akkordgriffen', 'Nur nach Gehör'], c: 1 },
            { q: 'Was hilft bei schnellen Läufen?', a: ['Finger hoch heben', 'Handgelenk festhalten', 'Kleine Bewegungen nah an der Taste'], c: 2 },
          ] },
        ],
      },
    ],
  },
  {
    id: 'u10', title: 'Angekommen in der Mittelstufe', sub: 'Burgmüller, Chopin, Satie und dein eigenes Programm',
    lessons: [
      {
        id: 'u10-1', title: 'Burgmüllers Arabeske', goal: 'Du spielst deine erste echte Etüde mit Charakter.',
        steps: [
          { t: 'text', title: 'Wirbel und Akkorde', body: 'Eine der beliebtesten Etüden überhaupt. Vier schnelle Töne wirbeln auf ein kurzes Ziel zu: **1-2-3-2-1**, dann **1-2-3-4-5**.\n\nDenk die fünf Töne als **eine einzige Geste**: Das Handgelenk rollt hinein und federt am Ende ab. Die linke Hand tupft die Akkorde leise und kurz.' },
          { t: 'play', title: 'Die Wirbel rechts', piece: 'burg-arabesque', bars: [2, 5], hands: 'R', tempo: 50 },
          { t: 'play', title: 'Takte 1 bis 11', piece: 'burg-arabesque', bars: [0, 10], tempo: 50 },
          { t: 'play', depth: 2, title: 'Takte 12 bis 19: links wirbelt', piece: 'burg-arabesque', bars: [11, 18], tempo: 50 },
          { t: 'play', depth: 2, title: 'Arabeske vollständig', piece: 'burg-arabesque', tempo: 65 },
          { t: 'play', depth: 3, title: 'Vertiefung: La Candeur', body: 'Die erste Etüde aus demselben Heft: ruhige, gesangliche Achtelketten.', piece: 'burg-candeur', bars: [0, 7], tempo: 70 },
        ],
      },
      {
        id: 'u10-2', title: 'Chopins kürzestes Prélude', goal: 'Du spielst Chopin in A-Dur mit Pedal.',
        steps: [
          { t: 'text', title: 'Sechzehn Takte Erinnerung', body: 'Das Prélude op. 28 Nr. 7 klingt wie eine **Mazurka, an die sich jemand erinnert**. Jede Phrase folgt demselben Rhythmus.\n\nA-Dur hat drei Kreuze: **Fis, Cis, Gis**. Das Pedal hält jeweils zwei Takte lang den Bass fest. Der große Akkord in Takt 12 ist der Höhepunkt: Wenn du ihn nicht greifen kannst, roll ihn oder lass den mittleren Ton weg.' },
          { t: 'play', title: 'A-Dur-Tonleiter', piece: scaleExercise('A', { tempo: 76 }) },
          { t: 'play', title: 'Takte 1 bis 8', piece: 'chopin-7', bars: [0, 8], tempo: 65 },
          { t: 'play', title: 'Takte 9 bis 16', piece: 'chopin-7', bars: [9, 16], tempo: 60 },
          { t: 'play', depth: 2, title: 'Prélude vollständig', piece: 'chopin-7' },
          { t: 'text', depth: 3, title: 'Vertiefung: Rubato', body: '**Rubato** heißt „geraubt“: Du dehnst einen Moment und holst die Zeit später wieder auf. Bei Chopin soll die Melodie frei schwingen, während die Begleitung eher ruhig weitergeht.\n\nProbier es in Takt 11 und 12: vor dem Höhepunkt etwas breiter werden, danach sanft weiterfließen. Übertreib zuerst, dann reduzier.' },
        ],
      },
      {
        id: 'u10-3', title: 'Saties Gymnopédie', goal: 'Du meisterst weite, langsame Sprünge.',
        steps: [
          { t: 'text', title: 'Langsam und schmerzvoll', body: 'Satie schrieb „Lent et douloureux“ über das Stück. Es bewegt sich kaum und berührt gerade dadurch.\n\nDie linke Hand spielt den tiefen Bass auf der Eins und springt dann zum Akkord auf der Zwei. Das Pedal hält den Bass. Der **Sprung** gelingt am besten, wenn du ihn schnell machst und **vor** dem Akkord schon über den Tasten wartest.\n\nD-Dur: Fis und Cis.' },
          { t: 'play', title: 'Sprünge ohne Hast', piece: 'gymnopedie', hands: 'L', bars: [0, 7], tempo: 80 },
          { t: 'play', title: 'Takte 1 bis 21', piece: 'gymnopedie', bars: [0, 20], tempo: 80 },
          { t: 'play', depth: 2, title: 'Takte 22 bis 47', piece: 'gymnopedie', bars: [21, 46], tempo: 75 },
          { t: 'text', depth: 3, title: 'Vertiefung: Klangschichten', body: 'Dieses Stück hat drei Ebenen: Bass, Akkord, Melodie. Gib jeder eine eigene Lautstärke, zum Beispiel Melodie 6, Bass 4, Akkord 2.\n\nÜbe die Ebenen paarweise: Melodie mit Bass, Melodie mit Akkord, Bass mit Akkord. Erst dann alle drei.' },
          { t: 'play', depth: 3, title: 'Vertiefung: Die Mollwendung am Schluss', body: 'Kurz vor Schluss wird aus Fis plötzlich F. Lass dir Zeit, diesen Schatten zu zeigen.', piece: 'gymnopedie', bars: [39, 46], tempo: 70 },
        ],
      },
      {
        id: 'u10-4', title: 'Ein Stück selbst erarbeiten', goal: 'Du gehst mit einer klaren Methode an unbekannte Noten.',
        steps: [
          { t: 'text', title: 'Dein Fahrplan für neue Noten', body: '- **Überblick (2 Min.):** Tonart, Taktart, Form, schwierigste Stelle\n- **Muster suchen:** Tonleitern, Akkorde, Wiederholungen markieren\n- **Fingersatz eintragen:** nur an Umsteigepunkten\n- **Hände einzeln**, dann in Abschnitten von 2 bis 4 Takten zusammen\n- **Rückwärts lernen:** mit dem letzten Abschnitt beginnen, dann davor. So wirst du beim Spielen immer sicherer\n- **Übergänge üben**, nicht nur Abschnitte' },
          { t: 'play', title: 'Probe aufs Exempel: Unschuld', body: 'Wende den Fahrplan auf Burgmüllers op. 100 Nr. 5 an. Schau dir das Stück erst eine Minute an, ohne zu spielen.', piece: 'burg-innocence', bars: [0, 7], tempo: 50 },
          { t: 'quiz', title: 'Methode', qs: [
            { q: 'Was machst du zuerst?', a: ['Sofort im Tempo losspielen', 'Tonart, Takt und Form anschauen', 'Den Schluss auswendig lernen'], c: 1 },
            { q: 'Warum lohnt es sich, mit dem Schluss anzufangen?', a: ['Der Schluss ist immer leicht', 'Du spielst dich auf bekanntes Gebiet zu', 'Das klingt besser'], c: 1 },
          ] },
          { t: 'play', depth: 2, title: 'Unschuld, zweiter Teil', piece: 'burg-innocence', bars: [8, 16], tempo: 50 },
          { t: 'text', depth: 3, title: 'Vertiefung: Auswendig spielen', body: 'Verlass dich nicht nur auf das Fingergedächtnis, es reißt unter Aufregung zuerst ab. Sichere ein Stück mehrfach:\n\n- **Harmonien** benennen können\n- an fünf **Einstiegspunkten** beginnen können\n- jede Hand **einzeln** auswendig\n- das Stück ohne Klavier **im Kopf** durchgehen' },
          { t: 'play', depth: 3, title: 'Vertiefung: Pastorale', piece: 'burg-pastorale', bars: [0, 9], tempo: 60 },
        ],
      },
      {
        id: 'u10-5', title: 'Chopins e-Moll-Prélude', goal: 'Du kontrollierst leise Akkorde unter einer langen Melodie.',
        steps: [
          { t: 'text', title: 'Eine Melodie, die kaum atmet', body: 'Das Prélude op. 28 Nr. 4 wurde auf Chopins eigenen Wunsch bei seiner Beerdigung gespielt. Die Melodie bewegt sich nur um Halbtöne, darunter sinken die Akkorde **Ton für Ton** ab.\n\nÜbe die linke Hand als Akkordfolge: Von Takt zu Takt ändert sich meist nur **ein Finger**. Die wiederholten Achtel bleiben ganz unten in der Taste, fast ohne Bewegung.' },
          { t: 'play', title: 'Die Akkordkette', piece: exL('Akkordkette', 'Em', [4, 4], 60, '[g3 b3 e4]/1@5.3.1 | [f#3 a3 e4]/2 [f#3 a3 d#4] | [f3 a3 d#4] [f3 a3 d4]/4 [f3 g#3 d4] | [e3 g#3 d4]/2 [e3 g3 d4]/4 [e3 g3 c#4] | [e3 g3 c4]/2 [e3 f#3 c4] | [e3 f#3 c4] [d#3 f#3 c4] | [d3 f#3 c4]/1 | [d3 f3 c4]/2 [d3 f3 b3]') },
          { t: 'play', title: 'Takte 1 bis 12', piece: 'chopin-4', bars: [0, 12], tempo: 75 },
          { t: 'play', depth: 2, title: 'Takte 13 bis 25', body: 'Takt 16 und 17 sind der Ausbruch: *stretto*, drängend. Danach verlischt die Musik.', piece: 'chopin-4', bars: [13, 25], tempo: 65 },
          { t: 'play', depth: 3, title: 'Vertiefung: Prélude c-Moll', body: 'Als Kontrast mächtige Akkorde. Die drei Stufen sind ff, p und pp.', piece: 'chopin-20', tempo: 80 },
          { t: 'check', depth: 3, title: 'Vertiefung: Klang-Check', items: ['Die Akkorde klingen wie ein Teppich, nicht wie Hammerschläge.', 'Die lange Melodienote bleibt bis zum Ende hörbar.', 'Der Ausbruch kommt überraschend und klingt schnell wieder ab.', 'Der letzte Akkord hat Stille danach.'] },
        ],
      },
      {
        id: 'u10-6', title: 'Dein Konzertprogramm', goal: 'Du stellst ein eigenes Programm zusammen und weißt, wie es weitergeht.',
        steps: [
          { t: 'text', title: 'Du bist in der Mittelstufe', body: 'Du liest beide Schlüssel, spielst Tonleitern über zwei Oktaven, begleitest Songs nach Akkorden, improvisierst über den Blues und hast Bach, Mozart, Beethoven, Chopin und Satie gespielt.\n\nWähl jetzt aus deinem Repertoire **vier Stücke mit Kontrast**, zum Beispiel:\n\n- ein barockes Menuett\n- eine romantische Miniatur\n- einen Pop- oder Bluestitel\n- dein persönliches Glanzstück' },
          { t: 'play', title: 'Eröffnung: Menuett in G', body: 'Einmal durchspielen, ohne anzuhalten, egal was passiert. Das ist die wichtigste Fähigkeit beim Vorspielen.', piece: 'petzold-g' },
          { t: 'play', title: 'Finale: Für Elise', piece: 'elise-a' },
          { t: 'check', title: 'Generalprobe', items: ['Ich habe vier Stücke ausgewählt.', 'Ich kann bei jedem Stück nach einem Fehler einfach weiterspielen.', 'Ich habe das Programm einmal jemandem vorgespielt oder aufgenommen.', 'Ich weiß, welches Stück ich als Nächstes lernen will.'] },
          { t: 'text', depth: 2, title: 'Wie es weitergeht', body: 'Gute nächste Schritte:\n\n- **Für Elise vollständig**, die Pastorale und die übrigen Teile der Sonatine liegen im Repertoire bereit\n- **Bach:** kleine Präludien, danach zweistimmige Inventionen\n- **Schumann:** Album für die Jugend\n- **Jazz:** einfache Standards nach Leadsheet\n- **Unterricht:** Schon wenige Stunden bei einer Lehrkraft bringen dir viel, weil sie sieht, was ein Mikrofon nicht hört: Haltung, Bewegung, Spannung' },
          { t: 'play', depth: 3, title: 'Vertiefung: Bravourstück', piece: 'clementi', tempo: 80 },
        ],
      },
    ],
  },
]
