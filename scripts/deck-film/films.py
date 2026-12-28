"""The presentation films, one function each.

  blender -b --factory-startup -P scripts/deck-film/films.py -- <name> <output folder> [still=60,120] [w=2560] [samples=48]
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import random

FILMS = {}


def film(fn):
    FILMS[fn.__name__] = fn
    return fn


# the mark, as an object -----------------------------------------------------

MARK = ['6.79 6.79 4.31 0 0 6.79 6.79', '6.79 6.79 6.75 2.44 0 6.79 6.79', '6.79 6.79 6.79 6.08 0 6.79 6.79', '6.79 6.79 4.97 6.79 4.94 6.79 6.79',
        '6.79 6.79 0 6.05 6.79 6.79 6.79', '6.79 6.79 0 2.44 6.77 6.79 6.79', '6.79 6.79 0 0 4.31 6.79 6.79']



def mark(parent, white, red, rows, pitch=0.72, accent=None):
    out = []
    for j, row in enumerate(rows):
        for i, r in enumerate(map(float, row.split())):
            if r:
                b = ball(r / 14.29 * pitch, red if (i, j) == accent else white, parent, ((i - 3) * pitch, 0, (3 - j) * pitch))
                out.append((b, i, j))
    return out


def rim(floor, *lights):
    """Edge lights that touch the objects but leave the backdrop clean."""
    keep = bpy.data.collections.new('no backdrop')
    keep.objects.link(floor)
    keep.collection_objects[0].light_linking.link_state = 'EXCLUDE'
    for l in lights:
        l.light_linking.receiver_collection = keep


def set_navy(target=(2, 0, 1.5), rims=1.0, key=700, depth=10, color='#0B1A3A', glow='#2C5CC8', power=500):
    studio(0.22, hdri='studio')
    floor = cove(color, 1, depth=depth, spec=0)
    rim(floor, softbox((-6, -5, 8), target, (5, 5), key),
        softbox((8.5, 2, 5), target, (1.4, 7), 750 * rims, (1, 0.09, 0.06)),
        softbox((-4, 6, 5), target, (7, 2), 450 * rims, (0.55, 0.75, 1)))
    softbox((target[0], -5, 13), (target[0], 3, 0), (6, 6), key * 0.8)
    g = softbox((target[0] - 0.5, depth - 4.5, 3.2), (target[0] - 0.5, depth, 3.4), (3, 3), power, lin(glow)[:3])
    g.visible_glossy = False


def set_light(color='#DDE6F0', target=(2, 0, 1), key=800, world=0.62, depth=12):
    studio(world)
    cove(color, 1, depth=depth, spec=0)
    softbox((-6, -4, 9), target, (3.5, 3.5), key)
    softbox((8, -3, 6), target, (3, 6), key * 0.3)


def set_red(color=RED, target=(2, 0, 1), key=1000, world=0.7):
    studio(world, (1, 0.9, 0.88))
    cove(color, 1, depth=11, spec=0)
    softbox((-6, -5, 9), target, (4, 4), key)
    softbox((8, 1, 6), target, (2, 7), key * 0.5)


# Innovations ----------------------------------------------------------------

@film
def cover():
    """The mark built from lacquered spheres, a slow swell passing through it."""
    set_navy((3, 0, 2.5), 1.5, 1100, 9)
    rig = empty('rig', (3.0, 0, 2.7))
    dots = mark(rig, mat('#F4F7FB', 0.16, coat=1.0), mat(RED, 0.14, coat=1.0, emit=0.35), MARK, accent=(6, 0))
    cam = Cam((-1.2, -12.6, 1.3), (0.75, 0, 2.62), 42, 3, (2.6, -0.4, 2.7))

    def anim(p):
        for b, i, j in dots:
            b.location.y = 0.42 * wave(p, 1, -(i * 0.09 + j * 0.06))
        rig.rotation_euler.z = math.radians(-13 + 6 * wave(p))
        cam.orbit(2 * wave(p, 1, 0.25), 0, 0.015 * wave(p))
    return anim


@film
def problem():
    """Counts, salary sheets and unpaid bills, adrift."""
    set_red(RED, (3, 0, 2.6), 1000, 0.62)
    pages = [print_mat(n, 0.6) for n in ('sheet1', 'sheet2', 'sheet3')]
    rng = random.Random(11)
    spots = [(2.7, -1.4, 2.7, 2, 1.0), (4.6, 0.3, 3.9, 0, 0.95), (2.3, 1.2, 4.6, 1, 0.9), (4.9, -0.8, 1.4, 1, 1.0), (2.45, 0.6, 0.9, 0, 0.85),
             (3.9, 2.9, 5.6, 2, 1), (6.6, 2.6, 2.6, 2, 1), (3.2, 3.2, 1.4, 0, 1), (4.4, 4.2, 3.4, 0, 1), (6.8, 1.5, 5.3, 1, 1)]
    sheets = []
    for x, y, z, m, s in spots:
        a, b, c = rng.uniform(0.6, 1.2), rng.uniform(0.6, 1.2), rng.random() * 6
        ob = sheet(1.55 * s, 2.19 * s, pages[m], None, bend=lambda u, v, a=a, b=b, c=c: 0.16 * math.sin(3.4 * u * a + 2.6 * v * b + c) + 0.1 * math.sin(5 * v + c))
        base = (math.radians(78 + rng.uniform(-16, 16)), math.radians(rng.uniform(-24, 24)), math.radians(rng.uniform(-28, 28)))
        sheets.append((ob, (x, y, z), base, rng.random()))
    cam = Cam((1.2, -11, 2.8), (1.2, 0, 2.75), 45, 3, (2.9, -1.2, 2.7))

    def anim(p):
        for ob, l, r, o in sheets:
            ob.location = (l[0] + 0.12 * wave(p, 1, o + 0.3), l[1], l[2] + 0.2 * wave(p, 1, o))
            ob.rotation_euler = (r[0] + 0.12 * wave(p, 1, o + 0.2), r[1] + 0.14 * wave(p, 1, o + 0.5), r[2] + 0.09 * wave(p, 1, o + 0.1))
        cam.orbit(2 * wave(p, 1, 0.25))
    return anim


@film
def solution():
    """Six parts of a business joined to one centre."""
    set_light('#BDD2EE', (2.4, 0, 0), 850, 0.66, 40)
    hub = slab(1.75, 1.75, 0.55, 0.36, 0.08, mat(RED, 0.28, coat=0.8), None, (2.5, 0, 0.45))
    rig = empty('m', (0, 0, 0.29), parent=hub)
    for j, row in enumerate(MARK):
        for i, r in enumerate(map(float, row.split())):
            if r:
                rod(r / 100 * 1.08, 0.035, mat('#FFFFFF', 0.3), rig, ((i - 3) * 0.154, (3 - j) * 0.154, 0), bevel=0.01, seg=28)
    white, pipe, red = mat('#FFFFFF', 0.35, coat=0.3), mat('#9FB2C9', 0.35), mat(RED, 0.2, coat=1, emit=0.6)
    tiles, pulses = [], []
    for k, n in enumerate(('erp', 'pos', 'crm', 'hrm', 'web', 'log')):
        gx, gy = (k % 3 - 1) * 2.55, (1.0 if k < 3 else -1.0) * 1.95
        if k % 3 == 1:
            gy *= 1.18
        t = slab(1.55, 1.55, 0.26, 0.28, 0.06, white, None, (2.5 + gx, gy, 0.35))
        card(1.5, 1.5, 0.25, print_mat('tile-' + n, 0.35), t, (0, 0, 0.1312))
        tiles.append((t, k))
        a, b = Vector((2.5 + gx, gy, 0.12)), Vector((2.5, 0, 0.12))
        mid = Vector((b.x + gx * 0.25, gy * 0.72, 0.05)) if k % 3 != 1 else (a + b) / 2
        cable([a, mid, b], 0.045, pipe)
        def at(q, a=a, m=mid, b=b):
            return a * (1 - q) ** 2 + (2 * m - (a + b) / 2) * 2 * q * (1 - q) + b * q * q
        for h in range(3):
            pulses.append((ball(0.085, red), at, h / 3 + k * 0.13))
    cam = Cam((-3.1, -13.1, 11.8), (0.4, 0.5, 0), 46)

    def anim(p):
        for t, k in tiles:
            t.location.z = 0.42 + 0.09 * wave(p, 1, k / 6)
        hub.location.z = 0.5 + 0.05 * wave(p, 1, 0.4)
        for b, at, o in pulses:
            q = (p + o) % 1
            v = at(q)
            b.location = (v.x, v.y, 0.13)
        cam.orbit(2.4 * wave(p, 1, 0.25), 1 * wave(p))
    return anim


@film
def erp():
    set_navy((1.5, 0, 1))
    g = laptop('erp')
    g.location = (1.95, 0.5, 0)
    cam = Cam((0.4, -9.4, 2.9), (0.72, 0, 0.93), 50, 5, (1.9, 0.4, 1.2))

    def anim(p):
        g.rotation_euler.z = math.radians(-19 + 3 * wave(p))
        cam.orbit(2.2 * wave(p, 1, 0.25), 0.8 * wave(p), 0.02 * wave(p, 1, 0.1))
    return anim


@film
def pos():
    """A counter: till, receipt printer and scanner, red on red."""
    set_red(RED, (2, 0, 1), 900, 0.75)
    white, dark = mat('#FFFFFF', 0.3, coat=0.5), mat('#0B1322', 0.3, coat=0.4)
    rig = empty('rig', (2.05, 0.2, 0))
    # till
    slab(1.7, 1.15, 0.09, 0.2, 0.03, white, rig, (0, 0.25, 0.045))
    slab(0.5, 0.16, 1.1, 0.07, 0.03, white, rig, (0, 0.55, 0.6), (math.radians(-10), 0, 0))
    head = empty('head', (0, 0.12, 1.5), (math.radians(74), 0, 0), rig)
    slab(3.3, 2.52, 0.13, 0.14, 0.04, white, head)
    card(3.22, 2.44, 0.11, mat('#05070B', 0.08), head, (0, 0, 0.0655))
    card(3.06, 2.295, 0.05, screen_mat('pos'), head, (0, 0, 0.0665))
    # receipt printer
    pr = empty('pr', (2.5, -0.55, 0), (0, 0, math.radians(-16)), rig)
    slab(1.05, 1.3, 0.86, 0.16, 0.07, dark, pr, (0, 0, 0.43))
    slab(0.86, 0.09, 0.03, 0.03, 0.01, mat('#02040A', 0.6), pr, (0, -0.05, 0.862))
    paper = sheet(0.74, 2.6, print_mat('receipt', 0.7), pr, 4, 60)
    base = [v.co.copy() for v in paper.data.vertices]
    # goods on the counter
    goods = empty('goods', (1.95, 1.35, 0), parent=rig)
    navy, lid = mat(NAVY, 0.3, 0.3, coat=0.6), mat('#F2F5F9', 0.3, coat=0.8)
    rod(0.5, 1.15, navy, goods, (0, 0, 0.575), bevel=0.03)
    rod(0.503, 0.34, lid, goods, (0, 0, 0.55), bevel=0.004)
    rod(0.515, 0.27, lid, goods, (0, 0, 1.25), bevel=0.04)
    rod(0.33, 0.62, lid, goods, (0.55, -0.62, 0.31), bevel=0.03)
    rod(0.34, 0.16, navy, goods, (0.55, -0.62, 0.68), bevel=0.03)
    cam = Cam((-0.2, -12.2, 3.8), (1.0, 0, 1.36), 50, 5, (2, -0.6, 1.4))

    def anim(p):
        out = 0.5 * (1 - math.cos(TAU * p))
        ln = 0.75 + 0.75 * smooth(out)
        for v, b in zip(paper.data.vertices, base):
            s = b.y + 1.3                               # 0 at the slot end of the roll, 2.6 at the top of the bill
            d = max(0.0, s - (2.6 - ln))
            a = d * 0.75
            v.co = (b.x, -0.05 + (1 - math.cos(a)) / 0.75 * -1.0, 0.86 + math.sin(a) / 0.75) if d > 0 else (b.x, -0.05, 0.80)
        paper.data.update()
        rig.rotation_euler.z = math.radians(-9 + 3 * wave(p))
        cam.orbit(2 * wave(p, 1, 0.25), 0.7 * wave(p))
    return anim


@film
def crm():
    set_light('#B4CBEA', (2, 0, 2), 850, 0.68)
    t = tablet('crm', w=3.9, h=2.78)
    f = phone('hrm', w=1.02, h=2.2)
    cam = Cam((0.8, -11.9, 2.4), (1.02, 0, 2.05), 50, 4, (2.2, -0.4, 2))

    def anim(p):
        t.location = (2.0, 0.4, 2.35 + 0.07 * wave(p))
        t.rotation_euler = (math.radians(84 + 2 * wave(p, 1, 0.2)), 0, math.radians(-17 + 2.5 * wave(p, 1, 0.1)))
        f.location = (4.05, -1.25, 1.62 + 0.1 * wave(p, 1, 0.35))
        f.rotation_euler = (math.radians(86), math.radians(4), math.radians(-22 + 4 * wave(p, 1, 0.3)))
        cam.orbit(1.6 * wave(p, 1, 0.25))
    return anim


@film
def web():
    set_light('#7FABE6', (2, 0, 2), 850, 0.68)
    white = mat('#FFFFFF', 0.3, coat=0.5)
    win = empty('win')
    slab(4.7, 3.2, 0.1, 0.16, 0.04, white, win)
    card(4.5, 2.8125, 0.07, screen_mat('site'), win, (0, -0.09, 0.0512))
    for i, c in enumerate((RED, '#C5D1DF', '#C5D1DF')):
        rod(0.04, 0.02, mat(c, 0.3), win, (-2.14 + i * 0.13, 1.46, 0.05), bevel=0.006, seg=32)
    slab(1.9, 0.12, 0.012, 0.06, 0.004, mat('#E4EBF3', 0.4), win, (0, 1.46, 0.05))
    f = phone('shop', w=1.05, h=2.27)
    cam = Cam((0.6, -12.6, 2.4), (1.1, 0, 2.15), 50, 4, (2.2, -0.4, 2))

    def anim(p):
        win.location = (2.35, 0.5, 2.3 + 0.07 * wave(p))
        win.rotation_euler = (math.radians(86 + 1.5 * wave(p, 1, 0.2)), 0, math.radians(-18 + 2.5 * wave(p, 1, 0.1)))
        f.location = (4.35, -1.5, 1.6 + 0.1 * wave(p, 1, 0.35))
        f.rotation_euler = (math.radians(87), math.radians(4), math.radians(-24 + 4 * wave(p, 1, 0.3)))
        cam.orbit(1.6 * wave(p, 1, 0.25))
    return anim


@film
def apps():
    set_navy((2, 0, 2.2), 1.3, 800)
    fs = [(phone('app1', w=1.5, h=3.24), 0.55, 0.9, 2.3, -14, 0.0), (phone('app2', w=1.5, h=3.24), 2.35, -0.3, 2.05, -18, 0.3), (phone('app3', w=1.5, h=3.24), 4.0, 0.8, 2.45, -23, 0.6)]
    cam = Cam((-0.4, -11, 1.8), (0.55, 0, 2.2), 48, 4, (2.3, -0.3, 2.1))

    def anim(p):
        for f, x, y, z, r, o in fs:
            f.location = (x, y, z + 0.12 * wave(p, 1, o))
            f.rotation_euler = (math.radians(88 + 2 * wave(p, 1, o + 0.2)), math.radians(6), math.radians(r + 4 * wave(p, 1, o + 0.1)))
        cam.orbit(2 * wave(p, 1, 0.25))
    return anim


@film
def ai():
    set_light('#BDD2EE', (2.6, 0, 2), 850, 0.68)
    f = phone('ai', w=1.85, h=4.0)
    white, red, navy = mat('#FFFFFF', 0.2, coat=1), mat(RED, 0.18, coat=1), mat(NAVY, 0.2, coat=1)
    rng = random.Random(5)
    balls = []
    for k in range(26):
        a, q, r = rng.random(), rng.uniform(1.7, 3.1), rng.choice((0.08, 0.12, 0.17, 0.26, 0.36))
        balls.append((ball(r, (white, white, red, navy)[k % 4]), a, q, rng.uniform(-1.9, 1.9), rng.random()))
    cam = Cam((0.2, -11.5, 2.4), (0.75, 0, 2.3), 48, 3.5, (2.9, -0.2, 2.2))

    def anim(p):
        f.location = (2.9, 0, 2.25 + 0.06 * wave(p))
        f.rotation_euler = (math.radians(88), math.radians(5), math.radians(-16 + 5 * wave(p, 1, 0.1)))
        for b, a, q, z, o in balls:
            t = TAU * (a + 0.055 * wave(p, 1, o))
            b.location = (2.9 + q * math.cos(t), 1.35 + 1.0 * math.sin(t), 2.3 + z + 0.16 * wave(p, 1, o + 0.25))
        cam.orbit(1.8 * wave(p, 1, 0.25))
    return anim


@film
def shield():
    """A glass shield with a red core, two rings keeping watch."""
    set_navy((2.8, 0, 2.4), 1.6, 1000)
    def outline_s(s):
        # point, handle in, handle out
        half = [((0, 1.62), (-0.5, 1.24), (0.5, 1.24)), ((1.3, 1.12), (0.9, 1.13), (1.3, 0.6)), ((0, -1.72), (0.95, -1.12), (-0.95, -1.12)), ((-1.3, 1.12), (-1.3, 0.6), (-0.9, 1.13))]
        half[1] = ((1.3, 1.12), (0.9, 1.13), (1.36, -0.45)); half[3] = ((-1.3, 1.12), (-1.36, -0.45), (-0.9, 1.13))
        return [[(x * s, y * s) for x, y in q] for q in half]
    def plate(s, d, m, parent, z=0, bevel=0.12):
        cu = bpy.data.curves.new('sh', 'CURVE')
        cu.dimensions, cu.fill_mode, cu.extrude, cu.bevel_depth, cu.bevel_resolution, cu.resolution_u = '2D', 'BOTH', d / 2, bevel, 8, 24
        sp = cu.splines.new('BEZIER')
        pts = outline_s(s)
        sp.bezier_points.add(len(pts) - 1)
        for bp, (c, l, r) in zip(sp.bezier_points, pts):
            bp.handle_left_type = bp.handle_right_type = 'FREE'
            bp.co, bp.handle_left, bp.handle_right = (*c, 0), (*l, 0), (*r, 0)
        sp.use_cyclic_u = True
        cu.materials.append(m)
        ob = link(bpy.data.objects.new('sh', cu))
        ob.parent, ob.location = parent, (0, 0, z)
        return ob
    rig = empty('rig')
    plate(1.0, 0.24, mat(RED, 0.16, coat=1), rig)
    plate(1.0, 0.1, mat('#C9D8EE', 0.12, 1.0), rig, -0.3)
    tick = cable([(-0.62, 0.02, 0.36), (-0.18, -0.46, 0.36), (0.68, 0.56, 0.36)], 0.13, mat('#FFFFFF', 0.2, coat=1), rig)
    for bp in tick.data.splines[0].bezier_points:
        bp.handle_left_type = bp.handle_right_type = 'VECTOR'
    def ring(r, w, m):
        bm = bmesh.new()
        n, k = 160, 16
        rows = [[bm.verts.new(((r + w * math.cos(TAU * b / k)) * math.cos(TAU * a / n), (r + w * math.cos(TAU * b / k)) * math.sin(TAU * a / n), w * math.sin(TAU * b / k))) for b in range(k)] for a in range(n)]
        for a in range(n):
            for b in range(k):
                bm.faces.new((rows[a][b], rows[(a + 1) % n][b], rows[(a + 1) % n][(b + 1) % k], rows[a][(b + 1) % k]))
        return mesh('ring', bm, m, None, 0)
    steel = mat('#D5E0F0', 0.15, 1.0)
    rings = [(ring(2.45, 0.035, steel), 74, 10, 1, 0.0), (ring(2.85, 0.022, steel), 104, -16, -1, 0.35)]
    beads = [ball(0.12, mat(RED, 0.15, coat=1, emit=1.2), rings[0][0]), ball(0.09, mat('#FFFFFF', 0.15, coat=1, emit=0.5), rings[1][0])]
    cam = Cam((0.3, -14.4, 2.3), (0.75, 0, 2.45), 48)

    def anim(p):
        rig.location = (2.9, 0, 2.45 + 0.08 * wave(p))
        rig.rotation_euler = (math.radians(88), 0, math.radians(-20 + 12 * wave(p, 1, 0.1)))
        for (r, tx, ty, d, o), b, q in zip(rings, beads, (2.45, 2.85)):
            r.location = (2.9, 0, 2.4)
            r.rotation_euler = (math.radians(tx), math.radians(ty), 0)
            t = TAU * (d * p + o)
            b.location = (q * math.cos(t), q * math.sin(t), 0)
        cam.orbit(1.6 * wave(p, 1, 0.25))
    return anim


def carton(face, side, w, h, d, parent=None, loc=(0, 0, 0), rot=0):
    g = empty('carton', loc, (0, 0, math.radians(rot)), parent)
    slab(w, d, h, 0.02, 0.012, side if not isinstance(side, str) else mat(side, 0.5), g, (0, 0, h / 2), seg=3)
    card(w - 0.02, h - 0.02, 0, print_mat(face, 0.5), g, (0, -d / 2 - 0.0012, h / 2), (math.pi / 2, 0, 0))
    return g


def stationery(kit, colors, bg):
    """Boxes, cards, letterhead and a cover, laid out like a print sample table."""
    cf, cb, lt, br, bx = kit
    set_light(bg, (2.4, 0, 0.5), 1000, 0.66, 40)
    carton(bx, '#FFFFFF' if colors[2] else colors[0], 1.75, 2.35, 0.9, None, (4.1, 1.7, 0), -18)
    carton(cb if colors[2] else cf, colors[0], 1.5, 0.92, 1.5, None, (2.35, 1.55, 0), 14)
    for i in range(9):
        slab(1.98, 2.8, 0.012, 0.004, 0.003, mat('#FFFFFF', 0.6), None, (0.35 + 0.012 * math.sin(i * 2), 0.7, 0.007 + i * 0.013), (0, 0, math.radians(17 + 0.6 * math.sin(i))), 2, 1)
    card(1.98, 2.8, 0, print_mat(lt, 0.6), None, (0.35, 0.7, 0.13), (0, 0, math.radians(17)))
    for i in range(3):
        slab(1.6, 2.26, 0.05, 0.01, 0.006, mat('#FFFFFF', 0.4), None, (3.35, -1.1, 0.027 + i * 0.053), (0, 0, math.radians(-12 + 3 * i)), 2, 1)
    card(1.6, 2.26, 0, print_mat(br, 0.35, coat=0.3), None, (3.35, -1.1, 0.187), (0, 0, math.radians(-6)))
    for i in range(14):
        slab(0.9, 0.55, 0.018, 0.004, 0.003, mat(colors[1] if i % 2 else colors[0], 0.5), None, (1.5 + 0.02 * math.sin(i * 3), -1.55, 0.01 + i * 0.0205), (0, 0, math.radians(24 + 2 * math.sin(i * 1.7))), 2, 1)
    fly = []
    for k, (n, x, y, z, r) in enumerate(((cf, 1.5, -1.5, 0.75, 20), (cb, 2.35, -0.75, 1.35, -14), (cf, 0.95, -0.55, 1.75, 34))):
        g = empty('c')
        slab(0.9, 0.55, 0.018, 0.004, 0.003, mat('#FFFFFF', 0.5), g, seg=2, bseg=1)
        card(0.898, 0.548, 0, print_mat(n, 0.4, coat=0.4), g, (0, 0, 0.0095))
        fly.append((g, x, y, z, r, k * 0.31))
    cam = Cam((-1.7, -10.9, 9.0), (0.15, 0.3, 0.6), 46, 5, (2, -0.4, 0.6))

    def anim(p):
        for g, x, y, z, r, o in fly:
            g.location = (x, y, z + 0.13 * wave(p, 1, o))
            g.rotation_euler = (math.radians(16 + 9 * wave(p, 1, o + 0.2)), math.radians(-8 + 9 * wave(p, 1, o + 0.45)), math.radians(r + 6 * wave(p, 1, o + 0.1)))
        cam.orbit(3 * wave(p, 1, 0.25), 1.2 * wave(p))
    return anim


@film
def printing():
    return stationery(('cardf', 'cardb', 'letter', 'broch', 'boxf'), (NAVY, RED, True), '#C3D6EF')


PLACES = [(6.93, 79.86), (51.5, -0.13), (43.65, -79.4), (-33.87, 151.2), (40.7, -74), (40.4, -3.7), (48.85, 2.35), (25.2, 55.27), (1.35, 103.8), (3.14, 101.7), (4.17, 73.5)]


def world(sea, land, bg, rim):
    """The globe: land in raised studs, lines from Colombo to each market."""
    import re
    if bg:
        set_red(bg, (3, 0, 2.5), 900, 0.6)
    else:
        set_navy((3, 0, 2.5), 1.6, 900)
    R = 2.45
    g = empty('globe')
    ball(R, mat(sea, 0.35, coat=0.6), g, seg=160)
    svg = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/images/world-dots.svg')).read()
    # each dot is written "M x y a 2.5 …": x is its left edge
    pts = [(float(x) + 2.5, float(y)) for x, y in re.findall(r'M\s*([\d.]+)[ ,]+([\d.]+)a', svg)]
    def on(lat, lon, r):
        la, lo = math.radians(lat), math.radians(lon)
        return Vector((r * math.cos(la) * math.cos(lo), r * math.cos(la) * math.sin(lo), r * math.sin(la)))
    bm = bmesh.new()
    seen = {}
    for x, y in pts:
        lat, lon = WORLD_TOP - y * 0.36, x * 0.36 - 180
        row = seen.setdefault(round(lat, 2), [])
        if any(abs(lon - q) * math.cos(math.radians(lat)) < 2.6 for q in row[-1:]):
            continue
        row.append(lon)
        v = on(lat, lon, R)
        m = Matrix.Translation(v) @ v.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=14, radius1=0.05, radius2=0.044, depth=0.035, matrix=m)
    mesh('land', bm, mat(land, 0.35, coat=0.4), g, 30)
    red = mat('#FFFFFF' if bg else RED, 0.2, coat=1, emit=1.0)
    lines = []
    home = on(*PLACES[0], 1)
    for k, pl in enumerate(PLACES):
        v = on(*pl, 1)
        ball(0.085 if k else 0.13, red, g, v * (R + 0.03), 24)
        if k:
            ang = home.angle(v)
            def at(q, v=v, ang=ang):
                s = (home * math.sin((1 - q) * ang) + v * math.sin(q * ang)) / math.sin(ang)
                return s * (R + 0.03 + 0.42 * ang * math.sin(math.pi * q) * 0.5)
            cable([at(i / 14) for i in range(15)], 0.0125, red, g)
            lines.append((ball(0.05, red, g, seg=20), at, k * 0.37))
    cam = Cam((0.2, -14.2, 3.4), (0.65, 0, 2.55), 48)

    def anim(p):
        g.location = (3.1, 0, 2.55)
        g.rotation_euler = (math.radians(14), 0, math.radians(-90 - 58 + 15 * wave(p)))
        for b, at, o in lines:
            b.location = at((p + o) % 1)
        cam.orbit(1 * wave(p, 1, 0.25))
    return anim


WORLD_TOP = 78


@film
def globe():
    return world('#0F2247', '#F4F7FB', None, True)


@film
def closing():
    """The red sphere at rest, the others travelling round it."""
    set_navy((3, 0, 1), 1.5, 1100, 14)
    ball(1.45, mat(RED, 0.12, coat=1, emit=0.3), None, (2.95, 0, 1.45), 128)
    white = mat('#F4F7FB', 0.14, coat=1)
    ring = empty('ring', (2.95, 0, 0))
    n = 20
    for k in range(n):
        r = (0.34, 0.2, 0.34, 0.1, 0.27)[k % 5]
        q = 2.45 + (0, 0.25, 0.05, -0.25, 0.2)[k % 5]
        a = TAU * k / n
        ball(r, white, ring, (q * math.cos(a), q * math.sin(a), r), 48)
    cam = Cam((0.2, -12.8, 4.2), (0.3, 0, 1.35), 46, 3, (3.1, -1.6, 1.2))

    def anim(p):
        ring.rotation_euler.z = -TAU * p / 4
        cam.orbit(2 * wave(p, 1, 0.25), 1 * wave(p))
    return anim


# Media ----------------------------------------------------------------------

@film
def mcover():
    """A red room: phone, ring light and the small signals of a busy page."""
    set_red(MRED, (3, 0, 2), 1000, 0.75)
    red, white, navy = mat(MRED, 0.22, coat=1), mat('#FFFFFF', 0.2, coat=1), mat(NAVY, 0.2, coat=1)
    f = phone('feed', body=MRED, w=1.95, h=4.2)
    # ring light
    ringrig = empty('ring', (3.0, 1.6, 2.5), (math.radians(90), 0, math.radians(-12)))
    def torus(r, w, d, m, parent):
        bm = bmesh.new()
        n, k = 128, 20
        rows = [[bm.verts.new(((r + w * math.cos(TAU * b / k)) * math.cos(TAU * a / n), (r + w * math.cos(TAU * b / k)) * math.sin(TAU * a / n), d * math.sin(TAU * b / k))) for b in range(k)] for a in range(n)]
        for a in range(n):
            for b in range(k):
                bm.faces.new((rows[a][b], rows[(a + 1) % n][b], rows[(a + 1) % n][(b + 1) % k], rows[a][(b + 1) % k]))
        return mesh('torus', bm, m, parent, 0)
    torus(2.35, 0.24, 0.12, red, ringrig)
    torus(2.35, 0.17, 0.06, mat('#FFFFFF', 0.4, emit=1.6), ringrig).location.z = 0.1
    # heart, play button, speech bubble
    def solid(pts, d, m, bez=True, bevel=0.1):
        cu = bpy.data.curves.new('s', 'CURVE')
        cu.dimensions, cu.fill_mode, cu.extrude, cu.bevel_depth, cu.bevel_resolution, cu.resolution_u = '2D', 'BOTH', d / 2, bevel, 8, 20
        sp = cu.splines.new('BEZIER' if bez else 'POLY')
        if bez:
            sp.bezier_points.add(len(pts) - 1)
            for bp, (c, l, r) in zip(sp.bezier_points, pts):
                bp.handle_left_type = bp.handle_right_type = 'FREE'
                bp.co, bp.handle_left, bp.handle_right = (*c, 0), (*l, 0), (*r, 0)
        else:
            sp.points.add(len(pts) - 1)
            for q, c in zip(sp.points, pts):
                q.co = (*c, 0, 1)
        sp.use_cyclic_u = True
        cu.materials.append(m)
        return link(bpy.data.objects.new('s', cu))
    heart = [((0, 0.28), (-0.12, 0.62), (0.12, 0.62)), ((0.62, 0.3), (0.62, 0.66), (0.62, -0.08)), ((0, -0.58), (0.3, -0.36), (-0.3, -0.36)), ((-0.62, 0.3), (-0.62, -0.08), (-0.62, 0.66))]
    things = []
    h1 = solid(heart, 0.16, white)
    things.append((h1, (0.95, -1.0, 3.6), -10, 1.0, 0.0))
    h2 = solid(heart, 0.16, red); h2.scale = (0.6,) * 3
    things.append((h2, (4.95, -1.1, 4.25), 14, 0.6, 0.4))
    pb = empty('play')
    slab(1.25, 0.9, 0.26, 0.26, 0.1, white, pb)
    tri = solid([(-0.13, -0.18), (-0.13, 0.18), (0.2, 0)], 0.06, red, False, 0.045); tri.parent = pb; tri.location.z = 0.13
    things.append((pb, (5.05, -1.5, 1.5), -18, 1, 0.25))
    bb = empty('bubble')
    slab(1.3, 0.92, 0.26, 0.36, 0.1, navy, bb)
    for i in range(3):
        ball(0.085, white, bb, ((i - 1) * 0.28, 0, 0.13), 24)
    things.append((bb, (1.15, -1.5, 1.35), 12, 1, 0.65))
    for k, (x, y, z, r) in enumerate(((0.5, 0.4, 2.5, 0.2), (5.9, 0.2, 2.9, 0.28), (1.6, 0.9, 4.9, 0.16), (4.6, -1.8, 3.0, 0.1), (0.2, -0.6, 4.6, 0.11), (6.1, -0.9, 0.8, 0.16))):
        things.append((ball(r, (white, red, navy)[k % 3]), (x, y, z), 0, 1, k * 0.17))
    cam = Cam((0.5, -14.0, 2.5), (0.95, 0, 2.5), 48, 4, (3, -0.4, 2.4))

    def anim(p):
        f.location = (3.05, 0, 2.45 + 0.06 * wave(p))
        f.rotation_euler = (math.radians(89), math.radians(5), math.radians(-13 + 5 * wave(p, 1, 0.1)))
        for ob, l, r, s, o in things:
            ob.location = (l[0], l[1], l[2] + 0.14 * wave(p, 1, o))
            ob.rotation_euler = (math.radians(88 + 6 * wave(p, 1, o + 0.3)), math.radians(r + 7 * wave(p, 1, o + 0.2)), math.radians(-14 + 12 * wave(p, 1, o + 0.1)))
        cam.orbit(1.8 * wave(p, 1, 0.25))
    return anim


@film
def mproblem():
    """A phone in the dark, messages arriving, nobody answering."""
    set_navy((3, 0, 2), 1.6, 700, 10, '#3A0B17', '#FF1E45', 1500)
    f = phone('notif', w=2.1, h=4.55, strength=0.95)
    cam = Cam((0.2, -12.8, 2.2), (0.75, 0, 2.5), 48, 4, (3, -0.2, 2.4))

    def anim(p):
        f.location = (3.05, 0, 2.55 + 0.05 * wave(p))
        buzz = sum(0.35 * math.exp(-((p - q) * 40) ** 2) * math.sin((p - q) * 900) for q in (0.15, 0.31, 0.49, 0.65))
        f.rotation_euler = (math.radians(88), math.radians(6 + buzz), math.radians(-17 + 4 * wave(p, 1, 0.1)))
        cam.orbit(2 * wave(p, 1, 0.25))
    return anim


@film
def mring():
    """The month's posts on one turning wheel."""
    set_light('#F9C6CE', (2.5, 0, 2.2), 900, 0.74, 16)
    n, R = 12, 4.1
    rig = empty('rig', (2.9, 2.5, 2.5), (math.radians(-7), math.radians(5), 0))
    edge = mat('#FFFFFF', 0.35)
    for k in range(n):
        a = TAU * k / n
        g = empty('p', (R * math.sin(a), -R * math.cos(a), 0), (math.radians(90), 0, a), rig)
        slab(1.92, 2.4, 0.07, 0.12, 0.025, edge, g)
        card(1.9, 2.38, 0.11, print_mat(f'post{(1, 2, 5, 4)[k % 4]}', 0.35, coat=0.3), g, (0, 0, 0.0355))
        card(1.9, 2.38, 0.11, mat(MRED, 0.35, coat=0.3), g, (0, 0, -0.0355), (0, math.pi, 0))
    cam = Cam((-0.5, -12.8, 3.6), (-0.15, 0, 2.4), 44, 3, (2.7, -1.6, 2.35))

    def anim(p):
        rig.rotation_euler.z = -TAU * p / 3
        cam.orbit(0, 0.6 * wave(p))
    return anim


@film
def msocial():
    set_red(MRED, (2, 0, 2), 1000, 0.8)
    t = tablet('cal', w=3.9, h=2.78, body='#FFFFFF')
    f = phone('feed', w=1.02, h=2.2)
    cam = Cam((0.8, -11.9, 2.4), (1.02, 0, 2.05), 50, 4, (2.2, -0.4, 2))

    def anim(p):
        t.location = (2.0, 0.4, 2.35 + 0.07 * wave(p))
        t.rotation_euler = (math.radians(84 + 2 * wave(p, 1, 0.2)), 0, math.radians(-17 + 2.5 * wave(p, 1, 0.1)))
        f.location = (4.05, -1.25, 1.62 + 0.1 * wave(p, 1, 0.35))
        f.rotation_euler = (math.radians(86), math.radians(4), math.radians(-22 + 4 * wave(p, 1, 0.3)))
        cam.orbit(1.6 * wave(p, 1, 0.25))
    return anim


@film
def mads():
    """Results as a rising floor of columns, the best ones red."""
    set_light('#F9C6CE', (2.5, 0, 1), 900, 0.72, 40)
    white, red, navy = mat('#FFFFFF', 0.3, coat=0.5), mat(MRED, 0.2, coat=1), mat(NAVY, 0.25, coat=0.8)
    cols = []
    for i in range(9):
        for j in range(6):
            x, y = 0.1 + i * 0.68, 2.2 - j * 0.68
            top = 0.25 + 2.7 * (i / 8) ** 1.7 * (0.5 + 0.5 * (1 - j / 5))
            hot = (i + j * 2) % 7 == 0 or (i == 8 and j < 3)
            m = red if hot else navy if (i * 3 + j) % 11 == 0 else white
            c = slab(0.58, 0.58, 4, 0.13, 0.05, m, None, (x, y, 0), seg=8)
            cols.append((c, x, y, top, (i * 0.07 + j * 0.05)))
    cam = Cam((-3.0, -11.5, 8.6), (0.45, 0.2, 1.35), 45)

    def anim(p):
        for c, x, y, top, o in cols:
            c.location.z = top - 2 + 0.22 * (0.3 + top / 3) * wave(p, 1, -o * 2)
        cam.orbit(2.6 * wave(p, 1, 0.25), 1 * wave(p))
    return anim


@film
def msearch():
    set_red(MRED, (2.4, 0, 2), 900, 0.72)
    white, red = mat('#FFFFFF', 0.3, coat=0.5), mat(MRED, 0.18, coat=1)
    bar = empty('bar')
    slab(5.4, 0.95, 0.24, 0.47, 0.09, white, bar)
    card(4.5, 0.75, 0.05, print_mat('search', 0.35), bar, (-0.25, 0, 0.1212))
    btn = rod(0.37, 0.1, red, bar, (2.2, 0, 0.13), bevel=0.03)
    g = empty('glass', (0, 0, 0.075), parent=bar)
    glass = mat('#FFFFFF', 0.25)
    ring = cable([(2.17 + 0.13 * math.cos(TAU * i / 12), 0.03 + 0.13 * math.sin(TAU * i / 12), 0.12) for i in range(13)], 0.026, glass, g)
    cable([(2.27, -0.07, 0.12), (2.37, -0.17, 0.12)], 0.026, glass, g)
    c1, c2 = empty('c1'), empty('c2')
    slab(4.1, 1.42, 0.14, 0.2, 0.05, white, c1); card(4.08, 1.414, 0.19, print_mat('res1', 0.35), c1, (0, 0, 0.0708))
    slab(4.1, 1.15, 0.14, 0.2, 0.05, white, c2); card(4.08, 1.142, 0.19, print_mat('res2', 0.35), c2, (0, 0, 0.0708))
    # map pin
    pin = empty('pin')
    dark = mat(NAVY, 0.2, coat=1)
    ball(0.42, dark, pin, (0, 0, 0.0))
    rod(0.012, 0.86, dark, pin, (0, 0, -0.52), r2=0.375, bevel=0.004)
    ball(0.17, mat('#FFFFFF', 0.2, coat=1), pin, (0, -0.32, 0.03))
    balls = [(ball(r, m), l, o) for r, m, l, o in ((0.2, white, (0.2, 0.9, 4.4), 0.1), (0.13, mat(NAVY, 0.2, coat=1), (5.4, -0.2, 4.3), 0.5), (0.26, white, (5.7, 1.4, 0.9), 0.8), (0.1, dark, (0.35, -0.4, 0.75), 0.3))]
    cam = Cam((0.8, -14.4, 2.5), (1.05, 0, 2.35), 48, 4, (2.6, -0.3, 2.4))

    def anim(p):
        for ob, l, o, k in ((bar, (2.75, 0, 3.65), 0.0, 1), (c1, (3.0, -0.35, 2.2), 0.25, 1), (c2, (2.5, -0.1, 0.85), 0.5, 1)):
            ob.location = (l[0], l[1], l[2] + 0.07 * wave(p, 1, o))
            ob.rotation_euler = (math.radians(87), 0, math.radians(-17 + 2.5 * wave(p, 1, o + 0.1)))
        pin.location = (5.05, -1.1, 1.35 + 0.1 * wave(p, 1, 0.3))
        for b, l, o in balls:
            b.location = (l[0], l[1], l[2] + 0.14 * wave(p, 1, o))
        cam.orbit(1.8 * wave(p, 1, 0.25))
    return anim


@film
def mbrand():
    return stationery(('mcardf', 'mcardb', 'mletter', 'mposter', 'mbox'), (MRED, '#FFFFFF', False), '#F9C6CE')


@film
def mleads():
    set_navy((3, 0, 2), 1.5, 900, 10, '#3A0B17', '#FF1E45', 1100)
    f = phone('chat', w=1.85, h=4.0)
    red, white, navy = mat(MRED, 0.2, coat=1), mat('#FFFFFF', 0.25, coat=0.8), mat(NAVY, 0.2, coat=1)
    bub = []
    for k, (x, y, z, w, m) in enumerate(((0.95, -0.7, 3.5, 1.35, red), (4.8, -0.5, 3.8, 1.1, navy), (4.75, -1.0, 1.5, 1.3, red), (0.85, 0.3, 1.35, 1.1, white), (5.6, 1.4, 2.8, 1.1, white), (0.2, 1.4, 4.5, 0.9, navy))):
        g = empty('b')
        slab(w, w * 0.68, 0.24, w * 0.27, 0.09, m, g)
        for i in range(3):
            ball(w * 0.062, white if m is not white else red, g, ((i - 1) * w * 0.21, 0, 0.12), 24)
        bub.append((g, (x, y, z), k * 0.19))
    cam = Cam((0.4, -13.2, 2.4), (0.95, 0, 2.5), 48, 3.5, (2.9, -0.2, 2.2))

    def anim(p):
        f.location = (3.0, 0, 2.25 + 0.06 * wave(p))
        f.rotation_euler = (math.radians(88), math.radians(5), math.radians(-16 + 5 * wave(p, 1, 0.1)))
        for g, l, o in bub:
            g.location = (l[0], l[1], l[2] + 0.13 * wave(p, 1, o))
            g.rotation_euler = (math.radians(88 + 5 * wave(p, 1, o + 0.3)), math.radians(6 * wave(p, 1, o + 0.2)), math.radians(-16 + 10 * wave(p, 1, o + 0.1)))
        cam.orbit(1.8 * wave(p, 1, 0.25))
    return anim


@film
def mglobe():
    return world(MRED, '#FFFFFF', MRED, False)


MEDIA_DOTS = [(x, y, 6.71) for x in (6.71, 22.27, 77.73, 93.29) for y in (6.71, 21.32, 35.93, 50.54, 65.15, 79.77)] + [
    (37.69, 9.6, 3.69), (37.69, 21.67, 6.39), (50.48, 24.25, 3.5), (50.63, 34.07, 3.57), (62.67, 38.51, 3.57), (50.48, 64.43, 3.57), (62.89, 64.86, 6.39), (62.89, 78.47, 3.81)]


@film
def mclosing():
    """The Media mark in lacquer, its play button lit."""
    set_navy((3, 0, 2.5), 1.4, 1100, 9, '#2A0912', '#FF1E45', 600)
    rig = empty('rig', (3.0, 0, 2.65))
    white, red = mat('#F7F7F9', 0.16, coat=1), mat(MRED, 0.14, coat=1, emit=0.45)
    k = 0.054
    dots = [(ball(r * k, white, rig, ((x - 50) * k, 0, (43.24 - y) * k)), x, y) for x, y, r in MEDIA_DOTS]
    cu = bpy.data.curves.new('play', 'CURVE')
    cu.dimensions, cu.fill_mode, cu.extrude, cu.bevel_depth, cu.bevel_resolution = '2D', 'BOTH', 0.12, 0.12, 10
    sp = cu.splines.new('POLY')
    sp.points.add(2)
    for q, (x, y) in zip(sp.points, ((40.6, 41.6), (40.6, 56.0), (55.4, 48.8))):
        q.co = ((x - 50) * k, (43.24 - y) * k, 0, 1)
    sp.use_cyclic_u = True
    cu.materials.append(red)
    play = link(bpy.data.objects.new('play', cu))
    play.parent, play.rotation_euler = rig, (math.pi / 2, 0, 0)
    cam = Cam((-1.2, -12.6, 1.4), (0.75, 0, 2.6), 42, 3, (2.8, -0.4, 2.7))

    def anim(p):
        for b, x, y in dots:
            b.location.y = 0.36 * wave(p, 1, -(x * 0.006 + y * 0.004))
        play.location.y = -0.25 + 0.12 * wave(p)
        rig.rotation_euler.z = math.radians(-13 + 6 * wave(p))
        cam.orbit(2 * wave(p, 1, 0.25), 0, 0.015 * wave(p))
    return anim


def path(red):
    """Five steps in a row, one ball going from each to the next. Seen without perspective, so they sit under the slide's columns."""
    if red:
        set_red(RED, (0, 0, 0), 1100, 0.7)
    else:
        set_navy((0, 0, 0), 1.0, 900, 10, '#3A0B17', '#FF1E45', 1400)
    # 160 units of slide across 16 here: each step starts where its column of words starts
    xs = [(8 + (144 + 3.4) / 5 * k + 10.2) / 10 - 8 for k in range(5)]
    white, dark = mat('#FFFFFF', 0.3, coat=0.6), mat(NAVY, 0.25, coat=0.8)
    blocks = [rod(1.02, 3, white if red else mat(MRED, 0.22, coat=1), None, (x, 0, 0), bevel=0.09, seg=128) for x in xs]
    b = ball(0.42, mat(NAVY, 0.12, coat=1) if red else mat('#FFFFFF', 0.12, coat=1), seg=96)
    cam = Cam((0, -20, 6.4), (0, 0, 3.15), 50)
    cam.ob.data.type, cam.ob.data.ortho_scale = 'ORTHO', 16
    top = 0.75
    stops = [xs[0] - 2.95] + xs + [xs[4] + 2.95]

    def anim(p):
        q = p * 6
        i, u = min(5, int(q)), q - min(5, int(q))
        g = smooth(min(1, max(0, (u - 0.18) / 0.64)))
        h = math.sin(math.pi * min(1, max(0, (u - 0.18) / 0.64)))
        for k, c in enumerate(blocks):
            # a step gives a little as the ball lands
            since = (q - (k + 0.82)) % 6
            c.location.z = top - 1.5 - 0.16 * math.sin(min(1, since / 0.7) * math.pi) * (since < 0.7)
        x = stops[i] + (stops[i + 1] - stops[i]) * g
        rest = 0.0
        if 1 <= i <= 5 and u < 0.18:
            rest = blocks[i - 1].location.z + 1.5 - top
        elif i < 5 and u > 0.82:
            rest = blocks[i].location.z + 1.5 - top
        b.location = (x, 0, top + 0.42 + 1.25 * h + rest)
        b.rotation_euler.y = x / 0.42
    return anim


@film
def steps():
    return path(True)


@film
def msteps():
    return path(False)


# product stills used inside the screens -------------------------------------

def product(fn):
    def run():
        studio(0.7)
        fn()
        softbox((-5, -4, 7), (0, 0, 0.8), (3, 3), 520)
        softbox((6, -1, 4), (0, 0, 0.8), (1.5, 5), 200)
        cam = Cam((0, -9, 3.2), (0, 0, 1.0), 62, 6)
        return lambda p: None
    run.__name__ = fn.__name__
    FILMS[fn.__name__] = run
    return fn


@product
def gift():
    cove('#F3C9C4', 1, depth=8, spec=0)
    g = empty('g', rot=(0, 0, math.radians(28)))
    slab(1.9, 1.9, 1.2, 0.04, 0.02, mat(RED, 0.45), g, (0, 0, 0.6))
    slab(2.02, 2.02, 0.36, 0.05, 0.02, mat(RED, 0.4), g, (0, 0, 1.28))
    rib = mat('#FFFFFF', 0.25, coat=0.6)
    slab(0.26, 2.05, 1.48, 0.01, 0.005, rib, g, (0, 0, 0.745), seg=2)
    slab(2.05, 0.26, 1.48, 0.01, 0.005, rib, g, (0, 0, 0.745), seg=2)
    for s in (-1, 1):
        cable([(0, 0, 1.5), (s * 0.5, 0.1, 1.95), (s * 0.75, 0, 1.65), (0, 0, 1.5)], 0.07, rib, g)
    slab(0.9, 0.9, 0.55, 0.04, 0.02, mat(NAVY, 0.4), None, (1.35, -0.9, 0.275), (0, 0, 0.3))


@product
def tin():
    cove('#D7E3F1', 1, depth=8, spec=0)
    rod(0.85, 1.75, mat(NAVY, 0.3, 0.4, coat=0.6), None, (0, 0, 0.875), bevel=0.03)
    rod(0.87, 0.42, mat(RED, 0.3, coat=0.8), None, (0, 0, 1.92), bevel=0.05)
    rod(0.858, 0.5, mat('#FFFFFF', 0.4), None, (0, 0, 0.85), bevel=0.004)
    rod(0.6, 1.0, mat(RED, 0.3, coat=0.8), None, (1.5, 0.9, 0.5), bevel=0.03)


@product
def bottle():
    cove(MRED, 1, depth=8, spec=0)
    w = mat('#FFFFFF', 0.25, coat=0.8)
    rod(0.52, 1.7, w, None, (0, 0, 0.85), bevel=0.14)
    rod(0.2, 0.3, w, None, (0, 0, 1.82), bevel=0.02)
    rod(0.29, 0.5, mat(NAVY, 0.25, coat=0.8), None, (0, 0, 2.15), bevel=0.05)
    rod(0.523, 0.55, mat(NAVY, 0.4), None, (0, 0, 0.8), bevel=0.003)
    rod(0.7, 0.45, w, None, (1.25, -0.4, 0.225), bevel=0.08)
    rod(0.71, 0.2, mat(NAVY, 0.25, coat=0.8), None, (1.25, -0.4, 0.52), bevel=0.05)


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:]
    name, out = args[0], args[1]
    opt = dict(a.split('=') for a in args[2:])
    w = int(opt.get('w', 2560))
    anim = FILMS[name]()
    h = int(opt.get('h', w * 9 // 16))
    shoot(name, anim, out=out, w=w, h=h, samples=int(opt.get('samples', 48)),
          still=[int(x) for x in opt['still'].split(',')] if 'still' in opt else None,
          first=int(opt.get('first', 1)), last=int(opt['last']) if 'last' in opt else None)
