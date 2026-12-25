"""Räumliche Gliederpuppe in Blender, ganz per Skript.
  Blender --background --factory-startup --python-exit-code 1 --python koerper.py -- auftrag.json
auftrag.json: {"ziel": Ordner, "breite": 960, "bilder": [[Aufbau, Seite, Zähler, Nenner], …]}. Vorhandene Bilder werden übersprungen."""
import json
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import pose as S

A = json.load(open(sys.argv[sys.argv.index("--") + 1]))
os.makedirs(A["ziel"], exist_ok=True)
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
sc, r = bpy.context.scene, bpy.context.scene.render
r.resolution_x, r.resolution_y = A["breite"], A["breite"] * 3 // 4
r.engine = "BLENDER_EEVEE"
sc.eevee.taa_render_samples = 32
r.use_persistent_data = True
r.film_transparent = True                      # der Hintergrund kommt beim Zusammenbauen dazu
r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.compression = "PNG", "RGBA", 30
sc.view_settings.view_transform, sc.view_settings.look = "Standard", "None"

P3 = lambda p: Vector((p[0], -p[2], p[1]))      # Modell (vorn, oben, Seite) → Blender (x, y, z)


def lin(h):
    c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    return (*np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4), 1.0)


STOFFE = {}


def stoff(farbe, rau=.5, rot=()):
    """rot: Bereiche in den Koordinaten des Körperteils, je {Achse: (von, bis)}. Weicher Übergang, von > bis kehrt um."""
    s = (farbe, rau, json.dumps(rot))
    if s in STOFFE:
        return STOFFE[s]
    m = STOFFE[s] = bpy.data.materials.new(f"stoff{len(STOFFE)}")
    m.use_nodes = True
    k, b = m.node_tree, m.node_tree.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = rau
    b.inputs["Base Color"].default_value = lin(farbe)
    n, l = k.nodes, k.links

    def rechne(art, x, y):
        q = n.new("ShaderNodeMath"); q.operation = art
        l.new(x, q.inputs[0]); l.new(y, q.inputs[1])
        return q.outputs[0]
    if rot:
        xyz = n.new("ShaderNodeSeparateXYZ")
        l.new(n.new("ShaderNodeTexCoord").outputs["Object"], xyz.inputs[0])
        summe = None
        for feld in rot:
            mal = None
            for achse, (von, bis) in feld:
                q = n.new("ShaderNodeMapRange"); q.interpolation_type = "SMOOTHSTEP"
                a, z, x, y = (von, bis, 0, 1) if von < bis else (bis, von, 1, 0)
                for name, wert in (("From Min", a), ("From Max", z), ("To Min", x), ("To Max", y)):
                    q.inputs[name].default_value = wert
                l.new(xyz.outputs[achse], q.inputs["Value"])
                mal = rechne("MULTIPLY", mal, q.outputs["Result"]) if mal else q.outputs["Result"]
            summe = rechne("MAXIMUM", summe, mal) if summe else mal
        mix = n.new("ShaderNodeMix"); mix.data_type = "RGBA"
        i = [x for x in mix.inputs if x.type == "RGBA"]
        i[0].default_value, i[1].default_value = lin(farbe), lin(S.ROT)
        l.new(summe, mix.inputs[0]); l.new([x for x in mix.outputs if x.type == "RGBA"][0], b.inputs["Base Color"])
    return m


HOLZ, FUGE = "#dcb78a", "#b98a59"


def objekt(name, bm, mat, glatt=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    if glatt:
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    sc.collection.objects.link(o)
    return o


def huelle(kugeln, mat):
    """Glatte Hülle um Kugeln [(Mittelpunkt, Radius)] in örtlichen Koordinaten."""
    bm = bmesh.new()
    for c, rad in kugeln:
        bmesh.ops.create_icosphere(bm, subdivisions=4, radius=rad, matrix=Matrix.Translation(Vector(c)))
    e = bmesh.ops.convex_hull(bm, input=bm.verts[:], use_existing_faces=False)
    bmesh.ops.delete(bm, geom=list({x for x in e["geom_interior"] + e["geom_unused"] if isinstance(x, bmesh.types.BMVert)}), context="VERTS")
    gut = {x for x in e["geom"] if isinstance(x, bmesh.types.BMFace)}
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f not in gut], context="FACES_ONLY")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return objekt("teil", bm, mat)


glied = lambda l, r1, r2, mat: huelle([((0, 0, .018), r1), ((0, 0, l - .018), r2)], mat)
kugel = lambda rad, mat: huelle([((0, 0, 0), rad)], mat)


def quader(m, g, mat, rund):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation(Vector(m)) @ Matrix.Diagonal(Vector((*g, 1))))
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=rund, segments=4, affect="EDGES", profile=.5)
    return objekt("quader", bm, mat, False)


def lage(o, a, b, vorn):
    """Legt die örtliche z-Achse von a nach b, die örtliche x-Achse möglichst nach `vorn`."""
    z = (b - a).normalized()
    x = vorn - vorn.dot(z) * z
    x = x.normalized() if x.length > 1e-4 else z.orthogonal().normalized()
    o.matrix_world = Matrix.Translation(a) @ Matrix((x, z.cross(x), z)).transposed().to_4x4()


def licht(ort, energie, groesse, ziel):
    d = bpy.data.lights.new("licht", "AREA"); d.energy, d.size = energie, groesse
    o = bpy.data.objects.new("licht", d); sc.collection.objects.link(o); o.location = ort
    o.rotation_euler = (ziel - Vector(ort)).to_track_quat("-Z", "Y").to_euler()


w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = lin("#eef3f6")
w.node_tree.nodes["Background"].inputs[1].default_value = .62


def baue(u):
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    for me in list(bpy.data.meshes):
        bpy.data.meshes.remove(me)
    rot = set(u["muskeln"])
    holz, fuge, voll = stoff(HOLZ), stoff(FUGE), stoff(S.ROT)
    felder = []
    if "ruecken" in rot: felder.append([("X", (0, -.05)), ("Z", (.08, .16))])
    if "brust" in rot: felder.append([("X", (0, .05)), ("Z", (.10, .17))])
    if "bauch" in rot: felder.append([("X", (0, .05)), ("Z", (.22, .14))])
    if "nacken" in rot: felder.append([("Z", (.26, .33))])
    if "flanke" in rot: felder.append([("Y", (.02, .09)), ("Z", (.24, .15))])      # untere Seite, die den Körper trägt
    mitte = lambda l: [[("Z", (.10 * l, .32 * l)), ("Z", (.95 * l, .70 * l))]]
    T = {"becken": huelle([((0, s * .075, 0), .088) for s in (-1, 1)] + [((0, 0, .10), .085)],
                          stoff(HOLZ, .5, ([[("X", (0, .05))]] if "bauch" in rot else []) + ([[("Y", (.02, .09))]] if "flanke" in rot else []) + ([[("X", (-.01, -.05))]] if "po" in rot else []))),
         "bauch": kugel(.088, stoff(FUGE, .5, [[("X", (0, .05))]] if "bauch" in rot else [[("Y", (.0, .05))]] if "flanke" in rot else [])),
         # Ursprung des Brustkorbs ist die Taille
         "brust": huelle([((0, s * .05, .07), .085) for s in (-1, 1)] + [((.012, s * .09, .21), .098) for s in (-1, 1)] + [((0, s * .12, .30), .052) for s in (-1, 1)], stoff(HOLZ, .5, felder)),
         "hals": glied(.20, .048, .044, voll if "nacken" in rot else fuge), "kopf": huelle([((0, 0, -.02), .082), ((.012, 0, .05), .096)], holz)}
    for n in "rl":
        T.update({"o" + n: glied(S.OBERARM, .052, .042, stoff(HOLZ, .5, mitte(S.OBERARM) if "oberarm" in rot else [])), "u" + n: glied(S.UNTERARM, .043, .03, holz),
                  "S" + n: kugel(.062, voll if "schulter" in rot or "schulter_" + n in rot else fuge), "E" + n: kugel(.042, fuge), "H" + n: kugel(.044, holz),
                  "t" + n: glied(S.OBERSCHENKEL, .082, .056, stoff(HOLZ, .5, mitte(S.OBERSCHENKEL) if "oberschenkel" in rot else [])), "w" + n: glied(S.UNTERSCHENKEL, .057, .037, holz),
                  "K" + n: kugel(.056, fuge), "B" + n: kugel(.083, fuge), "F" + n: kugel(.042, fuge), "z" + n: glied(.19, .044, .032, holz)})
        if u["hantel"] and n in u["wer"] and not (u["eine"] and n == "l"):
            g, bm = 1.0 if u["hantel"] == 5 else .74, bmesh.new()
            bmesh.ops.create_cone(bm, cap_ends=True, segments=32, radius1=.014, radius2=.014, depth=.2)
            for s in (-1, 1):
                bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=.062 * g, radius2=.062 * g, depth=.085 * g, matrix=Matrix.Translation((0, 0, s * (.085 + .04 * g))))
            T["G" + n] = objekt("hantel", bm, stoff("#22324a", .35), False)
        if "nacken" in rot:                     # Trapezmuskel vom Hals zur Schulter
            T["N" + n] = glied(.18, .046, .034, voll)
    probe = u["f"](0, "r")
    if "sack" in probe:
        T["sack"], gurt = quader((0, 0, -.01), (.17, .28, .30), stoff(S.LINIE, .8), .045), stoff("#b88f16", .8)
        if "griff" in probe:
            T["griff"] = huelle([((0, -.05, 0), .014), ((0, .05, 0), .014)], gurt)
        else:                                   # Gurte in den Koordinaten des Brustkorbs
            for s in (-1, 1):
                w = [(-.11, s * .09, .31), (-.02, s * .10, .365), (.075, s * .10, .32), (.118, s * .10, .20), (.075, s * .155, .10), (-.05, s * .15, .05), (-.11, s * .11, .04)]
                for i in range(len(w) - 1):
                    T[f"gurt{s}{i}"] = huelle([(w[i], .015), (w[i + 1], .015)], gurt)
    x0, x1, z = S.matte(u)
    quader(((x0 + x1) / 2, 0, -.01), (x1 - x0, 2 * z, .02), stoff(S.MATTE, .8), .008)
    for m, g, farbe in u["teile"]:
        quader(P3(m), (g[0], g[2], g[1]), stoff(farbe), .018 if min(g) > .06 else .008)
    m, breite = S.rahmen(u, *u["raum"])
    breite = float(breite)                      # numpy-Zahl mal Vector ergäbe sonst ein numpy-Feld
    d, _, _ = S.blick(*u["raum"])
    ziel = P3(m)
    kam = bpy.data.cameras.new("kamera"); K = bpy.data.objects.new("kamera", kam); sc.collection.objects.link(K); sc.camera = K
    kam.lens, kam.clip_end = 85, 60
    K.location = ziel + breite * 1.10 * kam.lens / kam.sensor_width * P3(d)
    K.rotation_euler = (ziel - K.location).to_track_quat("-Z", "Y").to_euler()
    # Das Licht wandert mit der Kamera, damit alle Übungen gleich hell sind.
    h = P3(d); h.z = 0; h.normalize(); q = Vector((-h.y, h.x, 0))
    licht(ziel + 2.4 * h + 1.1 * q + Vector((0, 0, 2.7)), 125, 2.2, ziel)
    licht(ziel + 1.2 * h - 2.8 * q + Vector((0, 0, 1.5)), 45, 3.0, ziel)
    return T


def stelle(T, u, p):
    p = {k: P3(q) for k, q in p.items() if k != "ruecken"}
    h, t, s, vorn = p["huefte"], p["taille"], p["schulter"], p["vorn"]
    quer = p["quer"]
    v1 = quer.cross(t - h)
    v1 = v1 if v1.dot(vorn) >= 0 else -v1
    lage(T["becken"], h, t, v1); lage(T["brust"], t, s, vorn)
    T["bauch"].matrix_world = T["brust"].matrix_world.copy()
    lage(T["hals"], s - .03 * (s - t).normalized(), p["kopf"], vorn); lage(T["kopf"], p["kopf"], p["kopf"] + (p["kopf"] - s), vorn)
    for n in "rl":
        for g, x, y in (("o", "s", "e"), ("u", "e", "h"), ("t", "b", "k"), ("w", "k", "f"), ("z", "f", "z")):
            lage(T[g + n], p[x + n], p[y + n], Vector((.3, 0, 1)) if g == "z" else Vector((1, 0, .2)))
        for g, x in (("S", "s"), ("E", "e"), ("H", "h"), ("K", "k"), ("B", "b"), ("F", "f")):
            T[g + n].matrix_world = Matrix.Translation(p[x + n])
        if "N" + n in T:
            lage(T["N" + n], s + .05 * (s - t).normalized(), p["s" + n], vorn)
        if "G" + n in T:
            o = (p["hr"] + p["hl"]) / 2 if u["eine"] else p["h" + n]
            lage(T["G" + n], o, o + p["a" + n], Vector((0, 0, 1)))
    if "sack" in T:
        auf, sv = p.get("sackauf", Vector((0, 0, 1))), p.get("sackvorn", Vector((1, 0, 0)))
        lage(T["sack"], p["sack"], p["sack"] + auf, sv)
        if "griff" in T:
            lage(T["griff"], p["griff"] - .03 * auf, p["griff"] + auf, sv)
        for g in T:
            if g.startswith("gurt"):
                T[g].matrix_world = T["brust"].matrix_world.copy()


zuletzt = None
for name, seite, z, n in A["bilder"]:
    datei = os.path.join(A["ziel"], f"{name}_{seite}_{z}_{n}.png")
    if os.path.exists(datei):
        continue
    u = S.AUFBAU[name]
    if name != zuletzt:
        T, zuletzt = baue(u), name
    stelle(T, u, u["f"](S.weich(z / n), seite))
    r.filepath = datei + ".teil.png"            # erst fertig, dann unter dem richtigen Namen
    bpy.ops.render.render(write_still=True)
    os.replace(datei + ".teil.png", datei)
