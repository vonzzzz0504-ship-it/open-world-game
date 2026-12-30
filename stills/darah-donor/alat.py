"""Blender building blocks for the blood donation stills: paint, shapes, light, camera, and the blood bag.

One unit is ten centimetres in the clinic scenes. Things face -y, and z is up.
"""
import math
import random
import tempfile
from functools import cache
from pathlib import Path

import bpy  # first: it brings bmesh and mathutils along
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from PIL import Image, ImageDraw, ImageFont

BOLD = "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"
PLAIN = "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"
LIGHTS = Path(bpy.utils.resource_path("LOCAL")) / "datafiles/studiolights/world"
rad = math.radians


def start():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for made in (paint, clear, picture, bag_body, label_image):
        made.cache_clear()
    random.seed(7)


# ---------- Paint ----------
def rgb(h):
    return tuple(((c / 255 + 0.055) / 1.055) ** 2.4 if c > 10 else c / 3295 for c in bytes.fromhex(h.lstrip("#")))


@cache
def paint(color, rough=0.45, metal=0.0, coat=0.0, glass=0.0, flesh=0.0, glow=0.0, grain=0.0, grain_size=30.0, rim=None, haze=None, ior=1.45, spots=0.0):
    """A material. flesh: light soaks in. grain: small bumps. rim: a colour on grazing edges.
    haze: (colour, near, far) fades it with distance. spots: uneven shine, as on used steel."""
    m = bpy.data.materials.new(color)
    m.use_nodes = True
    n, link = m.node_tree.nodes, m.node_tree.links.new
    p, out = n["Principled BSDF"], n["Material Output"]
    base = (*rgb(color), 1)
    for key, value in {"Base Color": base, "Roughness": rough, "Metallic": metal, "IOR": ior, "Coat Weight": coat, "Coat Roughness": 0.06, "Transmission Weight": glass,
                       "Subsurface Weight": flesh, "Subsurface Radius": (1, 0.25, 0.15), "Subsurface Scale": 0.12, "Emission Color": base, "Emission Strength": glow}.items():
        p.inputs[key].default_value = value
    if grain or spots:
        noise = n.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = grain_size
        noise.inputs["Detail"].default_value = 5
        where = n.new("ShaderNodeTexCoord")
        link(where.outputs["Object"], noise.inputs["Vector"])
        if grain:
            bump = n.new("ShaderNodeBump")
            bump.inputs["Strength"].default_value = grain
            bump.inputs["Distance"].default_value = 0.02
            link(noise.outputs["Fac"], bump.inputs["Height"])
            link(bump.outputs["Normal"], p.inputs["Normal"])
        if spots:
            span = n.new("ShaderNodeMapRange")
            span.inputs["To Min"].default_value, span.inputs["To Max"].default_value = rough - spots, rough + spots
            link(noise.outputs["Fac"], span.inputs["Value"])
            link(span.outputs["Result"], p.inputs["Roughness"])
    last = p.outputs["BSDF"]
    if rim:
        edge = n.new("ShaderNodeLayerWeight")
        edge.inputs["Blend"].default_value = 0.32
        last = mix(m, edge.outputs["Facing"], last, emit(m, rim, 0.9), power=2.6)
    if haze:
        far = n.new("ShaderNodeCameraData")
        span = n.new("ShaderNodeMapRange")
        span.interpolation_type = "SMOOTHSTEP"
        span.inputs["From Min"].default_value, span.inputs["From Max"].default_value = haze[1], haze[2]
        link(far.outputs["View Z Depth"], span.inputs["Value"])
        last = mix(m, span.outputs["Result"], last, emit(m, haze[0], 1))
    if glass:  # light passes straight through, or whatever is inside stays black
        ray = n.new("ShaderNodeLightPath")
        last = mix(m, ray.outputs["Is Shadow Ray"], last, n.new("ShaderNodeBsdfTransparent").outputs[0])
    link(last, out.inputs["Surface"])
    return m


def emit(m, color, strength):
    e = m.node_tree.nodes.new("ShaderNodeEmission")
    e.inputs["Color"].default_value = (*rgb(color), 1)
    e.inputs["Strength"].default_value = strength
    return e.outputs[0]


def mix(m, amount, a, b, power=None):
    n, link = m.node_tree.nodes, m.node_tree.links.new
    if power:
        raise_ = n.new("ShaderNodeMath")
        raise_.operation = "POWER"
        raise_.inputs[1].default_value = power
        link(amount, raise_.inputs[0])
        amount = raise_.outputs[0]
    s = n.new("ShaderNodeMixShader")
    link(amount, s.inputs[0])
    link(a, s.inputs[1])
    link(b, s.inputs[2])
    return s.outputs[0]


@cache
def clear(rough=0.0, body=0.04, tint="#F4F9FA", crease=0.0):
    """Thin clear sheet: see-through, with reflections only. Used for panes, bag plastic and tubing."""
    m = bpy.data.materials.new("clear")
    m.use_nodes = True
    n, link = m.node_tree.nodes, m.node_tree.links.new
    n.remove(n["Principled BSDF"])
    see, shine, edge, add = (n.new(f"ShaderNode{k}") for k in ("BsdfTransparent", "BsdfGlossy", "Fresnel", "Math"))
    see.inputs["Color"].default_value = (*rgb(tint), 1)
    shine.inputs["Roughness"].default_value = rough
    edge.inputs["IOR"].default_value = 1.45
    add.inputs[1].default_value = body
    link(edge.outputs[0], add.inputs[0])
    if crease:
        noise, bump = n.new("ShaderNodeTexNoise"), n.new("ShaderNodeBump")
        noise.inputs["Scale"].default_value = 5
        bump.inputs["Strength"].default_value = crease
        link(noise.outputs["Fac"], bump.inputs["Height"])
        link(bump.outputs["Normal"], shine.inputs["Normal"])
    link(mix(m, add.outputs[0], see.outputs[0], shine.outputs[0]), n["Material Output"].inputs["Surface"])
    return m


@cache
def picture(image, rough=0.5, glow=0.0):
    m = bpy.data.materials.new("picture")
    m.use_nodes = True
    n, link = m.node_tree.nodes, m.node_tree.links.new
    t = n.new("ShaderNodeTexImage")
    t.image = bpy.data.images.load(image)
    p = n["Principled BSDF"]
    p.inputs["Roughness"].default_value = rough
    p.inputs["Emission Strength"].default_value = glow
    link(t.outputs["Color"], p.inputs["Base Color"])
    link(t.outputs["Color"], p.inputs["Emission Color"])
    return m


BLOOD = dict(color="#8C0A14", rough=0.22, coat=1.0, flesh=0.15)
blood = lambda **o: paint(**{**BLOOD, **o})
steel = lambda: paint("#C9CDD0", rough=0.28, metal=1.0, spots=0.1, grain_size=6)
white = lambda: paint("#E9EBEA", rough=0.38, coat=0.25)


# ---------- Shapes ----------
def put(name, data, mat=None, at=(0, 0, 0), turn=(0, 0, 0), parent=None):
    ob = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(ob)
    ob.location, ob.rotation_euler, ob.parent = at, [rad(a) for a in turn], parent
    if mat:
        data.materials.clear()
        data.materials.append(mat)
    return ob


def shape(name, bm, mat, sharp=40, **where):
    mesh = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    mesh.shade_smooth()
    if sharp:
        mesh.set_sharp_from_angle(angle=rad(sharp))
    return put(name, mesh, mat, **where)


def group(at=(0, 0, 0), turn=(0, 0, 0), parent=None):
    return put("group", None, at=at, turn=turn, parent=parent)


def box(size, mat, at=(0, 0, 0), r=0.06, **where):
    """A block with soft edges, centred on `at`. r=0 shades as if rounded: fine for walls, but glass turns into a mirror."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    ob = shape("box", bm, mat, sharp=0, at=at, **where)
    if r:
        b = ob.modifiers.new("bevel", "BEVEL")
        b.width, b.segments = min(r, min(size) * 0.49), 4
        ob.modifiers.new("normals", "WEIGHTED_NORMAL")
    return ob


def lathe(profile, mat, turns=96, bend=None, sharp=40, **where):
    """Spins (radius, height) points about z. `bend` may move each point afterwards."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        spots = [(0, 0, z)] if r < 1e-6 else [(r * math.cos(a), r * math.sin(a), z) for a in (math.tau * k / turns for k in range(turns))]
        rings.append([bm.verts.new(bend(*s) if bend else s) for s in spots])
    for a, b in zip(rings, rings[1:]):
        for k in range(turns):
            j = (k + 1) % turns
            corners = ([a[0]] if len(a) == 1 else [a[k], a[j]]) + ([b[0]] if len(b) == 1 else [b[j], b[k]])
            if len(corners) > 2:
                bm.faces.new(corners)
    return shape("lathe", bm, mat, sharp=sharp, **where)


def cyl(r, h, mat, r2=None, edge=0.03, **where):
    """A cylinder standing on its `at` point, with soft rims; r2 is the top radius."""
    r2 = r if r2 is None else r2
    e = min(edge, h * 0.45, r * 0.45, r2 * 0.45)
    curve = [rad(a) for a in (0, 22, 45, 68, 90)]
    low = [(r - e + e * math.sin(a), e - e * math.cos(a)) for a in curve]
    top = [(r2 - e + e * math.cos(a), h - e + e * math.sin(a)) for a in curve]
    return lathe([(0, 0), *low, *top, (0, h)], mat, sharp=50, **where)


def ball(r, mat, squash=(1, 1, 1), detail=4, **where):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=r)
    bmesh.ops.scale(bm, vec=squash, verts=bm.verts)
    return shape("ball", bm, mat, sharp=0, **where)


def tube(points, r, mat, straight=False, parent=None):
    c = bpy.data.curves.new("tube", "CURVE")
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.use_fill_caps, c.resolution_u = "3D", r, 6, True, 16
    s = c.splines.new("POLY" if straight else "NURBS")
    s.points.add(len(points) - 1)
    for p, at in zip(s.points, points):
        p.co = (*at, 1)
    if not straight:
        s.order_u, s.use_endpoint_u = min(4, len(points)), True
    return put("tube", c, mat, parent=parent)


def hose(points, mat, r=0.04, parent=None):
    """Clear tubing with something in it."""
    tube(points, r * 0.7, mat, parent=parent)
    tube(points, r, clear(0.08), parent=parent)


def words(text, size, mat, font=BOLD, depth=0.0, align="CENTER", **where):
    """Letters standing up, facing -y."""
    c = bpy.data.curves.new("words", "FONT")
    c.body, c.size, c.extrude, c.align_x, c.align_y = text, size, depth, align, "CENTER"
    c.font = bpy.data.fonts.load(font, check_existing=True)
    where["turn"] = tuple(a + b for a, b in zip((90, 0, 0), where.get("turn", (0, 0, 0))))
    return put("words", c, mat, **where)


def rounded(w, h, r, n=12):
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        pts += [(cx + r * math.cos(a), cy + r * math.sin(a)) for a in (rad(a0 + 90 * i / n) for i in range(n + 1))]
    return pts


def plate(loops, depth, mat, bevel=0.01, **where):
    """A flat piece standing up, from an outline and the outlines of its holes."""
    c = bpy.data.curves.new("plate", "CURVE")
    c.dimensions, c.fill_mode, c.extrude, c.bevel_depth, c.bevel_resolution = "2D", "BOTH", depth / 2 - bevel, bevel, 3
    for loop in loops:
        s = c.splines.new("POLY")
        s.points.add(len(loop) - 1)
        for p, (x, y) in zip(s.points, loop):
            p.co = (x, y, 0, 1)
        s.use_cyclic_u = True
    where["turn"] = tuple(a + b for a, b in zip((90, 0, 0), where.get("turn", (0, 0, 0))))
    return put("plate", c, mat, **where)


# ---------- Blood bag: 1.45 wide, 1.95 tall, standing on its lower edge ----------
@cache
def bag_body(lying):
    """Two sheets welded at the rim, filled in a cloth simulation: the liquid's weight makes the belly and the folds."""
    w, h, nx, nz = 1.22, 1.5, 60, 74
    bm, grid = bmesh.new(), {}
    for side in (-1, 1):
        for i in range(nx + 1):
            for j in range(nz + 1):
                u, v = 2 * i / nx - 1, 2 * j / nz - 1
                rim = i in (0, nx) or j in (0, nz)
                if rim and side == 1:
                    grid[side, i, j] = grid[-1, i, j]
                    continue
                x = u * (0.76 + 0.24 * math.sqrt(1 - 0.5 * v * v))
                z = v * (0.76 + 0.24 * math.sqrt(1 - 0.5 * u * u))
                y = 0 if rim else side * (0.005 + 0.03 * (1 - u * u) * (1 - v * v))
                grid[side, i, j] = bm.verts.new((x * w / 2, y, z * h / 2 + h / 2 + 0.16))
        for i in range(nx):
            for j in range(nz):
                bm.faces.new([grid[side, a, b] for a, b in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))])
    ob = shape("body", bm, None, sharp=0)
    pin = ob.vertex_groups.new(name="pin")
    pin.add([v.index for v in ob.data.vertices if v.co.y == 0], 1, "REPLACE")
    cloth = ob.modifiers.new("cloth", "CLOTH")
    s = cloth.settings
    s.vertex_group_mass, s.quality, s.mass = "pin", 8, 0.3
    s.tension_stiffness = s.compression_stiffness = 14
    s.shear_stiffness, s.bending_stiffness = 6, 0.05
    s.shrink_min = -0.07  # the sheets are a little larger than the rim, or nothing folds
    s.use_pressure, s.uniform_pressure_force, s.effector_weights.gravity = True, 5, 0
    if not lying:
        s.fluid_density = 1.5
    scene = bpy.context.scene
    for f in range(1, 46):
        scene.frame_set(f)
    mesh = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(ob)
    scene.frame_set(1)
    deep = max(abs(v.co.y) for v in mesh.vertices)
    for v in mesh.vertices:
        v.co.y *= (0.21 if not lying else 0.24 if v.co.y < 0 else 0.08) / deep
    assert 0.55 < max(v.co.x for v in mesh.vertices) < 0.75, "the contents left the bag"
    mesh.shade_smooth()
    return mesh


@cache
def label_image(title, kind, note):
    """A printed bag label, as a PNG path."""
    im = Image.new("RGB", (760, 760), "#F7F6F1")
    d = ImageDraw.Draw(im)
    f = lambda size, face=BOLD: ImageFont.truetype(face, size)
    d.rectangle((0, 0, 760, 96), fill="#1E2A36")
    d.text((380, 48), title, font=f(54), fill="white", anchor="mm")
    d.text((190, 300), kind, font=f(330 if len(kind) == 1 else 220), fill="#15191D", anchor="mm")
    d.text((190, 480), "Rh positif", font=f(44), fill="#15191D", anchor="mm")
    rnd, x = random.Random(3), 400
    while x < 710:
        bar = rnd.choice((4, 4, 7, 11))
        d.rectangle((x, 140, x + bar, 330), fill="#15191D")
        x += bar + rnd.choice((4, 6, 9))
    d.text((555, 360), "0 4217 88 1026", font=f(32, PLAIN), fill="#15191D", anchor="mm")
    for y, wide in ((420, 300), (456, 240), (492, 280)):
        d.rectangle((400, y, 400 + wide, y + 12), fill="#9AA3AB")
    d.line((40, 560, 720, 560), fill="#15191D", width=4)
    d.text((380, 650), note, font=f(56), fill="#15191D", anchor="mm")
    path = Path(tempfile.gettempdir()) / f"label-{title}-{kind}.png"
    im.save(path)
    return str(path)


def layered():
    """Spun blood: red cells below, a thin pale line, plasma on top."""
    m = paint(**{**BLOOD, "coat": 0.4, "ior": 1.451})  # another ior, so the plain blood keeps its own material
    n, link = m.node_tree.nodes, m.node_tree.links.new
    where, split, ramp = n.new("ShaderNodeTexCoord"), n.new("ShaderNodeSeparateXYZ"), n.new("ShaderNodeValToRGB")
    link(where.outputs["Object"], split.inputs[0])
    link(split.outputs["Z"], ramp.inputs[0])
    stops = ((0, "#8C0A14"), (0.86, "#8C0A14"), (0.868, "#F3E3C8"), (0.905, "#F3E3C8"), (0.915, "#E2A92F"), (1, "#E2A92F"))
    e = ramp.color_ramp.elements
    while len(e) < len(stops):
        e.new(0.5)
    for k, (at, color) in zip(e, stops):
        k.position, k.color = at, (*rgb(color), 1)
    link(ramp.outputs[0], n["Principled BSDF"].inputs["Base Color"])
    return m


FILL = {"darah": blood, "plasma": lambda: paint("#E2A92F", rough=0.2, coat=1.0, flesh=0.4), "trombosit": lambda: paint("#EBCB7C", rough=0.25, coat=1.0, flesh=0.5), "pisah": layered}


def bag(fill="darah", label=("DARAH DONOR", "O", "Simpan 2–6 °C"), lying=False, caps=True, **where):
    """A blood bag. Its ports are at (-0.3, 0, 2.1), (0, 0, 2.2) and (0.3, 0, 2.1)."""
    g = group(**where)
    body = bag_body(lying)
    inside = put("inside", body.copy(), FILL[fill](), parent=g)
    inside.modifiers.new("soft", "SUBSURF").render_levels = 1
    slot = lambda x, z, w: [(x + a, z + b) for a, b in rounded(w, 0.07, 0.034, 5)]
    film = clear(0.12, body=0.1, tint="#E9F1F2", crease=0.35)
    plate([[(x, z + 0.95) for x, z in rounded(1.46, 1.9, 0.17)], slot(-0.5, 0.07, 0.08), slot(0, 0.07, 0.34), slot(0.5, 0.07, 0.08), slot(-0.58, 1.82, 0.08), slot(0.58, 1.82, 0.08)], 0.035, film, parent=g)
    tube([(x, -0.022, z + 0.91) for x, z in rounded(1.3, 1.6, 0.2)] + [(0.65, -0.022, 1.51)], 0.012, film, straight=True, parent=g)
    for x, tall, color in ((-0.3, 0.32, "#E9EBEA"), (0, 0.4, "#2F7FC1"), (0.3, 0.32, "#E9EBEA")):
        cyl(0.062, tall, clear(0.1, body=0.14), at=(x, 0, 1.76), parent=g)
        if caps:
            cyl(0.085, 0.1, paint(color, rough=0.35), at=(x, 0, 1.74 + tall), parent=g)
            box((0.2, 0.03, 0.1), paint(color, rough=0.35), at=(x, 0, 1.9 + tall), r=0.012, parent=g)
    if label:
        tree = BVHTree.FromPolygons([v.co for v in body.vertices], [f.vertices for f in body.polygons])
        bm, n = bmesh.new(), 24
        uv = bm.loops.layers.uv.new()
        spots = []
        for j in range(n + 1):
            for i in range(n + 1):
                x, z = (i / n - 0.5) * 0.86, 0.5 + j / n * 0.86
                hit = tree.ray_cast(Vector((x, -2, z)), Vector((0, 1, 0)))[0]
                spots.append(bm.verts.new((x, hit.y - 0.008, z)))
        for j in range(n):
            for i in range(n):
                ids = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
                face = bm.faces.new([spots[b * (n + 1) + a] for a, b in ids])
                for loop, (a, b) in zip(face.loops, ids):
                    loop[uv].uv = (a / n, b / n)
        mesh = bpy.data.meshes.new("label")
        bm.to_mesh(mesh)
        bm.free()
        mesh.shade_smooth()
        put("label", mesh, picture(label_image(*label)), parent=g)
    return g


def again(ob, at, turn=None, parent=None):
    """Another copy of an object and everything on it, sharing the same meshes."""
    twin = ob.copy()
    bpy.context.scene.collection.objects.link(twin)
    twin.location = at
    if turn:
        twin.rotation_euler = [rad(a) for a in turn]
    if parent:
        twin.parent = parent
    for child in ob.children:
        again(child, child.location, parent=twin)
    return twin


def goo(blobs, mat, fine=0.05, **where):
    """Balls [(x, y, z, r), ...] that melt together."""
    d = bpy.data.metaballs.new("goo")
    d.resolution = d.render_resolution = fine
    d.threshold = 0.1
    for x, y, z, r in blobs:
        e = d.elements.new()
        e.co, e.radius = (x, y, z), r * 1.35
    ob = put("goo", d)
    mesh = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(ob)
    mesh.shade_smooth()
    return put("goo", mesh, mat, **where)


# ---------- Light and camera ----------
def world(name="interior", power=0.5, turn=0, backdrop=None):
    """Light from one of Blender's own room photos. backdrop: (middle, edge) colours the camera sees in its place."""
    w = bpy.data.worlds.new("world")
    bpy.context.scene.world = w
    w.use_nodes = True
    n, link = w.node_tree.nodes, w.node_tree.links.new
    photo, where, spin = n.new("ShaderNodeTexEnvironment"), n.new("ShaderNodeTexCoord"), n.new("ShaderNodeMapping")
    photo.image = bpy.data.images.load(str(LIGHTS / f"{name}.exr"))
    spin.inputs["Rotation"].default_value[2] = rad(turn)
    link(where.outputs["Generated"], spin.inputs[0])
    link(spin.outputs[0], photo.inputs[0])
    light = n["Background"]
    light.inputs["Strength"].default_value = power
    link(photo.outputs[0], light.inputs["Color"])
    if backdrop:
        path, choose, seen = n.new("ShaderNodeLightPath"), n.new("ShaderNodeMixShader"), n.new("ShaderNodeBackground")
        move, sphere, ramp = n.new("ShaderNodeMapping"), n.new("ShaderNodeTexGradient"), n.new("ShaderNodeValToRGB")
        sphere.gradient_type = "SPHERICAL"
        move.inputs["Location"].default_value = (-0.5, -0.55, 0)
        link(where.outputs["Window"], move.inputs[0])
        link(move.outputs[0], sphere.inputs[0])
        link(sphere.outputs[0], ramp.inputs[0])
        ramp.color_ramp.interpolation = "EASE"
        for k, at, color in zip(ramp.color_ramp.elements, (0.35, 1), backdrop[::-1]):
            k.position, k.color = at, (*rgb(color), 1)
        link(ramp.outputs[0], seen.inputs["Color"])
        either = n.new("ShaderNodeMath")
        either.operation = "MAXIMUM"
        link(path.outputs["Is Camera Ray"], either.inputs[0])
        link(path.outputs["Is Transmission Ray"], either.inputs[1])
        link(either.outputs[0], choose.inputs[0])
        link(light.outputs[0], choose.inputs[1])
        link(seen.outputs[0], choose.inputs[2])
        link(choose.outputs[0], n["World Output"].inputs[0])


def look(ob, at):
    ob.rotation_euler = (Vector(at) - ob.location).to_track_quat("-Z", "Y").to_euler()


def lamp(at, to, size, power, color="#FFFFFF"):
    d = bpy.data.lights.new("lamp", "AREA")
    d.shape, d.size, d.energy, d.color = "DISK", size, power, rgb(color)
    look(put("lamp", d, at=at), to)


def camera(at, to, lens=60, focus=None, fstop=4.0):
    d = bpy.data.cameras.new("camera")
    d.sensor_fit, d.sensor_height, d.lens = "VERTICAL", 36, lens
    d.clip_end = 1000
    ob = put("camera", d, at=at)
    look(ob, to)
    d.dof.use_dof = True
    d.dof.focus_distance = (Vector(focus or to) - Vector(at)).length
    d.dof.aperture_fstop = fstop
    bpy.context.scene.camera = ob


def graphics_card():
    """Turns on the NVIDIA cards and returns their kind, or None to stay on the processor."""
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA"):
        try:
            cards = [d for d in prefs.get_devices_for_type(kind) if d.type == kind]
        except ValueError:  # this build has no support for it
            continue
        if cards:
            prefs.compute_device_type = kind
            for d in prefs.devices:
                d.use = d.type == kind
            return kind


def shoot(path, samples, scale=1.0, exposure=0.0):
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    c = s.cycles
    c.device = "GPU" if graphics_card() else "CPU"
    c.samples, c.adaptive_threshold, c.use_denoising, c.denoiser = samples, 0.02, True, "OPENIMAGEDENOISE"
    c.max_bounces, c.transmission_bounces, c.transparent_max_bounces, c.glossy_bounces = 16, 16, 96, 5  # rows of clear bags need the 96
    c.caustics_reflective = c.caustics_refractive = False
    c.sample_clamp_indirect = 6
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = 1080, 1920, round(100 * scale)
    s.view_settings.view_transform, s.view_settings.look, s.view_settings.exposure = "AgX", "AgX - Medium High Contrast", exposure
    s.render.image_settings.file_format = "PNG"
    s.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
