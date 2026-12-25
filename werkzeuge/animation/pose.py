"""Gemeinsames Gelenkmodell für Manim und Blender (nur numpy).

x: nach vorn, y: nach oben, z: zur Seite (rechts). Längen in Metern, Körpergröße etwa 1,78 m.
Jede Bewegung ist eine Funktion von k: 1 oben, 0 unten, genau wie der Pegel in der App.
AUFBAU beschreibt je Übung und Stufe Bewegung, Gerät und Blickrichtung; der Takt kommt aus js/uebungen.js."""
import json
import os
import subprocess
from fractions import Fraction

import numpy as np

FPS, PX, PY = 30, 960, 720
OBERARM, UNTERARM, OBERSCHENKEL, UNTERSCHENKEL, RUMPF, TAILLE = 0.30, 0.27, 0.44, 0.43, 0.50, 0.17
BODEN, MATTE, TINTE, LINIE, ROT = "#e2e8e6", "#1d4f91", "#14233b", "#f2c230", "#d8452f"
SEITEN = (("r", 1), ("l", -1))

v = lambda *a: np.array(a, float)
weich = lambda x: x * x * (3 - 2 * x)
eins = lambda a: a / np.linalg.norm(a)
grad = np.radians
misch = lambda a, b, k: a + (b - a) * k          # Wert bei k = 0 und k = 1
strahl = lambda w: v(np.cos(grad(w)), np.sin(grad(w)), 0)


def gelenk(a, b, l1, l2, richtung):
    """Ellbogen oder Knie zwischen a und b, ausgeknickt in Richtung `richtung`."""
    d = b - a
    n = np.linalg.norm(d)
    assert abs(l1 - l2) < n <= l1 + l2 + 1e-9, f"Abstand {n:.3f} passt nicht zu {l1} + {l2}"
    e = d / n
    x = (l1 * l1 - l2 * l2 + n * n) / (2 * n)
    q = richtung - np.dot(richtung, e) * e
    return a + x * e + np.sqrt(max(0.0, l1 * l1 - x * x)) * q / np.linalg.norm(q)


def rumpf(huefte, winkel, kopf=None, knick=0):
    """Becken, Brustkorb und Kopf in der x-y-Ebene. winkel: 90 aufrecht, 0 waagerecht nach vorn, 180 auf dem Rücken."""
    a, b = strahl(winkel), strahl(winkel + knick)
    p = dict(huefte=huefte, taille=huefte + TAILLE * a)
    p["schulter"] = p["taille"] + (RUMPF - TAILLE) * b
    p["kopf"] = p["schulter"] + 0.25 * strahl(winkel + knick if kopf is None else kopf)
    p["vorn"] = v(b[1], -b[0], 0)
    p["quer"] = v(0, 0, 1)
    for n, s in SEITEN:
        p["s" + n] = p["schulter"] - 0.02 * b + v(0, 0, 0.19 * s)
        p["b" + n] = huefte + v(0, 0, 0.10 * s)
    return p


def bein(p, n, fuss, knie=(1, 0, 0), zeh=(0.17, -0.045, 0)):
    p["f" + n] = fuss
    p["k" + n] = gelenk(p["b" + n], fuss, OBERSCHENKEL, UNTERSCHENKEL, v(*knie))
    p["z" + n] = fuss + v(*zeh)


def arm(p, n, hand, ellbogen):
    p["h" + n] = hand
    p["e" + n] = gelenk(p["s" + n], hand, OBERARM, UNTERARM, v(*ellbogen))


def achsen(p, a, b=None):
    p["ar"], p["al"] = v(*a), v(*(b or a))


# ------------------------------------------------------------------ Liegestütz und Plank

def stuetz(k, dreh, lang, w0, w1, hand, dz=0.25, aus=0.8):
    """Gerader Körper, der sich um Füße oder Knie dreht. aus: wie weit die Ellbogen zur Seite zeigen."""
    w = misch(w0, w1, k)
    p = rumpf(dreh + (lang - RUMPF) * strahl(w), w, w - 5)
    for n, s in SEITEN:
        arm(p, n, hand + v(0, 0, dz * s), (-1, 0.3, aus * s))
        p["k" + n] = dreh + (lang - RUMPF - OBERSCHENKEL) * strahl(w) + v(0, 0, 0.10 * s)
    return p


def auf_fuessen(k, dreh, w0, w1, hand, zeh=(0.10, -0.10, 0), **eng):
    p = stuetz(k, dreh, UNTERSCHENKEL + OBERSCHENKEL + RUMPF, w0, w1, hand, **eng)
    for n, s in SEITEN:
        p["f" + n] = dreh + v(0, 0, 0.10 * s)
        p["z" + n] = p["f" + n] + v(*zeh)
    return p


def lieg_wand(k, _):
    p = auf_fuessen(k, v(0, 0.10, 0), 67, 78, v(0.775, 1.30, 0), (0.17, -0.06, 0))
    for n, s in SEITEN:
        arm(p, n, p["h" + n], (-0.5, -1, 0.7 * s))
    return p


lieg_erhoeht = lambda k, _: auf_fuessen(k, v(0, 0.13, 0), 23, 41.2, v(1.18, 0.495, 0))
lieg_fuesse = lambda k, _: auf_fuessen(k, v(0, 0.13, 0), 2.5, 20.1, v(1.35, 0.045, 0))
lieg_hoch = lambda k, _: auf_fuessen(k, v(0, 0.55, 0), -14.8, 2.0, v(1.38, 0.045, 0))


def knie_unten(p):
    for n, s in SEITEN:
        p["f" + n] = v(-0.42, 0.15, 0.10 * s)
        p["z" + n] = v(-0.53, 0.035, 0.10 * s)
    return p


lieg_knie = lambda k, _: knie_unten(stuetz(k, v(0, 0.07, 0), OBERSCHENKEL + RUMPF, 8, 34.4, v(0.84, 0.045, 0)))


ENG = dict(dz=0.17, aus=0.12)               # Hände unter den Schultern, Ellbogen am Körper
eng_erhoeht = lambda k, _: auf_fuessen(k, v(0, 0.13, 0), 23, 42.6, v(1.07, 0.495, 0), **ENG)
eng_fuesse = lambda k, _: auf_fuessen(k, v(0, 0.13, 0), 3.5, 20.5, v(1.28, 0.045, 0), **ENG)
eng_knie = lambda k, _: knie_unten(stuetz(k, v(0, 0.07, 0), OBERSCHENKEL + RUMPF, 9, 35.0, v(0.775, 0.045, 0), **ENG))


def mit_rucksack(f):
    """Dieselbe Bewegung mit einem Rucksack auf dem Rücken."""
    def g(k, seite):
        p = f(k, seite)
        auf = eins(p["schulter"] - p["taille"])
        p.update(sack=p["taille"] + 0.15 * auf - 0.185 * p["vorn"], sackauf=auf, sackvorn=p["vorn"], ruecken=True)
        return p
    return g


def seitstuetz(k, art):
    """Seitlage auf dem linken Unterarm, Brust zum Betrachter. k hebt die Hüfte kaum sichtbar, wie beim Atmen."""
    dreh, lang = (v(0, 0.09, 0), 0.42) if art == "knie" else (v(0, 0.10, 0), 0.845)
    hoehe = lambda w: dreh[1] + (lang + RUMPF - 0.02) * np.sin(grad(w)) - 0.19 * np.cos(grad(w))
    w = min(np.arange(5, 45, 0.01), key=lambda x: abs(hoehe(x) - 0.342)) - 0.3 + 0.6 * k
    a, q = strahl(w), strahl(w + 90)
    p = dict(huefte=dreh + lang * a, vorn=v(0, 0, 1), quer=q)
    p["taille"], p["schulter"] = p["huefte"] + TAILLE * a, p["huefte"] + RUMPF * a
    p["kopf"] = p["schulter"] + 0.25 * strahl(w + 4)
    for n, s in SEITEN:
        p["s" + n], p["b" + n] = p["schulter"] - 0.02 * a + 0.19 * s * q, p["huefte"] + 0.10 * s * q
        if art == "knie":
            p["k" + n] = p["b" + n] + OBERSCHENKEL * eins(dreh + v(0, 0.045 * s, 0) - p["b" + n])
            p["f" + n] = p["k" + n] + UNTERSCHENKEL * eins(v(-0.30, 0, -0.95))
            p["z" + n] = p["f" + n] + v(-0.05, 0, -0.165)
        elif art == "bein" and n == "r":
            p["kr"] = p["br"] + OBERSCHENKEL * strahl(170 - 3 * k)
            p["fr"] = p["kr"] + UNTERSCHENKEL * strahl(170 - 3 * k)
            p["zr"] = p["fr"] + v(0.03, 0.0, 0.165)
        else:
            bein(p, n, dreh + v(0, 0.045 * s, 0), (0, 0, 1), (0.03, 0, 0.165))
    p["el"] = p["sl"] + OBERARM * eins(v(0.0, -1, 0))
    p["hl"] = p["el"] + UNTERARM * eins(v(0.10, 0, 1))
    arm(p, "r", p["br"] + 0.075 * q + 0.02 * a + v(0, 0, 0.05), (-0.2, 1, -0.5))
    return p


def unterarme(p):
    for n, s in SEITEN:
        arm(p, n, v(p["schulter"][0] + 0.24, 0.045, 0.13 * s), (-0.5, -1, 0))
    return p


def plank_knie(k, _):
    return knie_unten(unterarme(stuetz(k, v(0, 0.07, 0), OBERSCHENKEL + RUMPF, 17.2, 17.9, v(0.95, 0.045, 0))))


def plank_fuesse(k, _):
    return unterarme(auf_fuessen(k, v(0, 0.13, 0), 9.3, 9.8, v(1.4, 0.045, 0)))


def plank_bein(k, _):
    p = plank_fuesse(k, _)
    w = 180 - 5 - 1.5 * k
    p["kr"] = p["br"] + OBERSCHENKEL * strahl(w)
    p["fr"] = p["kr"] + UNTERSCHENKEL * strahl(w)
    p["zr"] = p["fr"] + v(0.02, -0.17, 0)
    return p


# ------------------------------------------------------------------ vorgebeugt

def gebeugt(winkel=30):
    p = rumpf(v(-0.24, 0.82, 0), winkel, winkel - 7)
    for n, s in SEITEN:
        bein(p, n, v(0, 0.08, 0.13 * s))
    achsen(p, (1, 0, 0))
    return p


def rudern_arm(p, n, s, k):
    unten = p["s" + n] + v(0.0, -0.545, 0)
    arm(p, n, misch(unten, v(-0.03, 0.83, 0.215 * s), k), (-1, 0.6, 0.25 * s))


def rudern_beide(k, _):
    p = gebeugt(30 + 2 * k)
    for n, s in SEITEN:
        rudern_arm(p, n, s, k)
    return p


def rudern_ein(k, _):
    p = gebeugt(26)
    rudern_arm(p, "r", 1, k)
    arm(p, "l", v(0.33, 0.495, -0.19), (-1, 0, -0.3))
    return p


def rudern_sack(k, _):
    """Ein Arm zieht den Rucksack am Griff, seine breite Seite zeigt nach vorn und hinten."""
    p = gebeugt(26)
    arm(p, "r", misch(p["sr"] + v(-0.10, -0.525, 0.07), v(-0.03, 0.83, 0.275), k), (-1, 0.6, 0.25))
    arm(p, "l", v(0.33, 0.495, -0.19), (-1, 0, -0.3))
    p.update(sack=p["hr"] + v(0, -0.20, 0), griff=p["hr"], sackvorn=v(0, 0, 1))
    return p


def flys(k, _):
    p = gebeugt(24)
    w = grad(misch(-9, 86, k))
    for n, s in SEITEN:
        arm(p, n, p["s" + n] + 0.545 * v(0.05, -np.cos(w), s * np.sin(w)), (-0.4, 0.7, 0.4 * s))
    return p


# ------------------------------------------------------------------ stehend

def stehen(breit=0.11):
    p = rumpf(v(0, 0.935, 0), 90, 86)
    for n, s in SEITEN:
        bein(p, n, v(0, 0.08, breit * s))
    achsen(p, (1, 0, 0))
    return p


def schulterheben(k, _, sack=False):
    p = stehen()
    for n, s in SEITEN:
        p["s" + n] = p["s" + n] + v(0, 0.075 * k, -0.012 * s * k)
        ziel = v(0.16, -0.50, -0.12 * s) if sack else v(0.02, -0.545, 0.08 * s)
        arm(p, n, p["s" + n] + ziel, (-1, 0, 0.3 * s))
    if sack:
        p["griff"] = (p["hr"] + p["hl"]) / 2
        p["sack"] = p["griff"] + v(0.0, -0.20, 0)
    return p


def wanddruck(k, _):
    """Rechter Handrücken drückt nach außen gegen die Wand. k ist nur das Atmen."""
    p = rumpf(v(0, 0.935, 0), 90.6 - 1.2 * k, 87)
    for n, s in SEITEN:
        bein(p, n, v(0, 0.08, 0.11 * s))
    arm(p, "l", p["sl"] + v(0.02, -0.545, -0.06), (-1, 0, -0.3))
    p["er"] = p["sr"] + OBERARM * eins(v(-0.02, -1, 0.10))
    p["hr"] = p["er"] + UNTERARM * eins(v(1, 0.03, 0.13))
    return p


def griff(p, n, a):
    """Hantelachse quer zum Unterarm, möglichst entlang a."""
    u = eins(p["h" + n] - p["e" + n])
    return eins(a - np.dot(a, u) * u)


def schraegheben(k, _):
    p = stehen()
    w = grad(misch(9, 86, k))
    for n, s in SEITEN:
        q = v(0.5, 0, 0.866 * s)
        arm(p, n, p["s" + n] + 0.56 * (np.sin(w) * q - np.cos(w) * v(0, 1, 0)), (-0.3, -1, 0))
        p["a" + n] = griff(p, n, misch(v(1, 0, 0), v(0, 1, 0), k))      # unten Daumen vorn, oben Daumen hoch
    return p


def schulterdruecken(k, _):
    p = stehen(0.14)
    for n, s in SEITEN:
        arm(p, n, v(misch(0.10, 0.02, k), misch(1.51, 1.955, k), s * misch(0.37, 0.24, k)), (0.2, -1, 0.5 * s))
    achsen(p, (0, 0, 1))
    return p


def curls(k, _):
    p = stehen()
    for n, s in SEITEN:
        p["e" + n] = p["s" + n] + OBERARM * eins(v(0.02, -1, 0.17 * s))
        p["h" + n] = p["e" + n] + UNTERARM * eins(strahl(misch(-80, 58, k)) + v(0, 0, 0.05 * s))
        p["a" + n] = griff(p, n, misch(v(1, 0, 0), v(0, 0, 1), k))      # beim Beugen dreht die Handfläche nach oben
    return p


def curls_sack(k, _):
    p = stehen()
    for n, s in SEITEN:
        p["e" + n] = p["s" + n] + OBERARM * eins(v(0.06, -1, 0.10 * s))
        p["h" + n] = p["e" + n] + UNTERARM * eins(strahl(misch(-52, 42, k)) + v(0, 0, -0.67 * s))
    p["griff"] = (p["hr"] + p["hl"]) / 2
    p["sack"] = p["griff"] + v(0.03, -0.20, 0)
    return p


def hocke(k, last):
    p = rumpf(misch(v(-0.34, 0.50, 0), v(0, 0.93, 0), k), misch(54, 89, k), misch(68, 86, k))
    for n, s in SEITEN:
        bein(p, n, v(0, 0.08, 0.15 * s), (1, 0, 0.25 * s))
        if last:
            arm(p, n, p["s" + n] + v(0.03, -0.54, 0.10 * s), (-1, 0, 0))
        else:
            arm(p, n, p["s" + n] + 0.55 * strahl(misch(-4, -85, k)), (0, -1, 0.3 * s))
    achsen(p, (1, 0, 0))
    return p


def hocke_hinten(k, _):
    p = rumpf(misch(v(-0.12, 0.56, 0), v(-0.04, 0.875, 0), k), misch(76, 84, k), 82)
    bein(p, "r", v(0.25, 0.08, 0.10))
    bein(p, "l", v(-0.62, 0.52, -0.10), (0.3, -1, 0), (-0.17, -0.03, 0))
    for n, s in SEITEN:
        arm(p, n, p["s" + n] + v(0.0, -0.54, 0.09 * s), (-1, 0, 0))
    achsen(p, (1, 0, 0))
    return p


def ausfallschritt(k, _):
    p = rumpf(misch(v(-0.06, 0.52, 0), v(-0.06, 0.80, 0), k), 87, 84)
    bein(p, "r", v(0.34, 0.08, 0.10))
    bein(p, "l", v(-0.50, 0.16, -0.10), (0.3, -1, 0), (0.11, -0.12, 0))
    for n, s in SEITEN:
        arm(p, n, p["b" + n] + v(0.04, 0.09, 0.06 * s), (-0.6, 0, s))
    return p


def kreuzheben(k, _):
    p = rumpf(misch(v(-0.30, 0.80, 0), v(0, 0.935, 0), k), misch(18, 89, k), misch(14, 86, k))
    for n, s in SEITEN:
        bein(p, n, v(0, 0.08, 0.11 * s))
        y = p["s" + n][1] - 0.53
        arm(p, n, v(misch(0.17, 0.14, k), y, 0.17 * s), (-1, 0, 0.6 * s))
    achsen(p, (0, 0, 1))
    return p


def kreuzheben_ein(k, _):
    p = rumpf(misch(v(-0.10, 0.895, 0), v(0, 0.935, 0), k), misch(12, 89, k), misch(8, 86, k))
    bein(p, "r", v(0, 0.08, 0.04))
    w = misch(183, 262, k)
    p["kl"] = p["bl"] + OBERSCHENKEL * strahl(w)
    p["fl"] = p["kl"] + UNTERSCHENKEL * strahl(w - 4)
    p["zl"] = p["fl"] + 0.175 * strahl(misch(-92, -14, k))
    for n, s in SEITEN:
        arm(p, n, v(misch(0.34, 0.14, k), p["s" + n][1] - 0.525, 0.17 * s), (-1, 0, 0.6 * s))
    achsen(p, (0, 0, 1))
    return p


# ------------------------------------------------------------------ liegend

def aussenrotation(k, _):
    p = dict(huefte=v(0, 0.19, 0), schulter=v(-0.50, 0.25, 0), vorn=v(0, 0, 1), quer=v(0, 1, 0))
    a = eins(p["schulter"] - p["huefte"])
    p["taille"], p["kopf"] = p["huefte"] + TAILLE * a, v(-0.75, 0.245, 0.02)
    p["quer"] = eins(p["quer"] - np.dot(p["quer"], a) * a)
    for n, s in SEITEN:
        p["s" + n], p["b" + n] = p["schulter"] + 0.18 * s * p["quer"], p["huefte"] + 0.10 * s * p["quer"]
    bein(p, "r", v(0.70, 0.17, -0.02), (0, 0, 1), (0.05, -0.02, 0.16))
    bein(p, "l", v(0.72, 0.055, 0.02), (0, 0, 1), (0.05, -0.01, 0.16))
    arm(p, "l", v(-1.02, 0.05, 0.06), (0, 0, 1))
    p["er"] = p["sr"] + OBERARM * eins(v(1, -0.12, 0.10))
    w = grad(misch(-28, 62, k))
    p["hr"] = p["er"] + UNTERARM * v(0, np.sin(w), np.cos(w))
    achsen(p, (1, 0, 0))
    return p


def kaefer(k, seite, mit_arm):
    p = rumpf(v(0, 0.115, 0), 180, 178)
    for n, s in SEITEN:
        aktiv = misch(0, 1, k) if n == seite else 1.0
        a, b = misch(13, 88, aktiv), misch(9, 2, aktiv)
        p["k" + n] = p["b" + n] + OBERSCHENKEL * strahl(a)
        p["f" + n] = p["k" + n] + UNTERSCHENKEL * strahl(b)
        p["z" + n] = p["f" + n] + v(0.035, 0.17, 0)
        q = k if mit_arm and n != seite else 1.0
        arm(p, n, p["s" + n] + 0.56 * strahl(misch(176, 88, q)), (0, 0.2, s))
    return p


def kaefer_hantel(k, seite):
    p = kaefer(k, seite, True)
    achsen(p, (0, 0, 1))
    return p


def ellbogendruck(k, gestreckt):
    """Rückenlage, die Ellbogen drücken in den Boden und heben den oberen Rücken."""
    if gestreckt:
        w = misch(2.7, 6.0, k)
        ferse = v(0.87, 0.07, 0)
        p = rumpf(ferse + 0.87 * strahl(180 - w), 180 - w, 178 - w)
    else:
        w = misch(0, 10, k)
        p = rumpf(v(0, 0.115, 0), 180 - 0.4 * w, 178 - w, -0.9 * w)
    for n, s in SEITEN:
        if gestreckt:
            p["k" + n] = p["b" + n] + OBERSCHENKEL * strahl(-w)
            p["f" + n] = p["k" + n] + UNTERSCHENKEL * strahl(-w)
            p["z" + n] = p["f" + n] + v(0.035, 0.17, 0)
        else:
            bein(p, n, v(0.44, 0.08, 0.11 * s), (0, 1, 0))
        ab = p["s" + n][1] - 0.045
        q = np.sqrt(OBERARM ** 2 - ab ** 2)
        p["e" + n] = p["s" + n] + v(0.80 * q, -ab, 0.60 * q * s)
        p["h" + n] = p["e" + n] + UNTERARM * eins(v(0.04, 1, -0.05 * s))
    return p


def bauchlage(knick, kopf):
    p = rumpf(v(0, 0.11, 0), 1, 1 + knick + kopf, knick)
    for n, s in SEITEN:
        p["k" + n] = p["b" + n] + OBERSCHENKEL * strahl(182.6)
        p["f" + n] = p["k" + n] + UNTERSCHENKEL * strahl(182)
        p["z" + n] = p["f" + n] + v(-0.17, -0.042, 0)
    return p


def arme_seitlich(p, k, tief, hoch):
    """Oberarme zur Seite, Unterarme nach vorn. tief und hoch: Höhe der Ellbogen."""
    for n, s in SEITEN:
        ab = misch(tief, hoch, k) - p["s" + n][1]
        p["e" + n] = p["s" + n] + v(-0.02, ab, s * np.sqrt(OBERARM ** 2 - ab ** 2 - 0.0004))
        p["h" + n] = p["e" + n] + UNTERARM * eins(v(1, misch(0.0, 0.10, k), 0.05 * s))
    return p


def kobra(k, w_form):
    p = bauchlage(misch(2, 17, k), -9 * k)
    if w_form:
        return arme_seitlich(p, k, 0.05, 0.25)
    for n, s in SEITEN:
        arm(p, n, p["s" + n] + v(-0.545, misch(-0.07, -0.035, k), 0.06 * s), (0, 0.3, s))
    return p


def armheben(k, gestreckt):
    p = bauchlage(misch(1, 3, k), 0)
    if not gestreckt:
        return arme_seitlich(p, k, 0.05, 0.20)
    for n, s in SEITEN:
        w = grad(misch(-7, 14, k))
        arm(p, n, p["s" + n] + 0.56 * v(0.04, np.sin(w), s * np.cos(w)), (-1, 0.2, 0))
    return p


def bruecke(k, einbeinig):
    w = misch(0, 24.5, k)
    p = rumpf(v(-0.5, 0.12, 0) + RUMPF * strahl(w), 180 + w, 178)
    for n, s in SEITEN:
        bein(p, n, v(0.36, 0.08, 0.11 * s), (0, 1, 0))
        arm(p, n, v(p["s" + n][0] + 0.545, 0.045, 0.27 * s), (0, 0.2, s))
    if einbeinig:
        r = eins(p["kr"] - p["br"])
        p["kl"] = p["bl"] + OBERSCHENKEL * r
        p["fl"] = p["kl"] + UNTERSCHENKEL * r
        p["zl"] = p["fl"] + 0.175 * v(-r[1], r[0], 0)
    return p


def aufrollen(k, art):
    weit = art != "crunch"
    becken = misch(180, 122, k) if weit else 180
    knick = -(30 * np.sin(np.pi * min(1, k * 1.15) / 2) if not weit else 34 * np.sin(np.pi * k) + 8 * k)
    p = rumpf(v(0, 0.115, 0), becken, None, knick)
    b = eins(p["schulter"] - p["taille"])
    for n, s in SEITEN:
        bein(p, n, v(0.44, 0.08, 0.11 * s), (0, 1, 0))
        arm(p, n, p["taille"] + 0.22 * b + (0.17 if art == "hantel" else 0.14) * p["vorn"] + v(0, 0, 0.05 * s), (0, 0, s))
    achsen(p, (0, 0, 1))
    return p


# ------------------------------------------------------------------ Geräte: Quader (Mitte, Größe, Farbe)

def tisch(x, breite, hoch, tief):
    t = [(v(x, hoch - 0.035, 0), v(breite, 0.07, tief), LINIE)]
    return t + [(v(x + a * (breite / 2 - 0.05), (hoch - 0.07) / 2, b * (tief / 2 - 0.06)), v(0.05, hoch - 0.07, 0.05), LINIE) for a in (-1, 1) for b in (-1, 1)]


BANK, STUETZE = tisch(1.37, 0.52, 0.45, 1.0), tisch(0.47, 0.42, 0.45, 0.5)
STUHL_HINTEN, STUHL_FUESSE = tisch(-0.78, 0.44, 0.44, 0.46), tisch(-0.02, 0.44, 0.44, 0.46)
WAND = [(v(0.86, 0.95, 0), v(0.08, 1.9, 1.15), "#c5d0d2")]
# ab: unterhalb dieser Höhe wird abgeschnitten, damit man Arme und Schultern größer sieht.
# Blick: Azimut und Höhe in Grad. -90 ist genau von der Seite, 0 genau von vorn, -180 von hinten.
SEITE, VORN = (-90, 0), (0, 8)

LIEG, RUECK, FLY = ("brust", "schulter", "oberarm"), ("ruecken", "schulter"), ("ruecken", "schulter")
WAND_NEBEN = [(v(0.12, 1.22, 0.325), v(0.95, 1.36, 0.07), "#c5d0d2")]
STEHT, BEINE = (-38, 12), ("oberschenkel", "po")


def a(f, muskeln, raum, flach, hantel=None, teile=(), wechsel=False, eine=False, wer="rl", ab=None):
    return dict(f=f, muskeln=muskeln, raum=raum, flach=flach, hantel=hantel, teile=list(teile), wechsel=wechsel, eine=eine, wer=wer, ab=ab)


AUFBAU = {
    "lieg_wand": a(lieg_wand, LIEG, (-116, 12), SEITE, teile=WAND),
    "lieg_erhoeht": a(lieg_erhoeht, LIEG, (-58, 13), SEITE, teile=BANK),
    "lieg_knie": a(lieg_knie, LIEG, (-58, 16), SEITE),
    "lieg_fuesse": a(lieg_fuesse, LIEG, (-58, 16), SEITE),
    "lieg_hoch": a(lieg_hoch, LIEG, (-58, 16), SEITE, teile=STUHL_FUESSE),
    "lieg_sack": a(mit_rucksack(lieg_fuesse), LIEG, (-58, 16), SEITE),
    "rudern_beide": a(rudern_beide, RUECK, (-118, 20), SEITE, 5),
    "rudern_ein": a(rudern_ein, RUECK, (-112, 20), SEITE, 5, STUETZE, wer="r"),
    "rudern_sack": a(rudern_sack, RUECK, (-112, 20), SEITE, teile=STUETZE),
    "flys_0": a(flys, FLY, (-32, 32), VORN),
    "flys_2": a(flys, FLY, (-32, 32), VORN, 2),
    "flys_5": a(flys, FLY, (-32, 32), VORN, 5),
    "heben_2": a(schulterheben, ("nacken",), STEHT, VORN, 2, ab=0.60),
    "heben_5": a(schulterheben, ("nacken",), STEHT, VORN, 5, ab=0.60),
    "heben_sack": a(lambda k, s: schulterheben(k, s, True), ("nacken",), STEHT, VORN, ab=0.60),
    "schraeg_0": a(schraegheben, ("schulter",), STEHT, VORN, ab=0.60),
    "schraeg_2": a(schraegheben, ("schulter",), STEHT, VORN, 2, ab=0.60),
    "schraeg_5": a(schraegheben, ("schulter",), STEHT, VORN, 5, ab=0.60),
    "aussen_0": a(aussenrotation, ("schulter_r",), (-72, 26), (-90, 30)),
    "aussen_2": a(aussenrotation, ("schulter_r",), (-72, 26), (-90, 30), 2, wer="r"),
    "druck_2": a(schulterdruecken, ("schulter", "oberarm"), STEHT, VORN, 2, ab=0.60),
    "druck_5": a(schulterdruecken, ("schulter", "oberarm"), STEHT, VORN, 5, ab=0.60),
    "curls_2": a(curls, ("oberarm",), (-52, 10), SEITE, 2, ab=0.60),
    "curls_5": a(curls, ("oberarm",), (-52, 10), SEITE, 5, ab=0.60),
    "curls_sack": a(curls_sack, ("oberarm",), (-52, 10), SEITE, ab=0.60),
    "eng_erhoeht": a(eng_erhoeht, ("oberarm", "brust"), (-58, 13), SEITE, teile=tisch(1.30, 0.52, 0.45, 1.0)),
    "eng_knie": a(eng_knie, ("oberarm", "brust"), (-58, 16), SEITE),
    "eng_fuesse": a(eng_fuesse, ("oberarm", "brust"), (-58, 16), SEITE),
    "eng_sack": a(mit_rucksack(eng_fuesse), ("oberarm", "brust"), (-58, 16), SEITE),
    "seit_knie": a(lambda k, _: seitstuetz(k, "knie"), ("flanke",), (-72, 16), (-90, 8)),
    "seit_fuesse": a(lambda k, _: seitstuetz(k, "fuesse"), ("flanke",), (-72, 16), (-90, 8)),
    "seit_bein": a(lambda k, _: seitstuetz(k, "bein"), ("flanke",), (-72, 16), (-90, 8)),
    "plank_knie": a(plank_knie, ("bauch",), (-62, 14), SEITE),
    "plank_fuesse": a(plank_fuesse, ("bauch",), (-62, 14), SEITE),
    "plank_bein": a(plank_bein, ("bauch",), (-62, 14), SEITE),
    "plank_sack": a(mit_rucksack(plank_fuesse), ("bauch",), (-62, 14), SEITE),
    "kaefer_bein": a(lambda k, s: kaefer(k, s, False), ("bauch",), (-68, 22), SEITE, wechsel=True),
    "kaefer_arm": a(lambda k, s: kaefer(k, s, True), ("bauch",), (-68, 22), SEITE, wechsel=True),
    "kaefer_hantel": a(kaefer_hantel, ("bauch",), (-68, 22), SEITE, 2, wechsel=True),
    "situp_crunch": a(lambda k, _: aufrollen(k, "crunch"), ("bauch",), (-62, 20), SEITE),
    "situp_hoch": a(lambda k, _: aufrollen(k, "hoch"), ("bauch",), (-62, 20), SEITE),
    "situp_hantel": a(lambda k, _: aufrollen(k, "hantel"), ("bauch",), (-62, 20), SEITE, 5, eine=True),
    "hocke_0": a(lambda k, _: hocke(k, False), BEINE, (-48, 12), SEITE),
    "hocke_5": a(lambda k, _: hocke(k, True), BEINE, (-48, 12), SEITE, 5),
    "hocke_hinten": a(hocke_hinten, BEINE, (-52, 12), SEITE, 5, STUHL_HINTEN),
    "kreuz_5": a(kreuzheben, BEINE, (-122, 14), SEITE, 5),
    "kreuz_ein": a(kreuzheben_ein, BEINE, (-112, 14), SEITE, 5),
    # für Tage ohne Hanteln
    "druecken_knie": a(lambda k, _: ellbogendruck(k, False), RUECK, (-118, 24), (-90, 6)),
    "druecken_lang": a(lambda k, _: ellbogendruck(k, True), RUECK, (-118, 24), (-90, 6)),
    "kobra": a(lambda k, _: kobra(k, False), RUECK, (-56, 24), (-90, 8)),
    "kobra_w": a(lambda k, _: kobra(k, True), RUECK, (-44, 26), (0, 20)),
    "arme_w": a(lambda k, _: armheben(k, False), RUECK, (-36, 30), (0, 24)),
    "arme_t": a(lambda k, _: armheben(k, True), RUECK, (-36, 30), (0, 24)),
    "wanddruck": a(wanddruck, ("schulter_r",), (34, 12), (16, 10), teile=WAND_NEBEN, ab=0.60),
    "ausfall": a(ausfallschritt, BEINE, (-52, 12), SEITE),
    "ausfall_hoch": a(hocke_hinten, BEINE, (-52, 12), SEITE, teile=STUHL_HINTEN),
    "bruecke": a(lambda k, _: bruecke(k, False), BEINE, (-62, 16), SEITE),
    "bruecke_ein": a(lambda k, _: bruecke(k, True), BEINE, (-62, 16), SEITE),
}
# Je Stufe ein Aufbau. None: Die Stufe benutzt den Film einer anderen (film in js/uebungen.js).
STUFEN = {
    "liegestuetz": ["lieg_wand", "lieg_erhoeht", "lieg_knie", "lieg_fuesse", "lieg_fuesse", "lieg_hoch", "lieg_hoch", "lieg_sack", None],
    "rudern": ["rudern_beide", "rudern_ein", "rudern_ein", None, "rudern_sack", None, None],
    "reverseflys": ["flys_0", "flys_2", "flys_2", "flys_5", "flys_5"],
    "schulterheben": ["heben_2", "heben_5", "heben_5", "heben_sack", None, None, "heben_sack"],
    "schraegheben": ["schraeg_0", "schraeg_2", "schraeg_2", "schraeg_5", "schraeg_5"],
    "aussenrotation": ["aussen_0", "aussen_2", "aussen_2", "aussen_2"],
    "schulterdruecken": ["druck_2", "druck_5", "druck_5"],
    "curls": ["curls_2", "curls_5", "curls_5", "curls_sack", None],
    "engliegestuetz": ["eng_erhoeht", "eng_knie", "eng_fuesse", "eng_fuesse", "eng_sack"],
    "seitstuetz": ["seit_knie", "seit_fuesse", "seit_bein"],
    "plank": ["plank_knie", "plank_fuesse", "plank_bein", "plank_sack", None],
    "kaefer": ["kaefer_bein", "kaefer_arm", "kaefer_arm", "kaefer_hantel"],
    "situps": ["situp_crunch", "situp_hoch", "situp_hantel"],
    "kniebeuge": ["hocke_0", "hocke_5", "hocke_5", "hocke_hinten"],
    "kreuzheben": ["kreuz_5", "kreuz_5", "kreuz_ein"],
    "ellbogendruck": ["druecken_knie", "druecken_knie", "druecken_lang", "druecken_lang"],
    "kobra": ["kobra", "kobra", "kobra_w"],
    "armheben": ["arme_w", "arme_t", "arme_t"],
    "wanddruck": ["wanddruck", None],
    "ausfallschritt": ["ausfall", "ausfall", "ausfall_hoch"],
    "bruecke": ["bruecke", "bruecke", "bruecke_ein"],
}


# ------------------------------------------------------------------ Takt, Bilder, Bildausschnitt

def takte():
    """{'rudern-0': [(Sekunden, Pegel), …]} aus js/uebungen.js"""
    hier = os.path.dirname(os.path.abspath(__file__))
    t = subprocess.run(["node", "--input-type=module", "-e",
                        "import {pathToFileURL as u} from 'node:url'; const m = await import(u(process.argv[1])); const o = {}; for (const [i, x] of Object.entries(m.UEBUNGEN)) x.stufen.forEach((s, n) => (s.film ?? n) !== n || (o[`${i}-${n}`] = s.takt ? s.takt.map(p => [p.s, p.pegel]) : null)); console.log(JSON.stringify(o))",
                        os.path.join(hier, "../../js/uebungen.js")], capture_output=True, text=True, check=True).stdout
    return {k: [tuple(p) for p in w] if w else [(2, 1), (2, 0)] for k, w in json.loads(t).items()}


def bilder(name, takt):
    """Folge (Seite, Anteil x) für eine Stufe. k = weich(x). Gleiche Anteile werden nur einmal gerendert."""
    uebung, stufe = name.rsplit("-", 1)
    u = AUFBAU[STUFEN[uebung][int(stufe)]]
    folge = []
    for seite in ("rl" if u["wechsel"] else "r"):
        vor = takt[-1][1]
        for s, pegel in takt:
            for i in range(round(s * FPS)):
                x = Fraction(i, round(s * FPS))
                folge.append((seite, Fraction(pegel) if pegel == vor else x if pegel > vor else 1 - x))
            vor = pegel
    return folge


def kodiere(datei, folge, bild):
    """Schreibt Film und Standbild. bild(b) liefert die Bildpunkte (rgb24) zu einem Eintrag der Folge."""
    fertig = {}
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{PX}x{PY}", "-r", str(FPS), "-i", "-",
                          "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "21", "-threads", "2",
                          "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", datei + ".mp4"], stdin=subprocess.PIPE)
    for b in folge:
        if b not in fertig:
            fertig[b] = bild(b)
        p.stdin.write(fertig[b])
    p.stdin.close()
    assert p.wait() == 0, datei
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", datei + ".mp4", "-frames:v", "1", "-vf", "scale=640:-2", "-q:v", "5", datei + ".jpg"], check=True)


def blick(az, el):
    """Richtung zum Betrachter, rechts und oben im Bild."""
    az, el = grad(az), grad(el)
    d = v(np.cos(az) * np.cos(el), np.sin(el), -np.sin(az) * np.cos(el))
    r = eins(np.cross(v(0, 1, 0), d))
    return d, r, np.cross(d, r)


def ecken(m, g):
    return [m + g * v(a, b, c) / 2 for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]


GELENKE = ["huefte", "schulter", "kopf"] + [x + n for x in "sehbkfz" for n in "rl"]


def alle(u, n=13):
    return [u["f"](weich(i / (n - 1)), s) for s in ("rl" if u["wechsel"] else "r") for i in range(n)]


def matte(u):
    q = np.array([p[g] for p in alle(u, 5) for g in GELENKE if p[g][1] < 0.35])
    x0, x1 = q[:, 0].min() - 0.22, q[:, 0].max() + 0.22
    if x1 - x0 < 1.25:
        m = (x0 + x1) / 2
        x0, x1 = m - 0.625, m + 0.625
    return x0, x1, 0.475


def rahmen(u, az, el):
    """Mitte und Breite des Ausschnitts (4:3), sodass Figur und Matte über die ganze Bewegung hineinpassen."""
    d, r, o = blick(az, el)
    q = [(p[g], 0.12 if g == "kopf" else 0.09) for p in alle(u) for g in GELENKE]
    if u["hantel"]:
        q += [(p["h" + n] + s * 0.17 * p["a" + n], 0.03) for p in alle(u) for n in u["wer"] for s in (-1, 1)]
    if u["ab"]:
        q = [(p, m) for p, m in q if p[1] > u["ab"]] + [(v(0, u["ab"], 0), 0.0)]
    else:
        x0, x1, z = matte(u)
        q += [(v(x, 0, s * z), 0.02) for x in (x0, x1) for s in (-1, 1)]
    q += [(e, 0.0) for m, g, _ in u["teile"] for e in ecken(m, g)]
    q += [(p["sack"], 0.24) for p in alle(u) if "sack" in p]
    X = np.array([[np.dot(p, r) - m, np.dot(p, r) + m, np.dot(p, o) - m, np.dot(p, o) + m, np.dot(p, d)] for p, m in q])
    l, re, un, ob = X[:, 0].min(), X[:, 1].max(), X[:, 2].min(), X[:, 3].max()
    breite = max(re - l, (ob - un) * PX / PY) * 1.05
    if u["ab"]:                             # Unterkante bleibt am Schnitt, frei wird es nur oben
        un = ob + 0.03 - breite * PY / PX
        ob += 0.03
    return (l + re) / 2 * r + (un + ob) / 2 * o + X[:, 4].mean() * d, breite


if __name__ == "__main__":
    T = takte()
    assert set(T) == {f"{k}-{i}" for k, s in STUFEN.items() for i, x in enumerate(s) if x}, "Stufen passen nicht zu js/uebungen.js"
    fehler, bedarf = 0, {}
    for name, u in AUFBAU.items():
        P = alle(u, 61)
        for n in "rl":
            for x, y, l in (("s", "e", OBERARM), ("e", "h", UNTERARM), ("b", "k", OBERSCHENKEL), ("k", "f", UNTERSCHENKEL)):
                d = [np.linalg.norm(p[x + n] - p[y + n]) for p in P]
                if max(abs(q - l) for q in d) > 0.012:
                    print(name, x + y + n, f"Länge {min(d):.3f} bis {max(d):.3f} statt {l}"); fehler += 1
        tief = {g: min(p[g][1] for p in P) for g in GELENKE}
        for g, y in tief.items():
            if y < (0.09 if g in ("kopf", "huefte", "schulter") else 0.022):
                print(name, g, f"zu tief: {y:.3f}"); fehler += 1
    for name, t in T.items():
        uebung, i = name.rsplit("-", 1)
        bedarf.setdefault(STUFEN[uebung][int(i)], set()).update(bilder(name, t))
    print(len(T), "Stufen,", len(AUFBAU), "Aufbauten,", sum(map(len, bedarf.values())), "verschiedene Bilder,", fehler, "Auffälligkeiten")
