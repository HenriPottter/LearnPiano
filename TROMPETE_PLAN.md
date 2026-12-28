# Plan: Trompete in der Musikstunde

## Kontext

Die App „Musikstunde“, bis Version 2.9.1 „Klavierstunde“, bekommt einen Lernbereich für Trompete (B-Trompete, Anfang bei null). Klavier und Trompete sollen in derselben App gelernt werden: Gleiches gemeinsam, fachlich Verschiedenes sauber getrennt. Der Klavierteil funktioniert danach genauso wie vorher, und kein gespeicherter Fortschritt geht verloren.

## Aktueller Stand (28.12.2026)

- **Fertig:** M1 bis M6. Auf dem Standard-Branch veröffentlicht sind Version 2.4.0 (M2) seit dem 27.12.2026, dazu 2.5.0 (M3), 2.6.0, 2.7.0 (M4), 2.8.0 (M5), 2.9.0, 2.9.1 und 3.0.0 (M6) seit dem 28.12.2026.
- **Als Nächstes:** Rückmeldung von iPad und Trompete zu 3.0.0. Version 1 der Trompete ist vollständig, die Stationen 4 bis 6 brauchen einen eigenen Plan.
- **Rückmeldung von der echten Trompete (28.12.2026):** C und G werden richtig erkannt, jeder Ton zählt einmal. Lange Töne waren zu streng bewertet, seit Version 2.6.0 wächst der Maßstab mit dem Können. Damit klappen die langen Töne an der echten Trompete besser. Mit 2.7.0 werden auch D, E und F richtig erkannt, und der Hinweis bei gleichem Griff passt. Mit 2.9.0 passen die Bewertung in Stücken und das Mikrofon nach dem Schließen der App.
- **Arbeitsregeln:** Nach jedem Meilenstein Stand, Probleme und Entscheidungen im Protokoll am Ende festhalten. Auf den Arbeitsbranch darf ohne Rückfrage gepusht werden, auf den Standard-Branch nur mit ausdrücklichem Go.

## 1. Entscheidungen und Annahmen

**Entscheidungen**

| Thema | Entscheidung |
|---|---|
| Lernweg | eigene Kompetenzen mit Kreis, Stufen und Tests, Reihenfolge nach 6 Stationen |
| Kompetenzen | Ton und Ansatz, Griffe und Noten, Zunge und Bindung, Tonleitern, Ausdruck, Repertoire |
| Gemeinsam | Rhythmus und Gehör haben einen Stand für beide Instrumente |
| Version 1 | Stationen 1 bis 3; Tonleitern und Ausdruck blass mit „kommt später“ |
| Einstieg | Umschalter auf „Heute“, je Instrument bleibt eine angefangene Lektion erhalten |
| Statistik | Tagesziel, Serie und Level gemeinsam, Minuten zusätzlich je Instrument |
| Hinweis | Zeile auf „Heute“, wenn ein Instrument mehr als 3 Tage liegen blieb, nur wenn beide begonnen sind |
| Mikrofon | eigene einstimmige Erkennung mit Cent-Anzeige ab Version 1 |
| Lieder | gleiche Noten wie am Klavier, klingend einen Ganzton tiefer, Begleitung passt sich an |
| Lektionen | 15, 30 und 50 Minuten, Blasen im Wechsel mit lippenfreien Übungen und Pausen |
| Sperre | wie am Klavier: erst mit zwei Sternen weiter |
| Notenlesen | eine Frage beim ersten Wechsel zur Trompete |
| Klang | Aufnahmen aus VSCO 2 Community Edition (CC0, 716 KB), abgenommen und eingebaut |
| Name | „Musikstunde“, seit M6 |
| Aussehen | eigene Bildsprache der Trompete, Rohrwindungen statt Saiten |

**Annahmen**
1. Im Notentext steht der notierte Ton. Der klingende entsteht beim Einlesen an einer zentralen Stelle; Klang, Mikrofon und Bewertung arbeiten nur damit.
2. Ein gemeinsames Thema, das an einem Instrument erledigt ist, gilt auch am anderen als erledigt, bleibt aber jederzeit offen.
3. Schrift, gelbe Fläche und weiße Übungsansicht bleiben. Neu sind Kreise, Balken und Zeichen der Trompete, erst als Entwurf. Rhythmus und Gehör zeigen die Bildsprache des gewählten Instruments.
4. „Mikrofon lag falsch“ gibt es auch an der Trompete, dazu einen Pausenhinweis nach mehreren Versuchen.
5. Das Mikrofon beurteilt nur die Tonhöhe. Griffe prüft die App nur beim Antippen der Ventile.
6. Hört das Mikrofon zu, begleitet die App nicht (seit 2.9.1; geplant war: nur mit Kopfhörern).
7. Jede Trompetenübung geht auch ohne Mikrofon, mit Selbsteinschätzung.
8. Klavierdaten bleiben, wo sie sind. Alte Stände und Dateien bleiben ladbar.
9. Stimmung und Empfindlichkeit werden je Instrument gespeichert.
10. Die Kreise der Trompete enden vorerst bei der letzten Stufe mit Inhalten.
11. Neue Melodien nur gemeinfrei oder selbst geschrieben.
12. Keine neue Bibliothek.

**Festlegungen aus der Planung**
- Rhythmus- und Gehörthemen erscheinen an der Trompete nur mit Trompetenfassung: in Version 1 die 6 Themen der Stufen 1 und 2. Für höhere verweist die App aufs Klavier.
- Neuer Speichereintrag `learnpiano-v3`; `learnpiano-v2` bleibt unverändert als Sicherung, `v1` ebenso.
- Als erster Ton zählt c' oder g' (beide Griff 0). Die App sagt, welcher es war.
- „Ode an die Freude“ in Version 1 nur Takte 1 bis 8, danach braucht die Melodie das tiefe g.

## 2. Kombinieren oder trennen

| Bereich | Entscheidung | Umsetzung |
|---|---|---|
| Notentext, Notenbild, Notenzeile | gemeinsam | Violinschlüssel allein geht schon (`src/ui/sheet.ts`) |
| Lieder | gemeinsam | gleicher Text, beim Einlesen einen Ganzton tiefer (`parseScore` in `src/music/score.ts`); die Auswahl für die Trompete steht in `src/content/pieces-trumpet.ts` |
| Ablauf beim Üben, Sterne, Sperre | gemeinsam | `Player` hat dafür die Einstellung `solo`: ein Ton zur Zeit, schiefe Töne verziehen, Obertöne nicht |
| Mikrofonzugriff, iOS-Umwege | gemeinsam | `mic.ts` wählt nur die passende Erkennung |
| Tonerkennung | getrennt | `src/audio/mono.ts`; die Klaviererkennung in `detector.ts` ist unverändert |
| Stimmung, Empfindlichkeit | getrennt | je Instrument gespeichert |
| Klang | getrennt | eigene Aufnahmen, gleiche Abspieltechnik |
| Klaviatur und Ventile | getrennt | Ventilanzeige in `src/ui/valves.tsx` |
| Rhythmus, Gehör | gemeinsam | Tests gleich, nur Spielübungen und Lösungsbild wechseln |
| Übrige Kompetenzen | getrennt | 10 am Klavier, 6 an der Trompete |
| Kreise, Stufen, Tests | gemeinsam | gleiche Regeln und Punkte (`src/state/skills.ts`) |
| Lektionsplaner | gemeinsam | zusätzliche Regel für Blasen und Pausen |
| Tagesziel, Serie, Level, Punkte | gemeinsam | Minuten zusätzlich je Instrument |
| Schwerpunkt, angefangene Lektion, Stückstände, Notenstatistik | getrennt | eigener Bereich im Spielstand |
| Abzeichen, Balken, Zeichen | getrennt | Rohrwindungen statt Saiten |

## 3. Navigation und neue Screens

Sechs Wörter der Navigation und die Adresse bleiben. Wechsel nur über `go()`. Alle Ansichten richten sich nach dem gewählten Instrument.

| Ansicht | Änderung | Stand |
|---|---|---|
| Heute | Umschalter, Plan des gewählten Instruments, Hinweiszeile ab dem 4. Tag | Umschalter, Probelektion und Plan fertig, Hinweis M6 |
| Kompetenzen | Trompete: 8 Kreise, Tonleitern und Ausdruck blass mit „kommt später“ | fertig |
| Repertoire | Trompete: nur spielbare Stücke, mit oder ohne Begleitung | fertig, neun Stücke |
| Training | Trompete: Griff-Trainer, lange Töne, Stimmanzeige, Grifftabelle, Metronom | fertig |
| Fortschritt | gemeinsame Zahlen, Minuten aufgeteilt | gemeinsame Zahlen fertig, Aufteilung M6 |
| Einstellungen | Stimmung und Empfindlichkeit je Instrument | fertig |

**Neue Bausteine**
- Fertig: Frage zum Notenlesen beim ersten Wechsel, Ventilanzeige (ansehen und antippen), Griff-Trainer nach Ventilen, Namen und Noten, auch mit Bedenkzeit und zugleich Lippenpause (`src/ui/drills/grips.tsx`, Auswahl der Fragen in `src/practice/grips.ts`), Stimmanzeige in Cent (`src/ui/drills/tone.tsx`), Grifftabelle (`src/ui/grifftabelle.tsx`), Pausenschritt.

**Rückmeldung bei falschem Ton** (fertig)
- gleicher Griff: „Dieser Ton hat denselben Griff. Achte auf Luft und Ansatz.“
- anderer Griff: richtigen Griff zeigen, nie behaupten, welcher gedrückt war

## 4. Datenmodell und Migration

Alle bisherigen Felder behalten Namen und Bedeutung. `skills` und `topics` bekommen zusätzliche Einträge mit `t-` am Anfang.

```ts
version: 3
instrument: 'piano' | 'trumpet'
trumpet: {
  begun: string            // Tag der ersten Übung
  reads: boolean | null    // Antwort zum Notenlesen
  trial                    // Schritt der angefangenen Probelektion
  running, focus           // angefangene Lektion und Schwerpunkt
  pieces                   // Stückstände, getrennt vom Klavier
  noteStats                // wie sicher jeder Griff sitzt, je notiertem Ton
  activity                 // Sekunden je Tag, nur Trompete
  a4, gate                 // Stimmung, Empfindlichkeit
}
```

`pieces` kam mit 2.8.0 dazu. Stände aus 2.4.0 bis 2.7.0 bekommen beim Laden eine leere Liste.

`activity` bleibt die gemeinsame Zeit, die Klavierzeit ist die Differenz.

Umgesetzt in 2.4.0:

1. `v1` → `v2` wie bisher, `v2` → `v3` ergänzt nur leere Trompetenfelder.
2. Alte `.json`-Dateien laufen durch dieselbe Umrechnung.
3. Eine ältere App-Version lehnt eine neue Datei ab, statt Trompetendaten still zu verwerfen.
4. Lässt sich der neueste Stand nicht lesen, hebt `read()` (`src/state/store.ts`) seinen Text unter `learnpiano-unlesbar` auf, bevor der nächstältere übernommen wird.

**Tonhöhen**
- `src/music/trumpet.ts` enthält als einzige Datei den Versatz und die Grifftabelle.
- `parseScore` setzt daraus den klingenden Ton, auch für die Begleitung. Der Zwischenspeicher von `scoreOf` gilt je Instrument.
- `sheet.ts` zeichnet nur nach dem notierten Ton.

**Grifftabelle, notierte Töne (0 = kein Ventil)**

F#3 123, G3 13, G#3 23, A3 12, A#3 1, B3 2, C4 0, C#4 123, D4 13, D#4 23, E4 12, F4 1, F#4 2, G4 0, G#4 23, A4 12, A#4 1, B4 2, C5 0, C#5 12, D5 1, D#5 2, E5 0, F5 1, F#5 2, G5 0, G#5 23, A5 12, A#5 1, B5 2, C6 0

## 5. Lektionsübersicht

**Version 1: 15 Trompetenthemen**

| Nr. | Thema | Kompetenz, Stufe | Lernziel | Übungstyp | Neue Töne |
|---|---|---|---|---|---|
| | **Station 1** | | | | |
| 1 | Haltung und Atmung | Ton 1 | locker stehen, tief atmen | Text, Atmen im Takt, Selbstcheck | – |
| 2 | Die Lippen summen | Ton 1 | gleichmäßig summen, auch im Mundstück | Anleitung, Selbsteinschätzung | – |
| 3 | Der erste Ton | Ton 1 | ein Ton spricht an | Mikrofon, Stimmanzeige | c' oder g' |
| 4 | Einen Ton halten | Ton 2 | 4, dann 8 Schläge ruhig | lange Töne in Cent | – |
| | **Station 2** | | | | |
| 5 | Die drei Ventile | Griffe 1 | Finger und Nummern kennen | Ventile antippen | – |
| 6 | C, D und E | Griffe 1 | drei Töne greifen und spielen | Griff-Trainer, Spielen | c', d', e' |
| 7 | F und G | Griffe 1 | fünf Töne greifen und spielen | Griff-Trainer, Spielen | f', g' |
| 8 | Fünf Töne lesen | Griffe 2 | Note sehen, Griff wissen | Griff-Trainer auf Zeit | – |
| 9 | Gleicher Griff, anderer Ton | Ton 2 | zwischen c' und g' wechseln | Mikrofon | – |
| | **Station 3** | | | | |
| 10 | Der Zungenstoß | Zunge 1 | Töne klar beginnen | Spielen auf einem Ton | – |
| 11 | Ganze, halbe, Viertel | Zunge 1 | Tonlängen aushalten | Klopfen, dann Spielen | – |
| 12 | Achtel und gleiche Töne | Zunge 2 | Wiederholungen sauber trennen | Klopfen, Spielen im Tempo | – |
| 13 | Fünf Töne auf und ab | Griffe 2 | Griff und Zunge zusammen | Spielen im Tempo | – |
| 14 | Melodien mit drei bis fünf Tönen | Repertoire 1 | erste ganze Melodien | Spielen mit Sperre | – |
| 15 | Mit dem Klavier zusammen | Repertoire 2 | im Takt der Begleitung bleiben | Spielen mit Begleitung | – |

- **6 gemeinsame Themen:** `u1-3`, `u1-4`, `u3-1`, `u3-2` (Rhythmus), `gehoer-1`, `u3-4` (Gehör). Ihr Kern kommt ohne Blasen aus, seit M5 endet der Standard-Umfang mit einer Übung zum Blasen.
- **Lieder:** Hänschen klein, Winter ade, Jingle Bells, When the Saints, Ode an die Freude (Takte 1 bis 8), alle zwischen c' und g'. Für Thema 14 gibt es drei selbst geschriebene Melodien mit drei Tönen: Drei Stufen, Schnee im Hof, Abends am Fluss.
- **Notenlesen überspringen:** Lesehilfen entfallen, Griffe bleiben.
- **Lippen:** Nach wenigen Minuten Blasen folgt immer etwas ohne Blasen.
- **Schon vorhanden:** Die Probelektion `t-probe` schneidet die Themen 1, 3, 5 und 6 kurz an. Keines der 15 Themen gilt dadurch als erledigt.

**Später, je Station ein eigener Meilenstein**

| Station | Inhalt | Neue Töne |
|---|---|---|
| 4 | Tonraum bis c'', erste Tonleitern, Bindungen | a', b', h', c'', dazu fis' |
| 5 | tiefe Töne, Vorzeichen, Dynamik, längere Stücke | fis bis h, cis', es', as' |
| 6 | Lieder und Stücke mit Begleitung | – |

## 6. Meilensteine

Jeder endet mit lauffähiger App, `npm run check` und allen Browsertests, danach Eintrag im Protokoll.

### M1: Klavierteil absichern (fertig)
- **Inhalt:** Tests und Browsertests als Ausgangswert laufen lassen. Heutiges Verhalten festschreiben: Töne aller 45 Stücke, Lektionspläne für feste Spielstände, Bewertung, Umrechnung alter Stände. Messwerte der Klaviererkennung und Bilder der Klavieransichten sichern.
- **Dateien:** neu `tests/klavier.test.ts`, `tests/fixtures/` (Stände in `v1` und `v2`). Kein App-Code.
- **Abnahme:** Alles grün. Absichtlich eingebaute Fehler lassen die neuen Tests fehlschlagen.
- **Version:** bleibt.

### M2: Erste Trompetenlektion (fertig)
- **Vorab zur Abnahme:** Entwurf der Ventilanzeige; Quelle, Lizenz und Größe der Aufnahmen.
- **Inhalt:** Umschalter, neuer Spielstand, Transposition, Grifftabelle, Trompetenerkennung, Trompetenklang. Probelektion: kurz Haltung, Ventile antippen, erster Ton mit Stimmanzeige, kleine Melodie aus c', d', e'.
- **Neue Dateien:** `src/music/trumpet.ts`, `src/audio/mono.ts`, `src/ui/valves.tsx`, `src/content/trumpet.ts`
- **Geänderte Dateien:** `score.ts`, `sheet.ts`, `player.ts`, `mic.ts`, `engine.ts`, `practice.tsx`, `steps.tsx`, `home.tsx`, `setup.tsx`, `model.ts`, `migrate.ts`, `store.ts`, `content/index.ts`, `e2e/helpers.mjs`
- **Tests:** Transposition (notiert c' klingt b, Begleitung gleich versetzt, Klavier unverändert); Grifftabelle mit allen 31 Tönen; Migration (`v1`, `v2`, `v3`, beschädigter Stand, alte Datei); Erkennung (gehalten, wiederholt, gebunden, verstimmt, falsch, mit Metronom).
- **Abnahme:** Lektion mit und ohne Mikrofon vollständig spielbar. In der Simulation bis 45 Cent Abweichung keine falschen Töne, Wiederholungen mit 40 ms Lücke erkannt. Tests aus M1 unverändert grün.
- **Version:** 2.4.0

### M3: Kompetenzen, Planer und Station 1 (fertig)
- **Vorab zur Abnahme:** Entwürfe für sechs Abzeichen und die Rohrwindungen, hell und dunkel.
- **Inhalt:** acht Kreise, Stufentests, Themen 1 bis 4, Planer mit Blaspausen, je Instrument eine angefangene Lektion, eigener Schwerpunkt. Tagesaufgaben, die an der Trompete erreichbar sind.
- **Dateien:** `content/skills.ts`, `content/tasks.ts`, `content/trumpet.ts`, `state/skills.ts`, `state/session.ts`, `state/game.ts`, `ui/skills.tsx`, `ui/session.tsx`, `ui/finale.tsx`, `ui/badge.tsx`, `ui/trumpet.tsx`, `state/model.ts`, neu `ui/rohr.ts`, `ui/blech.ts`, `ui/rohrflug.ts`, `ui/drills/breath.tsx`, `practice/tones.ts`
- **Tests:** Pläne aller drei Längen halten Zeit und Pausen ein; Trompetenlektionen enthalten nie Klavierübungen; Instrumentwechsel erhält beide angefangenen Lektionen.
- **Abnahme:** Express, Standard und In-Depth laufen von Anfang bis Ende, mit Kreisen und Test.
- **Version:** 2.5.0

### M4: Griffe und Noten, Station 2 (fertig)
- **Inhalt:** Themen 5 bis 9, Griff-Trainer, Grifftabelle, Trainingsseite, Weg ohne Notenlesen.
- **Achtung:** Thema 9 gehört zu „Ton und Ansatz“, Stufe 2. Wer diese Stufe schon nach M3 bestanden hat, muss es trotzdem angeboten bekommen. Gelöst mit `late` in `content/trumpet.ts`.
- **Dateien:** `ui/drills/grips.tsx`, `ui/drills/tone.tsx`, `ui/drills/notes.tsx`, `content/trumpet.ts`, `content/skills.ts`, `content/tasks.ts`, `content/training.ts`, `state/session.ts`, `state/skills.ts`, `ui/training.tsx`, `ui/steps.tsx`, neu `practice/grips.ts`, `ui/grifftabelle.tsx`
- **Tests:** Griff-Trainer wertet jeden Griff richtig; bei gleichem Griff kommt der Hinweis auf Luft und Ansatz.
- **Abnahme:** Station 2 geht auch ohne Mikrofon; kein Text behauptet, den Griff gehört zu haben.
- **Version:** 2.7.0

### M5: Rhythmus, Melodien und Lieder, Station 3 (fertig)
- **Achtung:** Thema 13 gehört zu „Griffe und Noten“, Stufe 2, und braucht wie Thema 9 die Kennzeichnung `late`.
- **Inhalt:** Themen 10 bis 15, Spielschritte für die 6 gemeinsamen Themen (seit M3 dabei, aber ohne Blasen), Trompetenrepertoire, Klavierbegleitung mit Kopfhörer-Hinweis.
- **Dateien:** neu `content/pieces-trumpet.ts`; `content/trumpet.ts`, `content/skills.ts`, `content/tasks.ts`, `content/index.ts`, `practice/hands.ts`, `practice/player.ts`, `state/model.ts`, `state/session.ts`, `state/game.ts`, `ui/practice.tsx`, `ui/pages.tsx`, `ui/session.tsx`, `ui/steps.tsx`, `ui/skills.tsx`, `app.tsx`
- **Tests:** Kein Stück verlässt den gelernten Tonraum; gemeinsame Themen zählen an beiden Instrumenten; mit Mikrofon und ohne Kopfhörer bleibt die Begleitung still.
- **Abnahme:** Station 1 bis 3 lassen sich mit allen Tests abschließen.
- **Version:** 2.8.0

### M6: Zusammenführen
- **Inhalt:** Minuten je Instrument, Hinweis ab dem 4. Tag, Name „Musikstunde“, Texte zu Level und Erfolgen, die nur vom Klavier sprechen.
- **Dateien:** `ui/progress.tsx`, `ui/home.tsx`, `ui/settings.tsx`, `state/timer.ts`, `state/game.ts`, `index.html`, `public/manifest.webmanifest`, `README.md`
- **Tests:** Zeitaufteilung; Hinweis an Tag 3, 4 und nach dem Üben; Sichern und Laden mit beiden Instrumenten.
- **Abnahme:** Alle Ansichten passen in den vier festgelegten Größen, hell und dunkel.
- **Version:** 3.0.0

**Veröffentlichung:** M2 ist mit Version 2.4.0 veröffentlicht, M3 mit Version 2.5.0 und dem Nachtrag 2.6.0, M4 mit Version 2.7.0, M5 mit Version 2.8.0 und den Nachträgen 2.9.0 und 2.9.1, M6 mit Version 3.0.0. Jede weitere nur mit eigenem, ausdrücklichem Go.

## 7. Risiken und was nicht gebaut wird

| Risiko | Umgang |
|---|---|
| Erkennung nur mit Aufnahmen und künstlichen Tönen gemessen | Rückmeldung von der echten Trompete abwarten, dann bei Bedarf nachstellen und neu messen |
| Anfängertöne sind luftig und verstimmt | großzügig werten, „Mikrofon lag falsch“, Selbsteinschätzung |
| Laute Trompete übersteuert das Mikrofon | beim Einrichten prüfen, mehr Abstand empfehlen |
| Begleitung stört die Erkennung | Klavier oder Mikrofon, nie zugleich |
| Sperre verleitet zu langem Blasen | Pausenhinweis nach mehreren Versuchen |
| Alter Name bleibt unter dem Symbol auf dem iPad | Symbol nicht ohne vorherige Sicherung löschen |
| Umbau verändert das Klavier | Tests aus M1 nach jedem Meilenstein |

**Bewusst nicht gebaut:** weitere Instrumente oder eine allgemeine Instrumenten-Schnittstelle; Erkennung von Griffen, Ansatz oder Atmung über das Mikrofon; Akkorde, Bassschlüssel oder zwei Hände für die Trompete; Stationen 4 bis 6 in Version 1; neue Bibliotheken, Konten oder Online-Speicher; Änderungen an der Klaviererkennung und am Aussehen des Klavierteils.

**CLAUDE.md:** Nach M3 und M6 passen einige Regeln nicht mehr (Saiten, Name). Dann konkrete Änderungen vorschlagen, erst nach Okay einbauen.

## Prüfung

- Nach jeder Änderung `npm run check`, einzelne Tests mit `npx vitest run tests/<datei>`.
- Am Ende jedes Meilensteins `npm run build`, dann `npm run e2e -- --kurz` im Hintergrund.
- Klaviererkennung vor und nach Änderungen an `mic.ts` und `player.ts` messen und vergleichen.
- Ansichten bei 1180×820, 820×1180, 390×844 und 800×480 ansehen, hell und dunkel.
- Echtes iPad und echte Trompete sind hier nicht testbar. Das steht in jedem Bericht.

## Protokoll

| Meilenstein | Stand | Probleme | Entscheidungen |
|---|---|---|---|
| M1 | fertig, 27.12.2026, kein App-Code geändert | siehe unten | siehe unten |
| M2 | fertig und veröffentlicht, 27.12.2026, Version 2.4.0 | siehe unten | siehe unten |
| M3 | fertig, 27.12.2026, veröffentlicht 28.12.2026, Version 2.5.0 | siehe unten | siehe unten |
| M4 | fertig und veröffentlicht, 28.12.2026, Version 2.7.0 | siehe unten | siehe unten |
| M5 | fertig und veröffentlicht, 28.12.2026, Version 2.8.0 | siehe unten | siehe unten |
| M6 | fertig und veröffentlicht, 28.12.2026, Version 3.0.0 | siehe unten | siehe unten |

### M1: Klavierteil absichern

**Stand**
- Ausgangswert vor der ersten Änderung: 228 Rechentests, Typprüfung, Bau und 51 Browsertests bestanden.
- `tests/klavier.test.ts` hält in 11 Tests fest: Töne aller 45 Stücke, Schritte aller 81 Themen, Übungen und Tests aller Stufen, Lektionspläne, Umrechnung aus `v1` und `v2`, Gutschrift, Kreise, Bewertung beim Üben und im Tempo, Tonerkennung.
- `tests/fixtures/` enthält zwei feste Beispielstände (`stand-v1.json`, `stand-v2.json`) und die Vergleichsdateien `klavier-*.txt`.
- `e2e/bilder.mjs` nimmt 168 Bilder auf (21 Ansichten, 4 Größen, hell und dunkel) und vergleicht sie mit einem früheren Lauf.
- Gegenprobe in einer Kopie: 9 eingebaute Fehler fallen alle auf, ohne Fehler bleibt alles grün. Auch der Bildvergleich meldet eingebaute Abweichungen.

**Probleme**
- Der erste Testspieler setzte bei Stücken mit Auftakt falsch ein. Korrigiert, sauberes Spiel ergibt überall 3 Sterne.
- Eine geänderte Obergrenze der Kreise fiel zuerst nicht auf. Dafür gibt es jetzt einen eigenen Test.
- Die Tonerkennung ist hier nur mit künstlichen Klaviertönen festgehalten. Echte Aufnahmen prüfen die Browsertests mit „Mikrofon“ im Namen.

**Entscheidungen**
- Die Vergleichsdateien nur mit `-u` erneuern, wenn sich am Klavier absichtlich etwas ändert.
- Bilder liegen nicht im Projekt. Der alte Stand lässt sich aus dem Commit von M1 jederzeit neu aufnehmen.
- `e2e/bilder.mjs` stand nicht im Plan. Es kam dazu, weil sich die Bilder sonst nur von Hand vergleichen ließen.

### M2: Erste Trompetenlektion

**Stand**
- Umschalter auf „Heute“, Frage zum Notenlesen, Probelektion in sechs Schritten: Haltung, drei Griffe, erster Ton, Noten von C, D und E, drei Töne, kleine selbst geschriebene Melodie. Wer Noten liest, bekommt fünf Schritte.
- Spielstand Version 3 im Eintrag `learnpiano-v3`. `learnpiano-v2` und `learnpiano-v1` bleiben unverändert liegen. Ein unlesbarer Stand wird unter `learnpiano-unlesbar` aufgehoben.
- Eigene Erkennung in `src/audio/mono.ts`, die Klaviererkennung ist unverändert.
- Klavier geprüft: Die Vergleichsdateien aus M1 sind unverändert grün. Von 168 Bildern unterscheiden sich nur „Heute“ (Umschalter) und die Einstellungen (Quellen, Versionsnummer).
- Neu: `tests/trumpet.test.ts` mit 22 Tests und `e2e/trumpet.mjs` mit 8 Browsertests, drei davon mit Aufnahmen einer Trompete am nachgebildeten Mikrofon. Alle 261 Rechentests und 59 Browsertests bestehen.

**Messwerte der Erkennung, nur simuliert**
- Aufnahmen und künstliche Töne, je Fall 12 bis 48 Töne: alle erkannt, keiner doppelt, keiner falsch. Geprüft mit gestoßen, gebunden, ganzem Umfang, leise, Nachhall, bis 45 Cent verstimmt, Vibrato, 4 Sekunden gehalten, Wiederholungen mit 100 bis 30 ms Lücke, luftigen Anfängertönen und Metronom.
- Grenze: Achtel bei Tempo 120 und zugleich 35 Cent zu tief. Von 36 gestoßenen Tönen fehlen 6, dazu kommen 5 falsche und 1 doppelter. Für Station 1 bis 3 ist das schneller als nötig.
- Echte Trompete, echtes iPad und AirPods sind ungetestet.

**Probleme**
- Trompetentöne beginnen oft daneben. In den zehn Aufnahmen liegen 50 Millisekunden nach dem Ansetzen noch fünf Töne mehr als 20 Cent zu tief. Die meisten stehen nach etwa 0,1 Sekunden, einzelne erst nach 0,3. Schiefe Töne müssen deshalb länger stehen, bevor sie zählen.
- Der Hinweis nach einem falschen Ton machte die Leiste höher. Dadurch zeichnete sich das Notenbild neu, und die Übung begann von vorn. Der Hinweis liegt jetzt über dem Rand der Noten, ein Browsertest prüft das. Beim Drehen des Tablets beginnt eine Übung weiterhin von vorn, am Klavier war das schon immer so.
- Der Umschalter kostete auf „Heute“ zuerst 60 Pixel Höhe und schob die Tagesaufgaben aus dem Bild. Er steht jetzt in der Zeile über dem Titel.

**Entscheidungen**
- Ventilanzeige und Aufnahmen (VSCO 2 CE, CC0, 716 KB) sind am 27.12.2026 abgenommen. Die Skripte für die Zeichnung liegen nicht im Projekt, eine Kopie liegt bei der Entwurfsseite.
- Am Mikrofon zeigt die Trompete nur den richtigen Griff in Blau. Grün und Rot gibt es nur nach dem Antippen, weil die App Griffe nicht hört.
- Ein Ton gilt bis 70 Cent Abweichung als der verlangte. Quinte und Oktave gelten an der Trompete als falsch, am Klavier bleiben sie als mögliche Obertöne verziehen.
- Beim Üben erklärt die App einen falschen Ton in einem Satz. Beim Vorspielen im Tempo nicht, das liest dann niemand.
- Bereiche ohne Trompeteninhalte zeigen eine Seite, die das sagt und zum Klavier zurückführt.
- `focus`, `pieces` und `noteStats` für die Trompete kommen erst mit dem Meilenstein, der sie braucht.
- Die Probelektion zählt für die Tagesaufgabe „Schließe eine Lektion ab“, steht aber nicht unter den Klavierlektionen. Tagesaufgaben wie „Lies 25 Noten richtig“ gehen bis M3 nur am Klavier.

### M3: Kompetenzen, Planer und Station 1

**Stand**
- Acht Kreise an der Trompete. Inhalte haben „Ton und Ansatz“, „Rhythmus“ und „Gehör“, je zwei Stufen mit Übungen und Test. Die übrigen fünf stehen blass da.
- Themen 1 bis 4 mit 24 Schritten und Lippenpausen, dazu die 6 gemeinsamen Themen in einer Fassung ohne Klaviatur. Neue Übungen: Atmen und Summen im Takt, mehrmals ansetzen, lange Töne, Pause. Alle gehen mit und ohne Mikrofon.
- Eigener Planer für die Trompete: ergibt immer genau 15, 30 oder 50 Minuten, höchstens 4 Minuten Blasen am Stück, dann Rhythmus, Gehör oder eine Pause.
- Je Instrument eine angefangene Lektion, ein Schwerpunkt und eine eigene Zählung der Express-Lektionen. An der Trompete gibt es nur Tagesaufgaben, die dort zu schaffen sind.
- Abzeichen und Rohrwindungen nach dem Entwurf, abgenommen am 27.12.2026. Üben verlängert das Rohr, der volle Kreis zeigt blaue Luft und einen offenen Schalltrichter.
- Klavier geprüft: Die Vergleichsdateien aus M1 sind unverändert grün. Von 168 Bildern unterscheiden sich 16 vom Stand 2.4.0: die Versionsnummer in den Einstellungen und Kantenglättung an wenigen Stellen, mit bloßem Auge nicht zu sehen.
- Tests: 295 Rechentests (neu: `tests/trumpet-lessons.test.ts`) und 70 Browsertests, davon 11 neue für die Trompete. Im Gesamtlauf schlug nur „Schleife, Hände und Bildschirmtasten“ fehl, der als wackelig bekannt ist. Allein wiederholt bestand er.
- Gegenprobe mit 10 eingebauten Fehlern: alle fallen auf.

**Probleme**
- Bis M4 gibt es wenig Stoff. Sind die Themen von Station 1 durch, wechseln die Lektionen nur noch zwischen langen Tönen, Rhythmus und Gehör. In der Simulation mit 80 Punkten je Übung und bestandenen Tests sind alle Themen nach 14 Express-, 8 Standard- oder 6 In-Depth-Lektionen durch, alle Stufen nach 26, 11 oder 8.
- Bis die Tonhöhe sicher ist, vergehen etwa 0,15 Sekunden. So viel fehlt jedem gemessenen Ton am Anfang. Abgebrochene Töne unter etwa 0,3 Sekunden zählen deshalb nicht als Versuch. Gemessen mit Aufnahmen am nachgebildeten Mikrofon.
- Ob ein Ton als ruhig gilt (Schwankung bis 12 Cent), ist geschätzt. An der echten Trompete war das zu streng, siehe Version 2.6.0.
- „Ton und Ansatz“ schob auf schmalen Handys die Prozentzahl aus dem Bild. Die Zeile darf an der Trompete jetzt umbrechen.
- Der erste Bildvergleich lief gegen zu alte Bilder und meldete „Heute“ am Klavier als verändert. Verglichen wird jetzt immer mit einer frischen Aufnahme aus dem Commit.

**Entscheidungen**
- Die 6 gemeinsamen Themen kamen von M5 nach M3, denn ohne sie gäbe es zwischen dem Blasen nichts zu üben. Die Spielschritte folgen in M5.
- Ein gemeinsames Thema, das an einem Instrument erledigt ist, gilt am anderen auch. Rhythmus und Gehör enden an der Trompete vorerst nach Stufe 2, die Seite verweist dann aufs Klavier.
- Der Planer der Trompete ist eine eigene Funktion neben dem des Klaviers. Beide teilen sich Übungen, Wiederholungen und Abschluss, aber nicht die Reihenfolge, weil am Klavier niemand die Lippen schonen muss.
- Atmen, Summen und Haltung schätzt man selbst ein, die App kann sie nicht hören. Im Test zählen nur Ansetzen und Halten.
- Das Aussehen der Trompete hängt an einer einzigen Klasse und steht in einem Block von `src/styles.css`. So kann es das Klavier nicht verändern.
- Eine in 2.4.0 angefangene Probelektion geht beim selben Schritt weiter.
- Auf „Fortschritt“ sprechen Level und Erfolge noch vom Klavier. Das bleibt wie geplant bis M6.

### Nachtrag zu M3: Maßstab nach Können, Version 2.6.0 (28.12.2026)

- Anlass: An der echten Trompete waren lange Töne zu streng bewertet.
- `measureOf` in `src/practice/tones.ts` legt nach Stufe und Kreis in „Ton und Ansatz“ fest, welche Schwankung als ruhig gilt (35 Cent am Anfang, 26 nach Stufe 1, 19 nach Stufe 2, 12 wie bisher nach Stufe 4, zuletzt 10), welcher Anteil der Länge genügt (85 bis 95 %) und wie breit der grüne Bereich der Stimmanzeige ist (40 bis 15 Cent). Dazwischen steigt er gleichmäßig.
- Solange es nur zwei Stufen gibt, bleibt der Maßstab immer milder als in 2.5.0.
- Die Werte sind geschätzt, die Rückmeldung von der echten Trompete ist besser als vorher. Das Ergebnis nennt deshalb die gemessene Schwankung, damit sie sich an echten Tönen nachstellen lassen.
- Welcher Ton erkannt wird und wie Melodien bewertet werden, hat sich nicht geändert.
- M4 und M5 rücken dadurch auf 2.7.0 und 2.8.0.

### M4: Griffe und Noten, Station 2

**Stand**
- Themen 5 bis 9 mit 43 Schritten. „Griffe und Noten“ hat zwei Stufen mit Übungen und Test, „Ton und Ansatz“ bekommt in Stufe 2 „Gleicher Griff, anderer Ton“ dazu. Blass sind noch vier Kompetenzen.
- Der Griff-Trainer fragt nach Fingern und Nummern, nach Tonnamen oder nach Noten, in Ruhe, mit Bedenkzeit oder 60 Sekunden lang. Neue und unsichere Griffe zeigt er zuerst mit Hilfe und bringt sie öfter.
- Trainingsseite der Trompete: Griff-Trainer, Griffe auf Zeit, lange Töne, Stimmanzeige, Grifftabelle für alle 31 Töne, Metronom. Freies Üben füllt die Kreise wie am Klavier.
- Kommt ein falscher Ton, unterscheidet die App: gleicher Griff heißt lockerer oder fester blasen, anderer Griff heißt, sie nennt den richtigen. Welche Ventile gedrückt waren, behauptet sie nirgends.
- Wer Noten liest, bekommt die Lesehilfen nicht. Eine schon angefangene Lektion behält ihre Schritte.
- Klavier geprüft: Die Vergleichsdateien aus M1 sind unverändert grün. Von 168 Bildern unterscheiden sich 10 vom Stand 2.6.0: die Versionsnummer in den Einstellungen und Kantenglättung in einer Textzeile auf „Training“ am Handy. Dazu fünf Klavierübungen mit festem Zufall in beiden Ständen verglichen: Alles liegt an derselben Stelle.
- Tests: 309 Rechentests (neu: `tests/grips.test.ts`) und 79 Browsertests, davon 9 neue für die Trompete. Alle bestehen, auch die 18 mit nachgebildetem Mikrofon.
- Echte Trompete, echtes iPad und AirPods sind mit dieser Version ungetestet.
- Gegenprobe mit 5 eingebauten Fehlern: alle fallen auf.

**Probleme**
- Themen bestandener Stufen gelten als erledigt. „Gleicher Griff, anderer Ton“ wäre deshalb für alle verschwunden, die „Ton und Ansatz“ Stufe 2 schon hatten. Es trägt jetzt die Kennzeichnung `late` und gilt nur als erledigt, wenn es dran war.
- Wählte der Planer nur Übungen mit Blasen, kam der Griff-Trainer in Stufe 2 nie dran. Jetzt sorgt er nur dafür, dass etwas zum Blasen dabei ist, und mischt den Rest.
- Ein ausgelernter Schwerpunkt hielt neue Themen anderer Kompetenzen auf. Behoben.
- Eine Regel für den Griff-Trainer am Handy hätte beinahe auch die Notenübung am Klavier verändert, und der Bildvergleich zeigt diese Übung nicht. Der Griff-Trainer hat jetzt eine eigene Klasse.
- Mit Bedenkzeit lief die Uhr schon, während man den Text las. Davor steht jetzt „Los“.
- Gehen die Themen einer Kompetenz aus, wiederholt sich der Stoff weiterhin. In der Simulation mit 80 Punkten je Übung und bestandenen Tests sind alle 15 Themen nach 17 Express-, 10 Standard- oder 7 In-Depth-Lektionen durch.

**Entscheidungen**
- Kein Entwurf vorab: Alle Ansichten bestehen aus schon abgenommenen Bausteinen (Trompete, kleine Ventile, Rohre, Notenkarte des Klaviers).
- Im Test ist beim Vorspielen keine Trompete zu sehen. Ein ruhendes Bild sähe aus, als wäre der Griff „ohne Ventil“.
- Die Tonnamen unter den Noten verschwinden, sobald „Griffe und Noten“ Stufe 2 geschafft ist oder jemand angegeben hat, Noten zu lesen.
- Griffe haben eine eigene Statistik (`trumpet.noteStats`). Die Notenstatistik des Klaviers bleibt davon unberührt.
- Rhythmus und Gehör kommen an der Trompete nur in den Lektionen und Themen vor, nicht auf der Trainingsseite. So stand es im Plan.

### M5: Rhythmus, Melodien und Lieder, Station 3

**Stand**
- Themen 10 bis 15 mit 47 Schritten. „Zunge und Bindung“ und „Repertoire“ haben je zwei Stufen mit Übungen oder Stücken und Test, „Griffe und Noten“ bekommt in Stufe 2 „Fünf Töne auf und ab“ dazu. Blass sind nur noch Tonleitern und Ausdruck.
- Repertoire mit neun Stücken zwischen C und G: sechs Lieder mit denselben Noten wie am Klavier und drei selbst geschriebene. Sterne, Wiederholung und Schwierigkeit zählen getrennt vom Klavier.
- Die App spielt die Klavierbegleitung. Mit „Klavier“ über den Noten schaltet man sie an und aus. Hört das Mikrofon zu, geht das nur mit Kopfhörern, der Schalter erklärt es. „Anhören“ klingt immer zusammen, wenn das Klavier an ist.
- Der Planer legt Stücke in die Lektionen, sobald es die ersten Melodien gab: höchstens 4 Minuten, nur mit ausgeruhten Lippen.
- Klavier geprüft: Die Vergleichsdateien aus M1 sind unverändert grün. Von 168 Bildern unterscheiden sich 8 vom Stand 2.7.0, alle in den Einstellungen wegen der Versionsnummer.
- Tests: 325 Rechentests und 82 Browsertests, davon 16 und 3 neue für die Trompete. Alle bestehen, auch die 19 mit nachgebildetem Mikrofon.
- Echte Trompete, echtes iPad und AirPods sind mit dieser Version ungetestet. Dass das Klavier die Erkennung mit Kopfhörern nicht stört, ist nur angenommen: Am nachgebildeten Mikrofon kommt es gar nicht an.
- Gegenprobe mit 8 eingebauten Fehlern: Sieben fallen auf, einer davon erst mit einem zusätzlichen Test. Der achte bleibt ohne Wirkung: Die Regel, dass ein Stück ausgeruhte Lippen braucht, ist doppelt abgesichert.

**Probleme**
- Über den Trompetennoten standen zuerst die Fingersätze des Klaviers. Eine 1 oder 3 sah dort aus wie ein Ventil. An der Trompete erscheinen sie jetzt nie.
- Zuerst fielen Stücke aus der Lektion, solange „Repertoire“ Stufe 2 noch gesperrt war. Kamen sie dann in jede Express-Lektion, blieb für „Zunge und Bindung“ keine Zeit, und die Stufe ging nie auf. In Express wechseln sich beide jetzt ab, bis sie offen ist.
- Bei 800×480 war der Griff-Trainer mit der Note C seit 2.7.0 um 2 Pixel zu hoch. Behoben.
- In der Simulation mit 80 Punkten je Übung und bestandenen Tests sind alle 21 Themen nach 33 Express-, 19 Standard- oder 11 In-Depth-Lektionen durch, alle Stufen nach 37, 24 oder 14. Danach wiederholt sich der Stoff.

**Entscheidungen**
- Kein Entwurf vorab: Alle Ansichten bestehen aus schon abgenommenen Bausteinen. Die Abzeichen für Zunge und Repertoire sind seit M3 abgenommen.
- „Zunge und Bindung“ und „Repertoire“ öffnen sich mit „Griffe und Noten“ Stufe 1, das Zusammenspiel mit dem Klavier mit „Zunge und Bindung“ Stufe 2.
- In den gemeinsamen Themen steht das Blasen am Ende des Standard-Umfangs. Dient ein Thema in der Lektion als Lippenpause, kommt nur der Kern dran, der Rest folgt in einer späteren Lektion.
- Im Test begleitet das Klavier nach derselben Regel: ohne Mikrofon oder mit Kopfhörern.
- Ob die Zunge richtig stößt, hört die App nicht. Das hakt man selbst ab.
- „Fortschritt“ und die Erfolge zählen Stücke bis M6 nur am Klavier.

### Nachtrag zu M5: Mikrofon und Zeit zum Ansprechen, Versionen 2.8.1 und 2.9.0 (28.12.2026)

- 2.8.1, Anlass: Nach dem Verlassen der App kam trotz Freigabe kein Ton mehr an. Die App nimmt nach dem Hintergrund einen neuen Klangkanal, versucht es bei Stille einmal selbst neu und meldet es dann. Die Ursache auf dem iPad ist aus gemeldeten Safari-Fehlern erschlossen, nicht nachgewiesen.
- 2.9.0, Anlass: Die Bewertung in Stücken war an der echten Trompete zu streng.
- `graceOf` in `src/practice/tones.ts` legt nach Stufe und Kreis in „Zunge und Bindung“ fest, wie spät ein richtiger Ton kommen darf (0,40 s am Anfang, 0,32 nach Stufe 1, 0,25 nach Stufe 2, zuletzt 0,11) und wie lange er sich suchen darf (0,45 bis 0,10 s). Das Klavier ist nicht betroffen.
- In der Simulation mit künstlichen Tönen zählen am Anfang fast alle späten oder suchenden Töne. Falsche und fehlende Töne werden genauso erkannt wie vorher. Die Werte sind geschätzt, die Rückmeldung von der echten Trompete steht aus.
- M6 bleibt 3.0.0.

### Nachtrag zu M5: Klavier oder Mikrofon, Version 2.9.1 (28.12.2026)

- Anlass: Auf dem iPad kann eine Web-App Mikrofon und Kopfhörer nicht getrennt wählen. Hört das eingebaute Mikrofon zu, kommt das Klavier aus dem Lautsprecher und wird mitgehört.
- Gestützt auf die Rückmeldung vom echten Gerät, Fehlerberichte zu Safari und Forenbeiträge, die nur als Zusammenfassung lesbar waren. Eine Aussage von Apple dazu fehlt.
- Die Begleitung über Kopfhörer ist nicht gelöscht: `SPLIT_AUDIO` in `src/state/store.ts` schaltet sie samt Schalter und Hinweis wieder ein.
- Stattdessen wählt man je Stück Klavier oder Mikrofon. Mit Klavier schätzt man sich selbst ein. Im Test bleibt das Mikrofon an und das Klavier still.
- Am Klavier gilt auf Wunsch dasselbe für „Andere Hand mitspielen“: Solange eine Hand allein übt, ist das Mikrofon für dieses Stück aus, mit beiden Händen hört es wieder zu. Der Schalter „Ich übe mit Kopfhörern“ ist ausgeblendet, die gespeicherte Einstellung bleibt erhalten.

### M6: Zusammenführen, Version 3.0.0 (28.12.2026)

- „Fortschritt“ zeigt die gemeinsame Zeit und darunter den Anteil je Instrument, sobald beide gespielt wurden. Stücke und Griffe gehören zum gewählten Instrument. Die Klavierzeit ist wie geplant die Differenz (`timeOn` in `src/state/game.ts`), am Spielstand ändert sich nichts.
- Der Hinweis auf „Heute“ kommt ab dem 4. Tag ohne das andere Instrument und verschwindet, sobald es wieder eine Minute gespielt wurde (`restedOther`). Unter einer Minute gilt ein Instrument als nicht geübt, damit ein versehentlicher Wechsel nicht zählt.
- Stücke auf der Trompete zählen für die Erfolge zum Repertoire und nach dem Thema mit den ersten Melodien auch als Tagesaufgabe. Kennungen und erreichte Erfolge bleiben. Erfolge, die nur am Klavier gehen, sagen das jetzt dazu.
- Sechs Level-Titel sind neu: Tonentdecker, Klangsammler, Notenkenner, Klangkünstler, Kammermusiker, Solist.
- Gesicherte Dateien heißen `musikstunde-stand-…`. Alte Dateien lassen sich weiter laden, Speichereinträge und Adresse sind unverändert.
- Der Text im Willkommensbild spricht weiter nur vom Klavier, denn dort beginnt die Einrichtung.
- Unter dem Symbol auf dem iPad bleibt der alte Name stehen. Das Symbol nicht löschen, ohne vorher den Stand zu sichern.

### Nachtrag zu M6: Balken je Instrument und „Stand laden“, Version 3.1.0 (28.12.2026)

- Anlass: Die Minuten je Tag sollten als gestapelte Balken je Instrument zu sehen sein. Außerdem soll der Umzug auf ein neues Symbol mit neuem Namen einfach sein.
- „Fortschritt“ zeigt jeden Tag oben die Saite fürs Klavier und daran das Messingrohr für die Trompete, gleich welches Instrument gewählt ist. Zusammen sind sie so lang wie die Übungszeit des Tages. Heute bleibt hervorgehoben: Die Saite schwingt, das Rohr ist blau.
- Klavier geprüft: Wer nur Klavier spielt, sieht „Fortschritt“ in allen vier Größen, hell und dunkel, genau wie in 3.0.0. Von 168 Bildern der Klavieransichten unterscheiden sich 8, alle in den Einstellungen wegen der Versionsnummer.
- Tests: 345 Rechentests und 87 Browsertests, davon 2 und 1 neu. Alle bestehen.
- „Stand laden“ steht auch auf der ersten Seite der Einrichtung. Einstellungen und Einrichtung teilen sich den Knopf (`LoadState` in `src/ui/kit.tsx`) und prüfen die Datei deshalb gleich.
- Neues Symbol: Aus drei Entwürfen ausgesucht sind die Trompetenventile auf Klaviertasten. Die Zeichnung ist `public/icons/symbol.svg`, die PNG-Bilder sind daraus erzeugt: für das iPad ohne runde Ecken, für zugeschnittene Symbole auf Android um ein Fünftel kleiner, dort laufen die Tasten bis zum Rand weiter. Die Dateinamen sind neu, damit Safari kein altes Bild aus dem Zwischenspeicher nimmt.
- Auf dem Startbildschirm bleibt das alte Symbol, bis die App dort neu hinzugefügt wird. Das neue beginnt mit leerem Stand, deshalb vorher sichern und in der Einrichtung laden.
- Offen: Ob „Stand sichern“ auf dem iPad aus der installierten App heraus eine Datei anlegt. Für Safari sind Fehler beim Herunterladen aus Web-Apps gemeldet, hier lässt sich das nicht testen.
