"""Flache Figur in Manim. Aufruf aus ~/Manim: uv run python flach.py rudern ziel.mp4 [--bild 1.5]"""
import os
import sys

import numpy as np
from manim import Dot, ManimColor, Rectangle, Scene, VGroup, VMobject, config, tempconfig

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pose as S

NAME, ZIEL = sys.argv[1], sys.argv[2]
U = S.UEBUNG[NAME]
M = 10.667 / U["breite"]
KOERPER, HINTEN = "#3d5472", "#93a2b3"


def B(p):
    return np.array([(p[0] - U["mitte"][0]) * M, (p[1] - U["mitte"][1]) * M, 0])


def form(kreise, farbe, op=1.0):
    """Hülle um Kreise (Mittelpunkt, Radius): ein weicher, sich verjüngender Körperteil."""
    w = np.linspace(0, 2 * np.pi, 48, endpoint=False)
    q = np.concatenate([np.c_[p[0] + r * np.cos(w), p[1] + r * np.sin(w)] for p, r in kreise])
    q = q[np.lexsort((q[:, 1], q[:, 0]))]

    def halb(z):
        h = []
        for p in z:
            while len(h) > 1 and (h[-1][0] - h[-2][0]) * (p[1] - h[-2][1]) - (h[-1][1] - h[-2][1]) * (p[0] - h[-2][0]) <= 0:
                h.pop()
            h.append(p)
        return h[:-1]
    pts = np.array(halb(q) + halb(q[::-1]))
    m = VMobject(fill_color=ManimColor(farbe), fill_opacity=op, stroke_width=0)
    m.set_points_as_corners([B(p) for p in np.r_[pts, pts[:1]]])
    return m


def hantel(h, farbe):
    a = np.array([1.0, 0, 0])
    g = VGroup(form([(h - .10 * a, .014), (h + .10 * a, .014)], farbe))
    for s in (-1, 1):
        c = h + s * .115 * a
        g.add(form([(c + S.v(dx, dy, 0), .012) for dx in (-.035, .035) for dy in (-.05, .05)], farbe))
    return g


def figur(t):
    p, g = U["f"](t), VGroup()
    g.add(Rectangle(width=12, height=.05, fill_color=ManimColor(S.MATTE), fill_opacity=1, stroke_width=0).move_to(B(S.v(U["mitte"][0], 0, 0)) + np.array([0, -.03, 0])))
    if U["bank"]:
        x, y = S.KANTE[:2]
        g.add(form([(S.v(x + .02 + d, y - .035, 0), .03) for d in (0, .5)], S.LINIE))
        for d in (.06, .44):
            g.add(form([(S.v(x + d, y - .05, 0), .022), (S.v(x + d, .02, 0), .022)], S.LINIE))

    def seite(n, farbe):
        g.add(form([(p["b" + n], .085), (p["k" + n], .06)], farbe), form([(p["k" + n], .058), (p["f" + n], .038)], farbe),
              form([(p["f" + n], .038), (p["z" + n], .026)], farbe))

    def arm(n, farbe, oberarm):
        if n == "r":                   # heller Rand, damit der Arm vor dem Rumpf lesbar bleibt
            g.add(form([(p["s" + n], .068), (p["e" + n], .056)], S.BODEN), form([(p["e" + n], .056), (p["h" + n], .042)], S.BODEN))
        if U["hanteln"]:
            g.add(hantel(p["h" + n], S.TINTE if n == "r" else "#6b7789"))
        g.add(form([(p["s" + n], .058), (p["e" + n], .044)], oberarm), form([(p["e" + n], .043), (p["h" + n], .03)], farbe), form([(p["h" + n], .036)], farbe))
    seite("l", HINTEN); arm("l", HINTEN, HINTEN)
    h, s = p["huefte"], p["schulter"]
    achse = (s - h) / np.linalg.norm(s - h)
    vorn = np.array([achse[1], -achse[0], 0])
    g.add(form([(s, .045), (p["kopf"], .05)], KOERPER))
    g.add(form([(p["kopf"], .098), (p["kopf"] + .035 * achse, .092)], KOERPER))
    g.add(form([(h, .098), (h + .22 * achse, .088)], KOERPER), form([(h + .2 * achse, .088), (s - .07 * achse, .118), (s, .07)], KOERPER))
    q = -1 if U["muskel"] == "ruecken" else 1
    g.add(form([(s - .30 * achse + q * .052 * vorn, .03), (s - .10 * achse + q * .058 * vorn, .052), (s - .01 * achse + q * .03 * vorn, .036)], S.ROT))
    seite("r", KOERPER)
    arm("r", KOERPER, KOERPER)
    g.add(form([(p["sr"], .048)], S.ROT))
    return g


class Bild(Scene):
    def construct(self):
        n = U["dauer"] * S.FPS
        for i in ([int(float(sys.argv[4]) * S.FPS)] if "--bild" in sys.argv else range(n)):
            self.clear(); self.add(figur(i / S.FPS)); self.wait(1 / S.FPS)


ORT = os.path.join(os.path.dirname(os.path.abspath(ZIEL)), "manim_" + NAME)
with tempconfig(dict(pixel_width=S.PX, pixel_height=S.PY, frame_width=10.667, frame_height=8, frame_rate=S.FPS, background_color=S.BODEN,
                     media_dir=ORT, video_dir=ORT, partial_movie_dir=ORT + "/teile", images_dir=ORT, output_file="film", disable_caching=True,
                     save_last_frame="--bild" in sys.argv, verbosity="ERROR", progress_bar="none")):
    s = Bild(); s.render()
    os.replace(s.renderer.file_writer.image_file_path if "--bild" in sys.argv else s.renderer.file_writer.movie_file_path, ZIEL)
