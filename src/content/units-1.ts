import { ex, exL, type Unit } from './types.ts'
import { arpeggioExercise, scaleExercise, progression } from '../music/generate.ts'

const C5 = { from: 60, to: 72 }

export const UNITS_1: Unit[] = [
  {
    id: 'u1', title: 'Ankommen am Klavier', sub: 'Haltung, erste fünf Töne, erste Melodien',
    lessons: [
      {
        id: 'u1-1', title: 'Sitzen, Hände, Tasten', goal: 'Du sitzt locker und findest jedes C auf der Tastatur.',
        steps: [
          { t: 'text', title: 'So sitzt du richtig', fig: 'posture', body: 'Setz dich auf die **vordere Hälfte** der Bank, beide Füße stehen auf dem Boden. Stell die Höhe so ein, dass deine **Unterarme waagerecht** sind, wenn die Finger auf den Tasten liegen.\n\n- Schultern hängen lassen\n- Ellbogen ein Stück vor dem Körper\n- Handgelenk auf Höhe des Handrückens, nicht abgeknickt' },
          { t: 'check', title: 'Kurzer Haltungscheck', items: ['Meine Schultern sind locker.', 'Meine Unterarme sind ungefähr waagerecht.', 'Meine Finger sind rund, als läge ein kleiner Ball in der Hand.', 'Ich kann das Handgelenk leicht auf und ab bewegen.'] },
          { t: 'text', title: 'Das Muster der schwarzen Tasten', kb: { from: 60, to: 83, keys: [{ m: 60, label: 'C' }, { m: 72, label: 'C' }] }, body: 'Schwarze Tasten stehen abwechselnd in **Zweier- und Dreiergruppen**. Das ist dein Kompass.\n\nDas **C** ist immer die weiße Taste direkt **links neben einer Zweiergruppe**. Das C ungefähr in der Mitte des Klaviers heißt **eingestrichenes C** oder mittleres C.\n\nSpiel jetzt alle Cs auf deinem Klavier, von ganz links nach ganz rechts.' },
          { t: 'play', title: 'Fünf Tasten, fünf Finger', body: 'Leg den **Daumen** der rechten Hand auf das mittlere C. Jeder Finger bekommt die nächste weiße Taste. Spiel langsam aufwärts und wieder zurück.', piece: ex('Fünf Finger', 'C', [4, 4], 66, 'c4/4@1 d4@2 e4@3 f4@4 | g4/2@5 g4 | g4/4@5 f4@4 e4@3 d4@2 | c4/1@1') },
          { t: 'quiz', depth: 2, title: 'Kennst du dich aus?', qs: [
            { q: 'Wo liegt das C?', a: ['Links neben einer Zweiergruppe', 'Links neben einer Dreiergruppe', 'Zwischen zwei schwarzen Tasten'], c: 0 },
            { q: 'Welche Taste liegt zwischen den beiden schwarzen Tasten der Zweiergruppe?', a: ['C', 'D', 'E'], c: 1 },
            { q: 'Welche Taste liegt links neben einer Dreiergruppe?', a: ['F', 'G', 'H'], c: 0, why: 'Das F ist der zweite wichtige Orientierungspunkt.' },
          ] },
          { t: 'text', depth: 3, title: 'Vertiefung: Gewicht statt Kraft', body: 'Ein schöner Ton entsteht nicht durch Drücken, sondern durch das **Gewicht des Arms**.\n\nLeg den Unterarm auf den Schoß und spüre, wie schwer er ist. Leg dann den dritten Finger auf eine Taste und lass dieses Gewicht hineinfallen. Der Ton wird voll, ohne dass du dich anstrengst.\n\nWiederhole das mit jedem Finger. Nach dem Anschlag sofort loslassen: nur so viel halten, dass die Taste unten bleibt.' },
          { t: 'play', depth: 3, title: 'Vertiefung: Sprünge im Fünftonraum', piece: ex('Kleine Sprünge', 'C', [4, 4], 66, 'c4/4@1 e4@3 d4@2 f4@4 | e4@3 g4@5 e4/2 | g4/4@5 e4@3 f4@4 d4@2 | e4@3 d4@2 c4/2@1') },
        ],
      },
      {
        id: 'u1-2', title: 'Töne auf dem Papier', goal: 'Du liest die Noten C bis G im Violinschlüssel.',
        steps: [
          { t: 'text', title: 'Fünf Linien, ein Schlüssel', body: 'Noten sitzen **auf Linien** oder **in Zwischenräumen**. Je höher die Note, desto weiter rechts liegt die Taste.\n\nDer **Violinschlüssel** 𝄞 gehört meist zur rechten Hand. Das mittlere **C** hat eine eigene kleine Hilfslinie unter dem System, **D** hängt direkt darunter, **E** liegt auf der untersten Linie. Merk dir **G** auf der zweiten Linie: dort dreht sich der Schlüssel ein.', score: ex('C bis G', 'C', [4, 4], 60, 'c4/4 d4 e4 f4 | g4/1') },
          { t: 'drill', title: 'Noten finden', body: 'Spiel die gezeigte Note auf deinem Klavier.', kind: 'notes', cfg: { clef: 'treble', from: 60, to: 67, count: 12 } },
          { t: 'play', title: 'Alle meine Entchen', body: 'Dein erstes Stück. Der Daumen liegt auf C. Für das A streckst du den fünften Finger eine Taste weiter, der vierte übernimmt das G.', piece: 'entchen' },
          { t: 'quiz', depth: 2, title: 'Finger und Noten', qs: [
            { q: 'Welche Nummer hat der Daumen?', a: ['1', '5', '0'], c: 0, why: 'In beiden Händen gilt: Daumen 1, kleiner Finger 5.' },
            { q: 'Welche Note liegt auf der untersten Linie im Violinschlüssel?', a: ['C', 'E', 'G'], c: 1 },
            { q: 'Eine Note steht höher als die vorige. Die Taste liegt …', a: ['weiter links', 'weiter rechts'], c: 1 },
          ] },
          { t: 'play', depth: 3, title: 'Vertiefung: Transponieren', body: 'Dieselbe Melodie, andere Lage: Leg den Daumen auf **G**. Der Anfang der Entchen klingt gleich, nur höher. So merkst du, dass Melodien aus **Abständen** bestehen.', piece: ex('Entchen auf G', 'G', [4, 4], 76, 'g4/4@1 a4 b4 c5 | d5/2@4 d5 | e5/4@5 e5 e5 e5 | d5/1@4') },
          { t: 'drill', depth: 3, title: 'Vertiefung: höher oder tiefer?', kind: 'ear', cfg: { mode: 'direction', count: 6 } },
        ],
      },
      {
        id: 'u1-3', title: 'Wie lange klingt ein Ton?', goal: 'Du unterscheidest Viertel, Halbe und Ganze und zählst dazu.',
        steps: [
          { t: 'text', title: 'Notenwerte', body: '- **Viertel** ♩ schwarzer Kopf mit Hals: **1** Schlag\n- **Halbe** 𝅗𝅥 weißer Kopf mit Hals: **2** Schläge\n- **Ganze** 𝅝 weißer Kopf ohne Hals: **4** Schläge\n\nIm **4/4-Takt** passen vier Schläge zwischen zwei Taktstriche. Zähl laut mit: *eins, zwei, drei, vier*.', score: ex('Notenwerte', 'C', [4, 4], 72, 'g4/4 g4 g4 g4 | g4/2 g4 | g4/1') },
          { t: 'drill', title: 'Rhythmus klopfen', body: 'Hör zuerst zu, dann klopf den Rhythmus mit.', kind: 'rhythm', cfg: { time: [4, 4], tempo: 76, patterns: ['4 4 4 4', '2 4 4', '4 4 2', '2 2'] } },
          { t: 'play', title: 'Hänschen klein', body: 'Achte darauf, dass die Halben wirklich zwei Schläge klingen.', piece: 'haenschen' },
          { t: 'play', depth: 2, title: 'Tonwiederholung', body: 'Bei wiederholten Tönen bleibt der Finger in Kontakt mit der Taste. Die Bewegung kommt aus dem Handgelenk.', piece: ex('Wiederholung', 'C', [4, 4], 80, 'e4/4@3 e4 e4 e4 | d4/2@2 d4 | g4/4@5 g4 f4 f4 | e4/1@3') },
          { t: 'drill', depth: 3, title: 'Vertiefung: gemischte Rhythmen', kind: 'rhythm', cfg: { time: [4, 4], tempo: 92, patterns: ['4 4 2', '4 2 4', '2. 4', '4 2.', '1'] } },
          { t: 'text', depth: 3, title: 'Vertiefung: Warum laut zählen hilft', body: 'Beim lauten Zählen übernimmt deine Stimme die Rolle des Metronoms. Dein Gehirn muss **Puls und Bewegung** verbinden, und Unsicherheiten fallen sofort auf: Du stockst genau dort, wo du noch nicht sicher bist.\n\nProbier es: Zähl bei Hänschen klein laut mit. Wo du verstummst, liegt deine schwierigste Stelle.' },
        ],
      },
      {
        id: 'u1-4', title: 'Dreivierteltakt und Pausen', goal: 'Du spielst im Dreiertakt und hältst Pausen aus.',
        steps: [
          { t: 'text', title: 'Drei Schläge, ein Schwung', body: 'Im **3/4-Takt** kommt nach jedem dritten Schlag ein Taktstrich. Betone die Eins leicht: *EINS, zwei, drei*. So entsteht das Walzergefühl.\n\nEin **Punkt** hinter der Note verlängert sie um die Hälfte: Eine punktierte Halbe dauert **3** Schläge.\n\n**Pausen** werden genauso gezählt wie Töne: Viertelpause 𝄽 ein Schlag, halbe Pause 𝄼 zwei Schläge.', score: ex('Dreiertakt', 'C', [3, 4], 90, 'c4/4 e4 g4 | g4/2. | g4/4 r r | c4/2.') },
          { t: 'drill', title: 'Im Dreiertakt klopfen', kind: 'rhythm', cfg: { time: [3, 4], tempo: 96, patterns: ['4 4 4', '2 4', '2.', '4 2', '4 r4 4'] } },
          { t: 'play', title: 'Winter ade – Melodie', body: 'Zuerst nur die rechte Hand. In Takt 6 kommen zwei schnellere Töne vor, sie teilen sich einen Schlag. Hör sie dir zuerst an.', piece: 'winter-ade', hands: 'R' },
          { t: 'play', depth: 2, title: 'Pausen aushalten', piece: ex('Mit Luft', 'C', [4, 4], 80, 'c4/4@1 e4@3 g4@5 r | f4@4 d4@2 r/2 | e4/4@3 r e4 r | d4@2 d4 c4/2@1') },
          { t: 'drill', depth: 2, title: 'Noten auffrischen', kind: 'notes', cfg: { clef: 'treble', from: 60, to: 69, count: 12 } },
          { t: 'play', depth: 3, title: 'Vertiefung: Kleiner Walzer', piece: ex('Kleiner Walzer', 'C', [3, 4], 108, 'e4/2@3 g4/4@5 | f4/2@4 d4/4@2 | e4@3 d4 c4 | d4/2. | e4/2@3 g4/4 | f4/2 d4/4 | c4@1 e4 d4 | c4/2.') },
        ],
      },
      {
        id: 'u1-5', title: 'Ein Stück richtig üben', goal: 'Du lernst die Ode an die Freude in Abschnitten.',
        steps: [
          { t: 'text', title: 'Die Drei-Schritte-Methode', body: 'Gute Pianisten spielen nicht immer von vorn nach hinten. Sie üben so:\n\n- **Klein:** zwei Takte aussuchen\n- **Langsam:** so langsam, dass du dreimal fehlerfrei durchkommst\n- **Verbinden:** mit dem nächsten Abschnitt zusammensetzen\n\nIn dieser App tippst du dafür auf **Takte im Notenbild** und wählst so eine Schleife. Mit dem Temporegler wirst du langsamer.' },
          { t: 'play', title: 'Ode: Takte 1 und 2', body: 'Wiederhole nur diese beiden Takte, bis sie sitzen.', piece: 'ode-rh', bars: [0, 1], tempo: 70 },
          { t: 'play', title: 'Ode an die Freude – Melodie', piece: 'ode-rh' },
          { t: 'quiz', depth: 2, title: 'Üben mit Plan', qs: [
            { q: 'Du verspielst dich immer in Takt 4. Was hilft am meisten?', a: ['Das ganze Stück noch einmal spielen', 'Takt 3 bis 5 langsam in Schleife üben', 'Schneller spielen, damit es nicht auffällt'], c: 1 },
            { q: 'Wann erhöhst du das Tempo?', a: ['Wenn die Stelle dreimal hintereinander klappt', 'Nach jedem Durchgang', 'Nie'], c: 0 },
          ] },
          { t: 'drill', depth: 2, title: 'Schritt oder Sprung?', body: 'Hör zwei Töne. Liegen sie direkt nebeneinander oder weiter auseinander?', kind: 'ear', cfg: { mode: 'steps', count: 6 } },
          { t: 'text', depth: 3, title: 'Vertiefung: Phrasen hören', body: 'Die Melodie besteht aus **vier Zeilen**. Zeile 1 und 2 sind fast gleich, nur der Schluss unterscheidet sich: Zeile 1 endet offen auf D, Zeile 2 kommt auf C nach Hause.\n\nDieses Prinzip heißt **Frage und Antwort**. Es steckt in unzähligen Liedern. Spiel beide Zeilen und achte darauf, wie sich die Spannung am Ende löst.' },
          { t: 'play', depth: 3, title: 'Vertiefung: Ode auf G', body: 'Die gleiche Melodie, jetzt mit dem Daumen auf G.', piece: ex('Ode in G', 'G', [4, 4], 84, 'b4/4@3 b4 c5 d5 | d5 c5 b4 a4 | g4 g4 a4 b4 | b4/2 a4 | b4/4 b4 c5 d5 | d5 c5 b4 a4 | g4 g4 a4 b4 | a4/2 g4') },
        ],
      },
    ],
  },
  {
    id: 'u2', title: 'Die linke Hand', sub: 'Bassschlüssel, Handwechsel, erstes Zusammenspiel',
    lessons: [
      {
        id: 'u2-1', title: 'Der Bassschlüssel', goal: 'Du liest C bis G im Bassschlüssel und spielst sie links.',
        steps: [
          { t: 'text', title: 'Tiefe Töne, eigener Schlüssel', body: 'Die linke Hand liest meist im **Bassschlüssel** 𝄢. Seine beiden Punkte umschließen die Linie des **F**.\n\nDie linke Hand liegt jetzt eine Oktave unter der rechten: **kleiner Finger auf C**, Daumen auf G. Das C liegt im zweiten Zwischenraum von unten.', score: exL('C bis G links', 'C', [4, 4], 60, 'c3/4@5 d3@4 e3@3 f3@2 | g3/1@1'), kb: { from: 48, to: 60, keys: [{ m: 48, label: 'C', finger: 5, hand: 'L' }, { m: 50, finger: 4, hand: 'L' }, { m: 52, finger: 3, hand: 'L' }, { m: 53, finger: 2, hand: 'L' }, { m: 55, label: 'G', finger: 1, hand: 'L' }] } },
          { t: 'drill', title: 'Bassnoten finden', kind: 'notes', cfg: { clef: 'bass', from: 48, to: 55, count: 12 } },
          { t: 'play', title: 'Links auf und ab', piece: exL('Links auf und ab', 'C', [4, 4], 72, 'c3/4@5 d3@4 e3@3 f3@2 | g3/2@1 g3 | g3/4@1 f3 e3 d3 | c3/1@5') },
          { t: 'play', depth: 2, title: 'Links mit Sprüngen', piece: exL('Links mit Sprüngen', 'C', [4, 4], 76, 'c3/4@5 e3@3 g3/2@1 | f3/4@2 d3@4 e3/2@3 | g3/4@1 e3 f3 d3 | e3 d3 c3/2') },
          { t: 'text', depth: 3, title: 'Vertiefung: Ankertöne', body: 'Schnelle Leser zählen keine Linien ab, sie kennen **Ankertöne** und lesen von dort aus die Abstände:\n\n- mittleres **C**: eine Hilfslinie zwischen beiden Systemen\n- **F** im Bassschlüssel: zwischen den beiden Punkten\n- **G** im Violinschlüssel: zweite Linie\n\nSuch in der nächsten Übung immer zuerst den nächstgelegenen Anker.' },
          { t: 'drill', depth: 3, title: 'Vertiefung: beide Schlüssel', kind: 'notes', cfg: { clef: 'both', from: 48, to: 67, count: 16 } },
        ],
      },
      {
        id: 'u2-2', title: 'Melodien für links', goal: 'Die linke Hand spielt eine ganze Melodie sicher.',
        steps: [
          { t: 'text', title: 'Die schwächere Hand stärken', body: 'Bei den meisten ist die linke Hand ungeübter. Das ist normal und gibt sich mit etwas Geduld.\n\nTipp: Spiel jede linke Stelle **einmal öfter** als die rechte. Der Daumen liegt locker auf der Kante der Taste und drückt nicht von oben.' },
          { t: 'play', title: 'Hänschen klein, linke Hand', piece: exL('Hänschen links', 'C', [4, 4], 80, 'g3/4@1 e3@3 e3/2 | f3/4@2 d3@4 d3/2 | c3/4@5 d3 e3 f3 | g3 g3 g3/2 | g3/4 e3 e3/2 | f3/4 d3 d3/2 | c3/4@5 e3@3 g3@1 g3 | c3/1@5') },
          { t: 'play', title: 'Gleichmäßig laufen', body: 'Alle Töne gleich laut. Hör vor allem auf den vierten und fünften Finger.', piece: exL('Linker Lauf', 'C', [4, 4], 80, 'c3/4@5 d3 e3 f3 | g3 f3 e3 d3 | e3@3 f3 g3 f3 | e3 d3 c3/2') },
          { t: 'drill', depth: 2, title: 'Bassnoten sichern', kind: 'notes', cfg: { clef: 'bass', from: 48, to: 57, count: 14 } },
          { t: 'play', depth: 3, title: 'Vertiefung: Ode für links', piece: exL('Ode links', 'C', [4, 4], 80, 'e3/4@3 e3 f3 g3 | g3 f3 e3 d3 | c3 c3 d3 e3 | e3/2 d3 | e3/4 e3 f3 g3 | g3 f3 e3 d3 | c3 c3 d3 e3 | d3/2 c3') },
        ],
      },
      {
        id: 'u2-3', title: 'Hände im Wechsel', goal: 'Die Melodie wandert ohne Lücke zwischen beiden Händen.',
        steps: [
          { t: 'text', title: 'Zwei Systeme gleichzeitig lesen', body: 'Klaviernoten stehen in einem **Doppelsystem**: oben rechts, unten links. Was genau untereinander steht, klingt gleichzeitig.\n\nBeim Wechselspiel gilt: Die Hand, die gleich dran ist, liegt **schon bereit**. Lies immer einen Takt voraus.' },
          { t: 'play', title: 'Frage und Antwort', piece: ex('Frage und Antwort', 'C', [4, 4], 76, 'c4/4@1 d4 e4/2 | r/1 | e4/4@3 f4 g4/2 | r/1 | g4/4@5 f4 e4 d4 | c4/1', 'r/1 | c3/4@5 d3 e3/2 | r/1 | e3/4@3 f3 g3/2 | r/1 | c3/1@5') },
          { t: 'play', title: 'Bruder Jakob', body: 'Links kommt zwei Takte später mit derselben Melodie dazu: Das ist ein **Kanon**. Übe erst die Hände einzeln, dann setze Takt für Takt zusammen.', piece: 'bruder-jakob' },
          { t: 'drill', depth: 2, title: 'Beide Schlüssel lesen', kind: 'notes', cfg: { clef: 'both', from: 48, to: 67, count: 16 } },
          { t: 'play', depth: 3, title: 'Vertiefung: Schnellerer Wechsel', piece: ex('Staffellauf', 'C', [4, 4], 84, 'c4/4@1 e4 r/2 | d4/4@2 f4 r/2 | e4/4@3 g4 r/2 | g4/4@5 f4 e4 d4 | c4/2@1 r | r/1', 'r/2 c3/4@5 e3 | r/2 d3/4@4 f3 | r/2 e3/4@3 g3 | r/1 | r/2 g3/4@1 f3 | e3 d3 c3/2') },
        ],
      },
      {
        id: 'u2-4', title: 'Zum ersten Mal zusammen', goal: 'Links hält lange Töne, rechts spielt die Melodie.',
        steps: [
          { t: 'text', title: 'Unabhängige Hände', body: 'Zusammenspielen ist am Anfang wie Kopfkratzen und Bauchkreisen. So klappt es:\n\n- Hände **einzeln**, bis du nicht mehr nachdenkst\n- dann **extrem langsam** zusammen\n- achte auf die **Treffpunkte**: Töne, die genau untereinander stehen\n\nIm Übungsmodus wartet die App, bis beide Töne richtig sind.' },
          { t: 'play', title: 'Treffpunkte', piece: ex('Treffpunkte', 'C', [4, 4], 66, 'c4/2@1 d4 | e4 f4 | g4 e4 | d4 c4', 'c3/1@5 | c3 | c3 | g3/2@1 c3') },
          { t: 'play', title: 'Winter ade', body: 'Jetzt mit beiden Händen. Links gibt es nur zwei verschiedene Töne: C und G.', piece: 'winter-ade' },
          { t: 'play', depth: 2, title: 'Rollentausch', body: 'Diesmal hat die linke Hand die Melodie, rechts hält aus.', piece: ex('Rollentausch', 'C', [4, 4], 72, 'g4/1@5 | f4@4 | e4@3 | d4/2 e4', 'c3/4@5 d3 e3 c3 | d3 e3 f3 d3 | e3 f3 g3 e3 | g3 g3 c3/2') },
          { t: 'drill', depth: 3, title: 'Vertiefung: Schritte hören', kind: 'ear', cfg: { mode: 'steps', count: 8 } },
          { t: 'play', depth: 3, title: 'Vertiefung: Spiegelbild', body: 'Beide Daumen spielen gleichzeitig, die Hände laufen auseinander. Das fühlt sich leichter an, als es klingt.', piece: ex('Spiegelbild', 'C', [4, 4], 72, 'c4/4@1 d4@2 e4@3 f4@4 | g4/2@5 e4@3 | f4/4 e4 d4 e4 | c4/1', 'g3/4@1 f3@2 e3@3 d3@4 | c3/2@5 e3@3 | d3/4 e3 f3 e3 | g3/1@1') },
        ],
      },
      {
        id: 'u2-5', title: 'Hänschen klein mit Bass', goal: 'Dein erstes vollständiges Lied mit beiden Händen.',
        steps: [
          { t: 'play', title: 'Die linke Hand allein', body: 'Nur Grundton C und Quinte G. Sag beim Spielen den Tonnamen mit.', piece: 'haenschen-2', hands: 'L' },
          { t: 'play', title: 'Hänschen klein – beide Hände', body: 'Beginne im Übungsmodus. Erst wenn du ohne Stocken durchkommst, wechselst du in den Tempo-Modus.', piece: 'haenschen-2' },
          { t: 'quiz', depth: 2, title: 'Was ist hängen geblieben?', qs: [
            { q: 'Welche Linie umschließen die Punkte des Bassschlüssels?', a: ['Die F-Linie', 'Die G-Linie', 'Die C-Linie'], c: 0 },
            { q: 'Zwei Noten stehen genau untereinander. Sie werden …', a: ['nacheinander gespielt', 'gleichzeitig gespielt'], c: 1 },
            { q: 'Was passiert bei einem Kanon?', a: ['Alle spielen gleichzeitig dasselbe', 'Dieselbe Melodie setzt versetzt ein', 'Es gibt keine Melodie'], c: 1 },
          ] },
          { t: 'drill', depth: 2, title: 'Notencheck', kind: 'notes', cfg: { clef: 'both', from: 48, to: 69, count: 18 } },
          { t: 'text', depth: 3, title: 'Vertiefung: Warum C und G?', body: 'Die beiden Töne in der linken Hand sind kein Zufall. **C** ist der Grundton, der Ruhepunkt des Liedes. **G** ist der fünfte Ton und erzeugt Spannung, die zurück zum C will.\n\nFast jedes Volkslied lässt sich mit diesen beiden Tönen begleiten. Probier es: Spiel Alle meine Entchen und suche links nach Gehör, wann C und wann G passt.' },
        ],
      },
    ],
  },
  {
    id: 'u3', title: 'Beide Hände, mehr Rhythmus', sub: 'Achtel, Punktierte, Dynamik, schwarze Tasten',
    lessons: [
      {
        id: 'u3-1', title: 'Achtelnoten', goal: 'Du spielst zwei gleichmäßige Töne pro Schlag.',
        steps: [
          { t: 'text', title: 'Zwei auf einen Schlag', body: '**Achtel** ♫ teilen einen Schlag in zwei gleiche Hälften. Zähl *eins-und-zwei-und-drei-und-vier-und*.\n\nMehrere Achtel werden mit einem **Balken** verbunden, damit du die Schläge auf einen Blick erkennst.', score: ex('Achtel', 'C', [4, 4], 72, 'c4/4 c4/8 d4 e4/4 e4/8 f4 | g4 f4 e4 d4 c4/2') },
          { t: 'drill', title: 'Achtel klopfen', kind: 'rhythm', cfg: { time: [4, 4], tempo: 76, patterns: ['4 8 8 4 4', '8 8 4 8 8 4', '8 8 8 8 2', '4 4 8 8 8 8'] } },
          { t: 'play', title: 'Laufende Achtel', piece: ex('Laufende Achtel', 'C', [4, 4], 72, 'c4/8@1 d4 e4 f4 g4/4@5 e4 | f4/8@4 e4 d4 e4 c4/2 | e4/8@3 f4 g4 f4 e4/4 d4 | c4/8 d4 e4 d4 c4/2', 'c3/1@5 | g3/2@1 c3 | c3/1 | g3/2 c3') },
          { t: 'play', depth: 2, title: 'Achtel links', piece: exL('Achtel links', 'C', [4, 4], 72, 'c3/8@5 d3 e3 d3 c3/4 g3@1 | f3/8@2 e3 d3 e3 c3/2 | g3/8@1 f3 e3 f3 g3/4 e3 | d3/8 e3 f3 d3 c3/2') },
          { t: 'drill', depth: 3, title: 'Vertiefung: Achtel mit Pausen', kind: 'rhythm', cfg: { time: [4, 4], tempo: 84, patterns: ['8 8 r4 8 8 4', 'r8 8 4 4 4', '4 r8 8 4 4', '8 8 8 8 r4 4'] } },
          { t: 'play', depth: 3, title: 'Vertiefung: Achtel in beiden Händen', piece: ex('Pingpong', 'C', [4, 4], 76, 'c4/8@1 d4 e4 f4 g4/4 r | f4/8 e4 d4 e4 c4/4 r | e4/8@3 f4 g4 e4 f4/4 d4 | c4/1', 'r/2 r/4 g3/8@1 f3 | e3/4 d3 c3@5 g3/8 f3 | e3/4@3 c3 d3 g3 | c3/1') },
        ],
      },
      {
        id: 'u3-2', title: 'Die punktierte Viertel', goal: 'Du spielst „lang-kurz“ sicher und vollendest die Ode.',
        steps: [
          { t: 'text', title: 'Lang, kurz', body: 'Eine **punktierte Viertel** dauert anderthalb Schläge. Die folgende Achtel fällt genau auf das **und** der Zwei:\n\n*EINS-und-zwei-**UND**-drei-und-vier-und*\n\nKlopf mit dem Fuß die Viertel und sprich das UND laut.', score: ex('Punktiert', 'C', [4, 4], 72, 'e4/4. d4/8 d4/2 | e4/4. f4/8 g4/2') },
          { t: 'drill', title: 'Lang-kurz klopfen', kind: 'rhythm', cfg: { time: [4, 4], tempo: 76, patterns: ['4. 8 2', '4. 8 4 4', '4 4 4. 8', '4. 8 4. 8'] } },
          { t: 'play', title: 'Ode an die Freude – vollständig', body: 'Jetzt im echten Rhythmus und mit beiden Händen. In Takt 12 übernimmt die linke Hand das G der Melodie.', piece: 'ode' },
          { t: 'play', depth: 2, title: 'Die schwierigen Takte 9 bis 12', piece: 'ode', bars: [8, 11], tempo: 70 },
          { t: 'drill', depth: 3, title: 'Vertiefung: Rhythmusmix', kind: 'rhythm', cfg: { time: [3, 4], tempo: 88, patterns: ['4. 8 4', '4 4. 8', '8 8 4. 8', '2 8 8'] } },
          { t: 'text', depth: 3, title: 'Vertiefung: Beethovens Idee', body: 'Beethoven war bei der Uraufführung seiner 9. Sinfonie 1824 fast vollständig taub. Die Melodie besteht fast nur aus **Tonschritten**, damit wirklich alle sie singen können.\n\nSing beim Spielen leise mit. Wenn du eine Phrase singen kannst, spielst du sie automatisch musikalischer.' },
        ],
      },
      {
        id: 'u3-3', title: 'Miteinander und gegeneinander', goal: 'Du beherrschst Parallel- und Gegenbewegung.',
        steps: [
          { t: 'text', title: 'Zwei Bewegungsarten', body: 'Bei der **Parallelbewegung** laufen beide Hände in dieselbe Richtung, aber mit **verschiedenen Fingern**. Bei der **Gegenbewegung** laufen sie auseinander und benutzen **dieselben Finger**.\n\nBeides zusammen macht deine Hände unabhängig.' },
          { t: 'play', title: 'Parallel', piece: ex('Parallel', 'C', [4, 4], 72, 'c4/4@1 d4 e4 f4 | g4 f4 e4 d4 | c4 e4 d4 f4 | e4 d4 c4/2', 'c3/4@5 d3 e3 f3 | g3 f3 e3 d3 | c3 e3 d3 f3 | e3 d3 c3/2') },
          { t: 'play', title: 'Gegenbewegung', piece: ex('Gegenbewegung', 'C', [4, 4], 76, 'c4/4@1 d4 e4 f4 | g4/2@5 g4 | g4/4 f4 e4 d4 | c4/1', 'c3/4@1 b2@2 a2@3 g2@4 | f2/2@5 f2 | f2/4 g2 a2 b2 | c3/1') },
          { t: 'play', depth: 2, title: 'Gemischt', piece: ex('Gemischt', 'C', [4, 4], 76, 'e4/4@3 f4 g4 f4 | e4 d4 c4/2 | d4/4 e4 f4 g4 | e4 d4 c4/2', 'c3/4@5 d3 e3 d3 | c3 d3 e3/2 | g3/4@1 f3 e3 d3 | c3 g3 c3/2') },
          { t: 'play', depth: 3, title: 'Vertiefung: gegen den Rhythmus', body: 'Rechts Achtel, links Viertel. Denk an die Treffpunkte auf jedem Schlag.', piece: ex('Zwei gegen eins', 'C', [4, 4], 66, 'c4/8@1 d4 e4 d4 e4 f4 g4 f4 | e4 d4 e4 f4 g4/2 | g4/8 f4 e4 f4 e4 d4 c4 d4 | e4 d4 c4 d4 c4/2', 'c3/4@5 d3 e3 d3 | c3 d3 e3/2 | e3/4 d3 c3 d3 | g3@1 g3 c3/2') },
        ],
      },
      {
        id: 'u3-4', title: 'Zwei Töne auf einmal', goal: 'Du greifst Intervalle und spielst Jingle Bells.',
        steps: [
          { t: 'text', title: 'Intervalle', body: 'Der Abstand zweier Töne heißt **Intervall**. Zähle Anfangs- und Endton mit:\n\n- C–D: **Sekunde** (2)\n- C–E: **Terz** (3)\n- C–F: **Quarte** (4)\n- C–G: **Quinte** (5)\n- C–A: **Sexte** (6)\n- C–C: **Oktave** (8)\n\nIm Notenbild: Bei Terz und Quinte liegen beide Noten auf Linien oder beide in Zwischenräumen.', kb: { ...C5, keys: [{ m: 60, label: '1' }, { m: 64, label: '3' }, { m: 67, label: '5' }] } },
          { t: 'play', title: 'Doppelgriffe rechts', body: 'Beide Töne müssen exakt gleichzeitig klingen. Form den Griff in der Luft und lass die Hand als Ganzes fallen.', piece: ex('Terzen und Quinten', 'C', [4, 4], 69, '[c4 e4]/2@1.3 [d4 f4]@2.4 | [e4 g4]/1@3.5 | [c4 g4]/2@1.5 [d4 f4]@2.4 | [c4 e4]/1@1.3', 'c3/1@5 | c3 | c3/2 g3@1 | c3/1') },
          { t: 'play', title: 'Jingle Bells', body: 'Die linke Hand greift immer zwei Töne. Übe zuerst nur ihre Wechsel.', piece: 'jingle' },
          { t: 'drill', depth: 2, title: 'Intervalle hören', kind: 'ear', cfg: { mode: 'intervals', count: 6 } },
          { t: 'quiz', depth: 2, title: 'Intervalle erkennen', qs: [
            { q: 'Welches Intervall ist C–G?', a: ['Quarte', 'Quinte', 'Sexte'], c: 1 },
            { q: 'Welches Intervall ist E–G?', a: ['Sekunde', 'Terz', 'Quarte'], c: 1 },
            { q: 'Welches Intervall ist D–A?', a: ['Quinte', 'Sexte', 'Quarte'], c: 0 },
          ] },
          { t: 'play', depth: 3, title: 'Vertiefung: Melodie mit Unterstimme', piece: ex('Zu zweit', 'C', [3, 4], 88, '[c4 e4]/2@1.3 [d4 f4]/4@2.4 | [e4 g4]/2.@3.5 | [d4 f4]/2 [c4 e4]/4 | d4/2.@2 | [c4 e4]/2 [d4 f4]/4 | [e4 g4]/2. | [d4 f4]/4 [c4 e4] d4 | c4/2.', 'c3/2.@5 | c3 | g3@1 | g3 | c3 | c3 | g3 | c3') },
        ],
      },
      {
        id: 'u3-5', title: 'Laut, leise, gebunden, kurz', goal: 'Du gestaltest mit Dynamik und Artikulation.',
        steps: [
          { t: 'text', title: 'Musik braucht Kontraste', body: '**Dynamik:** *p* leise, *mp* mittelleise, *mf* mittellaut, *f* laut.\n\n**Artikulation:**\n- **Legato** (Bogen): Töne verbinden. Die alte Taste geht erst hoch, wenn die neue unten ist.\n- **Staccato** (Punkt): kurz und federnd, aus dem Handgelenk.\n\nLeise heißt nicht kraftlos: Die Taste geht langsamer, aber immer bis zum Boden.', score: ex('Zeichen', 'C', [4, 4], 80, "!p c4/4( d4 e4 f4) | !f g4' g4' g4' g4'") },
          { t: 'play', title: 'Echo', body: 'Jede Phrase kommt zweimal: erst laut, dann als leises Echo.', piece: ex('Echo', 'C', [4, 4], 84, "!f g4/4@5( f4 e4 d4) | !p g4( f4 e4 d4) | !f e4'@3 e4' f4' f4' | !p e4' e4' f4' f4' | !f g4( e4 f4 d4) | !p e4( d4 c4/2)", 'c3/1@5 | c3 | c3/2 g3@1 | c3 g3 | c3 g3 | g3/4 g3 c3/2') },
          { t: 'play', depth: 2, title: 'Rechts gebunden, links kurz', piece: ex('Zwei Charaktere', 'C', [4, 4], 80, 'e4/4@3( f4 g4 f4) | e4( d4 c4/2) | d4/4( e4 f4 e4) | d4( e4 c4/2)', "c3/4'@5 r g3'@1 r | c3' r c3' r | g3' r g3' r | g3' r c3/2") },
          { t: 'play', depth: 2, title: 'Ode mit Ausdruck', body: 'Spiel Zeile 1 und 2 leise, Zeile 3 anschwellend, Zeile 4 laut. Nimm dich ruhig mal auf und hör nach.', piece: 'ode' },
          { t: 'text', depth: 3, title: 'Vertiefung: Die Melodie muss führen', body: 'Wenn beide Hände gleich laut spielen, verschwindet die Melodie. Diese Übung hilft:\n\n- Rechts **laut** spielen, links die Tasten nur **berühren**, ohne Ton\n- dann links ganz leise dazunehmen\n- zuletzt tauschen: links laut, rechts leise\n\nAm Anfang wirkt das unmöglich, nach einer Woche geht es fast von allein.' },
          { t: 'play', depth: 3, title: 'Vertiefung: Balance', piece: ex('Balance', 'C', [3, 4], 84, '!f e4/4@3( g4 f4 | e4/2.) | d4/4( f4 e4 | d4/2.) | e4/4( g4 f4 | e4 d4 c4 | d4/2 d4/4 | c4/2.)', '[c3 g3]/2.@5.1 | [c3 g3] | [d3 g3]@4.1 | [d3 g3] | [c3 g3] | [c3 g3] | [d3 g3] | [c3 g3]') },
        ],
      },
      {
        id: 'u3-6', title: 'Schwarze Tasten', goal: 'Du liest Kreuz, B und Auflösungszeichen.',
        steps: [
          { t: 'text', title: 'Vorzeichen', body: 'Ein **Kreuz ♯** erhöht um einen Halbton: Aus F wird **Fis**. Ein **B ♭** erniedrigt um einen Halbton: Aus H wird **B**, aus E wird **Es**. Das **Auflösungszeichen ♮** hebt beides auf.\n\nEin Vorzeichen vor einer Note gilt **bis zum Taktende**. Steht es am Zeilenanfang, gilt es **für alle Töne** dieses Namens.\n\nIn Deutschland heißt der Ton neben dem C **H**, und **B** ist die schwarze Taste darunter. International heißt H „B“ und unser B „B♭“. Du kannst das in den Einstellungen umstellen.', kb: { from: 60, to: 72, keys: [{ m: 61, label: 'Cis' }, { m: 63, label: 'Es' }, { m: 66, label: 'Fis' }, { m: 68, label: 'As' }, { m: 70, label: 'B' }] } },
          { t: 'drill', title: 'Schwarze Tasten finden', kind: 'notes', cfg: { clef: 'treble', from: 60, to: 72, black: true, count: 14 } },
          { t: 'play', title: 'Fis und B', body: 'Für schwarze Tasten rutscht die Hand etwas tiefer in die Tastatur hinein.', piece: ex('Farbtupfer', 'C', [4, 4], 76, 'd4/4@1 e4@2 f#4@3 g4@4 | a4/2@5 f#4@3 | g4/4@4 f4@3 e4@2 d4@1 | c4/1@1 | c4/4 e4@3 g4@5 e4 | f4@4 e4 eb4@2 e4@3 | d4@2 e4 d4 c#4@1 | d4/1@2', '[d3 a3]/1@5.1 | [d3 a3] | [c3 g3] | [c3 g3] | [c3 g3] | [c3 g3] | [d3 a3] | [d3 a3]') },
          { t: 'quiz', depth: 2, title: 'Vorzeichen-Check', qs: [
            { q: 'Wie heißt die Taste direkt rechts neben F?', a: ['Fis', 'G', 'E'], c: 0 },
            { q: 'Wie heißt im Deutschen die schwarze Taste links vom H?', a: ['His', 'B', 'As'], c: 1 },
            { q: 'Wie lange gilt ein Vorzeichen mitten im Takt?', a: ['Nur für diese Note', 'Bis zum Taktende', 'Bis zum Ende des Stücks'], c: 1 },
          ] },
          { t: 'play', depth: 3, title: 'Vertiefung: Chromatik', body: 'Die **chromatische Tonleiter** nutzt jede Taste. Merkregel: Finger 3 auf jede schwarze Taste, Daumen auf Weiß, Finger 2 auf F und C.', piece: ex('Chromatisch', 'C', [4, 4], 66, 'c4/4@1 c#4@3 d4@1 d#4@3 | e4@1 f4@2 f#4@3 g4@1 | g#4@3 a4@1 a#4@3 b4@1 | c5/1@2') },
        ],
      },
    ],
  },
  {
    id: 'u4', title: 'Akkorde und Begleitung', sub: 'Dreiklänge, Umkehrungen, Lieder begleiten',
    lessons: [
      {
        id: 'u4-1', title: 'Dur-Dreiklänge', goal: 'Du greifst C-, F- und G-Dur.',
        steps: [
          { t: 'text', title: 'Eine Taste ja, eine nein', body: 'Ein **Dreiklang** besteht aus Grundton, Terz und Quinte. In C-Dur greifst du C, lässt eine weiße Taste aus, greifst E, lässt wieder eine aus und greifst G.\n\nIm Notenbild stapeln sich die drei Noten wie ein Schneemann. Fingersatz: rechts **1-3-5**, links **5-3-1**.', kb: { ...C5, keys: [{ m: 60, label: 'C', finger: 1 }, { m: 64, label: 'E', finger: 3 }, { m: 67, label: 'G', finger: 5 }] } },
          { t: 'play', title: 'Drei Akkorde rechts', piece: ex('Drei Akkorde', 'C', [4, 4], 66, '[c4 e4 g4]/1@1.3.5 | [f4 a4 c5]@1.3.5 | [g4 b4 d5]@1.3.5 | [c4 e4 g4]', undefined, { chords: 'C | F | G | C' }) },
          { t: 'drill', title: 'Akkorde greifen', body: 'Spiel den genannten Akkord. Die Lage ist egal.', kind: 'chords', cfg: { names: ['C', 'F', 'G'], count: 8 } },
          { t: 'play', depth: 2, title: 'Drei Akkorde links', piece: exL('Akkorde links', 'C', [4, 4], 66, '[c3 e3 g3]/2@5.3.1 [c3 e3 g3] | [f3 a3 c4]@5.3.1 [f3 a3 c4] | [g3 b3 d4]@5.3.1 [g3 b3 d4] | [c3 e3 g3]/1', { chords: 'C | F | G | C' }) },
          { t: 'text', depth: 3, title: 'Vertiefung: Vier und drei', body: 'Jeder Dur-Dreiklang hat dieselbe Bauweise: vom Grundton **4 Halbtöne** zur Terz, dann noch **3 Halbtöne** zur Quinte. Damit kannst du jeden Dur-Akkord selbst bauen.\n\nBeispiel **D-Dur**: D, vier Halbtöne höher ist Fis, drei weiter ist A. Bau genauso A-Dur und E-Dur und such sie auf dem Klavier.' },
          { t: 'drill', depth: 3, title: 'Vertiefung: Dur-Akkorde mit schwarzen Tasten', kind: 'chords', cfg: { names: ['D', 'A', 'E', 'G', 'C', 'F'], count: 10 } },
        ],
      },
      {
        id: 'u4-2', title: 'Dur und Moll', goal: 'Du hörst und spielst den Unterschied zwischen Dur und Moll.',
        steps: [
          { t: 'text', title: 'Ein Halbton verändert alles', body: 'Senkst du die mittlere Note eines Dur-Dreiklangs um einen **Halbton**, wird daraus **Moll**. Dur klingt hell, Moll eher dunkel.\n\nAuf weißen Tasten liegen drei Moll-Dreiklänge: **Dm** (D-F-A), **Em** (E-G-H) und **Am** (A-C-E). Ein kleines *m* hinter dem Buchstaben bedeutet Moll.', kb: { from: 60, to: 76, keys: [{ m: 69, label: 'A' }, { m: 72, label: 'C' }, { m: 76, label: 'E' }] } },
          { t: 'drill', title: 'Dur oder Moll?', kind: 'ear', cfg: { mode: 'majmin', count: 8 } },
          { t: 'play', title: 'Hell und dunkel', piece: ex('Hell und dunkel', 'C', [4, 4], 66, '[c4 e4 g4]/2@1.3.5 [c4 eb4 g4] | [f4 a4 c5] [f4 ab4 c5] | [d4 f4 a4] [d4 f#4 a4] | [e4 g4 b4] [c4 e4 g4]', undefined, { chords: 'C Cm | F Fm | Dm D | Em C' }) },
          { t: 'drill', depth: 2, title: 'Alle sechs mischen', kind: 'chords', cfg: { names: ['C', 'Dm', 'Em', 'F', 'G', 'Am'], count: 12 } },
          { t: 'quiz', depth: 3, title: 'Vertiefung: Bauplan', qs: [
            { q: 'Welche Töne hat a-Moll?', a: ['A–C–E', 'A–Cis–E', 'A–D–E'], c: 0 },
            { q: 'Wie wird aus Dur Moll?', a: ['Quinte einen Halbton höher', 'Terz einen Halbton tiefer', 'Grundton einen Halbton tiefer'], c: 1 },
            { q: 'Halbtonschritte im Moll-Dreiklang?', a: ['4 + 3', '3 + 4', '3 + 3'], c: 1 },
          ] },
          { t: 'jam', depth: 3, title: 'Vertiefung: Erste Improvisation', body: 'Die Begleitung läuft in a-Moll. Spiel mit der rechten Hand **nur weiße Tasten**. Fang mit zwei oder drei Tönen an und lass Pausen. Falsche Töne gibt es hier nicht.', jam: { chords: ['Am', 'F', 'C', 'G'], style: 'ballad', tempo: 72, scale: [9, 0, 2, 4, 7], scaleName: 'a-Moll-Pentatonik', root: 9 } },
        ],
      },
      {
        id: 'u4-3', title: 'Akkorde verbinden', goal: 'Du wechselst C, F und G7 ohne Sprünge.',
        steps: [
          { t: 'text', title: 'Umkehrungen sparen Wege', body: 'Die Töne eines Akkords dürfen in **beliebiger Reihenfolge** liegen. Statt mit der ganzen Hand zu springen, suchst du die Form, die am nächsten liegt:\n\n- **C**: C-E-G\n- **F**: C-F-A, das C bleibt liegen\n- **G7**: H-F-G, das G bleibt liegen\n\n**G7** hat einen vierten Ton (F), der den Akkord stark nach C zurückzieht. Das D lassen wir einfach weg.', score: exL('Kleine Wege', 'C', [4, 4], 60, '[c3 e3 g3]/1@5.3.1 | [c3 f3 a3]@5.2.1 | [b2 f3 g3]@5.2.1 | [c3 e3 g3]', { chords: 'C | F | G7 | C' }) },
          { t: 'play', title: 'Kleine Wege', body: 'Beobachte: Bei jedem Wechsel bleibt mindestens ein Finger liegen.', piece: exL('Kleine Wege', 'C', [4, 4], 72, '[c3 e3 g3]/2@5.3.1 [c3 e3 g3] | [c3 f3 a3]@5.2.1 [c3 f3 a3] | [b2 f3 g3]@5.2.1 [b2 f3 g3] | [c3 e3 g3] [c3 e3 g3] | [c3 e3 g3] [c3 f3 a3] | [c3 e3 g3] [b2 f3 g3] | [c3 e3 g3]/1', { chords: 'C | F | G7 | C | C F | C G7 | C' }) },
          { t: 'play', title: 'When the Saints Go Marching In', body: 'Der Spiritual beginnt mit einem **Auftakt**: drei Vierteln vor dem ersten vollen Takt.', piece: 'saints' },
          { t: 'drill', depth: 2, title: 'Mit Umkehrungen', kind: 'chords', cfg: { names: ['C', 'F', 'G7', 'Am'], count: 10 } },
          { t: 'play', depth: 3, title: 'Vertiefung: Kadenz in G und F', body: 'Dasselbe Prinzip in zwei neuen Tonarten.', piece: progression('kad-g', 'Kadenz', 'G', ['G', 'C', 'D7', 'G'], 'block', 66) },
          { t: 'play', depth: 3, title: 'Vertiefung: Kadenz in F', piece: progression('kad-f', 'Kadenz', 'F', ['F', 'Bb', 'C7', 'F'], 'block', 66) },
        ],
      },
      {
        id: 'u4-4', title: 'Der Walzerbass', goal: 'Du begleitest im 3/4-Takt mit Bass und Akkord.',
        steps: [
          { t: 'text', title: 'Um-ta-ta', body: 'Beim **Walzerbass** spielt die linke Hand auf die Eins den tiefen Basston und auf Zwei und Drei die restlichen Akkordtöne, leise und kurz.\n\nDer Bass trägt, die Akkorde tupfen nur. Die Bewegung ist eine kleine Kippbewegung vom fünften Finger zum Daumen.', score: exL('Walzerbass', 'C', [3, 4], 100, 'c3/4@5 [e3 g3]@3.1 [e3 g3] | b2@5 [f3 g3]@2.1 [f3 g3]', { chords: 'C | G7' }) },
          { t: 'play', title: 'Walzerbass links', piece: exL('Walzerbass', 'C', [3, 4], 100, 'c3/4@5 [e3 g3]@3.1 [e3 g3] | c3 [e3 g3] [e3 g3] | c3@5 [f3 a3]@2.1 [f3 a3] | c3 [e3 g3] [e3 g3] | b2@5 [f3 g3]@2.1 [f3 g3] | b2 [f3 g3] [f3 g3] | c3 [e3 g3] [e3 g3] | [c3 e3 g3]/2.', { chords: 'C | C | F | C | G7 | G7 | C | C' }) },
          { t: 'play', title: 'Die Gedanken sind frei', piece: 'gedanken' },
          { t: 'play', depth: 2, title: 'Schwierige Stelle: Takt 9 bis 12', piece: 'gedanken', bars: [9, 12], tempo: 75 },
          { t: 'text', depth: 3, title: 'Vertiefung: Haupt- und Nebenschläge', body: 'Der 3/4-Takt hat nur **einen** starken Schlag. Spiel die Begleitung einmal übertrieben: Bass kräftig, Akkorde fast unhörbar. Dann nimm die Übertreibung zurück, bis es natürlich klingt.\n\nWiener Walzer gehen noch weiter: Dort kommt die Zwei eine Spur zu früh. Probier es aus.' },
          { t: 'play', depth: 3, title: 'Vertiefung: Wechselbass', body: 'Der Bass wechselt zwischen Grundton und Quinte.', piece: exL('Wechselbass', 'C', [3, 4], 104, 'c3/4@5 [e3 g3]@2.1 [e3 g3] | g2@5 [e3 g3]@2.1 [e3 g3] | c3 [f3 a3] [f3 a3] | f2@5 [c3 a3]@2.1 [c3 a3] | g2@5 [d3 g3]@2.1 [d3 g3] | b2 [f3 g3] [f3 g3] | c3 [e3 g3] [e3 g3] | [c3 g3]/2.', { chords: 'C | C | F | F | G | G7 | C | C' }) },
        ],
      },
      {
        id: 'u4-5', title: 'Gebrochene Akkorde', goal: 'Du lässt Akkorde fließen und spielst Stille Nacht.',
        steps: [
          { t: 'text', title: 'Akkorde als Wellen', body: 'Spielst du die Töne eines Akkords **nacheinander**, entsteht eine fließende Begleitung. Halte die Handform des ganzen Akkords, auch wenn nur ein Finger spielt.\n\nDer **6/8-Takt** hat zwei große Schläge mit je drei Achteln: *EINS-zwei-drei-VIER-fünf-sechs*. Er wiegt sich wie ein Boot.', score: exL('Wellen', 'C', [6, 8], 50, 'c3/8@5 e3@3 g3@1 e3 g3 e3 | c3 f3@2 a3@1 f3 a3 f3', { chords: 'C | F' }) },
          { t: 'play', title: 'Wellen links', piece: exL('Wellen', 'C', [6, 8], 50, 'c3/8@5 e3@3 g3@1 e3 g3 e3 | b2@5 d3@3 g3@1 d3 g3 d3 | c3@5 f3@2 a3@1 f3 a3 f3 | c3 e3 g3 e3 g3 e3 | b2 f3 g3 f3 g3 f3 | c3/2.', { chords: 'C | G | F | C | G7 | C' }) },
          { t: 'play', title: 'Stille Nacht', body: 'Rechts beginnt mit dem dritten Finger. Spiel die Begleitung deutlich leiser als die Melodie.', piece: 'stille-nacht' },
          { t: 'drill', depth: 2, title: 'Rhythmus im 6/8-Takt', kind: 'rhythm', cfg: { time: [6, 8], tempo: 50, patterns: ['8 8 8 8 8 8', '4 8 4 8', '4. 4.', '8. 16 8 4.', '4 8 8 8 8'] } },
          { t: 'play', depth: 3, title: 'Vertiefung: Stille Nacht, Takte 9 bis 12', piece: 'stille-nacht', bars: [8, 11], tempo: 70 },
          { t: 'play', depth: 3, title: 'Vertiefung: Wellen rechts', piece: progression('wave-r', 'Wellen rechts', 'C', ['C', 'Am', 'F', 'G', 'C'], 'broken', 66) },
        ],
      },
      {
        id: 'u4-6', title: 'Nach Akkordsymbolen spielen', goal: 'Du begleitest ein Lied nur mit Buchstaben über den Noten.',
        steps: [
          { t: 'text', title: 'Das Leadsheet', body: 'In Songbüchern steht oft nur die **Melodie** mit **Akkordsymbolen** darüber: C, Am, F, G7. Was genau du spielst, entscheidest du selbst.\n\nEinfachstes Rezept: rechts der Akkord, links der **Grundton** als Bass. Wechsle, wenn ein neuer Buchstabe erscheint.' },
          { t: 'play', title: 'Akkordfolge mit Bass', piece: progression('lead-1', 'Erste Akkordfolge', 'C', ['C', 'Am', 'F', 'G', 'C'], 'half', 69) },
          { t: 'drill', title: 'Symbole lesen', kind: 'chords', cfg: { names: ['C', 'Am', 'F', 'G', 'Dm', 'Em', 'G7'], count: 10 } },
          { t: 'play', depth: 2, title: 'Mit Viertelpuls', piece: progression('lead-2', 'Viertelpuls', 'C', ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'C'], 'pop', 76) },
          { t: 'jam', depth: 3, title: 'Vertiefung: Melodie erfinden', body: 'Spiel über die Akkordfolge eine eigene Melodie. Die markierten Tasten passen immer. Wiederhole eine gute Idee, bevor du die nächste suchst.', jam: { chords: ['C', 'Am', 'F', 'G'], style: 'pop', tempo: 84, scale: [0, 2, 4, 7, 9], scaleName: 'C-Dur-Pentatonik', root: 0 } },
          { t: 'quiz', depth: 2, title: 'Was ist hängen geblieben?', qs: [
            { q: 'Was bedeutet „Am“?', a: ['A-Dur', 'a-Moll', 'As-Dur'], c: 1 },
            { q: 'Was spielt links beim einfachsten Leadsheet-Rezept?', a: ['Den Grundton', 'Die Melodie', 'Nichts'], c: 0 },
            { q: 'Welcher Akkord zieht am stärksten nach C zurück?', a: ['F', 'G7', 'Am'], c: 1 },
          ] },
        ],
      },
    ],
  },
  {
    id: 'u5', title: 'Tonleitern und neue Lagen', sub: 'Daumenuntersatz, G- und F-Dur, erstes Menuett',
    lessons: [
      {
        id: 'u5-1', title: 'Der Daumen wandert', goal: 'Du spielst die C-Dur-Tonleiter mit jeder Hand.',
        steps: [
          { t: 'text', title: 'Acht Töne, fünf Finger', fig: 'thumb', body: 'Für eine ganze **Tonleiter** reichen fünf Finger nicht. Deshalb wandert der **Daumen** unter der Hand durch.\n\nRechts aufwärts: **1-2-3**, Daumen unter, **1-2-3-4-5**. Abwärts greift der dritte Finger über den Daumen.\nLinks aufwärts: **5-4-3-2-1**, dritter Finger über, **3-2-1**.\n\nDer Daumen bewegt sich schon, während der zweite Finger spielt. Der Ellbogen bleibt ruhig.' },
          { t: 'play', title: 'Nur der Übergang', piece: ex('Daumenuntersatz', 'C', [4, 4], 66, 'd4/4@2 e4@3 f4@1 e4@3 | d4@2 e4@3 f4/2@1 | e4/4@3 f4@1 g4@2 f4@1 | e4@3 d4@2 c4/2@1') },
          { t: 'play', title: 'C-Dur rechts', piece: scaleExercise('C', { hands: 'R', tempo: 80 }) },
          { t: 'play', title: 'C-Dur links', piece: scaleExercise('C', { hands: 'L', tempo: 80 }) },
          { t: 'text', depth: 2, title: 'Ganz- und Halbtöne', body: 'Jede Dur-Tonleiter folgt demselben Muster:\n\n**ganz – ganz – halb – ganz – ganz – ganz – halb**\n\nIn C-Dur liegen die Halbtonschritte zwischen E–F und H–C, genau dort, wo keine schwarze Taste dazwischen passt. Mit diesem Muster kannst du auf jedem Ton eine Dur-Tonleiter bauen.', kb: { from: 60, to: 72, keys: [0, 2, 4, 5, 7, 9, 11, 12].map((x, i) => ({ m: 60 + x, finger: [1, 2, 3, 1, 2, 3, 4, 5][i] })) } },
          { t: 'play', depth: 3, title: 'Vertiefung: Übergang links', piece: exL('Übergreifen', 'C', [4, 4], 66, 'f3/4@2 g3@1 a3@3 g3@1 | f3@2 g3@1 a3/2@3 | b3/4@2 a3@3 g3@1 a3@3 | b3@2 a3@3 g3/2@1') },
        ],
      },
      {
        id: 'u5-2', title: 'C-Dur zusammen', goal: 'Du spielst C-Dur mit beiden Händen in Gegen- und Parallelbewegung.',
        steps: [
          { t: 'play', title: 'Gegenbewegung', body: 'Der leichteste Weg: Beide Daumen starten auf demselben C und beide Hände haben denselben Fingersatz.', piece: scaleExercise('C', { contrary: true, tempo: 72 }) },
          { t: 'play', title: 'Parallel', body: 'Jetzt setzen die Daumen zu verschiedenen Zeiten unter. Merke: Der **dritte Finger** beider Hände trifft sich auf E und A.', piece: scaleExercise('C', { hands: 'both', tempo: 72 }) },
          { t: 'play', title: 'Der Dreiklang dazu', body: 'Töne eins, drei, fünf und acht der Tonleiter, einer nach dem anderen. Rechts 1-2-3-5, links 5-3-2-1.', piece: arpeggioExercise('C') },
          { t: 'drill', depth: 2, title: 'Noten bis zum hohen C', kind: 'notes', cfg: { clef: 'treble', from: 60, to: 76, count: 16 } },
          { t: 'play', depth: 2, title: 'Tonleiter im Lied', piece: ex('Treppenlied', 'C', [4, 4], 88, 'c4/4@1 d4 e4 f4@1 | g4 a4 b4 c5@5 | b4/2@4 g4@2 | c5/1@5 | c5/4 b4 a4 g4 | f4@1 e4@3 d4 e4 | d4/2@2 b3@1 | c4/1@2', '[c3 e3]/1@5.3 | [c3 e3] | [b2 g3]@5.1 | [c3 g3] | [c3 g3] | [c3 a3]@5.1 | [b2 g3] | [c3 g3]', { chords: 'C | C | G | C | C | F | G | C' }) },
          { t: 'text', depth: 3, title: 'Vertiefung: So übst du Tonleitern', body: 'Fünf Minuten am Tag reichen, wenn du wechselst:\n\n- **Rhythmus:** lang-kurz, dann kurz-lang\n- **Dynamik:** aufwärts lauter, abwärts leiser\n- **Artikulation:** eine Hand legato, die andere staccato\n- **Gruppen:** nur bis zum Daumen, stoppen, weiter\n\nSo trainierst du Kontrolle statt bloßer Wiederholung.' },
          { t: 'play', depth: 3, title: 'Vertiefung: punktierte Tonleiter', piece: ex('Punktiert', 'C', [4, 4], 66, 'c4/8.@1 d4/16@2 e4/8.@3 f4/16@1 g4/8.@2 a4/16@3 b4/8.@4 c5/16@5 | b4/8. a4/16 g4/8. f4/16 e4/8.@3 d4/16 c4/4') },
        ],
      },
      {
        id: 'u5-3', title: 'G-Dur', goal: 'Du spielst mit einem Kreuz und lernst Amazing Grace.',
        steps: [
          { t: 'text', title: 'Ein Kreuz: Fis', body: 'Beginnst du das Dur-Muster auf G, brauchst du **Fis** statt F. Darum steht am Anfang jeder Zeile ein Kreuz auf der F-Linie: Das ist die **Tonart** G-Dur.\n\nVon jetzt an heißt jede Note auf F automatisch Fis, ohne dass ein Zeichen davorsteht.', kb: { from: 55, to: 67, keys: [55, 57, 59, 60, 62, 64, 66, 67].map((m, i) => ({ m, finger: [1, 2, 3, 1, 2, 3, 4, 5][i] })) } },
          { t: 'play', title: 'G-Dur-Tonleiter', piece: scaleExercise('G', { hands: 'both', tempo: 72 }) },
          { t: 'play', title: 'G-Dur-Dreiklang', body: 'Nur weiße Tasten: G, H und D.', piece: arpeggioExercise('G') },
          { t: 'play', title: 'Amazing Grace', body: 'Links weite Griffe: Lass den fünften Finger los, bevor du den Daumen spannst.', piece: 'amazing-grace' },
          { t: 'play', depth: 2, title: 'Akkorde in G-Dur', piece: progression('g-akk', 'Akkorde in G', 'G', ['G', 'C', 'G', 'D', 'Em', 'C', 'D7', 'G'], 'half', 72) },
          { t: 'drill', depth: 3, title: 'Vertiefung: Welche Stufe klingt?', body: 'Du hörst zuerst den Grundakkord, dann einen zweiten. Ist es wieder die Eins, die Vier oder die Fünf?', kind: 'ear', cfg: { mode: 'function', count: 8 } },
          { t: 'play', depth: 3, title: 'Vertiefung: G-Dur in Gegenbewegung', piece: scaleExercise('G', { contrary: true, tempo: 76 }) },
        ],
      },
      {
        id: 'u5-4', title: 'F-Dur', goal: 'Du spielst mit einem B und lernst Der Mond ist aufgegangen.',
        steps: [
          { t: 'text', title: 'Ein B: der Ton B', body: 'F-Dur braucht ein **B** statt H. Und es gibt eine Besonderheit beim Fingersatz: Rechts spielst du **1-2-3-4**, dann den Daumen auf C. Der Daumen mag keine schwarzen Tasten.\n\nLinks bleibt alles wie in C-Dur.', kb: { from: 65, to: 77, keys: [65, 67, 69, 70, 72, 74, 76, 77].map((m, i) => ({ m, finger: [1, 2, 3, 4, 1, 2, 3, 4][i] })) } },
          { t: 'play', title: 'F-Dur-Tonleiter', piece: scaleExercise('F', { hands: 'both', tempo: 69 }) },
          { t: 'play', title: 'F-Dur-Dreiklang', body: 'F, A und C. Das B kommt im Dreiklang nicht vor.', piece: arpeggioExercise('F') },
          { t: 'play', title: 'Der Mond ist aufgegangen', body: 'Hier geht der Bass eigene Wege, fast wie eine zweite Melodie. Übe ihn erst allein und sing die Oberstimme dazu.', piece: 'mond' },
          { t: 'play', depth: 2, title: 'O Tannenbaum', body: 'Links Walzerbass: ein tiefer Ton auf eins, danach zwei leichte Akkorde.', piece: 'tannenbaum' },
          { t: 'play', depth: 3, title: 'Vertiefung: Auld Lang Syne', piece: 'auld-lang' },
          { t: 'quiz', depth: 3, title: 'Vertiefung: Tonarten', qs: [
            { q: 'Welches Vorzeichen hat G-Dur?', a: ['Fis', 'B', 'Cis'], c: 0 },
            { q: 'Welches Vorzeichen hat F-Dur?', a: ['Fis', 'B', 'Es'], c: 1 },
            { q: 'Warum beginnt die rechte Hand in F-Dur mit 1-2-3-4?', a: ['Damit der Daumen nicht auf B landet', 'Weil F tief liegt', 'Das ist nur Geschmackssache'], c: 0 },
          ] },
        ],
      },
      {
        id: 'u5-5', title: 'Die linke Hand singt', goal: 'Links bewegt sich in großen Schritten, während rechts die Melodie führt.',
        steps: [
          { t: 'text', title: 'Bass und Mittelstimme', body: 'In Mozarts Thema zu „Ah! vous dirai-je, Maman“ pendelt die linke Hand zwischen **tiefem Bass** und einer **Mittelstimme**. So klingt eine einzelne Hand wie zwei Instrumente.\n\nDie Hand öffnet und schließt sich dabei wie ein Fächer. Schau auf die Sprünge, die rechte Hand kennt ihren Weg.' },
          { t: 'play', title: 'Linke Hand allein', piece: 'ah-vous', hands: 'L', tempo: 75 },
          { t: 'play', title: 'Morgen kommt der Weihnachtsmann', piece: 'ah-vous' },
          { t: 'play', depth: 2, title: 'Wiegenlied von Brahms', body: 'Zart und gleichmäßig. Der Walzerbass soll wiegen, nicht stampfen.', piece: 'wiegenlied' },
          { t: 'drill', depth: 3, title: 'Vertiefung: Bassschlüssel bis C', kind: 'notes', cfg: { clef: 'bass', from: 43, to: 60, count: 18 } },
          { t: 'text', depth: 3, title: 'Vertiefung: Mozarts Spiel', body: 'Mozart schrieb über diese Kindermelodie zwölf Variationen (KV 265). In jeder verändert er nur **eine Sache**: schnelle Läufe rechts, dann links, Moll, Synkopen.\n\nMach es ihm nach: Spiel die ersten vier Takte und verdopple jeden Ton zu Achteln. Oder wechsle nach Moll, indem du E und A einen Halbton tiefer spielst.' },
        ],
      },
      {
        id: 'u5-6', title: 'Menuett in G, Teil 1', goal: 'Du spielst die erste Hälfte des berühmten Menuetts.',
        steps: [
          { t: 'text', title: 'Ein Klassiker aus Bachs Haushalt', body: 'Dieses Menuett steht im **Notenbüchlein für Anna Magdalena Bach** von 1725. Lange hielt man es für ein Werk Bachs, tatsächlich stammt es von **Christian Petzold**.\n\nEs ist ein Originalstück, nichts daran ist vereinfacht. Die Hände sind gleichberechtigt. Spiel Viertel leicht abgesetzt, Achtel gebunden.\n\nFingersatz zum Start: rechts D mit 5, dann G-A-H-C mit 1-2-3-4.' },
          { t: 'play', title: 'Takte 1 bis 8, rechts', piece: 'petzold-g', bars: [0, 7], hands: 'R', tempo: 70 },
          { t: 'play', title: 'Takte 1 bis 8, zusammen', piece: 'petzold-g', bars: [0, 7], tempo: 65 },
          { t: 'play', depth: 2, title: 'Takte 9 bis 16', piece: 'petzold-g', bars: [8, 15], tempo: 65 },
          { t: 'play', depth: 2, title: 'Erste Hälfte im Ganzen', piece: 'petzold-g', bars: [0, 15] },
          { t: 'play', depth: 3, title: 'Vertiefung: Zweite Hälfte', body: 'Hier kommt Cis dazu: Das Stück wandert kurz nach D-Dur.', piece: 'petzold-g', bars: [16, 31], tempo: 60 },
          { t: 'check', depth: 3, title: 'Vertiefung: Selbstkontrolle', items: ['Die Viertel in der linken Hand sind leicht getrennt.', 'Die erste Zählzeit jedes Taktes hat etwas mehr Gewicht.', 'Meine Schultern sind auch in schwierigen Takten locker.', 'Ich kann an drei verschiedenen Stellen einsteigen.'] },
        ],
      },
    ],
  },
]
