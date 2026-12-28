# Musikstunde

Eine App für Tablets, um Klavier und Trompete zu lernen: am Klavier vom ersten Ton bis zu leichten Chopin-Préludes, dazu der Anfang auf der B-Trompete. Ein MIDI-Anschluss ist nicht nötig: Die App hört über das Mikrofon zu. Jede Übung funktioniert auch ohne Mikrofon.

## Was drin ist

- **Kompetenzen:** Notenlesen, Blattspiel, Rhythmus, Gehör, Technik, Tonleitern, Beide Hände, Akkorde, Begleiten, Improvisieren, Ausdruck und Repertoire. Jede hat ein Abzeichen mit Fortschrittskreis. Ist der Kreis voll, entscheidet ein Test über den Aufstieg. Nach Stufe 5 geht es mit steigendem Tempo weiter.
- **Tägliche Lektionen:** Express (15 Min.), Standard (30 Min.), In-Depth (50 Min.). Die App mischt Aufwärmen, neue Themen, Übungen und Repertoire, ein Schwerpunkt ist wählbar. Am Ende fliegen die gespielten Noten in die Kreise. Nach drei Express-Lektionen in Folge erscheint ein Hinweis.
- **Erst üben, dann vorspielen:** Jede Spielübung einer Lektion beginnt mit einem Übungsplatz. Mit „Ich bin bereit“ spielst du einmal im Tempo vor, ab zwei Sternen geht es weiter. Vor jedem zweihändigen Stück kommt erst jede Hand einzeln dran.
- **Laufende Notenzeile:** Die Noten gleiten im Tempo mit, die nächsten Takte sind immer zu sehen. Auf Wunsch gibt es sie auch als Seite.
- **Themen:** 81 kurze Einheiten mit Erklärung, Übungen und Stücken, jederzeit nachlesbar.
- **Repertoire:** 45 Stücke mit Noten, Vorspielen, Tempowahl, Schleifen und freier Wahl der Hand.
- **Training:** Notenlesen, Rhythmus, Gehör, Akkorde, Tonleitern, Blattspiel, Improvisation mit Begleitung.
- **Werkzeuge:** Metronom, Akkordlexikon, Tonanzeige.
- **Trompete:** Auf „Heute“ lässt sich das Instrument umschalten. Nach einer ersten Lektion mit drei Griffen und einer kleinen Melodie plant die App tägliche Lektionen, in denen sich Blasen mit Rhythmus, Gehör und Pausen abwechselt. Die Themen reichen vom Atmen über fünf Töne, C bis G, und den Zungenstoß bis zu ganzen Liedern, dazu Griff-Trainer, Grifftabelle und Stimmanzeige. Das Repertoire hat neun Stücke, auf Wunsch begleitet das Klavier. Das geht nur ohne Mikrofon, denn auf dem iPad kann eine Web-App Mikrofon und Kopfhörer nicht getrennt wählen. Tonleitern und Ausdruck folgen. Notiert ist wie auf der B-Trompete üblich, es klingt einen Ganzton tiefer.
- **Motivation:** Sterne, Level, Serie mit Schutztagen, Tagesaufgaben, Erfolge. Tagesziel, Serie und Level zählen für beide Instrumente zusammen, die Übungszeit steht zusätzlich je Instrument da. Liegt eines länger als drei Tage, erinnert „Heute“ daran.

## Starten

Voraussetzung ist Node.js ab Version 22.

```sh
npm install
npm run dev       # Entwicklung
npm run build     # fertige App in dist/
npm run preview   # gebaute App ansehen
```

Die laufende Version steht in der App unter **Einstellungen → Version**. Vor jeder Veröffentlichung kommt in `src/versions.ts` oben ein Eintrag dazu, und `package.json` bekommt dieselbe Nummer (`npm version 2.3.0 --no-git-tag-version`). Stimmen beide nicht überein, schlägt `npm test` fehl und es wird nichts veröffentlicht.

Browser geben das Mikrofon nur über `https://` oder auf `localhost` frei. Für das Tablet muss die App deshalb veröffentlicht werden.

## Auf das Tablet bringen

### Veröffentlichen mit GitHub Pages

1. Im Repository **Settings → Pages** öffnen und als **Source** „GitHub Actions“ wählen.
2. Unter **Actions** den Ablauf „App prüfen und veröffentlichen“ erneut starten. Danach wird bei jedem Push auf den Standard-Branch neu veröffentlicht.

Bei privaten Repositories verlangt GitHub Pages einen kostenpflichtigen Tarif. Alternativen: das Repository öffentlich machen oder den Ordner `dist` bei einem anderen Webhoster mit HTTPS ablegen.

### Installieren

- **iPad:** Adresse in Safari öffnen, Teilen, „Zum Home-Bildschirm“.
- **Android:** Adresse in Chrome öffnen, Menü, „App installieren“.

Nach dem ersten vollständigen Laden läuft die App offline.

## Mikrofon

- Die Auswertung läuft vollständig auf dem Gerät. Es wird nichts aufgenommen oder verschickt.
- Das Tablet gehört auf den Notenständer. Die Einrichtung misst Raumgeräusch und Stimmung des Klaviers.
- Headsets wie AirPods unterdrücken den Klang des Klaviers. Die App hört deshalb mit dem eingebauten Mikrofon zu und warnt, wenn das Gerät es nicht hergibt (Einstellungen → Zuhören mit).
- Einzeltöne erkennt die App zuverlässiger als dichte Akkorde. Oktaven und leise Mittelstimmen kann sie überhören. Deshalb lässt die Bewertung bei großen Akkorden Spielraum (Einstellungen → Genauigkeit).
- Sehr schnelle Läufe, viel Pedal und laute Nebengeräusche verschlechtern die Erkennung.
- Für die Trompete gibt es eine eigene Erkennung für einzelne Töne, mit Anzeige der Abweichung. Sie hört nur die Tonhöhe, nicht den Griff.

## Lernstand

Der Stand liegt nur im Browser des Geräts. Unter **Einstellungen → Stand sichern** lässt er sich als Datei sichern und auf einem anderen Gerät laden, dort gleich auf der ersten Seite der Einrichtung oder später in den Einstellungen.

Bis Version 1 führte die App durch 60 feste Lektionen. Stände und Sicherungsdateien aus dieser Zeit rechnet sie automatisch in Kompetenzen um. Der alte Eintrag im Browser bleibt dabei als Sicherung liegen.

## Tests

```sh
npm test                        # Inhalte, Spielstand, Bewertung, Tonerkennung
npm run build && npm run e2e    # ganze App im Browser, braucht Playwright
npm run e2e -- Mikrofon         # nur Tests, deren Name „Mikrofon“ enthält
```

Die Browsertests brauchen Node.js ab Version 22.18. Die Mikrofontests spielen echte Aufnahmen von Klavier und Trompete in die Erkennung ein.

## Quellen und Lizenzen

- Klavierklang: [Salamander Grand Piano](https://sfzinstruments.github.io/pianos/salamander) von Alexander Holm, CC BY 3.0, gekürzt und komprimiert.
- Trompetenklang: [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) von Versilian Studios, gespielt und aufgenommen von Sam Gossner und Simon Dalzell, CC0 1.0, gekürzt und komprimiert.
- Klassische Notentexte: CC0-Ausgaben des [Mutopia Project](https://www.mutopiaproject.org), teils ohne Verzierungen und Wiederholungen.
- Volks- und Weihnachtslieder: gemeinfreie Melodien, eigene Sätze. Pop-, Blues- und Jazzstücke ohne Komponistenangabe sind eigene Übungsstücke.
- Notensatz: [VexFlow](https://github.com/vexflow/vexflow) (MIT) mit der Schrift Bravura (SIL OFL).
- Schrift: Archivo (SIL OFL).
