# Klavierstunde

Eine App zum Klavierlernen für Tablets, vom ersten Ton bis zu leichten Chopin-Préludes. Ein MIDI-Anschluss ist nicht nötig: Die App hört über das Mikrofon zu. Jede Übung funktioniert auch ohne Mikrofon.

## Was drin ist

- **Lehrgang:** 10 Kapitel, 60 Lektionen. Technik, Noten, Rhythmus, Akkorde, Liedbegleitung, Klassik, Blues und Jazz.
- **Repertoire:** 45 Stücke mit Noten, Vorspielen, Tempowahl, Schleifen und getrennten Händen.
- **Übungseinheiten:** Express (15 Min.), Standard (30 Min.), In-Depth (50 Min.). Nach drei Express-Einheiten in Folge erscheint ein Hinweis.
- **Training:** Notenlesen, Rhythmus, Gehör, Akkorde, Tonleitern, Blattspiel, Improvisation mit Begleitung.
- **Werkzeuge:** Metronom, Akkordlexikon, Tonanzeige.
- **Motivation:** Sterne, Level, Serie mit Schutztagen, Tagesaufgaben, Abzeichen.

## Starten

Voraussetzung ist Node.js ab Version 22.

```sh
npm install
npm run dev       # Entwicklung
npm run build     # fertige App in dist/
npm run preview   # gebaute App ansehen
```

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
- Einzeltöne erkennt die App zuverlässiger als dichte Akkorde. Oktaven und leise Mittelstimmen kann sie überhören. Deshalb lässt die Bewertung bei großen Akkorden Spielraum (Einstellungen → Genauigkeit).
- Sehr schnelle Läufe, viel Pedal und laute Nebengeräusche verschlechtern die Erkennung.

## Lernstand

Der Stand liegt nur im Browser des Geräts. Unter **Einstellungen → Stand sichern** lässt er sich als Datei sichern und auf einem anderen Gerät laden.

## Tests

```sh
npm test                        # Inhalte, Spielstand, Bewertung, Tonerkennung
npm run build && npm run e2e    # ganze App im Browser, braucht Playwright
npm run e2e -- Mikrofon         # nur Tests, deren Name „Mikrofon“ enthält
```

Die Mikrofontests spielen echte Klavieraufnahmen in die Erkennung ein.

## Quellen und Lizenzen

- Klavierklang: [Salamander Grand Piano](https://sfzinstruments.github.io/pianos/salamander) von Alexander Holm, CC BY 3.0, gekürzt und komprimiert.
- Klassische Notentexte: CC0-Ausgaben des [Mutopia Project](https://www.mutopiaproject.org), teils ohne Verzierungen und Wiederholungen.
- Volks- und Weihnachtslieder: gemeinfreie Melodien, eigene Sätze. Pop-, Blues- und Jazzstücke ohne Komponistenangabe sind eigene Übungsstücke.
- Notensatz: [VexFlow](https://github.com/vexflow/vexflow) (MIT) mit der Schrift Bravura (SIL OFL).
- Schriften: Bricolage Grotesque und Figtree (SIL OFL).
