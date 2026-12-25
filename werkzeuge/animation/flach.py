"""Einfache Figur, gezeichnet mit Manim. Aus ~/Manim starten:
  uv run python flach.py filme ZIELORDNER rudern-0 plank-1 …     fertige Filme mit Standbild
  uv run python flach.py bogen ziel.png [Aufbau …]               Kontrollbogen, je Aufbau oben und unten"""
import os
import sys

import numpy as np
from manim import Camera, ManimColor, VGroup, VMobject

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pose as S

KOERPER, HINTEN, DUNKEL_HINTEN = "#3d5472", "#93a2b3", "#6b7789"
RAND = 0.013
W = np.linspace(0, 2 * np.pi, 64, endpoint=False)


def umriss(q):
    """Konvexe Hülle ebener Punkte."""
    q = q[np.lexsort((q[:, 1], q[:, 0]))]

    def halb(z):
        h = []
        for p in z:
            while len(h) > 1 and (h[-1][0] - h[-2][0]) * (p[1] - h[-2][1]) - (h[-1][1] - h[-2][1]) * (p[0] - h[-2][0]) <= 0:
                h.pop()
            h.append(p)
        return h[:-1]
    return np.array(halb(q) + halb(q[::-1]))


class Figur:
    def __init__(self, name):
        self.u = u = S.AUFBAU[name]
        self.d, self.r, self.o = S.blick(*u["flach"])
        self.m, breite = S.rahmen(u, *u["flach"])
        self.z = 10.667 / breite

    def E(self, p):
        q = p - self.m
        return np.array([np.dot(q, self.r), np.dot(q, self.o)])

    def form(self, kugeln, farbe, mehr=0.0):
        q = np.concatenate([np.c_[e[0] + (r + mehr) * np.cos(W), e[1] + (r + mehr) * np.sin(W)] for e, r in ((self.E(p), r) for p, r in kugeln)])
        return self.flaeche(umriss(q), farbe)

    def flaeche(self, pts, farbe):
        m = VMobject(fill_color=ManimColor(farbe), fill_opacity=1, stroke_width=0)
        m.set_points_as_corners(np.c_[np.r_[pts, pts[:1]] * self.z, np.zeros(len(pts) + 1)])
        return m

    def hantel(self, h, a, farbe):
        g = 1.0 if self.u["hantel"] == 5 else 0.74
        t = [([(h - .10 * a, .013), (h + .10 * a, .013)], farbe)]
        b = S.eins(np.cross(a, S.v(0.31, 0.17, 0.94) if abs(a[2]) < .9 else S.v(1, 0, 0)))
        c = np.cross(a, b)
        for s in (-1, 1):
            t.append(([(h + a * (s * (.085 + .08 * g * e)) + .062 * g * (np.cos(w) * b + np.sin(w) * c), .006) for e in (0, 1) for w in np.arange(6) * np.pi / 3], farbe))
        return t

    def bild(self, k, seite):
        p, u, f, g = self.u["f"](k, seite), self.u, self.form, VGroup()
        x0, x1, z = S.matte(u)
        g.add(f([(S.v(x, y, s * z), .004) for x in (x0, x1) for y in (-.022, -.004) for s in (-1, 1)], "#a9c1df" if u["flach"][1] > 15 else S.MATTE))
        for m, gr, farbe in sorted(u["teile"], key=lambda t: np.dot(t[0], self.d)):
            g.add(self.flaeche(umriss(np.array([self.E(e) for e in S.ecken(m, gr)])), farbe))

        rot, tief = set(u["muskeln"]), lambda *q: np.dot(sum(q) / len(q), self.d)
        a1, a2 = S.eins(p["taille"] - p["huefte"]), S.eins(p["schulter"] - p["taille"])
        v1, q, vo, T = np.cross(a1, p["quer"]) * np.sign(np.dot(np.cross(a1, p["quer"]), p["vorn"]) or 1), p["quer"], p["vorn"], p["taille"]
        mitte = tief(p["huefte"], p["schulter"])
        gruppen = []

        def muskel(a, b, r):               # roter Kern in der Mitte eines Glieds
            return ([(a + .22 * (b - a), r), (a + .80 * (b - a), r * .85)], S.ROT)
        for n, s in S.SEITEN:
            hinten = tief(p["s" + n], p["e" + n]) < mitte - .06 and "schulter_" + n not in rot
            c = HINTEN if hinten else KOERPER
            t = []
            if u["hantel"] and n in u["wer"] and not (u["eine"] and n == "l"):
                h = (p["hr"] + p["hl"]) / 2 if u["eine"] else p["h" + n]
                t += self.hantel(h, p["a" + n], DUNKEL_HINTEN if hinten else S.TINTE)
            t += [([(p["s" + n], .058), (p["e" + n], .044)], c), ([(p["e" + n], .043), (p["h" + n], .03)], c), ([(p["h" + n], .036)], c)]
            if not hinten:
                if "oberarm" in rot:
                    t.append(muskel(p["s" + n], p["e" + n], .03))
                if "schulter" in rot or "schulter_" + n in rot:
                    t.append(([(p["s" + n], .048)], S.ROT))
            gruppen.append((tief(p["s" + n], p["e" + n], p["h" + n]) + .03, t))
            hinten = tief(p["b" + n], p["k" + n]) < mitte - .06
            c = HINTEN if hinten else KOERPER
            t = [([(p["b" + n], .085), (p["k" + n], .06)], c), ([(p["k" + n], .058), (p["f" + n], .038)], c), ([(p["f" + n], .038), (p["z" + n], .026)], c)]
            if "oberschenkel" in rot and not hinten:
                t.append(muskel(p["b" + n], p["k" + n], .046))
            gruppen.append((tief(p["b" + n], p["k" + n], p["f" + n]) - .02, t))

        kopf = [([(p["schulter"], .045), (p["kopf"], .05)], KOERPER), ([(p["kopf"], .096), (p["kopf"] + .035 * S.eins(p["kopf"] - p["schulter"]), .09)], KOERPER)]
        vorne = np.dot(p["kopf"] - p["schulter"], self.d) > .1       # Kopf ragt zum Betrachter: eigener Rand
        if vorne:
            gruppen.append((tief(p["kopf"]) + .2, kopf))
        rumpf = ([] if vorne else kopf) + [
                 ([(p["br"], .088), (p["bl"], .088), (T + .045 * q, .084), (T - .045 * q, .084)], KOERPER),
                 ([(T + s * .045 * q, .086) for s in (-1, 1)] + [(T + .21 * a2 + s * .09 * q, .108) for s in (-1, 1)] + [(p["schulter"] + s * .12 * q, .062) for s in (-1, 1)], KOERPER)]

        def fleck(normale, kugeln):        # Muskel auf dem Rumpf, nur wenn er dem Betrachter zugewandt ist
            if np.dot(normale, self.d) > -.2:
                rumpf.append((kugeln, S.ROT))
        for s in (-1, 1):
            if abs(np.dot(q, self.d)) > .7 and np.dot(q * s, self.d) < 0:
                continue
            if "ruecken" in rot:
                fleck(-vo, [(T + .06 * a2 - .052 * vo + s * .05 * q, .028), (T + .23 * a2 - .058 * vo + s * .075 * q, .05), (T + .32 * a2 - .03 * vo + s * .10 * q, .034)])
            if "brust" in rot:
                fleck(vo, [(T + .16 * a2 + .066 * vo + s * .055 * q, .036), (T + .26 * a2 + .05 * vo + s * .085 * q, .044)])
            if "bauch" in rot:
                fleck(vo, [(p["huefte"] + .07 * a1 + .046 * v1 + s * .03 * q, .03), (T + .02 * a2 + .05 * vo + s * .035 * q, .03)])
                fleck(vo, [(T + .02 * a2 + .05 * vo + s * .035 * q, .03), (T + .13 * a2 + .062 * vo + s * .045 * q, .034)])
            if "po" in rot:
                fleck(-v1, [(p["huefte"] - .045 * v1 + .02 * a1 + s * .05 * q, .042)])
            if "nacken" in rot:
                rumpf.append(([(p["schulter"] + .07 * a2, .035), (p["sr" if s > 0 else "sl"] + .035 * a2 - .05 * s * q, .024)], S.ROT))
        if "flanke" in rot:                # seitlicher Bauch auf der Seite, die den Körper trägt
            rumpf.append(([(p["huefte"] + .06 * a1 - .055 * q, .032), (T - .075 * q, .036), (T + .12 * a2 - .085 * q, .034)], S.ROT))
        gruppen.append((mitte, rumpf))
        if "sack" in p:
            c, sa, sv = p["sack"], p.get("sackauf", S.v(0, 1, 0)), p.get("sackvorn", S.v(1, 0, 0))
            sq = np.cross(sv, sa)
            teile = [([(c + a * sv + b * sa + d * sq, .03) for a in (-.06, .06) for b in (-.14, .12) for d in (-.11, .11)], S.LINIE)]
            if "griff" in p:
                teile.append(([(c + .13 * sa, .02), (p["griff"], .016)], S.LINIE))
            tiefe = mitte - .1 if "griff" not in p else tief(p["hr"], c) + .02 if "sackvorn" in p else tief(p["hr"], p["hl"], c) - .05
            gruppen.append((tiefe, teile))
            if "ruecken" in p:                 # Gurt über Schulter und Brust
                for s in (-1, 1):
                    if np.dot(q * s, self.d) > .2 or abs(np.dot(q, self.d)) < .2:
                        w = [T + x * a2 + y * vo + s * z * q for x, y, z in ((.33, -.10, .09), (.375, .0, .10), (.27, .10, .10), (.10, .05, .13), (.03, -.08, .11))]
                        gruppen.append((mitte + .01, [([(a, .016), (b, .016)], "#b88f16") for a, b in zip(w, w[1:])]))
        for _, t in sorted(gruppen, key=lambda x: x[0]):
            for kugeln, farbe in t:        # heller Rand, damit übereinanderliegende Körperteile lesbar bleiben
                if farbe != S.ROT:
                    g.add(f(kugeln, S.BODEN, RAND))
            for kugeln, farbe in t:
                g.add(f(kugeln, farbe))
        return g


def kamera(px=S.PX, py=S.PY):
    return Camera(pixel_width=px, pixel_height=py, frame_width=10.667, frame_height=8, background_color=ManimColor(S.BODEN), background_opacity=1)


def pixel(cam, m):
    cam.reset(); cam.capture_mobjects([m])
    return cam.pixel_array[:, :, :3].copy()


def film(cam, name, takt, ziel):
    uebung, i = name.rsplit("-", 1)
    F = Figur(S.STUFEN[uebung][int(i)])
    S.kodiere(f"{ziel}/{name}", S.bilder(name, takt), lambda b: pixel(cam, F.bild(S.weich(float(b[1])), b[0])).tobytes())


if __name__ == "__main__":
    if sys.argv[1] == "filme":
        os.makedirs(sys.argv[2], exist_ok=True)
        T, cam = S.takte(), kamera()
        for name in sys.argv[3:] or T:
            film(cam, name, T[name], sys.argv[2])
    else:
        from PIL import Image, ImageDraw
        namen, cam = sys.argv[3:] or list(S.AUFBAU), kamera(320, 240)
        spalten = 6
        bogen = Image.new("RGB", (spalten * 320, -(-2 * len(namen) // spalten) * 240))
        for i, n in enumerate(namen):
            for j, k in enumerate((1, 0)):
                b = Image.fromarray(pixel(cam, Figur(n).bild(k, "r")))
                ImageDraw.Draw(b).text((6, 4), f"{n} k={k}", fill="black")
                q = 2 * i + j
                bogen.paste(b, (q % spalten * 320, q // spalten * 240))
        bogen.save(sys.argv[2])
