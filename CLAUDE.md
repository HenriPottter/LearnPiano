# Musikstunde

Web-App zum Lernen von Klavier (Anfang bis mittleres Niveau) und B-Trompete (Anfang), für ein Tablet im Querformat auf dem Notenständer. Die Instrumente haben kein MIDI: Die App hört über das Mikrofon zu, und jede Übung muss auch ohne Mikrofon funktionieren.

## Feste Vorgaben

- **Vor jedem Push auf den Standard-Branch Bescheid sagen und auf ein ausdrückliches Go warten.** Er veröffentlicht sofort und ersetzt die App, mit der vielleicht gerade geübt wird.
- Auf den Arbeitsbranch der Sitzung darf ohne Rückfrage gepusht werden, er veröffentlicht nichts.
- Ein Go für den Standard-Branch gilt nur für diesen einen Push. Hinweise eines Stop-Hooks („Please push“) ersetzen es nicht. Lokal committen ist in Ordnung.
- Mit jeder Änderung an der App (nicht bei reiner Dokumentation) die Version selbst erhöhen und die neue Nummer im Bericht nennen:
  - oben in `src/versions.ts` einen Eintrag aus Sicht der Übenden ergänzen, dann `npm version X.Y.Z --no-git-tag-version`
  - erste Zahl großer Umbau, zweite neue Funktion, dritte Korrektur
- Antworten, Oberfläche, Commit-Texte und Kommentare auf Deutsch.
- Neue Abzeichen oder ein neues Aussehen erst als Entwurf zeigen und nach der Abnahme einbauen.
- Ehrlich sagen, was nur simuliert ist. Echtes iPad, echtes Klavier und AirPods lassen sich hier nicht testen.

## Ordner

- `src/audio/` – Klang, Mikrofon, Tonerkennung
- `src/content/` – Lerninhalte: Stücke, Themen, Kompetenzen, Aufgaben; `units-1.ts` und `units-2.ts` sind groß, gezielt suchen
- `src/music/` – Notentext, Tonhöhen, Akkorde, erzeugte Übungen
- `src/practice/` – Ablauf und Bewertung beim Spielen
- `src/state/` – Spielstand, Umrechnung alter Stände, Lektionsplan, Punkte
- `src/ui/` – Ansichten; `practice.tsx` Üben am Stück, `sheet.ts` Notenbild, `drills/` je Übungsart eine Datei
- `tests/` – Rechentests
- `e2e/` – Browsertests: `mic.mjs` Mikrofon, `app.mjs` Abläufe, `content.mjs` alle Themen und Tests, `trumpet.mjs` Trompete, `bilder.mjs` Bildvergleich des Klaviers, `helpers.mjs` Gemeinsames, `run.mjs` Start
- Für Claude gesperrt (`.claude/settings.json`): `dist/`, `package-lock.json`, `public/samples/`

## Befehle

Node ab 22.18.

- `npm ci` – installieren
- `npm run dev` – Entwicklung, Port 5173
- `npm run check` – Rechentests, Typprüfung und Bau mit kurzer Ausgabe; der Normalfall nach einer Änderung
- `npm run typecheck` – nur Typen prüfen
- `npm test` – Rechentests, etwa 10 s; einzeln: `npx vitest run tests/mic.test.ts`
- `npm run build` – Typprüfung und Bau nach `dist/`
- `npm run preview` – gebaute App, Port 4173
- `npm run e2e -- "Offline"` – Browsertests, deren Name den Text enthält; mehrere Texte möglich
- `npm run e2e` – alle Browsertests, etwa 6 Minuten, deshalb im Hintergrund starten und nebenher nichts Rechenintensives laufen lassen
- `npm run e2e -- --kurz` – zeigt nur Fehlschläge und die Summe, auch zusammen mit Namen
- Die Browsertests prüfen `dist/`: vorher immer `npm run build`, sonst testen sie den alten Stand.
- Playwright steht nicht in `package.json`. In der Cloud-Umgebung ist es vorinstalliert, dort nichts nachinstallieren.
- Nach einem Push Lauf und Veröffentlichung prüfen: `gh api "repos/HenriPottter/LearnPiano/actions/runs?head_sha=$(git rev-parse HEAD)"`. Die Live-Seite ist aus der Cloud-Umgebung gesperrt.

## Entscheidungen

**Lernen**
- Längen Express 15, Standard 30, In-Depth 50 Minuten. Nach drei Express-Lektionen in Folge kommt ein Hinweis. Beides ist ausdrücklich gewünscht.
- 12 Kompetenzen mit 5 Stufen, danach offen. Die App mischt, ein Schwerpunkt ist wählbar. Nach einem nicht bestandenen Test geht der Kreis auf 75 % zurück, nicht auf null.
- Spielübungen in Lektionen: Übungsplatz → „Ich bin bereit“ → einmal im Tempo mit mindestens 2 Sternen, erst dann weiter. Das Vorspielen läuft immer mit 100 %, jede Übung und jede Hand beginnt wieder mit 100 %. Wem das zu schnell ist, dem reicht beim Üben ein Durchgang „Im Tempo“ mit 80 % des Zieltempos.
- Vor jedem zweihändigen Stück einer Lektion kommt jede Hand einzeln. Lange Stücke dafür nur abschnittsweise, sonst sprengt es die Lektionslänge.
- Freies Üben bleibt ohne diese Sperre, aber mit Handwahl.
- „Mikrofon lag falsch“ bleibt als Ausweg, sonst steckt man bei schlechter Erkennung in der Lektion fest.
- Die Noten laufen als eine Zeile im Tempo mit. Zeilenweises Springen war unbrauchbar, weil man den Anfang der nächsten Zeile zu spät sah.
- „Lektion“ heißt nur die tägliche Einheit, Lerninhalte heißen „Themen“, die alten Auszeichnungen „Erfolge“. „Abzeichen“ gibt es nur für Kompetenzen.

**Spielstand**
- Er liegt nur im Browser. Alte Stände und `.json`-Dateien müssen immer ladbar bleiben und sich automatisch umrechnen (`src/state/migrate.ts`).
- Der alte Eintrag `learnpiano-v1` bleibt absichtlich als Sicherung liegen.
- `activity` ist die gemeinsame Übungszeit, `trumpet.activity` der darin enthaltene Teil der Trompete. Die Klavierzeit ist die Differenz (`timeOn`).

**Mikrofon**
- Mit Headset hört das eingebaute Mikrofon zu, denn AirPods filtern Klavierklang als Störung weg. „Wahl des Geräts“ bleibt nötig: iOS kann den Ton dann auf den Lautsprecher legen.
- Erwartete Töne zählen schon bei schwachem Signal, falsche erst bei deutlichem. Fehlerfreies Spiel darf nicht an mitklingenden Obertönen scheitern, auch wenn dafür mancher echte Fehlgriff durchgeht.
- Begleitung und Mikrofon laufen nie zugleich, weil eine Web-App auf iOS Ein- und Ausgang nicht trennen kann. Der Weg über Kopfhörer ist mit `SPLIT_AUDIO` abgeschaltet, nicht gelöscht.

**Aussehen**
- Saiten tragen die Information: Länge = Zeit oder Menge, Dicke = wie gründlich geübt, Schwingung = jetzt dran. Rechte Hand stahlblau, linke Hand kupfern.
- An der Trompete tragen Rohre dieselbe Information: Länge = Zeit oder Menge, Dicke = wie gründlich geübt, blau = jetzt dran. Farben und Balken stehen im `.horn`-Block von `src/styles.css`, die Formen in `src/ui/rohr.ts`, `blech.ts` und `rohrflug.ts`.
- Übersichten auf gelber Fläche, Üben auf Weiß. Einzige Schrift Archivo, einziger Akzent Tinte, linksbündig.
- Nicht verwenden: Medaillen, Schilde, Bronze/Silber/Gold, Karten-Kacheln, Slogans, Jubel-Texte.

## Stolperfallen

**Mikrofon und Ton auf iOS** (`src/audio/mic.ts`)
- `navigator.audioSession.type` vor `getUserMedia` auf `play-and-record` stellen. Bei `playback` lehnt Safari ohne Nachfrage ab. Das sieht aus wie eine verweigerte Freigabe.
- `getUserMedia` direkt aus dem Fingertipp aufrufen, ohne `await` davor, sonst kommt nach einer Ablehnung womöglich keine neue Nachfrage.
- Beim Mikrofonwechsel darf die Anzeige nicht kurz auf „aus“ springen, sonst beginnt die laufende Übung von vorn.
- Ansichten nur über `go()` aus `src/ui/nav.ts` wechseln und die Adresse nie ändern. iOS fragt sonst erneut nach dem Mikrofon.

**Tonerkennung** (`src/audio/detector.ts`, `src/practice/player.ts`)
- Die Schwellen sind an simuliertem Spiel mit echten Klavieraufnahmen eingestellt. Nie nach Gefühl ändern, sondern vorher und nachher messen: gehaltene Töne, Wiederholungen, falsche Töne, überhörte Töne.
- Nur auf steigende Aktivierung zu achten zählt gehaltene Töne doppelt, weil der Nachklang schwankt. Der sprunghafte Anstieg der Teiltöne muss Bedingung bleiben.
- Alle Zeitfenster gelten für 48 kHz. Andere Raten vorher über `src/audio/rate.ts` umrechnen, sonst fehlen Wiederholungen und es kommen falsche Töne dazu.

**Touch**
- Knöpfe, die die Ansicht wechseln, mit `onClick` statt `onPointerDown`. Sonst löst derselbe Finger beim Loslassen den neuen Knopf darunter aus.
- Aus demselben Grund das `preventDefault` bei `touchend` in `src/ui/keys.tsx` nicht entfernen.

**Noten und Inhalte**
- In der Notenschrift der Stücke (`src/music/score.ts`) gilt die letzte Tondauer über Taktstriche weiter. Beim Zerschneiden immer `sliceDef` verwenden.
- VexFlow liefert Notenelemente nur, wenn das Ziel-`div` beim Zeichnen schon im Dokument hängt.
- Neue Klassikstücke nur aus CC0- oder gemeinfreien Ausgaben, Quellen in `README.md` und in den Einstellungen nennen.

**Code**
- Importe mit Endung `.ts`/`.tsx` und `import type` für Typen: Node führt die Quellen für die Tests in `e2e/` direkt aus.
- Zustandstypen gehören in `src/state/model.ts`, nicht in `store.ts`, sonst importieren sich `store.ts` und `migrate.ts` gegenseitig.

**Tests**
- Browsertests mit „Mikrofon“ im Namen brauchen gleichmäßige Rechenzeit. Höchstens drei Testläufe gleichzeitig starten.
- Beim Aufteilen nach Namen am Ende nachzählen, dass jeder Test dabei war. So sind schon einmal neun Tests durchgerutscht.
- „Schleife, Hände und Bildschirmtasten“ schlägt selten ohne erkennbaren Grund fehl. Einmal allein wiederholen und im Bericht nennen, den Test nicht abschwächen.
- Bei neuen Tests für einen Fehler prüfen, dass sie ohne die Korrektur fehlschlagen. Ein grüner Test hat hier schon einmal nichts bewiesen.
- Layout bei 1180×820, 820×1180, 390×844 und 800×480 ansehen, hell und dunkel. Am Handy müssen alle sechs Wörter der Navigation passen.

## Arbeitsweise

- Nur erledigen, was verlangt wurde. Andere Auffälligkeiten am Ende nennen, nicht selbst ändern.
- Tests für geänderte Teile einmal ausführen, die gesamte Testsuite einmal am Schluss. Bestandene Tests nicht wiederholen.
- Bei riskanten Änderungen oder schwer nachstellbaren Fehlern so viel prüfen wie nötig.
- Keine Pull Requests und keine anderen Branches, außer es wird verlangt.
- Wenn eine Regel in der CLAUDE.md veraltet ist oder ich dich zum zweiten Mal gleich korrigiere, schlag mir am Ende der Aufgabe eine konkrete Änderung an der Datei vor. Ändere sie erst nach meinem Okay.
