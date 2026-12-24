# Turnstunde

Krafttraining zu Hause mit Kurzhanteln, als Web-App für das iPhone. Eine Stimme zählt und gibt den Takt vor, das Training passt sich nach jeder Einheit an.

- **Umfang einstellbar:** 1 bis 3 Trainings pro Woche, 10 bis 30 Minuten, abgestimmt auf Lauftage
- **Steigerung:** erst mehr Wiederholungen, dann die schwerere Variante
- **Schwerpunkt Schulter und Nacken** auf Wunsch, ohne Übungen über Kopf
- **Kalender:** Kraft- und Lauftrainings einer Woche mit Erinnerung in den iPhone-Kalender übernehmen
- **Ohne Konto:** Alle Trainingsdaten bleiben auf dem Gerät und lassen sich als Datei sichern.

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

- `js/uebungen.js`: Übungen, Stufen und Takt
- `js/plan.js`: Trainingsplan und Steigerung
- `js/ablauf.js`: Ablauf eines Trainings
- `js/kalender.js`: Termine einer Woche als Kalenderdatei. `kalender.html` übergibt sie in Safari, weil Home-Bildschirm-Apps das nicht zuverlässig können.
- `werkzeuge/animation/`: `pose.py` beschreibt die Bewegungen, `flach.py` zeichnet sie einfach (Manim), `koerper.py` räumlich (Blender), `alles.py` rendert alle Filme nach `medien/`. Danach `FILME` in `sw.js` hochzählen.
- Mit `?schnell=20` läuft ein Training zum Ausprobieren 20-mal so schnell.
- Nach jeder Änderung `VERSION` in `sw.js` hochzählen, sonst zeigt das iPhone die alte Fassung.
