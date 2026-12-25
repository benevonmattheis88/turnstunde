# Turnstunde

Krafttraining zu Hause mit Kurzhanteln, als Web-App für das iPhone. Eine Stimme zählt und gibt den Takt vor, das Training passt sich nach jeder Einheit an.

- **Umfang einstellbar:** 1 bis 3 Trainings pro Woche, 10 bis 30 Minuten. An Lauftagen und nach langen Läufen bleiben die Beine draußen
- **Steigerung:** erst mehr Wiederholungen, dann die schwerere Variante, bis zum Rucksack mit 19 kg. Schwerer wird es nur mit Rückmeldung in der Pause, wie viel noch gegangen wäre. Ein Satz endet mit einem Tipp irgendwo auf den Bildschirm.
- **Heute ohne Hanteln:** Ein Schalter ersetzt für einen Tag alles, was Gewicht braucht, durch Übungen mit Boden, Wand oder Stuhl. Die Stufen richten sich nach dem Stand mit Hanteln, ein Testsatz macht sie genau.
- **Schwerpunkt Schulter und Nacken** auf Wunsch, ohne Übungen über Kopf
- **Fortschritt:** Kurve je Übung mit Stufe und bestem Satz, dazu je eine für die Beschwerden vor dem Krafttraining und beim Laufen
- **Laufen ohne festen Plan:** Erst wer „Heute laufe ich“ antippt, bekommt bis zu drei passende Längen mit Begründung. Sie richten sich nach den eingetragenen Läufen und dem Datum des Halbmarathons, und kein Vorschlag ist mehr als 10 % länger als der längste Lauf der letzten 30 Tage ([Studie](https://pmc.ncbi.nlm.nih.gov/articles/PMC12421110)). Nach drei Wochen mit langen Läufen folgt eine leichtere. Aus den schnellsten Läufen schätzt die App die Zeit im Rennen (Formel von Riegel).
- **Strecken mit Kartenbild:** Zu jeder Länge zeigt die App passende Runden zum Aussuchen. Danach lassen sie sich für heute vormerken oder mit Zeit als gelaufen eintragen. In der ganzen Liste sind sie nach Startort zum Aufklappen sortiert. Die Strecken kommen aus einer eigenen Datei, die nur auf dem Gerät liegt. Dieses Projekt enthält keine.
- **Läufe ein- und ausgeben:** Alte Läufe lassen sich als Datei dazunehmen, ohne dass etwas doppelt vorkommt. Aufbau der Datei: siehe `pruefeLaeufe` in `js/speicher.js`
- **Krafttraining rund ums Rennen:** Ab zwei Wochen vor dem eingetragenen Lauf wird das Krafttraining kürzer und lässt die Beine aus, die letzten zwei Tage ist Pause. Danach baut es sich wieder auf.
- **Übung tauschen:** Ersatz für dieselben Muskeln, jederzeit rückgängig
- **Nackenpause:** drei Minuten lockere Bewegungen für zwischendurch
- **Kalender:** Krafttrainings einer Woche mit Erinnerung in den iPhone-Kalender übernehmen
- **Ohne Konto:** Alle Trainingsdaten bleiben auf dem Gerät und lassen sich als Datei sichern. Die App erinnert alle vier Wochen daran.

Die App ersetzt keine ärztliche Beratung.

## Auf dem iPhone einrichten

Seite in Safari öffnen, auf „Teilen“ tippen, dann „Zum Home-Bildschirm“.

## Entwickeln

```bash
python3 -m http.server 8420
```

```bash
npm test
```

- `js/uebungen.js`: Übungen, Stufen und Takt, Ersatz zum Tauschen und für Tage ohne Hanteln
- `js/plan.js`: Trainingsplan, Steigerung, Halbmarathon und Tausch
- `js/laufen.js`: Vorschläge für einen Lauf am selben Tag, Tempo und Dauer
- `js/strecken.js`: Streckendatei prüfen, passende Strecken, Karte und Vorschaubild. Aufbau der Datei: siehe `pruefeStrecken` und `tests/strecken.test.mjs`
- `js/diagramm.js`: Kurven als SVG
- `js/ablauf.js`: Ablauf eines Trainings
- `js/kalender.js`: Termine einer Woche als Kalenderdatei. `kalender.html` übergibt sie in Safari, weil Home-Bildschirm-Apps das nicht zuverlässig können.
- `werkzeuge/animation/`: `pose.py` beschreibt die Bewegungen, `flach.py` zeichnet sie einfach (Manim), `koerper.py` räumlich (Blender), `alles.py` rendert alle Filme nach `medien/`. `FILME` in `sw.js` nur hochzählen, wenn sich vorhandene Filme geändert haben.
- Mit `?schnell=20` läuft ein Training zum Ausprobieren 20-mal so schnell.
- Nach jeder Änderung `VERSION` in `sw.js` hochzählen, sonst zeigt das iPhone die alte Fassung.
