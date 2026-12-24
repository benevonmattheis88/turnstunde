"""Räumliche Gliederpuppe in Blender, ganz per Skript.
Blender --background --factory-startup --python-exit-code 1 --python koerper.py -- rudern ZIELORDNER [Bildnummern]"""
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import pose as S

arg = sys.argv[sys.argv.index("--") + 1:]
NAME, ZIEL = arg[0], arg[1]
U = S.UEBUNG[NAME]
N = U["dauer"] * S.FPS
BILDER = [int(x) for x in arg[2].split(",")] if len(arg) > 2 else range(N)
os.makedirs(ZIEL, exist_ok=True)

for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
sc, r = bpy.context.scene, bpy.context.scene.render
r.resolution_x, r.resolution_y = S.PX, S.PY
r.engine = "BLENDER_EEVEE"
sc.eevee.taa_render_samples = 48
r.use_persistent_data = True
r.film_transparent = True                      # der Hintergrund kommt beim Zusammenbauen dazu
r.image_settings.file_format, r.image_settings.color_mode = "PNG", "RGBA"
sc.view_settings.view_transform, sc.view_settings.look = "Standard", "None"

P3 = lambda p: Vector((p[0], -p[2], p[1]))          # Modell (vorn, oben, Seite) → Blender (x, y, z)


def lin(h):
    c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    return (*np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4), 1.0)


def stoff(name, farbe, rau=.5, rot=None):
    """rot = (Achse, von, bis, zVon, zBis): weicher roter Bereich in den Koordinaten des Körperteils."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    k, b = m.node_tree, m.node_tree.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = rau
    b.inputs["Base Color"].default_value = lin(farbe)
    if rot:
        n, l = k.nodes, k.links
        xyz = n.new("ShaderNodeSeparateXYZ")
        l.new(n.new("ShaderNodeTexCoord").outputs["Object"], xyz.inputs[0])

        def bereich(ausgang, a, z):
            q = n.new("ShaderNodeMapRange")
            q.interpolation_type = "SMOOTHSTEP"
            q.inputs["From Min"].default_value, q.inputs["From Max"].default_value = a, z
            l.new(xyz.outputs[ausgang], q.inputs["Value"])
            return q.outputs["Result"]
        mal = n.new("ShaderNodeMath"); mal.operation = "MULTIPLY"
        l.new(bereich("X", rot[0], rot[1]), mal.inputs[0]); l.new(bereich("Z", rot[2], rot[3]), mal.inputs[1])
        mix = n.new("ShaderNodeMix"); mix.data_type = "RGBA"
        mix.inputs["A"].default_value, mix.inputs["B"].default_value = lin(farbe), lin(S.ROT)
        l.new(mal.outputs[0], mix.inputs["Factor"]); l.new(mix.outputs["Result"], b.inputs["Base Color"])
    return m


HOLZ = "#dcb78a"
holz, gelenk, rot = stoff("holz", HOLZ), stoff("gelenk", "#b98a59"), stoff("rot", S.ROT)
eisen, gelb, blau = stoff("eisen", "#22324a", .35), stoff("gelb", S.LINIE), stoff("matte", S.MATTE, .8)
brustkorb = stoff("brustkorb", HOLZ, .5, (.0, -.05, .03, .10) if U["muskel"] == "ruecken" else (.0, .05, .06, .12))


def objekt(name, bm, mat, glatt=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    if glatt:
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    sc.collection.objects.link(o)
    return o


def huelle(name, kugeln, mat):
    """Glatte Hülle um Kugeln [(Mittelpunkt, Radius)] in örtlichen Koordinaten."""
    bm = bmesh.new()
    for c, rad in kugeln:
        bmesh.ops.create_icosphere(bm, subdivisions=4, radius=rad, matrix=Matrix.Translation(Vector(c)))
    e = bmesh.ops.convex_hull(bm, input=bm.verts[:], use_existing_faces=False)
    bmesh.ops.delete(bm, geom=list({x for x in e["geom_interior"] + e["geom_unused"] if isinstance(x, bmesh.types.BMVert)}), context="VERTS")
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f not in set(x for x in e["geom"] if isinstance(x, bmesh.types.BMFace))], context="FACES_ONLY")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return objekt(name, bm, mat)


glied = lambda name, l, r1, r2, mat=None: huelle(name, [((0, 0, .018), r1), ((0, 0, l - .018), r2)], mat or holz)
kugel = lambda name, rad, mat=None: huelle(name, [((0, 0, 0), rad)], mat or gelenk)


def quader(name, m, g, mat, rund=.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation(Vector(m)) @ Matrix.Diagonal(Vector((*g, 1))))
    if rund:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=rund, segments=4, affect="EDGES", profile=.5)
    return objekt(name, bm, mat, False)


def achse(o, a, b, vorn=Vector((1, 0, 0))):
    """Legt die örtliche z-Achse von a nach b, die örtliche x-Achse möglichst nach `vorn`."""
    z = (b - a).normalized()
    x = (vorn - vorn.dot(z) * z).normalized()
    o.matrix_world = Matrix.Translation(a) @ Matrix((x, z.cross(x), z)).transposed().to_4x4()


T = {"becken": huelle("becken", [((0, s * .075, .0), .088) for s in (-1, 1)] + [((0, 0, .10), .085)], holz),
     "bauch": kugel("bauch", .088),
     "brust": huelle("brust", [((0, s * .05, .24), .085) for s in (-1, 1)] + [((.012, s * .09, .38), .098) for s in (-1, 1)] + [((0, s * .12, .47), .052) for s in (-1, 1)], brustkorb),
     "hals": glied("hals", .20, .048, .044, gelenk), "kopf": huelle("kopf", [((0, 0, -.02), .082), ((.012, 0, .05), .096)], holz)}
# Der Brustkorb beginnt an der Hüfte; für die Farbe zählt die Höhe über dem Rumpfanfang.
brustkorb.node_tree.nodes["Map Range.001"].inputs["From Min"].default_value += .20
brustkorb.node_tree.nodes["Map Range.001"].inputs["From Max"].default_value += .22
for n in "rl":
    T.update({"o" + n: glied("oberarm", S.OBERARM, .052, .042), "u" + n: glied("unterarm", S.UNTERARM, .043, .03), "S" + n: kugel("schulter", .062, rot),
              "E" + n: kugel("ellbogen", .042), "H" + n: kugel("hand", .044, holz), "t" + n: glied("oberschenkel", S.OBERSCHENKEL, .082, .056),
              "w" + n: glied("unterschenkel", S.UNTERSCHENKEL, .057, .037), "K" + n: kugel("knie", .056), "B" + n: kugel("huefte", .083), "F" + n: kugel("fuss", .042),
              "z" + n: glied("fuss", .19, .044, .032)})
    if U["hanteln"]:
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=32, radius1=.014, radius2=.014, depth=.2)
        for s in (-1, 1):
            bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=.062, radius2=.062, depth=.085, matrix=Matrix.Translation((0, 0, s * .125)))
        T["G" + n] = objekt("hantel", bm, eisen, False)

quader("matte", (U["matte"][0], 0, -.01), (U["matte"][1], .95, .02), blau, .008)
if U["bank"]:
    x, y = S.KANTE[:2]
    quader("sitz", (x + .25, 0, y - .035), (.52, 1.0, .07), gelb, .02)
    for a in (.06, .44):
        for b in (-.42, .42):
            quader("bein", (x + a, b, (y - .07) / 2), (.05, .05, y - .07), gelb, .008)

w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = lin("#eef3f6")
w.node_tree.nodes["Background"].inputs[1].default_value = .62


def licht(ort, energie, groesse, ziel=(0.3, 0, .7)):
    d = bpy.data.lights.new("licht", "AREA"); d.energy, d.size = energie, groesse
    o = bpy.data.objects.new("licht", d); sc.collection.objects.link(o); o.location = ort
    o.rotation_euler = (Vector(ziel) - Vector(ort)).to_track_quat("-Z", "Y").to_euler()


licht((1.2, -2.6, 3.4), 120, 2.2)
licht((-2.8, -1.0, 2.2), 40, 3.0)
kam = bpy.data.cameras.new("kamera"); K = bpy.data.objects.new("kamera", kam); sc.collection.objects.link(K); sc.camera = K
mitte = P3(U["mitte"])
azimut, hoehe = (np.radians(-118), np.radians(20)) if U["muskel"] == "ruecken" else (np.radians(-58), np.radians(13))
kam.lens = 70
abstand = U["breite"] * 1.08 * kam.lens / kam.sensor_width
K.location = mitte + abstand * Vector((np.cos(azimut) * np.cos(hoehe), np.sin(azimut) * np.cos(hoehe), np.sin(hoehe)))
K.rotation_euler = (mitte - K.location).to_track_quat("-Z", "Y").to_euler()

for i in BILDER:
    p = {k: P3(q) for k, q in U["f"](i / S.FPS).items()}
    h, s = p["huefte"], p["schulter"]
    a = (s - h).normalized()
    vorn = Vector((a.z, 0, -a.x))                      # Bauchseite
    for k in ("becken", "brust"):
        achse(T[k], h, s, vorn)
    T["bauch"].matrix_world = Matrix.Translation(h + .17 * a)
    achse(T["hals"], s - .03 * a, p["kopf"], vorn); achse(T["kopf"], p["kopf"], p["kopf"] + (p["kopf"] - s), vorn)
    for n in "rl":
        for g, x, y in (("o", "s", "e"), ("u", "e", "h"), ("t", "b", "k"), ("w", "k", "f"), ("z", "f", "z")):
            achse(T[g + n], p[x + n], p[y + n], Vector((.3, 0, 1)) if g == "z" else Vector((1, 0, .2)))
        for g, x in (("S", "s"), ("E", "e"), ("H", "h"), ("K", "k"), ("B", "b"), ("F", "f")):
            T[g + n].matrix_world = Matrix.Translation(p[x + n])
        if U["hanteln"]:
            achse(T["G" + n], p["h" + n], p["h" + n] + Vector((1, 0, 0)), Vector((0, 0, 1)))
    r.filepath = os.path.join(ZIEL, f"{i:04d}.png")
    bpy.ops.render.render(write_still=True)
