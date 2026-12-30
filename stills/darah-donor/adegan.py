"""The key stills of the blood donation story, modelled, lit and rendered in Blender.

Run: python adegan.py OUT_FOLDER [--samples 128] [--scale 1] [--tag v3] 1 2 3 ...   (needs `pip install bpy pillow`)
"""
import argparse
import time

from alat import *


def clinic(floor=-8.0, back=16.0, dado=1.6):
    """A plain Indonesian clinic room, out of focus behind the subject: cream wall, green dado, daylight from the left."""
    box((80, 0.4, dado - floor), paint("#7FA99B", rough=0.55, coat=0.1), at=(0, back, (dado + floor) / 2), r=0)
    box((80, 0.4, 40), paint("#E6DFCD", rough=0.85), at=(0, back + 0.02, dado + 20), r=0)
    box((80, 0.5, 0.22), paint("#56796E", rough=0.5), at=(0, back, dado), r=0.04)
    box((80, 80, 0.4), paint("#B9B6AB", rough=0.18, coat=0.3, spots=0.06, grain_size=0.6), at=(0, back - 40, floor - 0.2), r=0)
    lamp((-18, 0, floor + 20), (0, 2, 0), 9, 9000, "#FFF0DA")


def table(deep=8.0):
    box((40, deep + 6, 0.5), paint("#D5D6D1", rough=0.2, coat=0.4, spots=0.06, grain_size=3), at=(0, deep / 2 - 3, -0.25), r=0.07)


def gelas():
    """1. A glass lies on its side and the blood stays put: it has set."""
    world("interior", 0.5, turn=200)
    clinic(dado=1.9)
    table(5)
    # Tumbler, built upright and then laid down with its mouth towards us.
    g = group(at=(-0.5, 0.45, 0.442), turn=(0, 86.4, -38))
    lathe([(0, 0), (0.36, 0), (0.4, 0.03), (0.415, 0.08), (0.5, 1.36), (0.495, 1.39), (0.48, 1.4), (0.465, 1.385), (0.385, 0.16), (0.36, 0.13), (0, 0.12)], paint("#FFFFFF", rough=0.0, glass=1.0, ior=1.45), parent=g)

    def sag(x, y, z):
        if z < 0.8:
            return x, y, z
        edge = 1 - (math.hypot(x, y) / 0.45) ** 4
        lump = 0.03 * math.sin(9 * x + 1) * math.cos(11 * y) + 0.014 * math.sin(23 * x + 17 * y)
        return x, y, z + 0.13 * (x + 0.15) + lump * edge + 0.05 * edge
    top = [(0.4445 * k / 40, 0.86 - 0.06 * (k / 40) ** 10) for k in range(39, -1, -1)]
    lathe([(0, 0.118), (0.37, 0.128), (0.39, 0.17), *[(0.39 + 0.047 * k / 12, 0.17 + 0.64 * k / 12) for k in range(1, 13)], *top], paint("#7E0912", rough=0.2, coat=0.6, flesh=0.2), bend=sag, parent=g)
    for x, y, r in ((0.86, -0.85, 0.05), (1.0, -0.7, 0.026)):
        ball(r, blood(), squash=(1, 1, 0.4), at=(x, y, 0))
    # Wall clock: a quarter of an hour has gone.
    c = group(at=(1.15, 15.7, 3.75))
    lathe([(0, 0), (1.36, 0), (1.42, 0.06), (1.42, 0.28), (1.36, 0.34), (1.28, 0.28), (1.27, 0.16), (0, 0.16)], paint("#23282C", rough=0.35, coat=0.4), turn=(90, 0, 0), parent=c)
    lathe([(0, 0.17), (1.26, 0.17)], paint("#F5F3EC", rough=0.6), turn=(90, 0, 0), parent=c)
    for k in range(12):
        a = math.tau * k / 12
        box((0.08, 0.03, 0.24 if k % 3 == 0 else 0.13), paint("#23282C"), at=(1.07 * math.sin(a), -0.19, 1.07 * math.cos(a)), turn=(0, math.degrees(a), 0), r=0, parent=c)
    for a, size, thick in ((67, 0.66, 0.12), (90, 0.98, 0.08)):  # a quarter past two
        box((thick, 0.03, size), paint("#23282C"), at=(size / 2 * math.sin(rad(a)), -0.22, size / 2 * math.cos(rad(a))), turn=(0, a, 0), r=0.01, parent=c)
    lamp((4.5, 1.5, 5), (0, 0, 0.4), 2.5, 620)
    camera((0.2, -7.4, 1.95), (0.1, 0, 0.85), lens=64, focus=(0.1, -0.1, 0.5), fstop=1.3)


def goyang():
    """3. The bag rides on a rocker while the donor's blood runs in."""
    world("interior", 0.5, turn=160)
    clinic(dado=3)
    table(4.5)
    box((2.5, 2.6, 0.62), paint("#E4E7E6", rough=0.4, coat=0.2), at=(0, 0, 0.36), r=0.16)
    box((2.56, 2.66, 0.1), paint("#2B6C8F", rough=0.4), at=(0, 0, 0.12), r=0.04)
    box((1.4, 0.05, 0.36), paint("#10181C", rough=0.15, coat=1.0), at=(-0.35, -1.3, 0.4), r=0.02)
    words("312 mL", 0.24, paint("#7CF2C6", glow=4.0), at=(-0.35, -1.335, 0.4))
    for x, color in ((0.62, "#3FAE6B"), (0.86, "#C9CDD0")):
        cyl(0.075, 0.05, paint(color, rough=0.4), at=(x, -1.29, 0.4), turn=(90, 0, 0))
    cyl(0.16, 0.36, steel(), at=(0, 0, 0.62))
    tray = group(at=(0, 0, 1.12), turn=(13, -7, 0))
    metal = paint("#BFC6CA", rough=0.32, metal=0.6, spots=0.08, grain_size=5)
    box((2.3, 2.75, 0.07), metal, r=0.03, parent=tray)
    for x, y, sx, sy in ((0, 1.36, 2.3, 0.06), (0, -1.36, 2.3, 0.06), (1.13, 0, 0.06, 2.75), (-1.13, 0, 0.06, 2.75)):
        box((sx, sy, 0.22), metal, at=(x, y, 0.08), r=0.028, parent=tray)
    bag(lying=True, at=(0, -1.18, 0.13), turn=(-90, 0, 0), caps=False, parent=tray)
    hose([(0, 0.93, 1.47), (0, 1.2, 1.55), (0.02, 1.6, 1.9), (0.1, 2.1, 1.6), (0.5, 2.6, 0.5), (1.2, 3.4, 0.6), (1.9, 5.0, 2.4), (1.9, 8.0, 2.9)], blood(), r=0.05)
    # Donor chair, far behind.
    hide = paint("#27607F", rough=0.45, coat=0.15, grain=0.15)
    box((4.4, 5, 1.3), hide, at=(-0.9, 10, 0.4), r=0.5)
    box((4.4, 1.3, 6), hide, at=(-0.9, 12.8, 3.6), turn=(-20, 0, 0), r=0.6)
    box((1.1, 5, 0.6), hide, at=(1.9, 9.6, 2.4), r=0.28)
    lamp((3.5, -4, 7), (0, 0, 1), 3, 700)
    camera((1.7, -9.0, 4.2), (0.02, 0.1, 1.5), lens=62, focus=(0, -0.6, 1.2), fstop=1.8)


# ---------- Inside the blood: one unit is about four thousandths of a millimetre ----------
def cell(at, turn, haze, r=1.0):
    """A red cell in its measured resting shape (Evans and Fung, 1972)."""
    side = [(k / 40, 2 * math.sqrt(1 - (k / 40) ** 2) * (0.0518 + 2.0026 * (k / 40) ** 2 / 4 - 4.491 * (k / 40) ** 4 / 16)) for k in range(41)]
    skin = paint("#B3101C", rough=0.5, coat=0.12, flesh=0.45, rim="#FF6A55", haze=haze, grain=0.12, grain_size=9)
    ob = lathe([(0, -side[0][1]), *[(x, -z) for x, z in side[1:-1]], (1, 0), *[(x, z) for x, z in side[-2:0:-1]], (0, side[0][1])], skin, sharp=0, at=at, turn=turn)
    ob.scale = (r, r, r)


def drift(haze, clear_of, count=26, near=5, far=34, seed=4):
    """Red cells at random behind the subject, kept off the spots in `clear_of` [(x, z, radius), ...]."""
    rnd = random.Random(seed)
    placed = []
    while len(placed) < count:
        y = rnd.uniform(near, far)
        x, z = rnd.uniform(-0.28, 0.28) * (y + 16), rnd.uniform(-0.5, 0.5) * (y + 16)
        k = 16 / (y + 16)
        if any(math.hypot(x * k - a, z * k - b) < r for a, b, r in clear_of) or any(math.dist((x, y, z), p) < 2.2 for p in placed):
            continue
        placed.append((x, y, z))
        cell((x, y, z), [rnd.uniform(0, 360) for _ in range(3)], haze)


def ion(at, haze, r=0.62):
    """A calcium ion, with its symbol on the side we see."""
    ball(r, detail=5, mat=paint("#2C7BE5", rough=0.42, rim="#9FD4FF", glow=0.25, haze=haze), at=at)
    words("Ca", r * 0.85, paint("#FFFFFF", glow=0.8), at=(at[0], at[1] - r * 1.04, at[2]), depth=0.01)


def citrate(at, turn, haze, s=1.0):
    """Citrate as a ball model: three arms that close around one ion at the group's centre."""
    g = group(at=at, turn=turn)
    g.scale = (s, s, s)
    carbon, oxygen, stick = paint("#E9A21B", rough=0.25, coat=0.8, haze=haze), paint("#FFD978", rough=0.25, coat=0.8, haze=haze), paint("#C98412", rough=0.35, haze=haze)
    atom = lambda p, r, m: ball(r, m, at=p, parent=g, detail=5)
    core = (0, 0, -2.0)
    atom(core, 0.36, carbon)
    atom((0, 0, -1.22), 0.3, oxygen)
    tube([core, (0, 0, -1.22)], 0.12, stick, straight=True, parent=g)
    for k in range(3):
        a = math.tau * k / 3 + 0.5
        p = lambda r, z: (r * math.cos(a), r * math.sin(a), z)
        bend, end, grip, tail = p(1.1, -2.1), p(1.62, -1.15), p(1.12, -0.35), p(2.3, -0.85)
        tube([core, bend, end, grip], 0.12, stick, straight=True, parent=g)
        tube([end, tail], 0.12, stick, straight=True, parent=g)
        for spot, r, m in ((bend, 0.32, carbon), (end, 0.32, carbon), (grip, 0.32, oxygen), (tail, 0.3, oxygen)):
            atom(spot, r, m)
    return g


def sitrat():
    """2. Citrate grips calcium, so the blood has nothing left to clot with."""
    haze = ("#7A1512", 17, 46)
    world("studio", 0.7, turn=40, backdrop=("#C23A2E", "#4A0A0C"))
    citrate((0.05, 0, 0.75), (28, 12, 0), haze, 1.15)
    ion((0.05, 0, 0.75), haze, 0.74)
    citrate((-1.95, 4.5, 4.6), (150, 30, 40), haze)
    ion((-1.95, 4.5, 4.6), haze)
    citrate((2.3, 5, -4.0), (20, -60, 10), haze)
    ion((2.3, 5, -4.0), haze)
    ion((1.75, 1.2, 3.7), haze)
    ion((-2.2, 2, -3.1), haze)
    drift(haze, [(0.05, 0.0, 2.6), (-1.5, 3.6, 1.2), (1.75, 3.5, 0.8), (1.8, -3.1, 1.4), (-2, -2.8, 0.8)], count=40)
    cell((-2.6, -6, 1.6), (60, 30, 0), haze, 0.8)
    cell((2.3, -6.5, -2.9), (80, -40, 0), haze, 0.8)
    lamp((-7, -7, 9), (0, 0, 0), 4, 2200, "#FFE9D6")
    lamp((8, 5, 3), (0, 0, 0), 4, 2600, "#FF8A6A")
    camera((0, -16, 0), (0, 0, 0), lens=54, focus=(0, -0.6, 0.6), fstop=0.22)


def gula():
    """4. Sugar among the red cells: their food."""
    haze = ("#C98A2B", 17, 50)
    world("studio", 0.9, turn=40, backdrop=("#F4C766", "#8F5312"))
    grain = paint("#FFFFFF", rough=0.28, glass=0.4, coat=0.5, ior=1.5, grain=0.5, grain_size=11)
    for at, turn in (((-1.35, 0, 2.0), (52, 14, 0)), ((1.45, 1.5, 0.5), (66, -24, 0)), ((-0.75, -0.5, -1.35), (58, -10, 0)), ((1.6, 2.5, 3.9), (70, 30, 0)), ((1.5, 0.5, -3.4), (55, 24, 0)), ((-2.1, 3, -4.0), (62, 40, 0))):
        cell(at, turn, haze, 1.15)
    rnd = random.Random(11)
    spots = [(-1.3, -0.75, 2.2, 0.36), (-1.0, -0.95, 1.75, 0.24), (1.35, 0.6, 0.75, 0.33), (-0.7, -1.3, -1.1, 0.4), (-1.15, -1.25, -1.55, 0.22), (1.45, -0.35, -3.1, 0.34), (0.35, -1.5, 0.75, 0.3), (0.15, -1, 3.4, 0.36), (-2.0, -1, 0.35, 0.24),
             (2.05, -1, -1.4, 0.3), (-1.9, 0, 4.4, 0.32), (0.45, 0, -4.6, 0.3), (0.55, 1, 5.2, 0.26), (2.3, 0, 2.4, 0.22), (-0.2, 0, -2.9, 0.2)]
    for x, y, z, s in spots:
        box((s * 2, s * 1.6, s * 1.6), grain, at=(x, y, z), r=s * 0.12, turn=[rnd.uniform(0, 90) for _ in range(3)])
    drift(haze, [(-1.3, 2, 1.4), (1.3, 0.5, 1.3), (-0.7, -1.3, 1.4)], count=20, near=8)
    lamp((-7, -7, 9), (0, 0, 0), 4, 2400, "#FFF6E4")
    lamp((8, 6, 4), (0, 0, 0), 4, 2600, "#FFD08A")
    camera((0, -16, 0), (0, 0, 0), lens=54, focus=(-0.6, -0.9, 0.4), fstop=0.3)


def dingin():
    """6. A platelet in the cold: the smooth disc balls up and grows arms."""
    haze = ("#7DB6CF", 17, 48)
    world("studio", 0.9, turn=40, backdrop=("#D8F0F8", "#4F93B4"))
    rnd = random.Random(5)
    skin = paint("#E8CFA6", rough=0.42, coat=0.4, flesh=0.5, rim="#F4FBFF", haze=haze, grain=0.5, grain_size=9)

    def ruined(at, s, seed, arms):
        r = random.Random(seed)
        blobs = [(r.uniform(-0.55, 0.55), r.uniform(-0.4, 0.4), r.uniform(-0.45, 0.45), r.uniform(0.38, 0.62)) for _ in range(13)]
        for k in range(arms):
            up = 1 - 2 * (k + 0.5) / arms
            a = k * 2.39996 + r.uniform(-0.3, 0.3)
            d = Vector((math.cos(a) * math.sqrt(1 - up * up), 0.75 * math.sin(a) * math.sqrt(1 - up * up), up))
            bend = Vector([r.uniform(-1, 1) for _ in range(3)]) * 0.95
            reach = r.uniform(0.7, 2.0)
            for i in range(34):
                t = i / 33
                p = d * (0.6 + reach * t) + bend * t * t
                blobs.append((*p, 0.26 * (1 - t) ** 3 + 0.075 + (0.04 if i > 31 else 0)))
        ob = goo(blobs, skin, 0.045, at=at)
        ob.scale = (s, s, s)
    ruined((0.05, 0, 0.7), 1.05, 3, 10)
    ruined((-2.0, 7, 5.2), 0.9, 8, 8)
    ruined((2.7, 8, -4.6), 0.9, 21, 9)
    # Healthy ones, still smooth discs, drifting off.
    for at, turn in (((1.75, 1.5, 4.0), (58, 24, 0)), ((-1.9, 2.5, -2.9), (64, -28, 0))):
        ball(1.1, paint("#F1DDB5", rough=0.35, coat=0.5, flesh=0.5, rim="#FFFFFF", haze=haze), squash=(1, 1, 0.33), at=at, turn=turn)
    ice = paint("#F2FBFF", rough=0.04, glass=1.0, ior=1.31, grain=0.1, grain_size=2)

    def shards(at, lean, count, size):
        for _ in range(count):
            long, wide = size * rnd.uniform(0.6, 1.5), size * rnd.uniform(0.1, 0.19)
            lathe([(0, 0), (wide, 0), (wide, long), (wide * 0.35, long * 1.18), (0, long * 1.22)], ice, turns=6, sharp=20, at=at, turn=[a + rnd.uniform(-34, 34) for a in lean])
    shards((-2.1, -1, -5.0), (0, 12, 0), 13, 1.9)
    shards((1.9, -2, -5.2), (0, -14, 0), 12, 1.7)
    shards((-2.7, -2.5, 5.0), (180, -20, 0), 9, 1.5)
    shards((2.6, 0, 5.8), (180, 16, 0), 10, 1.6)
    lamp((-7, -7, 9), (0, 0, 0), 4, 2300, "#F1FAFF")
    lamp((8, 6, 2), (0, 0, 0), 4, 2800, "#9FDCFF")
    camera((0, -16, 0), (0, 0, 0), lens=54, focus=(0, -0.9, 0.7), fstop=0.3)


# ---------- Machines ----------
RED = ("SEL DARAH MERAH", "O", "Simpan 2–6 °C")


def kulkas():
    """5. The blood bank fridge."""
    world("interior", 0.3, turn=120)
    clinic(floor=0, back=5, dado=9)
    shell = paint("#DADEDF", rough=0.35, coat=0.3)
    dark = paint("#2A3238", rough=0.4)
    for x in (-3.55, 3.55):
        box((0.46, 6.3, 18.5), shell, at=(x, 0, 9.7), r=0.12)
    box((7.6, 6.4, 2.6), shell, at=(0, 0, 17.7), r=0.12)
    box((7.6, 6.4, 1.5), shell, at=(0, 0, 1.15), r=0.12)
    box((6.8, 0.3, 15), paint("#F2F5F5", rough=0.4), at=(0, 2.9, 9.2), r=0)
    box((7.3, 6, 0.4), dark, at=(0, 0.2, 0.2), r=0.05)
    box((3.4, 0.08, 1.1), paint("#0D1418", rough=0.12, coat=1.0), at=(-1.4, -3.22, 17.7), r=0.03)
    words("4.0 °C", 0.85, paint("#6FE3FF", glow=7.0), at=(-1.4, -3.28, 17.68))
    words("BANK DARAH", 0.5, paint("#A3202B", rough=0.4), at=(1.95, -3.22, 17.7), depth=0.01)
    kinds = [bag(label=(RED[0], k, RED[2])) for k in ("O", "A", "B", "AB")]
    wire = steel()
    rnd = random.Random(2)
    for row in range(5):
        z = 2.1 + row * 2.78
        box((6.6, 5, 0.07), clear(0.02, body=0.1), at=(0, 0.2, z - 0.05), r=0.02)
        box((6.6, 0.08, 0.16), wire, at=(0, -2.35, z), r=0.02)
        for i in range(4):
            for deep in (0, 1):
                g = kinds[(row + 3) % 4]
                again(g, (-2.4 + i * 1.6 + rnd.uniform(-0.05, 0.05), -1.6 + deep * 1.3, z), (rnd.uniform(-7, -3), 0, rnd.uniform(-7, 7)))
    for g in kinds:
        g.location = (0, 60, 0)
    # Light inside, and the closed glass door.
    for x in (-3.2, 3.2):
        box((0.08, 0.1, 13.6), paint("#EAF7FF", glow=22.0), at=(x, -2.75, 9.2), r=0)
    for z in (4.7, 7.5, 10.3, 13.0, 16.0):  # a light strip under every shelf
        box((6.2, 0.12, 0.05), paint("#EAF7FF", glow=22.0), at=(0, -2.2, z - 0.15), r=0)
    edge = paint("#C4CACD", rough=0.3, metal=0.9)
    for x in (-3.5, 3.5):
        box((0.5, 0.3, 14.3), edge, at=(x, -3.4, 9.15), r=0.06)
    for z in (2.1, 16.2):
        box((7.4, 0.28, 0.42), edge, at=(0, -3.4, z), r=0.06)
    box((6.6, 0.06, 13.8), clear(0.0, body=0.015), at=(0, -3.4, 9.15), r=0.01)
    tube([(-3.35, -3.55, 6.8), (-3.35, -3.95, 7.0), (-3.35, -3.95, 11.2), (-3.35, -3.55, 11.4)], 0.11, steel(), straight=True)
    camera((2.6, -29, 10.6), (0.0, 0, 9.5), lens=47, focus=(0, -2, 9), fstop=2.8)


def centrifuge(at):
    g = group(at=at)
    body = box((5.2, 5.2, 4.2), paint("#DFE3E3", rough=0.35, coat=0.3), at=(0, 0, 2.1), r=0.35, parent=g)
    pit = cyl(2.05, 5, paint("#4C555B", rough=0.35, metal=0.8), at=(0, 0, 1.0), parent=g)
    cut = body.modifiers.new("pit", "BOOLEAN")
    cut.object, cut.solver = pit, "EXACT"
    pit.hide_render = True
    metal, dark = steel(), paint("#30383E", rough=0.35, metal=0.7)
    lathe([(0, 1.02), (2.03, 1.02), (2.03, 4.2), (2.16, 4.26), (2.24, 4.22)], metal, parent=g)
    cyl(0.42, 2.95, dark, at=(0, 0, 1.1), parent=g)
    cyl(0.2, 0.3, steel(), at=(0, 0, 4.0), parent=g)
    for k in range(4):
        arm = group(at=(0, 0, 3.6), turn=(0, 0, 90 * k + 25), parent=g)
        box((1.3, 0.34, 0.24), dark, at=(0.7, 0, 0), r=0.05, parent=arm)
        cup = group(at=(1.38, 0, 0.0), turn=(0, 0, 0), parent=arm)
        lathe([(0, -1.2), (0.46, -1.2), (0.5, -1.15), (0.55, 0.34), (0.5, 0.36), (0.46, 0.3), (0.42, -1.05), (0, -1.05)], paint("#2F7FC1", rough=0.35, metal=0.3, coat=0.4), parent=cup)
        lathe([(0, 0.12), (0.44, 0.12)], FILL["plasma"](), parent=cup)
        cyl(0.05, 0.4, white(), at=(0.1, 0, 0.1), parent=cup)
    lid = group(at=(0, 2.45, 4.3), turn=(-68, 0, 0), parent=g)
    box((5.0, 0.5, 5.0), paint("#DFE3E3", rough=0.35, coat=0.3), at=(0, 0.25, 2.5), r=0.2, parent=lid)
    cyl(2.1, 0.12, paint("#30383E", rough=0.5), at=(0, 0.0, 2.45), turn=(90, 0, 0), parent=lid)
    box((2.0, 0.08, 0.8), paint("#10181C", rough=0.15, coat=1.0), at=(-1.3, -2.6, 3.2), r=0.03, parent=g)
    words("PUTAR", 0.45, paint("#7CF2C6", glow=4.0), at=(-1.3, -2.66, 3.18), parent=g)
    return g


def putar():
    """7. Spun hard, the blood has parted: red cells below, plasma with platelets above."""
    world("interior", 0.5, turn=160)
    clinic(floor=-2, back=14, dado=8)
    box((60, 5.2, 0.5), paint("#D5D6D1", rough=0.2, coat=0.4, spots=0.06, grain_size=3), at=(0, -1.6, 1.55), r=0.07)
    centrifuge((-0.35, 6.6, -2)).rotation_euler[2] = rad(-10)
    base = group(at=(0.62, -1.6, 1.8), turn=(0, 0, 6))
    box((1.9, 1.3, 0.12), steel(), at=(0, 0.15, 0.06), r=0.04, parent=base)
    tube([(0, 0.6, 0.1), (0, 0.6, 2.95), (0, 0.1, 2.95)], 0.05, steel(), straight=True, parent=base)
    tube([(-0.7, 0.05, 2.95), (0.7, 0.05, 2.95)], 0.045, steel(), straight=True, parent=base)
    for x in (-0.58, 0.58):
        tube([(x, 0.05, 2.95), (x, 0.02, 2.6), (x, -0.02, 2.2)], 0.018, steel(), straight=True, parent=base)
    bag("pisah", label=None, at=(0, 0, 0.32), parent=base)
    lamp((-5, -4, 7), (0, -1.6, 3), 3, 520)
    lamp((4, 3, 12), (0.3, 6.6, 1), 4, 1600)
    camera((0.8, -10.6, 9.2), (0.1, 0.2, 2.75), lens=60, focus=(0.6, -1.8, 3), fstop=2.2)


def rak():
    """8. Platelets live at room temperature, on shelves that never stop sliding."""
    world("interior", 0.55, turn=160)
    clinic(back=12, dado=5)
    table(4)
    shell = paint("#E1E4E3", rough=0.38, coat=0.25)
    for x in (-2.65, 2.65):
        box((0.26, 3.5, 5.5), shell, at=(x, 0.6, 2.85), r=0.1)
    box((5.6, 3.6, 1.0), shell, at=(0, 0.6, 5.5), r=0.12)
    box((5.6, 3.6, 0.5), shell, at=(0, 0.6, 0.3), r=0.1)
    box((5.2, 0.2, 5), paint("#C9CFD0", rough=0.5), at=(0, 2.2, 2.8), r=0)
    box((2.2, 0.06, 0.62), paint("#10181C", rough=0.15, coat=1.0), at=(-1.2, -1.21, 5.5), r=0.02)
    words("22.0 °C", 0.44, paint("#FFC65C", glow=4.5), at=(-1.2, -1.25, 5.49))
    metal = paint("#BFC6CA", rough=0.3, metal=0.75, spots=0.08, grain_size=5)
    pack = bag("trombosit", label=("TROMBOSIT", "O", "20–24 °C · digoyang"), lying=True)
    pack.location = (0, 60, 0)
    for row in range(4):
        out, slide = (-1.7, 0.0) if row == 0 else (0, (0.22, -0.22)[row % 2])
        z = 0.85 + row * 1.12
        shelf = group(at=(slide, out, z))
        holes = [[(x + 0.05 * math.cos(math.tau * k / 8), y + 0.05 * math.sin(math.tau * k / 8)) for k in range(8)] for x in (i * 0.3 - 2.1 for i in range(15)) for y in (-1.02, 0.98)]
        plate([rounded(4.7, 2.7, 0.08), *holes], 0.05, metal, turn=(-90, 0, 0), at=(0, 0.1, 0), parent=shelf)
        box((4.7, 0.06, 0.24), metal, at=(0, -1.26, 0.08), r=0.025, parent=shelf)
        for i in range(3):
            again(pack, (-1.52 + i * 1.52, -1.1, 0.1), (-90, 0, 0), parent=shelf)
    for x in (-2.4, 2.4):
        box((0.06, 0.06, 4.4), paint("#FFF3DC", glow=9.0), at=(x, -1.0, 2.8), r=0)
    lamp((3.5, -7, 8), (0, -1, 2), 3, 1000)
    camera((2.0, -14.6, 7.2), (0.0, -0.4, 2.75), lens=46, focus=(0, -2.4, 1.3), fstop=2.0)


def silang():
    """9. Two drops on a tile: one mixes evenly, one clumps."""
    world("interior", 0.6, turn=160)
    table(9)
    clinic(back=22)
    box((3.5, 2.2, 0.2), paint("#F1F2EF", rough=0.12, coat=1.0), at=(0, 0, 0.1), r=0.08)
    for x in (-0.82, 0.82):
        lathe([(0.66, 0.195), (0.67, 0.215), (0.7, 0.222), (0.73, 0.215), (0.74, 0.195)], paint("#E3E6E4", rough=0.12, coat=1.0), at=(x, 0.1, 0))
    dome = lambda r, h: [(r, 0), *[(r * math.cos(rad(a)) ** 0.5, h * math.sin(rad(a)) ** 0.8) for a in range(6, 90, 6)], (0, h)]
    wobble = lambda x, y, z: (x * (1 + 0.035 * math.sin(3 * math.atan2(y, x) + 1)), y * (1 + 0.03 * math.cos(4 * math.atan2(y, x))), z)
    lathe(dome(0.55, 0.075), blood(color="#8C0A14", flesh=0), bend=wobble, sharp=0, at=(-0.82, 0.1, 0.2))
    lathe(dome(0.57, 0.045), paint("#F0B9A8", rough=0.1, glass=0.55, coat=1.0, ior=1.34), bend=wobble, sharp=0, at=(0.82, 0.1, 0.2))
    rnd = random.Random(9)
    grains = []
    for _ in range(30):
        a, d, big = rnd.uniform(0, math.tau), 0.46 * math.sqrt(rnd.random()), rnd.uniform(0.02, 0.055)
        for _ in range(rnd.randint(3, 8)):
            grains.append((d * math.cos(a) + rnd.gauss(0, big), d * math.sin(a) + rnd.gauss(0, big), rnd.uniform(0.012, 0.045), big * rnd.uniform(0.5, 0.95)))
    goo(grains, blood(color="#8C0A14", rough=0.3), 0.011, at=(0.82, 0.1, 0.2))
    ink = paint("#27343C", rough=0.4)
    words("COCOK", 0.17, ink, at=(-0.82, -0.83, 0.202), turn=(-90, 0, 0))
    words("MENGGUMPAL", 0.17, ink, at=(0.82, -0.83, 0.202), turn=(-90, 0, 0))
    # Dropper with the donor's blood.
    d = group(at=(-0.72, 0.12, 0.86), turn=(10, 14, 0))
    lathe([(0.03, 0), (0.045, 0.0), (0.06, 0.5), (0.13, 0.75), (0.13, 2.2)], clear(0.0, body=0.06), parent=d)
    lathe([(0, 0.0), (0.03, 0.0), (0.045, 0.5), (0.112, 0.76), (0.112, 1.3), (0, 1.3)], blood(), parent=d)
    lathe([(0.15, 2.05), (0.17, 2.1), (0.17, 2.3), (0.21, 2.42), (0.23, 2.8), (0.2, 3.15), (0.1, 3.32), (0, 3.36)], paint("#8E2F20", rough=0.55), sharp=0, parent=d).modifiers.new("soft", "SUBSURF").render_levels = 2
    lathe([(0, 0.0), (0.045, 0.02), (0.06, 0.06), (0.045, 0.11), (0.02, 0.16), (0, 0.18)], blood(), at=(-0.72, 0.12, 0.68))
    # Sample tubes behind.
    for x, fill in ((0.35, blood()), (0.75, FILL["plasma"]()), (1.15, blood())):
        lathe([(0, 0), (0.09, 0.02), (0.14, 0.1), (0.15, 0.2), (0.15, 1.7)], clear(0.0, body=0.06), at=(x, 2.4, 0.35))
        lathe([(0, 0.02), (0.08, 0.04), (0.125, 0.11), (0.135, 0.2), (0.135, 1.15), (0, 1.15)], fill, at=(x, 2.4, 0.35))
        cyl(0.18, 0.4, paint("#7A3E9C" if x != 0.75 else "#C9A227", rough=0.45), at=(x, 2.4, 1.98))
    box((1.5, 0.7, 0.9), paint("#2F7FC1", rough=0.4, coat=0.3), at=(0.75, 2.4, 0.5), r=0.08)
    lamp((-3, 2.5, 5), (0, 0, 0.2), 1.6, 190)
    lamp((3, -4, 5), (0, 0, 0.2), 2, 100)
    camera((0.25, -7.6, 5.9), (0.02, 0.42, 0.75), lens=54, focus=(0.1, 0.05, 0.25), fstop=2.2)


def tolong():
    """10. One donation, parted into three bags, for more than one patient."""
    world("interior", 0.55, turn=160)
    clinic(back=24, dado=3)
    metal = steel()
    tube([(0, 0.35, -8), (0, 0.35, 7.4)], 0.07, metal, straight=True)
    for z, wide in ((7.3, 0.75), (3.6, 1.8)):
        tube([(-wide, 0.2, z), (wide, 0.2, z)], 0.05, metal, straight=True)
        for x in (-0.58, 0.58) if z > 5 else (-1.52, 0, 1.52):
            tube([(x, 0.2, z), (x, 0.12, z - 0.2), (x, 0.02, z - 0.35)], 0.02, metal, straight=True)
    bag(label=("DARAH DONOR", "O", "1 kantong"), at=(0, 0, 5.05))
    parts = (("darah", "SEL DARAH MERAH", "Untuk pasien 1"), ("plasma", "PLASMA", "Untuk pasien 2"), ("trombosit", "TROMBOSIT", "Untuk pasien 3"))
    for (fill, title, note), x in zip(parts, (-1.52, 0, 1.52)):
        bag(fill, label=(title, "O", note), caps=False, at=(x, 0, 1.35))
        hose([(x * 0.12, -0.02, 5.1), (x * 0.14, -0.1, 4.75), (x * 0.5, -0.2, 4.3), (x * 0.96, -0.12, 4.1), (x, 0, 3.6), (x, 0, 3.3)], FILL[fill](), r=0.04)
    # The ward behind: three beds.
    for x in (-6.2, 0.4, 7):
        box((4, 9, 0.5), paint("#CFD5D6", rough=0.4), at=(x, 16, -4.4), r=0.1)
        box((3.8, 8.6, 0.9), paint("#F1F1EC", rough=0.8), at=(x, 16, -3.7), r=0.3)
        box((3.95, 5.4, 0.5), paint("#5E9C8B", rough=0.8), at=(x, 14.4, -3.3), r=0.2)
        box((2.6, 1.6, 0.7), paint("#FFFFFF", rough=0.8), at=(x, 19, -2.9), turn=(14, 0, 0), r=0.32)
        box((4, 0.3, 3.4), paint("#8FB0B8", rough=0.4), at=(x, 20.6, -3), r=0.12)
    lamp((4, -7, 10), (0, 0, 4), 3, 1100)
    camera((0.7, -16.5, 5.0), (0.0, 0, 3.9), lens=62, focus=(0, -0.2, 4), fstop=1.2)


SCENES = {1: ("gelas", gelas), 2: ("sitrat", sitrat), 3: ("goyang", goyang), 4: ("gula", gula), 5: ("kulkas", kulkas), 6: ("trombosit-dingin", dingin), 7: ("putar", putar), 8: ("rak-goyang", rak), 9: ("uji-silang", silang), 10: ("tolong", tolong)}

if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("out", type=Path)
    cli.add_argument("which", type=int, nargs="+")
    cli.add_argument("--samples", type=int, default=128)
    cli.add_argument("--scale", type=float, default=1)
    cli.add_argument("--tag", default="v3")
    a = cli.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)
    for k in a.which:
        name, build = SCENES[k]
        t = time.time()
        start()
        build()
        shoot(a.out.resolve() / f"{k:02d}-{name}-{a.tag}.png", a.samples, a.scale)
        print(f"STILL {k} {name} {time.time() - t:.0f}s", flush=True)
