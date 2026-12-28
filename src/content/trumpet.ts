import type { PieceDef } from '../music/score.ts'
import { solo } from './pieces-trumpet.ts'
import type { Lesson, Step } from './types.ts'

const line = (id: string, title: string, tempo: number, rh: string): PieceDef => ({ id, title, key: 'C', time: [4, 4], tempo, rh })

/** Probelektion: die ersten Töne auf der B-Trompete. Die Melodie ist selbst geschrieben. */
export const TRIAL: Lesson = {
  id: 't-probe', title: 'Deine ersten Töne', goal: 'Du greifst C, D und E und spielst eine kleine Melodie.',
  steps: [
    { t: 'text', title: 'Stehen, halten, atmen', body: 'Stell dich locker hin oder setz dich aufrecht auf die Stuhlkante. Die Schultern hängen.\n\nDie **linke Hand** trägt die Trompete und fasst um die drei Ventile. Die **rechte Hand** trägt nicht mit: Zeige-, Mittel- und Ringfinger liegen rund auf den Knöpfen.\n\n- Steck das Mundstück mit einer kleinen Drehung ins Rohr, ohne es hineinzuschlagen.\n- Halt die Trompete fast waagerecht, die Ellbogen ein Stück vom Körper weg.\n- Atme tief durch den Mund ein. Der Bauch wird weit, die Schultern bleiben unten.' },
    { t: 'grips', title: 'Drei Griffe', body: 'Zeigefinger, Mittelfinger und Ringfinger gehören zu den Ventilen **1, 2 und 3**. Tippe sie hier an und drück sie auf deiner Trompete mit.', notes: [60, 62, 64], count: 5 },
    { t: 'tone', title: 'Der erste Ton', body: 'Leg die Lippen zusammen wie bei einem **M** und setz das Mundstück in die Mitte, ohne zu drücken. Drück kein Ventil. Atme ein und blas, bis die Lippen summen.', notes: [60, 67] },
    { t: 'text', reading: true, title: 'So stehen die drei Töne in den Noten', body: 'Je höher die Note, desto höher der Ton. **C** hat eine eigene kleine Linie unter dem System, **D** hängt direkt darunter, **E** liegt auf der untersten Linie.\n\nEin schwarzer Kopf dauert **einen** Schlag, ein weißer mit Hals **zwei**, ein weißer ohne Hals **vier**.', score: line('t-lesen', 'C, D und E', 66, 'c4/4 d4 e4/2 | c4/1') },
    { t: 'play', title: 'Drei Töne', body: 'Für D und E brauchst du die Lippen nur ein wenig fester als für C. Hör dir jeden Ton vorher an, dann triffst du ihn leichter.', piece: line('t-drei', 'Drei Töne', 66, 'c4/2 d4 | e4/1 | e4/2 d4 | c4/1') },
    { t: 'play', title: 'Deine erste Melodie', body: 'Beginn jeden Ton mit der Zunge, als würdest du leise **tü** sagen. Atme nach jeder langen Note.', piece: line('t-melodie', 'Morgens am Fenster', 72, 'c4/4 d4 e4/2 | d4/4 e4 d4/2 | c4/4 d4 e4 d4 | c4/1') },
  ],
}
/** Ohne die Lesehilfen, wenn jemand schon Noten liest. Die Nummern der übrigen Schritte bleiben, damit eine angefangene Lektion passt. */
export const trialSteps = (reads: boolean | null) => TRIAL.steps.map((step, no) => ({ step, no })).filter((x) => !(reads && x.step.reading))

/** C und G gehen beide ohne Ventil. Welcher zuerst kommt, ist bei jedem Menschen anders. */
export const OPEN = [60, 67]
/** Die ersten fünf Töne, C bis G */
export const FIVE = [60, 62, 64, 65, 67]
const rest = (depth: 1 | 2 | 3, seconds = 45): Step => ({
  t: 'pause', depth, seconds, title: 'Lippen ausruhen', body: 'Setz die Trompete ab. Lass die Lippen flattern wie ein Pferd, das schnaubt, und atme ruhig weiter.',
})

/** Themen mit ihrem Platz in der Reihenfolge: Station und Nachkomma */
export type HornTopic = Lesson & { order: number; /** Kam erst später zu seiner Stufe dazu: gilt auch nach bestandener Stufe erst als erledigt, wenn es dran war */ late?: true }

/** Station 1 vom Atmen bis zum gehaltenen Ton, Station 2 mit den ersten fünf Griffen, Station 3 vom Zungenstoß zu den ersten Liedern */
export const OWN_TOPICS: HornTopic[] = [
  {
    id: 't-haltung', order: 1.1, title: 'Haltung und Atmung', goal: 'Du stehst locker und atmest tief.',
    steps: [
      { t: 'text', title: 'Locker stehen', body: 'Stell die Füße hüftbreit hin, die Knie bleiben weich. Zieh die Schultern bis zu den Ohren und lass sie fallen. Da unten bleiben sie beim Spielen.\n\nDie **linke Hand** trägt die Trompete, die rechten Finger liegen rund auf den Ventilen. Zwischen Ellbogen und Körper passt eine Faust.\n\nJetzt kommen Atemübungen. Wird dir dabei schwindelig, setz dich hin und atme normal weiter.' },
      { t: 'breath', title: 'Tief und leise atmen', body: 'Leg eine Hand auf den Bauch. Beim Einatmen schiebt er sie nach vorn, die Schultern bleiben unten.', inhale: 4, out: 4, rounds: 4, tempo: 60 },
      { t: 'breath', title: 'Luft durch die Trompete', body: 'Drück alle drei Ventile und blas nur Luft hindurch, ohne dass ein Ton entsteht. Es soll gleichmäßig rauschen.', inhale: 2, out: 6, rounds: 3, tempo: 60 },
      { t: 'breath', depth: 2, title: 'Länger ausatmen', body: 'Halt ein Blatt Papier eine Handbreit vor den Mund und blas es an. Es soll bis zum letzten Schlag gleich schräg stehen.', inhale: 4, out: 8, rounds: 3, tempo: 60 },
      { t: 'breath', depth: 3, title: 'Vertiefung: Schnell einatmen', body: 'In einem Stück bleibt zum Einatmen oft nur ein Schlag. Mach den Mund weit auf, dann geht es schnell und leise.', inhale: 1, out: 7, rounds: 4, tempo: 60 },
      { t: 'text', depth: 3, title: 'Vertiefung: Warum so viel Luft?', body: 'Auf der Trompete macht die **Luft** den Ton, nicht der Druck auf die Lippen. Fehlt Luft, presst man das Mundstück unwillkürlich fester an. Dann werden die Lippen schnell müde, und der Ton wird dünn.\n\nAtme deshalb vor jedem Ton neu ein und blas sofort los, ohne die Luft dazwischen anzuhalten.' },
      { t: 'check', title: 'Sitzt die Haltung?', body: 'Das kann die App nicht sehen. Hak ab, was gestimmt hat.', items: ['Meine Schultern blieben beim Einatmen unten', 'Mein Bauch wurde beim Einatmen weit', 'Die Luft floss bis zum Schluss gleichmäßig'] },
    ],
  },
  {
    id: 't-summen', order: 1.2, title: 'Die Lippen summen', goal: 'Deine Lippen summen gleichmäßig, auch im Mundstück.',
    steps: [
      { t: 'text', title: 'So entsteht der Ton', body: 'Die Trompete macht den Ton nicht allein. Deine **Lippen schwingen**, und das Rohr macht daraus den Klang.\n\n- Sag **M** und lass die Lippen so geschlossen.\n- Die Mundwinkel sind fest, die Mitte bleibt locker.\n- Blas Luft durch die Mitte, bis es summt.\n\nKlappt es ohne Mundstück noch nicht, macht das nichts. Im Mundstück geht es leichter.' },
      { t: 'breath', buzz: true, title: 'Summen ohne Mundstück', body: 'Es kitzelt und klingt wie eine Biene. Blas gleichmäßig weiter, bis das gezeichnete Rohr leer ist.', inhale: 2, out: 4, rounds: 3, tempo: 60 },
      rest(1),
      { t: 'breath', buzz: true, title: 'Summen im Mundstück', body: 'Nimm nur das Mundstück und halt es mit zwei Fingern am dünnen Ende. Setz es in die Mitte der Lippen, ohne zu drücken, und summ hinein.', inhale: 2, out: 4, rounds: 4, tempo: 60 },
      rest(2),
      { t: 'breath', depth: 2, buzz: true, title: 'Länger summen', body: 'Wieder nur mit dem Mundstück. Die Tonhöhe bleibt gleich, bis die Luft zu Ende geht.', inhale: 2, out: 8, rounds: 3, tempo: 60 },
      rest(3),
      { t: 'breath', depth: 3, buzz: true, title: 'Vertiefung: Sirene', body: 'Lass den Summton im Mundstück langsam steigen und wieder fallen wie eine Sirene. Nach oben werden die Mundwinkel fester, die Luft fließt weiter.', inhale: 2, out: 6, rounds: 3, tempo: 60 },
    ],
  },
  {
    id: 't-erster-ton', order: 1.4, title: 'Der erste Ton', goal: 'Ein Ton spricht an, sobald du bläst.',
    steps: [
      { t: 'text', title: 'Vom Summen zum Ton', body: 'Steck das Mundstück mit einer kleinen Drehung in die Trompete. Lippen und Luft bleiben genau wie beim Summen.\n\n- Atme ein und setz das Mundstück in die Mitte.\n- Drück kein Ventil.\n- Beginn mit der Zunge, als würdest du **tü** sagen.\n\nHeraus kommt **C** oder **G**. Welcher zuerst kommt, ist bei jedem Menschen anders.' },
      { t: 'tone', title: 'Dreimal ansetzen', body: 'Halt jeden Ton kurz, setz ab und atme neu ein. Der nächste beginnt wieder ganz von vorn.', notes: OPEN, times: 3 },
      rest(1),
      { t: 'tone', title: 'Und noch viermal', body: 'Denk den Ton, bevor du ihn bläst. Summ ihn vorher, wenn er nicht gleich kommt.', notes: OPEN, times: 4 },
      rest(2),
      { t: 'hold', depth: 2, title: 'Zwei Schläge', body: 'Jetzt klingt jeder Ton zwei Schläge lang. Blas bis zum Ende gleich weiter.', notes: OPEN, beats: 2, rounds: 4, tempo: 66 },
      { t: 'text', depth: 3, title: 'Vertiefung: Warum die Trompete tiefer klingt', body: 'Deine Trompete heißt **B-Trompete**, weil ihr C wie ein B auf dem Klavier klingt. Alle Töne klingen einen Ganzton tiefer, als sie in den Noten stehen.\n\nFür dich ändert das nichts: Du liest C und spielst C. Willst du mit einem Klavier zusammenspielen, muss es seine Noten einen Ganzton tiefer nehmen. Diese App macht das von allein.' },
      { t: 'tone', depth: 3, title: 'Vertiefung: Leise ansetzen', body: 'Nimm weniger Luft, aber lass sie genauso schnell fließen. Der Ton beginnt leise und ist trotzdem sofort da.', notes: OPEN, times: 4 },
    ],
  },
  {
    id: 't-halten', order: 2.1, title: 'Einen Ton halten', goal: 'Du hältst einen Ton erst vier, dann acht Schläge ruhig.',
    steps: [
      { t: 'text', title: 'Wie ein gerader Strich', body: 'Ein langer Ton zeigt, ob die Luft gleichmäßig fließt. Wird sie weniger, sinkt er ab und klingt dünn.\n\n- Atme tief ein und fang sofort an.\n- Blas in Gedanken über den letzten Schlag hinaus.\n- Zum Schluss hörst du einfach auf zu blasen. Die Zunge bleibt weg.' },
      { t: 'hold', title: 'Vier Schläge', body: 'Nimm den Ton, der dir leichter fällt, und bleib dabei.', notes: OPEN, beats: 4, rounds: 3, tempo: 66 },
      rest(1),
      { t: 'hold', title: 'Sechs Schläge', body: 'Atme noch etwas tiefer ein. Der sechste Schlag soll klingen wie der erste.', notes: OPEN, beats: 6, rounds: 2, tempo: 66 },
      rest(2),
      { t: 'hold', depth: 2, title: 'Acht Schläge', body: 'Fang nicht zu laut an, dann reicht die Luft bis zum Ende.', notes: OPEN, beats: 8, rounds: 2, tempo: 72 },
      { t: 'text', depth: 3, title: 'Vertiefung: Höher oder tiefer?', body: 'Die Anzeige misst, wie weit dein Ton neben der richtigen Höhe liegt.\n\n- **Er schwankt hin und her:** Dann fließt die Luft ungleichmäßig.\n- **Er liegt immer zu hoch:** Zieh den Stimmzug ein kleines Stück heraus. Das ist der große Bogen vorn an der Trompete.\n- **Er liegt immer zu tief:** Schieb den Stimmzug hinein.\n\nStimm erst, wenn die Trompete warm gespielt ist. Kalt klingt sie tiefer.' },
      { t: 'hold', depth: 3, title: 'Vertiefung: Acht Schläge, ganz leise', body: 'So leise, wie der Ton gerade noch anspricht. Das ist schwerer als laut.', notes: OPEN, beats: 8, rounds: 2, tempo: 72 },
    ],
  },
  {
    id: 't-ventile', order: 2.15, title: 'Die drei Ventile', goal: 'Du kennst die Finger und Nummern der Ventile.',
    steps: [
      { t: 'text', title: 'Drei Finger, drei Nummern', body: 'Die Ventile werden vom Mund aus gezählt: **1** liegt dir am nächsten, **3** am weitesten weg.\n\n- **Zeigefinger:** Ventil 1\n- **Mittelfinger:** Ventil 2\n- **Ringfinger:** Ventil 3\n\nDie Finger sind rund, und die **Kuppen** liegen auf den Knöpfen. Drück ein Ventil immer ganz hinunter. Bleibt es auf halbem Weg stehen, klingt der Ton gequetscht.' },
      { t: 'grips', title: 'Ein Finger nach dem anderen', body: 'Tippe die Ventile hier an und drück sie auf deiner Trompete mit.', valves: ['1', '2', '3'], count: 5 },
      { t: 'grips', title: 'Mehrere zugleich', body: 'Drück die Ventile auf deiner Trompete **im selben Moment**, nicht nacheinander.', valves: ['12', '13', '23', '123'], count: 6 },
      { t: 'text', depth: 2, title: 'Was ein Ventil macht', body: 'Jedes Ventil schaltet ein Stück Rohr dazu. Je länger das Rohr, desto **tiefer** der Ton.\n\n- **Ventil 2** hat das kürzeste Stück und macht den Ton einen halben Ton tiefer.\n- **Ventil 1** macht ihn einen ganzen Ton tiefer.\n- **Ventil 3** hat das längste Stück und macht ihn anderthalb Töne tiefer.\n\nMit mehreren Ventilen addiert sich das. Im nächsten Schritt wird immer der Bogen blau, durch den die Luft dann zusätzlich läuft.' },
      { t: 'grips', depth: 2, title: 'Mit Bedenkzeit', body: 'Jetzt durcheinander, mal nach Fingern, mal nach Nummern.', valves: ['1', '2', '3', '12', '13', '23', '123'], count: 10, limit: 8 },
      { t: 'quiz', depth: 3, title: 'Vertiefung: Rohre im Kopf', qs: [
        { q: 'Welches Ventil macht den Ton am wenigsten tiefer?', a: ['Ventil 1', 'Ventil 2', 'Ventil 3'], c: 1, why: 'Ventil 2 hat das kürzeste Stück Rohr.' },
        { q: 'Welcher Griff macht das Rohr am längsten?', a: ['Kein Ventil', 'Ventil 3', 'Alle drei Ventile'], c: 2, why: 'Dann kommen alle drei Stücke dazu.' },
        { q: 'Welche beiden Ventile machen zusammen fast dasselbe wie Ventil 3?', a: ['1 und 2', '1 und 3', '2 und 3'], c: 0, why: 'Ein ganzer und ein halber Ton sind zusammen anderthalb Töne.' },
      ] },
      { t: 'text', depth: 3, title: 'Vertiefung: Wenn ein Ventil klemmt', body: 'Ein Ventil soll von allein nach oben springen. Bleibt es hängen, fehlt meist Öl.\n\n- Schraub den **oberen Deckel** eines Ventils auf und zieh es ein Stück heraus.\n- Gib zwei, drei Tropfen **Ventilöl** auf den Zylinder.\n- Schieb das Ventil zurück und dreh es vorsichtig, bis es einrastet. Dann schraub den Deckel wieder zu.\n\nNimm immer nur ein Ventil auf einmal heraus, damit du sie nicht vertauschst.' },
      { t: 'check', title: 'Sitzen die Finger?', body: 'Welche Ventile du auf deiner Trompete drückst, kann die App nicht hören. Hak ab, was gestimmt hat.', items: ['Meine Fingerkuppen lagen auf den Knöpfen', 'Ich habe jedes Ventil ganz hinuntergedrückt', 'Mehrere Ventile gingen im selben Moment hinunter'] },
    ],
  },
  {
    id: 't-cde', order: 2.25, title: 'C, D und E', goal: 'Du greifst C, D und E und triffst jeden Ton.',
    steps: [
      { t: 'text', title: 'Drei Töne, drei Griffe', body: '**C** geht ohne Ventil und mit lockeren Lippen. **D** und **E** brauchen je zwei Ventile und etwas festere Mundwinkel. Von D nach E wird das Rohr kürzer, deshalb steigt der Ton.\n\nHör dir jeden Ton an, bevor du ihn spielst. Greif ihn erst und blas dann.', tones: [60, 62, 64] },
      { t: 'grips', title: 'Greifen ohne Blasen', body: 'Tippe den Griff hier an und drück ihn auf der Trompete mit.', notes: [60, 62, 64], count: 6 },
      { t: 'text', reading: true, title: 'So stehen sie in den Noten', body: 'Je höher die Note, desto höher der Ton. **C** hat eine eigene kleine Linie unter dem System, **D** hängt direkt darunter, **E** liegt auf der untersten Linie.', score: line('t-cde-lesen', 'C, D und E', 66, 'c4/2 d4 | e4/1') },
      { t: 'play', title: 'Lange Töne', body: 'Ein Ton je Takt. Wechsle den Griff erst, wenn der Ton zu Ende ist, und atme dabei ein.', piece: line('t-cde-lang', 'Lange Töne', 69, 'c4/1 | d4/1 | e4/1 | d4/1 | c4/1') },
      { t: 'grips', depth: 2, title: 'Von D nach E', body: 'Der **Zeigefinger bleibt unten**. Nur Ring- und Mittelfinger tauschen den Platz.', notes: [62, 64], count: 6 },
      { t: 'play', title: 'Hinauf und hinunter', body: 'Die Lippen werden nach oben ein wenig fester, nach unten wieder lockerer. Die Luft fließt immer weiter.', piece: line('t-cde-auf', 'Hinauf und hinunter', 69, 'c4/2 e4 | d4/1 | e4/2 d4 | c4/1') },
      { t: 'play', depth: 2, title: 'D und E im Wechsel', body: 'Die Finger wechseln schnell, auch wenn die Töne langsam sind.', piece: line('t-cde-wechsel', 'D und E im Wechsel', 72, 'd4/2 e4 | d4/2 e4 | d4/4 e4 d4 e4 | d4/1') },
      { t: 'text', depth: 3, title: 'Vertiefung: Warum D oft zu hoch klingt', body: 'Mit **1 und 3** zusammen ist das Rohr ein kleines bisschen zu kurz. Deshalb klingt das D auf fast jeder Trompete etwas zu hoch.\n\nAn vielen Trompeten hat der Bogen des dritten Ventils einen **Ring** für den linken Ringfinger. Schieb ihn bei D einen Zentimeter hinaus und danach wieder zurück. Bei E brauchst du das nicht.' },
      { t: 'play', depth: 3, title: 'Vertiefung: Eine längere Melodie', body: 'Atme nach jeder halben Note schnell durch den Mund ein.', piece: line('t-cde-melodie', 'Den Berg hinauf', 76, 'c4/4 d4 e4 d4 | e4/2 c4 | d4/4 e4 d4 c4 | d4/1 | c4/4 d4 e4 d4 | e4/2 c4 | d4/4 d4 e4 d4 | c4/1') },
      { t: 'check', title: 'Sitzen die Griffe?', body: 'Deine Griffe kann die App nicht hören. Hak ab, was gestimmt hat.', items: ['Ich habe erst gegriffen und dann geblasen', 'Die Ventile waren ganz unten', 'Von D nach E blieb der Zeigefinger liegen'] },
    ],
  },
  {
    id: 't-fg', order: 2.35, title: 'F und G', goal: 'Du greifst fünf Töne, von C bis G.',
    steps: [
      { t: 'text', title: 'Zwei Töne kommen dazu', body: '**F** geht nur mit dem Zeigefinger. **G** geht ohne Ventil, genau wie C.\n\nOb C oder G herauskommt, entscheiden die Lippen: Für G sind die Mundwinkel fester, und die Luft ist schneller. Drück das Mundstück dabei nicht stärker an.', tones: FIVE },
      { t: 'grips', title: 'Fünf Griffe', body: 'Sprich den Namen des Tons mit, während du greifst.', notes: FIVE, count: 8 },
      { t: 'text', reading: true, title: 'F und G in den Noten', body: '**F** liegt im untersten Zwischenraum, **G** auf der zweiten Linie von unten. Um diese Linie wickelt sich auch der Notenschlüssel, deshalb heißt er **G-Schlüssel**.', score: line('t-fg-lesen', 'Von C nach G', 66, 'c4/4 d4 e4 f4 | g4/1') },
      { t: 'play', title: 'Von C nach G', body: 'Lass die Luft nach oben schneller werden, dann kommt das G von allein.', piece: line('t-fg-auf', 'Von C nach G', 69, 'c4/2 d4 | e4/2 f4 | g4/2 f4 | g4/1') },
      { t: 'grips', depth: 2, title: 'Von E nach F', body: 'Hier hebt sich nur der **Mittelfinger**. Der Zeigefinger bleibt unten.', notes: [64, 65], count: 6 },
      { t: 'play', title: 'Und wieder zurück', body: 'Nach unten werden die Lippen lockerer, aber die Luft bleibt gleich stark.', piece: line('t-fg-ab', 'Und wieder zurück', 69, 'g4/2 f4 | e4/2 d4 | c4/2 d4 | c4/1') },
      { t: 'play', depth: 2, title: 'E, F und G', piece: line('t-fg-efg', 'E, F und G', 72, 'e4/2 f4 | g4/2 f4 | e4/4 f4 g4 f4 | e4/1') },
      { t: 'play', depth: 3, title: 'Vertiefung: Alle fünf in einer Melodie', body: 'In der Mitte und am Ende steht eine ganze Note. Dort hast du Zeit zum Atmen.', piece: line('t-fg-melodie', 'Am offenen Fenster', 76, 'g4/4 e4 f4/2 | e4/4 c4 d4/2 | c4/4 d4 e4 f4 | g4/1 | g4/4 e4 f4/2 | e4/4 c4 d4/2 | e4/4 f4 e4 d4 | c4/1') },
      { t: 'check', title: 'Wie war das G?', body: 'Hak ab, was gestimmt hat.', items: ['Das G kam, ohne dass ich das Mundstück stärker angedrückt habe', 'Meine Lippen haben sich nach dem Spielen nicht taub angefühlt', 'Ich habe zwischen den Übungen abgesetzt'] },
    ],
  },
  {
    id: 't-noten', order: 2.55, title: 'Fünf Töne lesen', goal: 'Du siehst eine Note und weißt sofort ihren Griff.',
    steps: [
      { t: 'text', reading: true, title: 'Linie, Zwischenraum, Linie', body: 'Von C nach G wechseln sich Linie und Zwischenraum ab. Merk dir **zwei Anker** und zähl von dort:\n\n- **C** hat als einziger der fünf eine eigene kleine Linie.\n- **G** liegt auf der Linie, um die sich der Notenschlüssel wickelt.\n\nEine Note weiter oben ist immer der nächste Buchstabe.', score: line('t-noten-lesen', 'C, D, E, F, G', 66, 'c4/4 d4 e4 f4 | g4/1') },
      { t: 'grips', title: 'Note sehen, Griff tippen', body: 'Den Namen musst du nicht sagen. Es zählt nur, dass die Finger ihn finden.', notes: FIVE, read: true, count: 10 },
      { t: 'text', title: 'Ohne Umweg', body: 'Am Anfang geht es über den Namen: Note, **D**, 1 und 3. Mit der Zeit fällt der Name weg, und die Finger bewegen sich gleich, wenn du die Note siehst.\n\nDas übt man am besten **ohne Trompete**: Finger auf den Tisch, Notenblatt davor, mitgreifen.' },
      { t: 'grips', title: 'Mit Bedenkzeit', body: 'Nach jeder Antwort geht es von allein weiter.', notes: FIVE, read: true, count: 10, limit: 8 },
      { t: 'grips', depth: 2, title: 'Schneller', notes: FIVE, read: true, count: 12, limit: 5 },
      { t: 'play', depth: 2, title: 'Und jetzt blasen', body: 'Schau immer schon auf die nächste Note, während die jetzige klingt.', piece: line('t-noten-zeile', 'Fünf Töne vom Blatt', 66, 'e4/2 g4 | f4/2 d4 | e4/2 c4 | d4/1 | g4/2 e4 | f4/2 d4 | e4/2 d4 | c4/1') },
      { t: 'grips', depth: 3, title: 'Vertiefung: Auf einen Blick', body: 'Vier Sekunden reichen, wenn du nicht mehr über den Namen gehst.', notes: FIVE, read: true, count: 15, limit: 4 },
    ],
  },
  {
    // Kam zu einer Stufe dazu, die man schon bestanden haben kann
    id: 't-wechsel', order: 2.65, late: true, title: 'Gleicher Griff, anderer Ton', goal: 'Du wechselst zwischen C und G, ohne einen Finger zu bewegen.',
    steps: [
      { t: 'text', title: 'Die Lippen wählen den Ton', body: '**C** und **G** gehen beide ohne Ventil. Den Unterschied machen nur Lippen und Luft:\n\n- **Für C** sind die Lippen locker und die Luft ist breit. Denk ein **o**.\n- **Für G** sind die Mundwinkel fester und die Luft ist schneller. Denk ein **i**.\n\nSumm den Ton vorher. Wer ihn im Kopf hat, trifft ihn viel leichter.' },
      { t: 'tone', title: 'Dreimal C', body: 'Hör dir das C an und triff genau diesen Ton.', notes: [60], times: 3 },
      { t: 'tone', title: 'Dreimal G', body: 'Jetzt fester in den Mundwinkeln. Drück das Mundstück dabei nicht stärker an.', notes: [67], times: 3 },
      rest(1),
      { t: 'play', title: 'Hin und zurück', body: 'Setz zwischen den Tönen nicht ab. Stell die Lippen um, während du atmest.', piece: line('t-wechsel-lang', 'Hin und zurück', 69, 'c4/1 | g4/1 | g4/1 | c4/1') },
      { t: 'text', depth: 2, title: 'Wenn der falsche Ton kommt', body: 'Kommt **C statt G**, war die Luft zu langsam. Denk den Ton höher, als er ist, und blas etwas schneller.\n\nKommt **G statt C**, sind die Lippen zu fest. Lass sie einmal flattern und setz neu an.\n\nBeide haben denselben Griff. An den Ventilen etwas zu ändern hilft also nicht.' },
      { t: 'play', depth: 2, title: 'Zwei in einem Takt', body: 'Jeder Ton bekommt seinen eigenen Anstoß mit der Zunge.', piece: line('t-wechsel-halbe', 'Zwei in einem Takt', 72, 'c4/2 g4 | c4/2 g4 | g4/2 c4 | c4/1') },
      { t: 'text', depth: 3, title: 'Vertiefung: Trompeten ohne Ventile', body: 'Ventile gibt es erst seit gut **zweihundert Jahren**. Davor wechselten Trompeter die Töne nur mit Lippen und Luft, genau wie du eben.\n\nSignale zum Wecken oder Sammeln bestehen bis heute nur aus solchen Tönen.' },
      { t: 'play', depth: 3, title: 'Vertiefung: Ein kleines Signal', body: 'Kurz und klar, als müsste man es auf der anderen Seite des Platzes hören.', piece: line('t-wechsel-signal', 'Kleines Signal', 80, 'c4/4 c4 g4/2 | g4/4 g4 c4/2 | c4/4 g4 c4 g4 | c4/1') },
    ],
  },
  {
    id: 't-stoss', order: 3.1, title: 'Der Zungenstoß', goal: 'Jeder Ton beginnt sofort und klar.',
    steps: [
      { t: 'text', title: 'Die Zunge macht die Tür auf', body: 'Den Ton macht die **Luft**. Die Zunge gibt nur den Weg frei.\n\n- Leg die Zungenspitze hinter die oberen Schneidezähne, dorthin, wo sie bei einem **T** liegt.\n- Die Luft drückt schon leicht dagegen.\n- Sag **tü** und zieh die Zunge zurück. Im selben Moment beginnt der Ton.\n\nAm Ende des Tons bleibt die Zunge unten. Du hörst einfach auf zu blasen, sonst klingt es wie *tüt*.' },
      { t: 'drill', kind: 'rhythm', title: 'Erst flüstern', body: 'Leg die Trompete weg. Klopf den Rhythmus und flüstere zu jedem Schlag **tü**.', cfg: { time: [4, 4], tempo: 76, patterns: ['2 2', '2 4 4', '4 4 4 4'] } },
      { t: 'tone', title: 'Viermal neu ansetzen', body: 'Kein Ventil, C oder G, wie es kommt. Jeder Ton beginnt mit **tü**.', notes: OPEN, times: 4 },
      { t: 'play', title: 'Auf einem Ton', body: 'Die Luft fließt durch den ganzen Takt. Nur die Zunge trennt die Töne.', piece: line('t-stoss-c', 'Auf einem Ton', 69, 'c4/2 c4 | c4/2 c4 | c4/4 c4 c4/2 | c4/1') },
      { t: 'play', depth: 2, title: 'Dasselbe auf G', body: 'Mundwinkel fester, Luft schneller. Die Zunge bewegt sich genauso leicht wie beim C.', piece: line('t-stoss-g', 'Dasselbe auf G', 72, 'g4/2 g4 | g4/4 g4 g4/2 | g4/4 g4 g4 g4 | g4/1') },
      { t: 'text', depth: 3, title: 'Vertiefung: Tü oder dü?', body: 'Mit **tü** beginnt der Ton deutlich, mit **dü** weich. Beides ist richtig, es kommt auf die Musik an: Ein Signal braucht *tü*, ein Wiegenlied eher *dü*.\n\nWird der Beginn zu einem Knall, staut sich die Luft hinter der Zunge. Nimm dann weniger Druck, nicht weniger Luft.' },
      { t: 'play', depth: 3, title: 'Vertiefung: Weich beginnen', body: 'Stoß jeden Ton mit **dü** an. Zwischen den Tönen soll kaum eine Lücke zu hören sein.', piece: line('t-stoss-weich', 'Weich beginnen', 66, 'c4/2 c4 | g4/2 g4 | g4/4 g4 c4 c4 | c4/1') },
      { t: 'check', title: 'Sitzt der Anfang?', body: 'Was die Zunge macht, kann die App nicht hören. Hak ab, was gestimmt hat.', items: ['Der Ton war sofort da, ohne Luftgeräusch davor', 'Am Ende des Tons blieb die Zunge unten', 'Mein Kiefer hat sich beim Anstoßen nicht bewegt'] },
    ],
  },
  {
    id: 't-laengen', order: 3.15, title: 'Ganze, Halbe, Viertel', goal: 'Du hältst jeden Ton so lange, wie er dasteht.',
    steps: [
      { t: 'text', title: 'Bis zum letzten Schlag', body: 'Ein Ton endet erst, wenn alle seine Schläge um sind. Am Anfang hört man oft zu früh auf, weil der nächste Griff im Kopf schon dran ist.\n\nZähl im Kopf mit und tipp mit dem Fuß. **Atmen** darfst du nach einer langen Note: Nimm dir dafür ein kleines Stück von ihrem Ende, nie vom Anfang der nächsten.' },
      { t: 'drill', kind: 'rhythm', title: 'Erst klopfen', body: 'Klopf den Anfang jeder Note und zähl die übrigen Schläge weiter.', cfg: { time: [4, 4], tempo: 80, patterns: ['1', '2 2', '2 4 4', '4 4 2'] } },
      { t: 'play', title: 'Dann blasen', body: 'Alles auf einem Ton. So hörst du nur auf die Länge.', piece: line('t-laengen-c', 'Dann blasen', 72, 'c4/1 | c4/2 c4 | c4/4 c4 c4/2 | c4/1') },
      { t: 'play', title: 'Mit Griffwechsel', body: 'Wechsle den Griff erst mit dem nächsten Zungenstoß, nicht schon vorher.', piece: line('t-laengen-fuenf', 'Mit Griffwechsel', 72, 'e4/2 g4 | f4/2 e4 | d4/4 e4 f4 d4 | c4/1') },
      { t: 'drill', depth: 2, kind: 'rhythm', title: 'Pausen sind Atemstellen', body: 'Atme in jeder Pause hörbar ein, genau so lange, wie sie dauert.', cfg: { time: [4, 4], tempo: 80, patterns: ['4 4 4 r4', '2 4 r4', '4 r4 2'] } },
      { t: 'play', depth: 2, title: 'In der Pause atmen', body: 'Eine Viertelpause ist kurz. Mach den Mund weit auf, dann reicht sie.', piece: line('t-laengen-pause', 'In der Pause atmen', 72, 'g4/4 f4 e4 r | f4 e4 d4 r | e4 f4 g4 e4 | d4/2 c4') },
      { t: 'play', depth: 3, title: 'Vertiefung: Drei Schläge', body: 'Eine Halbe mit Punkt dauert **drei** Schläge. Der vierte gehört schon der nächsten Note.', piece: line('t-laengen-punkt', 'Drei Schläge', 76, 'c4/2. e4/4 | g4/2. f4/4 | e4/2. d4/4 | c4/1') },
    ],
  },
  {
    id: 't-achtel', order: 3.3, title: 'Achtel und gleiche Töne', goal: 'Du trennst schnelle, gleiche Töne sauber.',
    steps: [
      { t: 'text', title: 'Eine Luft, viele Töne', body: 'Bei Achteln stößt die Zunge **zweimal je Schlag** an. Die Luft läuft dabei durch, als wäre es ein einziger langer Ton.\n\n- Nur die Zungenspitze bewegt sich, und nur ein kleines Stück.\n- Sprich leise *tü-tü-tü-tü* und halt eine Hand vor den Mund. Der Luftstrom soll kaum abreißen.\n\nGleiche Töne hintereinander zählt das Mikrofon nur einzeln, wenn dazwischen eine winzige Lücke ist. Ein klarer Anstoß genügt dafür.' },
      { t: 'drill', kind: 'rhythm', title: 'Klopfen und sprechen', body: 'Sprich zu jedem Schlag deutlich **tü**, bei Achteln *tü-tü*.', cfg: { time: [4, 4], tempo: 76, patterns: ['4 4 8 8 4', '8 8 4 8 8 4', '4 8 8 2'] } },
      { t: 'play', title: 'Achtel auf einem Ton', body: 'Bleib mit der Luft gleichmäßig, auch wenn die Zunge schneller wird.', piece: line('t-achtel-c', 'Achtel auf einem Ton', 69, 'c4/4 c4 c4/8 c4 c4/4 | c4/8 c4 c4/4 c4/2 | c4/4 c4 c4/8 c4 c4/4 | c4/1') },
      { t: 'play', title: 'Jeder Ton zweimal', body: 'Zunge und Finger treffen sich beim ersten der beiden Töne.', piece: line('t-achtel-paare', 'Jeder Ton zweimal', 69, 'c4/8 c4 d4 d4 e4/2 | e4/8 e4 f4 f4 g4/2 | g4/8 g4 f4 f4 e4/4 d4 | c4/1') },
      { t: 'drill', depth: 2, kind: 'rhythm', title: 'Vier Achtel am Stück', cfg: { time: [4, 4], tempo: 80, patterns: ['8 8 8 8 2', '2 8 8 8 8', '8 8 8 8 4 4'] } },
      { t: 'play', depth: 2, title: 'Vier hintereinander', body: 'Werden die letzten Achtel undeutlich, war die Zunge zu weit weg. Lass sie nah an den Zähnen.', piece: line('t-achtel-vier', 'Vier hintereinander', 72, 'g4/8 g4 g4 g4 g4/2 | e4/8 e4 e4 e4 e4/2 | f4/8 f4 e4 e4 d4 d4 e4 e4 | c4/1') },
      { t: 'text', depth: 3, title: 'Vertiefung: So wird die Zunge schneller', body: 'Schnell wird die Zunge nur, wenn sie **locker** bleibt. Zwei Minuten am Tag reichen:\n\n- Such das Tempo, in dem alle Achtel gleich klingen.\n- Stell das Metronom beim nächsten Mal **vier Schläge** höher.\n- Klingt es verwaschen, geh wieder zurück.\n\nDas Flüstern ohne Trompete zählt mit, auch auf dem Weg zur Schule oder zur Arbeit.' },
      { t: 'play', depth: 3, title: 'Vertiefung: Regen auf dem Dach', piece: line('t-achtel-regen', 'Regen auf dem Dach', 80, 'e4/8 e4 e4/4 d4/8 d4 d4/4 | c4/8 c4 d4 d4 e4/2 | f4/8 f4 f4/4 e4/8 e4 e4/4 | d4/8 d4 e4 e4 d4/2 | e4/8 e4 e4/4 g4/8 g4 g4/4 | f4/8 f4 e4 e4 d4/2 | e4/8 e4 d4 d4 e4/4 d4 | c4/1') },
      { t: 'check', title: 'Klingt es sauber?', body: 'Hak ab, was gestimmt hat.', items: ['Beide Achtel klangen gleich lang', 'Die Luft lief unter den Tönen durch', 'Zunge und Kiefer blieben locker'] },
    ],
  },
  {
    // Kam zu einer Stufe dazu, die man schon bestanden haben kann
    id: 't-lauf', order: 3.35, late: true, title: 'Fünf Töne auf und ab', goal: 'Finger und Zunge bewegen sich im selben Moment.',
    steps: [
      { t: 'text', title: 'Griff und Zunge zugleich', body: 'Kommt der Finger später als die Zunge, rutscht ein falscher Ton dazwischen. Kommt er früher, bricht der alte Ton ab.\n\nSo übst du es **ohne zu blasen**: Trompete halten, den nächsten Griff drücken und im selben Moment *tü* flüstern. Drück die Ventile dabei schnell, auch wenn das Stück langsam ist.' },
      { t: 'grips', title: 'Erst nur die Finger', body: 'Tippe hier, drück auf der Trompete mit und flüstere dazu **tü**.', notes: FIVE, read: true, count: 10, limit: 6 },
      { t: 'play', title: 'Hinauf und hinunter', body: 'Schau beim Hinaufgehen schon auf das G, dann kommt die Luft rechtzeitig.', piece: line('t-lauf-auf', 'Hinauf und hinunter', 72, 'c4/4 d4 e4 f4 | g4/2 g4 | g4/4 f4 e4 d4 | c4/1') },
      { t: 'play', title: 'Wellen', body: 'Von D nach E und von E nach F bewegt sich jeweils nur wenig. Lass die Finger auf den Knöpfen liegen.', piece: line('t-lauf-wellen', 'Wellen', 76, 'c4/4 d4 e4 d4 | e4/4 f4 g4/2 | f4/4 e4 d4 e4 | c4/1') },
      { t: 'grips', depth: 2, title: 'Schneller greifen', notes: FIVE, read: true, count: 12, limit: 4 },
      { t: 'play', depth: 2, title: 'Mit Sprüngen', body: 'Beim Sprung hilft es, den nächsten Ton im Kopf schon zu hören.', piece: line('t-lauf-sprung', 'Mit Sprüngen', 76, 'c4/4 e4 d4 f4 | e4 g4 f4/2 | g4/4 e4 f4 d4 | c4/1') },
      { t: 'play', depth: 3, title: 'Vertiefung: In Achteln', body: 'Wähl unter „Im Tempo“ erst 70 %. Schneller wird es, wenn kein Ton mehr verschluckt wird.', piece: line('t-lauf-achtel', 'In Achteln', 66, 'c4/8 d4 e4 f4 g4/2 | g4/8 f4 e4 d4 c4/2 | c4/8 d4 e4 d4 e4 f4 g4/4 | g4/8 f4 e4 d4 c4/2') },
    ],
  },
  {
    id: 't-melodien', order: 3.4, title: 'Melodien mit drei bis fünf Tönen', goal: 'Du spielst eine Melodie von Anfang bis Ende.',
    steps: [
      { t: 'text', title: 'Eine Melodie hat Sätze', body: 'Melodien sind wie Sprache in Sätze geteilt, meist in **zwei oder vier Takte**. Am Ende eines Satzes steht oft eine lange Note. Dort atmest du.\n\n- Hör dir das Stück zuerst an.\n- Sing oder summ es mit.\n- Greif es einmal ohne Ton.\n- Dann blas.\n\nWird eine Stelle nichts, tipp auf den Takt und üb nur ihn.' },
      { t: 'play', title: 'Drei Stufen', body: 'Drei Töne, acht Takte. Atme nach jeder Halben, wenn du es brauchst.', piece: solo('t-stufen') },
      { t: 'grips', title: 'Finger für Hänschen', body: 'Bevor du bläst: Diese Griffe brauchst du gleich. Die Lippen ruhen dabei aus.', notes: FIVE, count: 8 },
      { t: 'play', title: 'Hänschen klein, erster Teil', body: 'Die Melodie beginnt oben auf dem **G**. Hör sie dir an, damit du den Ton im Kopf hast.', piece: solo('t-haenschen'), bars: [0, 7] },
      { t: 'text', depth: 2, title: 'Wenn du dich verspielst', body: 'Beim Üben hältst du an und wiederholst die Stelle. Beim **Vorspielen** nicht: Da läuft das Stück weiter, und du steigst beim nächsten Ton wieder ein.\n\nBeides muss man üben. Deshalb zählt am Ende jedes Schritts ein Durchgang im Tempo.' },
      { t: 'play', depth: 2, title: 'Hänschen klein, ganz', body: 'In der Mitte wird viermal derselbe Ton angestoßen. Danach kommt der Anfang wieder.', piece: solo('t-haenschen') },
      { t: 'play', depth: 3, title: 'Vertiefung: Ode an die Freude', body: 'Fast alles sind Nachbartöne. Halt die Luft in Bewegung, auch wenn die Finger viel zu tun haben.', piece: solo('t-ode-leicht') },
      { t: 'check', title: 'Wie war das Stück?', body: 'Hak ab, was gestimmt hat.', items: ['Ich habe am Ende eines Satzes geatmet, nicht mittendrin', 'Ich wusste, wie der nächste Ton klingt', 'Meine Lippen hatten zwischendurch Pause'] },
    ],
  },
  {
    id: 't-klavier', order: 3.5, title: 'Mit dem Klavier zusammen', goal: 'Du bleibst im Takt, während das Klavier begleitet.',
    steps: [
      { t: 'text', title: 'Das Klavier wartet nicht', body: 'Beim Zusammenspiel hörst du auf zwei Dinge zugleich: auf deinen Ton und auf den Puls des Klaviers. Verspielst du dich, blas **nicht** nach. Zähl weiter und steig beim nächsten Takt wieder ein.\n\n**Klavier oder Mikrofon:** Beides zugleich geht nicht, das Mikrofon würde das Klavier mithören. Tipp über den Noten auf **Klavier**, dann ist das Mikrofon für dieses Stück aus, und du schätzt dich selbst ein.\n\nBeim **Anhören** klingt immer beides zusammen.' },
      { t: 'play', title: 'Hänschen klein mit Klavier', body: 'Hör es dir einmal zusammen an. Das Klavier spielt meist nur einen langen Ton je Takt, auf die Eins.', piece: 't-haenschen' },
      { t: 'drill', title: 'Lang-kurz auffrischen', kind: 'rhythm', body: 'Diesen Rhythmus brauchst du gleich.', cfg: { time: [4, 4], tempo: 80, patterns: ['4. 8 2', '4 4 4 4', '4. 8 4 4'] } },
      { t: 'play', title: 'Ode an die Freude', body: 'In Takt 4 und Takt 8 folgt auf die punktierte Viertel ein kurzer Ton. Stoß ihn leicht an und halt den nächsten ganz aus.', piece: 't-ode' },
      { t: 'play', depth: 2, title: 'Winter ade', body: 'Dreiertakt: Das Klavier spielt jede **Eins**. Zähl die Zwei und die Drei im Kopf mit.', piece: 't-winter-ade' },
      { t: 'text', depth: 3, title: 'Vertiefung: Der Auftakt', body: 'Manche Lieder beginnen **vor** der Eins. Bei *When the Saints* spielst du drei Viertel allein, erst auf dem langen Ton kommt das Klavier dazu.\n\nZähl deshalb vorher einen ganzen Takt: *eins*, und auf *zwei* beginnst du.' },
      { t: 'play', depth: 3, title: 'Vertiefung: When the Saints', body: 'Halt die langen Töne ganz aus. Darunter wechselt das Klavier die Akkorde.', piece: 't-saints' },
      { t: 'check', title: 'Wart ihr zusammen?', body: 'Hak ab, was gestimmt hat.', items: ['Ich war auf der Eins mit dem Klavier zusammen', 'Nach einem Fehler habe ich weitergespielt', 'Ich habe das Klavier die ganze Zeit gehört'] },
    ],
  },
]

/** Schritt aus dem Klavierthema übernehmen, wenn er für beide Instrumente passt */
type Take = (title: string, over?: { depth?: 1 | 2 | 3; reading?: true; kb?: undefined; score?: PieceDef }) => Step

/**
 * Rhythmus- und Gehörthemen an der Trompete: dieselben Themen wie am Klavier. Der Kern kommt ohne Blasen aus,
 * damit die Lippen ausruhen. Geblasen wird erst im letzten Schritt des Standard-Umfangs.
 */
export const SHARED_TOPICS: (Omit<HornTopic, 'steps' | 'title' | 'goal'> & { title?: string; goal?: string; steps: (take: Take) => Step[] })[] = [
  {
    id: 'u1-3', order: 1.3,
    steps: (take) => [
      take('Notenwerte', { reading: true }), take('Rhythmus klopfen'),
      { t: 'drill', depth: 2, kind: 'rhythm', title: 'Halbe und Ganze aushalten', body: 'Klopf nur am Anfang der Note und zähl die übrigen Schläge weiter.', cfg: { time: [4, 4], tempo: 80, patterns: ['1', '2 4 4', '4 2.'] } },
      take('Vertiefung: gemischte Rhythmen'),
      { t: 'text', depth: 3, title: 'Vertiefung: Zählen ohne Stimme', body: 'Mit der Trompete am Mund kannst du nicht laut zählen. Deshalb übst du es vorher: Klopf den Rhythmus und sag dazu laut *eins, zwei, drei, vier*.\n\nBeim Spielen zählst du dann **im Kopf** weiter, und der Fuß tippt leise mit.' },
      { t: 'hold', depth: 2, title: 'Eine Ganze blasen', body: 'Kein Ventil, C oder G, wie es kommt. Der Ton klingt vier Schläge lang, genau wie die **Ganze** in den Noten.', notes: OPEN, beats: 4, rounds: 3, tempo: 72 },
    ],
  },
  {
    id: 'gehoer-1', order: 1.5,
    steps: (take) => [
      { t: 'text', title: 'Erst summen, dann entscheiden', body: 'Auf der Trompete stellst du die Lippen auf die Höhe ein, die du **im Kopf** hast. Deshalb lohnt es sich, genau hinzuhören.\n\nSumm den ersten Ton mit, dann den zweiten: Muss die Stimme **hinauf** oder **hinunter**? Danach hörst du auf die Entfernung:\n\n- **Schritt:** der Nachbarton, wie am Anfang von *Alle meine Entchen*\n- **Sprung:** Dazwischen werden Töne ausgelassen, wie am Anfang von *Hänschen klein*' },
      take('Höher oder tiefer?'), take('Schritt oder Sprung?'),
      { t: 'drill', depth: 2, kind: 'ear', title: 'Nachsummen', body: 'Summ beide Töne nach, bevor du antwortest. Zum Schluss liegen sie eng beieinander.', cfg: { mode: 'direction', count: 10 } },
      take('Vertiefung: Länger dranbleiben'),
      { t: 'tone', depth: 2, title: 'C oder G?', body: 'Blas einen Ton ohne Ventil und entscheide, bevor du auf die Anzeige schaust: War es der **tiefere** oder der **höhere**?', notes: OPEN, times: 4 },
    ],
  },
  {
    id: 'u1-4', order: 1.6, goal: 'Du klopfst im Dreiertakt und hältst Pausen aus.',
    steps: (take) => [
      take('Drei Schläge, ein Schwung'), take('Im Dreiertakt klopfen'),
      { t: 'text', depth: 2, title: 'In der Pause atmen', body: 'Auf der Trompete ist die Pause dein Platz zum **Einatmen**. Sie dauert genau so lange, wie sie dasteht.\n\nAtme deshalb im Takt ein: Bei einer Viertelpause geht es auf **einen** Schlag, bei einer halben Pause auf zwei.' },
      { t: 'drill', depth: 2, kind: 'rhythm', title: 'Klopfen und atmen', body: 'Atme in jeder Pause hörbar ein.', cfg: { time: [4, 4], tempo: 76, patterns: ['4 4 4 r4', '2 r2', '4 r4 4 4'] } },
      { t: 'drill', depth: 3, kind: 'rhythm', title: 'Vertiefung: Kleiner Walzer', cfg: { time: [3, 4], tempo: 112, patterns: ['2 4', '4 r4 4', '2.', 'r4 4 4'] } },
      { t: 'hold', depth: 2, title: 'Drei Schläge blasen', body: 'Ein ganzer Dreiertakt auf einem Ton. Zähl *eins, zwei, drei* und hör erst danach auf.', notes: OPEN, beats: 3, rounds: 4, tempo: 72 },
    ],
  },
  {
    id: 'u3-1', order: 2.2, goal: 'Du klopfst zwei gleichmäßige Achtel pro Schlag.',
    steps: (take) => [
      take('Zwei auf einen Schlag'), take('Achtel klopfen'),
      { t: 'drill', depth: 2, kind: 'rhythm', title: 'Viertel und Achtel im Wechsel', cfg: { time: [4, 4], tempo: 84, patterns: ['4 4 8 8 4', '8 8 4 4 8 8', '4 8 8 2'] } },
      take('Vertiefung: Achtel mit Pausen'),
      { t: 'play', depth: 2, title: 'Achtel blasen', body: 'Alles auf dem C. Beginn jeden Ton mit **tü**, auch die schnellen.', piece: line('t-u31-c', 'Achtel blasen', 66, 'c4/4 c4 c4/2 | c4/4 c4 c4/8 c4 c4/4 | c4/8 c4 c4/4 c4/2 | c4/1') },
    ],
  },
  {
    id: 'u3-4', order: 2.3, title: 'Abstände hören', goal: 'Du erkennst Sekunde, Terz, Quinte und Oktave.',
    steps: (take) => [
      take('Intervalle', { kb: undefined, score: line('t-abstaende', 'Abstände', 84, 'c4/4 d4 c4 e4 | c4/4 f4 c4 g4 | c4/4 a4 c4 c5') }), take('Intervalle hören', { depth: 1 }), take('Intervalle erkennen'),
      { t: 'drill', depth: 3, kind: 'ear', title: 'Vertiefung: Länger dranbleiben', cfg: { mode: 'intervals', count: 12 } },
      { t: 'play', depth: 2, title: 'Sekunde und Terz blasen', body: 'Von C nach D ist es eine **Sekunde**, von C nach E eine **Terz**. Hör den zweiten Ton im Kopf, bevor du ihn bläst.', piece: line('t-u34-abstand', 'Sekunde und Terz', 69, 'c4/2 d4 | c4/2 e4 | d4/2 e4 | c4/1') },
    ],
  },
  {
    id: 'u3-2', order: 2.4, goal: 'Du klopfst „lang-kurz“ sicher.',
    steps: (take) => [
      take('Lang, kurz'), take('Lang-kurz klopfen'),
      { t: 'drill', depth: 2, kind: 'rhythm', title: 'Lang-kurz an anderer Stelle', cfg: { time: [4, 4], tempo: 80, patterns: ['4 4. 8 4', '4. 8 8 8 4', '2 4. 8'] } },
      take('Vertiefung: Rhythmusmix'),
      { t: 'play', depth: 2, title: 'Lang-kurz blasen', body: 'Der lange Ton bleibt bis zum kurzen liegen. Der kurze ist nur ein schneller Zungenstoß.', piece: line('t-u32-lang', 'Lang-kurz blasen', 66, 'c4/4. c4/8 c4/2 | e4/4. d4/8 c4/2 | d4/4. d4/8 e4/4 d4 | c4/1') },
    ],
  },
]

// ------------------------------------------------------------ Blasen und Ausruhen
/** So viele Minuten dürfen die Lippen am Stück arbeiten */
export const BLOW_MAX = 4
/** Ab so vielen Minuten ohne Blasen gelten die Lippen als ausgeruht */
const RESTED = 0.6

/** Arbeiten die Lippen in diesem Schritt? */
export const blows = (s: Step) => s.t === 'tone' || s.t === 'hold' || s.t === 'play' || (s.t === 'breath' && !!s.buzz)
/** Übliche Dauer eines Schritts in Minuten, mit Lesen und einem zweiten Versuch hier und da */
export function minutesOf(s: Step): number {
  switch (s.t) {
    case 'text': return 1.2
    case 'breath': return 0.6 + (s.rounds * (s.inhale + s.out)) / s.tempo
    case 'tone': return 0.6 + (s.times ?? 1) * 0.3
    // Zwischen zwei langen Tönen wird in Ruhe eingeatmet
    case 'hold': return 0.6 + (s.rounds * (s.beats + 8)) / s.tempo
    case 'pause': return s.seconds / 60
    // Mit Bedenkzeit fällt der erste Durchgang mit Hilfe weg
    case 'grips': return 0.3 + ((s.limit || ('read' in s && s.read) ? 0 : 'notes' in s ? s.notes.length : s.valves.length) + s.count) * 0.12
    case 'quiz': return 0.3 * s.qs.length
    case 'check': return 0.5
    case 'drill': return s.kind === 'rhythm' ? 0.4 + 0.8 * s.cfg.patterns.length : s.kind === 'ear' ? 0.3 + 0.2 * (s.cfg.count ?? 8) : 2
    default: return 3
  }
}
export const totalMinutes = (steps: Step[]) => steps.reduce((a, s) => a + minutesOf(s), 0)

/** Zählt mit, wie lange die Lippen seit der letzten Erholung arbeiten */
export function lips(steps: Step[], from = 0): { now: number; most: number } {
  let now = from, idle = 0, most = from
  for (const s of steps) {
    const m = minutesOf(s)
    if (blows(s)) { now += m; idle = 0; most = Math.max(most, now) }
    else if ((idle += m) >= RESTED) now = 0
  }
  return { now, most }
}
/** Pausen einfügen, wo sonst zu lange am Stück geblasen würde. Vor dem ersten Blasen braucht es keine. */
export function withRests(steps: Step[]): Step[] {
  const out: Step[] = []
  for (const s of steps) {
    if (s.t === 'pause' && lips(out).now === 0) continue
    if (blows(s) && lips(out).now > 0 && lips(out).now + minutesOf(s) > BLOW_MAX) out.push(rest(s.depth ?? 1))
    out.push(s)
  }
  return out
}
