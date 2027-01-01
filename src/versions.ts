/**
 * Versionen der App, die neueste zuerst. Der oberste Eintrag ist die laufende Version.
 * Erste Zahl: großer Umbau. Zweite: neue Funktionen. Dritte: Korrekturen.
 * Zu jeder Veröffentlichung kommt oben ein Eintrag dazu, package.json trägt dieselbe Nummer (tests/version.test.ts).
 */
export interface Version { nr: string; date: string; notes: string[] }

export const VERSIONS: Version[] = [
  { nr: '3.1.2', date: '2027-01-01', notes: [
    'An manchen Tagen ging es nach einem gelungenen Vorspielen nicht weiter, und Lektionen ließen sich nicht abschließen. Schuld waren die Tagesaufgaben, die sich an diesen Tagen nicht zusammenstellen ließen. Beides geht jetzt an jedem Tag.',
  ] },
  { nr: '3.1.1', date: '2026-12-28', notes: [
    'Nach „Ich bin bereit“ spielst du immer mit 100 % Tempo vor, auch wenn du vorher langsamer geübt hast. Ist das noch zu schnell, zählt beim Üben weiterhin ein Durchgang „Im Tempo“ ab 80 %, bei manchen Übungen schon darunter.',
    'Jede neue Übung und jede Hand beginnt wieder mit 100 % Tempo.',
  ] },
  { nr: '3.1.0', date: '2026-12-28', notes: [
    '„Fortschritt“ zeigt jeden Tag als einen Balken aus beiden Instrumenten: oben die Saite fürs Klavier, daran das Messingrohr für die Trompete. Zusammen sind sie so lang wie deine Übungszeit an dem Tag. Tipp auf einen Tag, dann stehen die Minuten darüber.',
    'Die App hat ein neues Symbol: Trompetenventile auf Klaviertasten. Auf dem Startbildschirm siehst du es erst, wenn du die App dort neu hinzufügst. Sichere vorher in den Einstellungen deinen Stand.',
    'Auf der ersten Seite der Einrichtung steht jetzt „Stand laden“. So nimmst du deinen gesicherten Stand gleich mit, wenn du die App neu hinzufügst oder das Gerät wechselst.',
  ] },
  { nr: '3.0.0', date: '2026-12-28', notes: [
    'Die App heißt jetzt „Musikstunde“, denn hier lernst du Klavier und Trompete. Dein Stand bleibt, wie er ist.',
    'Unter dem Symbol auf dem Startbildschirm steht weiter der alte Name. Das stört nicht. Lösch das Symbol nicht, ohne vorher in den Einstellungen deinen Stand zu sichern.',
    '„Fortschritt“ teilt die Übungszeit nach Klavier und Trompete auf und zeigt Stücke und Griffe des gewählten Instruments.',
    'Liegt ein Instrument länger als drei Tage, erinnert „Heute“ daran.',
    'Stücke auf der Trompete zählen jetzt auch für Erfolge und Tagesaufgaben. Einige Level-Titel heißen neu, weil sie nur zum Klavier passten.',
  ] },
  { nr: '2.9.1', date: '2026-12-28', notes: [
    'Begleitung und Mikrofon gehen nicht mehr zugleich. Auf dem iPad käme die Begleitung aus dem Lautsprecher und würde mitgehört, auch mit Kopfhörern. Du wählst deshalb je Stück, was dir wichtiger ist. Mit Begleitung schätzt du dich selbst ein.',
    'Trompete: Tipp über den Noten auf „Klavier“. „Anhören“ klingt weiter mit Klavier.',
    'Klavier: „Andere Hand mitspielen“ unter „Ansicht und Hilfen“ schaltet das Mikrofon aus, solange du eine Hand allein übst. Mit beiden Händen hört es wieder zu.',
  ] },
  { nr: '2.9.0', date: '2026-12-28', notes: [
    'Trompete: In Stücken bekommt ein Ton am Anfang mehr Zeit. Kommt er richtig, aber etwas zu spät, zählt er. Ein Kiekser beim Ansetzen gilt nicht mehr als Fehler, wenn gleich danach der richtige Ton steht.',
    'Mit deinem Fortschritt in „Zunge und Bindung“ wird die App dabei nach und nach strenger. Mit „Genauigkeit“ in den Einstellungen legst du es fest: „Locker“ bleibt so großzügig wie am Anfang, „Genau“ ist gleich am strengsten.',
  ] },
  { nr: '2.8.1', date: '2026-12-28', notes: [
    'Das Mikrofon soll wieder zuhören, wenn du die App verlässt und zurückkommst. Die App baut dafür die Tonverbindung neu auf. Was gerade im Takt lief, hält an und beginnt neu.',
    'Kommt trotz Freigabe kein Ton an, versucht es die App einmal selbst neu und sagt dann Bescheid, statt weiter „Hört zu“ anzuzeigen.',
  ] },
  { nr: '2.8.0', date: '2026-12-28', notes: [
    'Trompete: Repertoire mit neun Stücken zwischen C und G, von drei selbst geschriebenen Melodien bis „When the Saints“. Deine Sterne zählen hier getrennt vom Klavier.',
    'Das Klavier spielt mit, wenn du willst. Hört das Mikrofon zu, geht das nur mit Kopfhörern. „Anhören“ klingt immer zusammen.',
    'Sechs neue Themen: Zungenstoß, Tonlängen, Achtel, fünf Töne auf und ab, ganze Melodien und das Zusammenspiel mit dem Klavier.',
    '„Zunge und Bindung“ und „Repertoire“ haben jetzt je zwei Stufen mit Übungen und Test. Sobald du die ersten Melodien kennst, kommen Stücke auch in die Lektionen.',
    'Die Rhythmus- und Gehörthemen enden an der Trompete mit einer Übung zum Blasen.',
  ] },
  { nr: '2.7.0', date: '2026-12-28', notes: [
    'Trompete: Fünf neue Themen, von den drei Ventilen über C, D und E bis F und G. Dazu Noten lesen und der Wechsel zwischen C und G ohne Ventil.',
    '„Griffe und Noten“ hat jetzt zwei Stufen mit Übungen und Test. Der Griff-Trainer bringt unsichere Griffe öfter, auf Wunsch nach Tonnamen, nach Noten oder auf Zeit.',
    '„Training“ gibt es auch an der Trompete: Griff-Trainer, lange Töne, Stimmanzeige, Metronom und eine Grifftabelle für alle Töne.',
    'Kommt ein anderer Ton mit demselben Griff heraus, sagt die App, ob die Lippen lockerer oder fester werden sollen.',
    'Wer schon Noten liest, bekommt die Lesehilfen nicht mehr gezeigt. Die Griffe bleiben.',
  ] },
  { nr: '2.6.0', date: '2026-12-28', notes: [
    'Trompete: Lange Töne werden am Anfang nachsichtiger bewertet. Mit jeder Stufe in „Ton und Ansatz“ und mit dem Kreis dazwischen wird der Maßstab nach und nach strenger.',
    'Nach den langen Tönen steht da, um wie viel Cent die Höhe schwankte und wie viel bei deinem Stand als ruhig gilt.',
  ] },
  { nr: '2.5.0', date: '2026-12-27', notes: [
    'Trompete: Nach der ersten Lektion plant die App jede weitere, mit 15, 30 oder 50 Minuten. Blasen wechselt sich mit Rhythmus, Gehör und Pausen ab.',
    'Vier neue Themen: Haltung und Atmung, Summen, der erste Ton, lange Töne. Rhythmus und Gehör zählen für beide Instrumente.',
    'Acht Kreise mit Stufen und Tests. An der Trompete wächst beim Üben ein Rohr statt einer Saite. Fünf Kompetenzen sind noch blass und kommen später.',
    'Jedes Instrument hat seine eigene angefangene Lektion und seinen eigenen Schwerpunkt. Am Klavier bleibt alles wie bisher.',
  ] },
  { nr: '2.4.0', date: '2026-12-27', notes: [
    'Neu: Trompete. Auf „Heute“ wechselst du zwischen Klavier und Trompete, beide angefangenen Lektionen bleiben stehen.',
    'Die erste Trompetenlektion zeigt Haltung, drei Griffe, den ersten Ton und eine kleine Melodie. Weitere folgen.',
    'Das Mikrofon hört, welcher Ton kam und wie genau er stimmt. Die Griffe zeigt eine Trompete mit drei Ventilen.',
    'Tagesziel, Serie und Punkte zählen für beide Instrumente. Am Klavier bleibt alles wie bisher.',
  ] },
  { nr: '2.3.1', date: '2026-12-27', notes: ['Im Hintergrund aufgeräumt. Am Üben ändert sich nichts.'] },
  { nr: '2.3.0', date: '2026-12-27', notes: [
    'Mit AirPods oder einem anderen Headset hört das eingebaute Mikrofon zu, denn Headsets unterdrücken das Klavier. In den Einstellungen lässt sich das umstellen.',
    'Beim Üben steht, welches Mikrofon zuhört. Ist es doch ein Headset, warnt die App.',
    'Liefert ein Mikrofon nur niedrige Tonqualität, erkennt die App nicht mehr so viele falsche Töne.',
  ] },
  { nr: '2.2.0', date: '2026-12-26', notes: ['Die Einstellungen zeigen, welche Version läuft und was sich geändert hat.'] },
  { nr: '2.1.0', date: '2026-12-26', notes: [
    'Ein gehaltener Ton zählt nur noch einmal, und nicht gespielte Töne werden viel seltener erkannt.',
    'In Lektionen erst üben, dann mit „Ich bin bereit“ im Tempo vorspielen. Ab zwei Sternen geht es weiter.',
    'Vor jedem zweihändigen Stück einer Lektion kommt jede Hand einzeln dran.',
    'Die Noten laufen als eine Zeile im Tempo mit.',
    'Das Mikrofon kommt nach einer Unterbrechung zurück und lässt sich in der Übung neu anfragen.',
  ] },
  { nr: '2.0.0', date: '2026-12-24', notes: ['Zwölf Kompetenzen mit Abzeichen, Stufen und Tests ersetzen den Lehrgang.', 'Nach der Lektion fliegen die gespielten Noten in die Kreise.', 'Alte Spielstände werden umgerechnet.'] },
  { nr: '1.1.0', date: '2026-12-22', notes: ['Neue Oberfläche.'] },
  { nr: '1.0.0', date: '2026-12-22', notes: ['Erste Version mit Lehrgang, Stücken, Training und Mikrofon-Erkennung.'] },
]

export const longDate = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })

declare const __BUILD__: string
/** Kürzel des Stands, aus dem die App gebaut wurde; leer, wenn unbekannt */
export const BUILD = __BUILD__
