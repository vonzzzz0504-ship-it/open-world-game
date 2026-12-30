"""Sculpts the blood bag and the worker in Blender and writes model.glb for kit.js.

Run: python model.py   (needs `pip install bpy`, Blender as a Python module)
kit.js finds the parts by object name and gives them their paint.
Blender's z is three.js's y; Blender's -y is three.js's z.
"""
import math
from pathlib import Path

import bpy  # first: it brings bmesh along
import bmesh

OUT = Path(__file__).with_name("model.glb")
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def add(name, bm, parent=None, at=(0, 0, 0), soften=0, bevel=0.0):
    mesh = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    mesh.shade_smooth()
    ob = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(ob)
    ob.parent = parent
    ob.location = at
    if bevel:
        m = ob.modifiers.new("bevel", "BEVEL")
        m.width, m.segments, m.limit_method = bevel, 3, "ANGLE"
        ob.modifiers.new("weighted", "WEIGHTED_NORMAL")
    if soften:
        ob.modifiers.new("soft", "SUBSURF").levels = soften
    return ob


def empty(name, parent=None, at=(0, 0, 0)):
    ob = bpy.data.objects.new(name, None)
    scene.collection.objects.link(ob)
    ob.parent = parent
    ob.location = at
    return ob


def lathe(profile, turns=40):
    """Spins (radius, height) points about z."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        if r < 1e-5:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((r * math.cos(a), r * math.sin(a), z)) for a in (2 * math.pi * k / turns for k in range(turns))])
    for a, b in zip(rings, rings[1:]):
        for k in range(turns):
            n = (k + 1) % turns
            face = [a[0]] if len(a) == 1 else [a[k], a[n]]
            face += [b[0]] if len(b) == 1 else [b[n], b[k]]
            bm.faces.new(face)
    return bm


def blob(size, at=(0, 0, 0), detail=4):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=1)
    for v in bm.verts:
        v.co = [c * s + o for c, s, o in zip(v.co, size, at)]
    return bm


def limb(points):
    """A soft tube through (x, y, z, radius) points: a cage for subdivision."""
    bm = bmesh.new()
    rings = [[bm.verts.new((x + r * math.cos(a), y + r * math.sin(a), z)) for a in (math.pi / 4 * k for k in range(8))] for x, y, z, r in points]
    for a, b in zip(rings, rings[1:]):
        for k in range(8):
            bm.faces.new((a[k], a[(k + 1) % 8], b[(k + 1) % 8], b[k]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1])
    return bm


# ---------- Blood bag: 6 wide, 7.5 tall, contents 5 by 6.4 starting 0.55 up ----------
def outline(w, h, r, n=14):
    pts = []
    for cx, cy, start in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        pts += [(cx + r * math.cos(a), cy + r * math.sin(a)) for a in (math.radians(start + 90 * i / n) for i in range(n + 1))]
    return pts


def contents():
    """Two sheets welded at the rim, blown up as cloth: the pull at the seam makes the folds."""
    w, h, nx, nz = 5, 6.4, 56, 70
    bm = bmesh.new()
    grid = {}
    for side in (-1, 1):
        for i in range(nx + 1):
            for j in range(nz + 1):
                u, v = 2 * i / nx - 1, 2 * j / nz - 1
                rim = i in (0, nx) or j in (0, nz)
                if rim and side == 1:
                    grid[side, i, j] = grid[-1, i, j]
                    continue
                # Square to rounded square.
                x = u * math.sqrt(1 - 0.5 * v * v) * (1 - 0.72) + u * 0.72
                z = v * math.sqrt(1 - 0.5 * u * u) * (1 - 0.72) + v * 0.72
                bulge = 0 if rim else side * 0.12 * (1 - u * u) * (1 - v * v) + side * 0.02
                grid[side, i, j] = bm.verts.new((x * w / 2, bulge, z * h / 2 + h / 2 + 0.55))
        for i in range(nx):
            for j in range(nz):
                bm.faces.new([grid[side, a, b] for a, b in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))])
    ob = add("isi", bm)
    pin = ob.vertex_groups.new(name="pin")
    edge = [v.index for v in ob.data.vertices if v.co.y == 0]
    pin.add(edge, 1, "REPLACE")
    cloth = ob.modifiers.new("cloth", "CLOTH")
    s = cloth.settings
    s.vertex_group_mass = "pin"
    s.quality = 8
    s.mass = 0.3
    s.tension_stiffness = s.compression_stiffness = 12
    s.shear_stiffness = 6
    s.bending_stiffness = 0.35
    s.shrink_min = -0.05  # sheets a little larger than the rim, or there are no folds
    s.use_pressure = True
    s.uniform_pressure_force = 9
    s.effector_weights.gravity = 0
    cloth.point_cache.frame_end = 60
    for f in range(1, 61):
        scene.frame_set(f)
    baked = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    ob.modifiers.clear()
    ob.data = baked
    scene.frame_set(1)
    deep = max(abs(v.co.y) for v in baked.vertices)
    for v in baked.vertices:
        v.co.y *= 0.78 / deep
    baked.shade_smooth()
    ob.modifiers.new("soft", "SUBSURF").levels = 1
    return ob


bag = empty("kantong")
contents().parent = bag


def plate(points, depth, y=0.0, bevel=0.03, name="", parent=None, holes=()):
    """A flat piece standing up; `holes` are cut through it."""
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions, curve.fill_mode = "2D", "BOTH"
    curve.extrude, curve.bevel_depth, curve.bevel_resolution = depth / 2 - bevel, bevel, 3
    for loop in (points, *holes):
        spline = curve.splines.new("POLY")
        spline.points.add(len(loop) - 1)
        for p, (a, b) in zip(spline.points, loop):
            p.co = (a, b, 0, 1)
        spline.use_cyclic_u = True
    ob = bpy.data.objects.new(name, curve)
    scene.collection.objects.link(ob)
    mesh = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(ob)
    for v in mesh.vertices:
        a, b, c = v.co
        v.co = (a, y - c, b)
    out = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(out)
    mesh.shade_smooth_by_angle(angle=0.6) if hasattr(mesh, "shade_smooth_by_angle") else mesh.shade_flat()
    out.parent = parent
    return out


def ring(cx, cz, rx, rz, n=20):
    return [(cx + rx * math.cos(2 * math.pi * k / n), cz + rz * math.sin(2 * math.pi * k / n)) for k in range(n)]


shift = lambda pts, dz: [(x, z + dz) for x, z in pts]
plate(shift(outline(6, 7.6, 0.95), 3.8), 0.16, name="film", parent=bag, holes=[ring(x, 0.27, 0.5 if x == 0 else 0.13, 0.1 if x == 0 else 0.13) for x in (-2.3, 0, 2.3)] + [ring(x, 7.3, 0.13, 0.13) for x in (-2.4, 2.4)])
# The welded seam: a raised double line around the contents.
seam = bpy.data.curves.new("las", "CURVE")
seam.dimensions, seam.bevel_depth, seam.bevel_resolution = "3D", 0.05, 3
for grow in (0.16, 0.34):
    line = seam.splines.new("POLY")
    pts = shift(outline(5 + grow * 2, 6.4 + grow * 2, 1 + grow), 3.75)
    line.points.add(len(pts) - 1)
    for p, (a, b) in zip(line.points, pts):
        p.co = (a, -0.09, b, 1)
    line.use_cyclic_u = True
ob = bpy.data.objects.new("las", seam)
scene.collection.objects.link(ob)
ob.parent = bag

for i, (x, tall) in enumerate(((-1.35, 1.0), (0, 1.5), (1.35, 1.0))):
    add(f"port{i}", lathe([(0, 6.9), (0.27, 6.9), (0.27, 7.5 + tall * 0.6), (0.21, 7.55 + tall * 0.6), (0.21, 7.5 + tall), (0, 7.5 + tall)], 24), bag, (x, 0, 0), bevel=0.03)
    cap = [(0, 0), (0.33, 0), (0.37, 0.05), (0.37, 0.3), (0.31, 0.38), (0.2, 0.4), (0.2, 0.55), (0, 0.55)]
    add(f"tutup{i}", lathe(cap, 24), bag, (x, 0, 7.42 + tall), bevel=0.02)
    wing = bmesh.new()  # twist-off wings
    bmesh.ops.create_cube(wing, size=1)
    for v in wing.verts:
        v.co = (v.co.x * 0.78, v.co.y * 0.09, v.co.z * 0.34)
    add(f"tutup{i}sayap", wing, bag, (x, 0, 7.42 + tall + 0.62), bevel=0.04)

# ---------- Worker: 2.05 tall, faces +x, feet on 0 ----------
man = empty("pekerja")
body = empty("badan", man)
torso = bmesh.new()
rings = []
for z, rx, ry in ((0.62, 0.2, 0.25), (0.7, 0.27, 0.32), (0.98, 0.27, 0.32), (1.24, 0.24, 0.3), (1.4, 0.15, 0.2), (1.44, 0.08, 0.1)):
    rings.append([torso.verts.new((rx * math.copysign(abs(math.cos(a)) ** 0.8, math.cos(a)), ry * math.copysign(abs(math.sin(a)) ** 0.8, math.sin(a)), z)) for a in (2 * math.pi * k / 16 for k in range(16))])
for a, b in zip(rings, rings[1:]):
    for k in range(16):
        torso.faces.new((a[k], a[(k + 1) % 16], b[(k + 1) % 16], b[k]))
torso.faces.new(rings[0])
torso.faces.new(rings[-1])
add("baju", torso, body, soften=2)
add("sabuk", lathe([(0.2, 0.7), (0.29, 0.7), (0.3, 0.72), (0.3, 0.78), (0.29, 0.8), (0.2, 0.8)], 40), body, bevel=0.01).scale = (0.95, 1.13, 1)
add("kulitLeher", blob((0.1, 0.1, 0.09), (0, 0, 1.45), 3), body)

head = empty("kepala", man, (0, 0, 1.72))
add("kulit", blob((0.25, 0.255, 0.265)), head)
add("kulitHidung", blob((0.045, 0.045, 0.04), (0.25, 0, -0.045), 3), head)
for s in (-1, 1):
    add(f"mata{s}", blob((0.02, 0.034, 0.048), (0.236, s * 0.09, 0.0), 3), head)
    add(f"kulitTelinga{s}", blob((0.05, 0.035, 0.06), (0.0, s * 0.255, -0.01), 3), head)
smile = bpy.data.curves.new("mulut", "CURVE")
smile.dimensions, smile.bevel_depth, smile.bevel_resolution = "3D", 0.011, 3
line = smile.splines.new("POLY")
line.points.add(8)
for k, p in enumerate(line.points):
    a = (k / 8 - 0.5) * 1.1
    p.co = (0.232 - 0.05 * abs(a) ** 2, 0.1 * math.sin(a) * 1.1, -0.105 - 0.035 * math.cos(a), 1)
ob = bpy.data.objects.new("mulut", smile)
scene.collection.objects.link(ob)
ob.parent = head
hat = empty("helm", head, (-0.015, 0, 0.11))
dome = lathe([(0, 0.27), (0.1, 0.262), (0.19, 0.22), (0.26, 0.14), (0.288, 0.03), (0.29, 0), (0.27, 0), (0, 0.0)], 48)
add("topi", dome, hat)
brim = lathe([(0.27, 0.03), (0.335, 0.012), (0.345, -0.004), (0.335, -0.018), (0.27, -0.01)], 48)
for v in brim.verts:
    if v.co.x > 0:
        v.co.x *= 1.1  # longer peak in front
add("topiTepi", brim, hat)
for s in (-1, 0, 1):
    ridge = bmesh.new()
    prev = None
    for k in range(17):
        a = math.pi * (0.08 + 0.84 * k / 16)
        x, z = 0.3 * math.cos(a), 0.285 * math.sin(a) - 0.005 - abs(s) * 0.022
        cur = [ridge.verts.new((x * (1 if s == 0 else 0.9), s * 0.1 + t * 0.022, z + u)) for t, u in ((-1, -0.03), (-1, 0.012), (1, 0.012), (1, -0.03))]
        if prev:
            for q in range(4):
                ridge.faces.new((prev[q], prev[(q + 1) % 4], cur[(q + 1) % 4], cur[q]))
        else:
            ridge.faces.new(cur)
        prev = cur
    ridge.faces.new(prev)
    add(f"topiAlur{s}", ridge, hat, soften=1)

for i, s in enumerate((-1, 1)):  # three.js z = -Blender y, so index 0 is on z < 0
    arm = empty(f"lengan{i}", man, (0, -s * 0.33, 1.32))
    add(f"baju{i}", limb([(0, 0, 0.05, 0.07), (0, 0, 0.02, 0.1), (0.005, 0, -0.14, 0.1), (0.015, 0, -0.3, 0.092), (0.02, 0, -0.38, 0.098), (0.02, 0, -0.4, 0.08)]), arm, soften=2)
    add(f"kulitTangan{i}", blob((0.085, 0.07, 0.095), (0.025, 0, -0.46), 3), arm)
    add(f"kulitJempol{i}", blob((0.05, 0.03, 0.035), (0.095, 0, -0.43), 3), arm)
    leg = empty(f"kaki{i}", man, (0, -s * 0.135, 0.68))
    add(f"celana{i}", limb([(0, 0, 0.06, 0.1), (0, 0, 0.0, 0.125), (0, 0, -0.25, 0.12), (0, 0, -0.48, 0.115), (0, 0, -0.5, 0.1)]), leg, soften=2)
    add(f"sepatu{i}", blob((0.17, 0.115, 0.1), (0.05, 0, -0.6), 4), leg)

# Flat soles.
for i in (0, 1):
    for v in bpy.data.objects[f"sepatu{i}"].data.vertices:
        v.co.z = max(v.co.z, -0.68)

bpy.ops.export_scene.gltf(filepath=str(OUT), export_format="GLB", export_apply=True, export_materials="NONE", export_texcoords=False, export_animations=False)

xs = [abs(v.co.x) for v in bpy.data.objects["isi"].data.vertices]
assert 2.3 < max(xs) < 2.8, "the bag's contents left the film"
print(OUT.name, OUT.stat().st_size // 1024, "KB")
