"""Gemeinsames Gelenkmodell für Manim und Blender (nur numpy).
x: nach vorn, y: nach oben, z: zur Seite. Längen in Metern, Körpergröße etwa 1,78 m."""
import numpy as np

FPS = 30
PX, PY = 960, 720
OBERARM, UNTERARM, OBERSCHENKEL, UNTERSCHENKEL, RUMPF = 0.30, 0.27, 0.44, 0.43, 0.50
SCHULTER, HUEFTE = 0.19, 0.10          # halbe Breiten
BODEN, MATTE, TINTE, LINIE, ROT = "#e2e8e6", "#1d4f91", "#14233b", "#f2c230", "#d8452f"

v = lambda *a: np.array(a, float)
weich = lambda x: x * x * (3 - 2 * x)


def gelenk(a, b, l1, l2, richtung):
    """Ellbogen oder Knie zwischen a und b, ausgeknickt in Richtung `richtung`."""
    d = b - a
    n = np.linalg.norm(d)
    assert n <= l1 + l2 + 1e-9, f"Glied zu kurz: {n:.3f} > {l1 + l2:.3f}"
    e = d / n
    x = (l1 * l1 - l2 * l2 + n * n) / (2 * n)
    h = np.sqrt(max(0.0, l1 * l1 - x * x))
    q = richtung - np.dot(richtung, e) * e
    return a + x * e + h * q / np.linalg.norm(q)


def pegel(t, takt, start):
    """0 bis 1 wie in der App. takt: [(Sekunden, Pegel am Ende)]"""
    vor = start
    for s, p in takt:
        if t < s:
            return vor + (p - vor) * weich(t / s)
        t -= s
        vor = p
    return vor


def rudern(t):
    k = pegel(t, [(1, 1), (1, 1), (2, 0)], 0)
    p = dict(huefte=v(-0.24, 0.82, 0))
    w = np.radians(30 + 2 * k)
    p["schulter"] = p["huefte"] + RUMPF * v(np.cos(w), np.sin(w), 0)
    p["kopf"] = p["schulter"] + 0.25 * v(np.cos(np.radians(24)), np.sin(np.radians(24)), 0)
    for s, n in ((1, "r"), (-1, "l")):
        p["s" + n] = p["schulter"] + v(0, -0.02, s * SCHULTER)
        unten = p["s" + n] + v(0.0, -0.545, 0)
        oben = v(-0.03, 0.83, s * 0.215)
        p["h" + n] = unten + (oben - unten) * k
        p["e" + n] = gelenk(p["s" + n], p["h" + n], OBERARM, UNTERARM, v(-1, 0.6, s * 0.25))
        p["b" + n] = p["huefte"] + v(0, 0, s * HUEFTE)
        p["f" + n] = v(0.0, 0.08, s * 0.13)
        p["k" + n] = gelenk(p["b" + n], p["f" + n], OBERSCHENKEL, UNTERSCHENKEL, v(1, 0, 0))
        p["z" + n] = p["f" + n] + v(0.17, -0.045, s * 0.02)
    return p


KANTE = v(1.12, 0.45, 0)               # Vorderkante der Bank, auf der die Hände liegen


def liegestuetz_erhoeht(t):
    k = pegel(t, [(2, 0), (1, 1)], 1)
    lang = UNTERSCHENKEL + OBERSCHENKEL + RUMPF
    fuss = v(0, 0.13, 0)
    w = np.radians(23.0 + (41.2 - 23.0) * k)
    r = v(np.cos(w), np.sin(w), 0)
    p = dict(huefte=fuss + (UNTERSCHENKEL + OBERSCHENKEL) * r, schulter=fuss + lang * r)
    p["kopf"] = p["schulter"] + 0.25 * v(np.cos(w - 0.10), np.sin(w - 0.10), 0)
    for s, n in ((1, "r"), (-1, "l")):
        p["s" + n] = p["schulter"] + v(0, 0, s * SCHULTER)
        p["h" + n] = KANTE + v(0.06, 0.045, s * 0.25)
        p["e" + n] = gelenk(p["s" + n], p["h" + n], OBERARM, UNTERARM, v(-1, 0.25, s * 0.8))
        p["b" + n] = p["huefte"] + v(0, 0, s * HUEFTE)
        p["f" + n] = fuss + v(0, 0, s * HUEFTE)
        p["k" + n] = fuss + UNTERSCHENKEL * r + v(0, 0, s * HUEFTE)
        p["z" + n] = v(0.10, 0.03, s * HUEFTE)
    return p


UEBUNG = {
    "rudern": dict(f=rudern, dauer=4, muskel="ruecken", hanteln=True, bank=False, mitte=v(0.06, 0.58, 0), breite=2.05, matte=(.05, 1.35)),
    "liegestuetz-erhoeht": dict(f=liegestuetz_erhoeht, dauer=3, muskel="brust", hanteln=False, bank=True, mitte=v(0.78, 0.58, 0), breite=2.45, matte=(.74, 2.0)),
}

if __name__ == "__main__":
    for name, u in UEBUNG.items():
        n = u["dauer"] * FPS
        P = [u["f"](i / FPS) for i in range(n)]
        for a, b, l in (("sr", "er", OBERARM), ("er", "hr", UNTERARM), ("br", "kr", OBERSCHENKEL), ("kr", "fr", UNTERSCHENKEL)):
            d = [np.linalg.norm(p[a] - p[b]) for p in P]
            assert max(abs(x - l) for x in d) < 0.006, (name, a, b, min(d), max(d))
        sprung = max(np.linalg.norm(P[i]["er"] - P[(i + 1) % n]["er"]) for i in range(n))
        print(name, "Glieder konstant, Schleife schließt, größter Schritt des Ellbogens", round(sprung, 3), "m; tiefster Punkt", round(min(min(q[1] for q in p.values()) for p in P), 3))
