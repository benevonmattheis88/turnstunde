"""Rendert die Filme aller Übungen in beiden Darstellungen nach medien/flach und medien/raum. Aus ~/Manim starten:
  uv run python alles.py ARBEITSORDNER [rudern-0 plank-1 …]
Einzelbilder bleiben im Arbeitsordner liegen, ein abgebrochener Lauf macht dort weiter."""
import json
import os
import subprocess
import sys

from PIL import Image

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HIER)
import pose as S

BLENDER = "/Applications/Blender.app/Contents/MacOS/Blender"
GLEICHZEITIG = 3
arbeit, T = os.path.abspath(sys.argv[1]), S.takte()
namen = sys.argv[2:] or list(T)
medien = os.path.join(HIER, "../../medien")
aufbau = lambda name: S.STUFEN[name.rsplit("-", 1)[0]][int(name.rsplit("-", 1)[1])]
os.makedirs(arbeit, exist_ok=True)
for o in ("flach", "raum"):
    os.makedirs(f"{medien}/{o}", exist_ok=True)


def zugleich(befehle):
    lauf = [subprocess.Popen(b, stdout=open(f"{arbeit}/lauf{i}.txt", "w"), stderr=subprocess.STDOUT) for i, b in enumerate(befehle)]
    for i, p in enumerate(lauf):
        if p.wait():
            sys.exit(open(f"{arbeit}/lauf{i}.txt").read()[-3000:])


zugleich([[sys.executable, f"{HIER}/flach.py", "filme", f"{medien}/flach", *namen[i::GLEICHZEITIG]] for i in range(GLEICHZEITIG) if namen[i::GLEICHZEITIG]])
print("Einfache Filme fertig", flush=True)

bedarf = sorted({(aufbau(n), s, x.numerator, x.denominator) for n in namen for s, x in S.bilder(n, T[n])})
teil = -(-len(bedarf) // GLEICHZEITIG)
for i in range(GLEICHZEITIG):                   # zusammenhängende Stücke, damit selten umgebaut wird
    json.dump({"ziel": arbeit, "breite": S.PX, "bilder": bedarf[i * teil:(i + 1) * teil]}, open(f"{arbeit}/auftrag{i}.json", "w"))
zugleich([[BLENDER, "--background", "--factory-startup", "--python-exit-code", "1", "--python", f"{HIER}/koerper.py", "--", f"{arbeit}/auftrag{i}.json"] for i in range(GLEICHZEITIG)])
print(len(bedarf), "räumliche Bilder fertig", flush=True)

for n in namen:
    def bild(b, a=aufbau(n)):
        q = Image.open(f"{arbeit}/{a}_{b[0]}_{b[1].numerator}_{b[1].denominator}.png").convert("RGBA")
        g = Image.new("RGBA", q.size, S.BODEN)
        g.alpha_composite(q)
        return g.convert("RGB").tobytes()
    S.kodiere(f"{medien}/raum/{n}", S.bilder(n, T[n]), bild)
print(len(namen), "Übungsstufen in beiden Darstellungen fertig")
