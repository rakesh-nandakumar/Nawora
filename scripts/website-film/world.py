"""Everything that can be seen in the film: materials, the marble people, and the marble-run website."""
import bpy, bmesh, math, os, random
import numpy as np
from mathutils import Vector, Matrix, Quaternion, Euler

HERE = os.path.dirname(os.path.abspath(__file__)); BUILD = os.path.join(HERE, '.build')
FPS = 24

# ------------------------------------------------------------------------------- colour
def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)
CRIMSON, INK, PAPER, GOLD, CREAM, WOOD = '#A80F20', '#0B0B0B', '#F5F2ED', '#F0AE1C', '#F0E2CB', '#B0692F'
PEOPLE = ['#12A594', '#F5A623', '#7B4BE0', '#2F8FEF', '#35B45A', '#F2668B', '#F1E6D2', '#F2762E']  # never red: red is Nawora's dot

_m = {}
def mat(name, col=PAPER, rough=.4, coat=0., metal=0., emit=0., sss=0., alpha=None, bump=0.):
    if name in _m: return _m[name]
    if name == 'gold': col, rough, metal = '#E8AE2E', .22, 1.
    if name == 'sgtx': col, rough = '#14110F', .5
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']; c = (*lin(col), 1)
    b.inputs['Base Color'].default_value = c; b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .06
    b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = c; b.inputs['Emission Strength'].default_value = emit
    if sss: b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (.12, .06, .04)
    _m[name] = m; return m

def wood(name='wood', a='#A9652C', b='#7A431B', scale=1.2):
    if name in _m: return _m[name]
    m = mat(name, a, .55); nt = m.node_tree; n = nt.nodes; p = n['Principled BSDF']
    tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (6 * scale, 6 * scale, .35 * scale)
    no = n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 1.6; no.inputs['Detail'].default_value = 3
    cr = n.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position = .35; cr.color_ramp.elements[1].position = .65
    cr.color_ramp.elements[0].color = (*lin(a), 1); cr.color_ramp.elements[1].color = (*lin(b), 1)
    l = nt.links.new; l(tc.outputs['Object'], mp.inputs[0]); l(mp.outputs[0], no.inputs['Vector']); l(no.outputs[0], cr.inputs[0]); l(cr.outputs[0], p.inputs['Base Color'])
    return m

def glass(name='glass', tint='#CFE3FF', body=.05, edge=.55):
    """A see-through tube that costs almost nothing: clear in the middle, bright and reflective at the edges."""
    if name in _m: return _m[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; n = nt.nodes; n.clear(); l = nt.links.new
    out = n.new('ShaderNodeOutputMaterial'); mix = n.new('ShaderNodeMixShader'); tr = n.new('ShaderNodeBsdfTransparent'); add = n.new('ShaderNodeAddShader')
    gl = n.new('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value = .08; em = n.new('ShaderNodeEmission'); em.inputs[0].default_value = (*lin(tint), 1); em.inputs[1].default_value = .10
    lw = n.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .35; mr = n.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = body; mr.inputs['To Max'].default_value = edge
    l(lw.outputs['Facing'], mr.inputs['Value']); l(mr.outputs[0], mix.inputs[0]); l(tr.outputs[0], mix.inputs[1]); l(gl.outputs[0], add.inputs[0]); l(em.outputs[0], add.inputs[1]); l(add.outputs[0], mix.inputs[2]); l(mix.outputs[0], out.inputs[0])
    _m[name] = m; return m

# ------------------------------------------------------------------------------- mesh helpers
COLL = [None]
def link(o): (COLL[0] or bpy.context.scene.collection).objects.link(o); return o
def new_obj(name, me, m=None, loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, me); o.location = loc; o.rotation_euler = rot
    if m is not None and me is not None:
        me.materials.clear() if not isinstance(m, list) else None
        for x in (m if isinstance(m, list) else [m]): me.materials.append(x)
    if parent: o.parent = parent
    return link(o)
def empty(name, loc=(0, 0, 0), rot=(0, 0, 0), parent=None): return new_obj(name, None, None, loc, rot, parent)
def smooth(me, angle=None):
    me.shade_smooth()
    if angle: me.set_sharp_from_angle(angle=angle)
    return me

def rbox_mesh(sx, sy, sz, r=.06, seg=3):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    r = min(r, .49 * min(sx, sy, sz))
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=r, segments=seg, profile=.5, affect='EDGES')
    me = bpy.data.meshes.new('rbox'); bm.to_mesh(me); bm.free(); return smooth(me, math.radians(40))
def rbox(name, size, m, loc=(0, 0, 0), rot=(0, 0, 0), r=.06, seg=3, parent=None): return new_obj(name, rbox_mesh(*size, r, seg), m, loc, rot, parent)

def slab_mesh(w, h, d, r, bevel=.03, seg=10):
    """A plate in the XZ plane (facing -Y) with round corners."""
    r = min(r, w / 2 - 1e-3, h / 2 - 1e-3); pts = []
    for cx, cz, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg); pts.append((cx + r * math.cos(a), cz + r * math.sin(a)))
    return extrude_mesh(pts, d, bevel)
def extrude_mesh(pts, d, bevel=.03):
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, -d / 2, z)) for x, z in pts]); f.normal_update()
    if f.normal.y > 0: f.normal_flip()
    ex = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(0, d, 0), verts=[v for v in ex['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if bevel:
        ed = [e for e in bm.edges if len(e.link_faces) == 2 and abs(e.verts[0].co.y - e.verts[1].co.y) < 1e-6]
        bmesh.ops.bevel(bm, geom=ed, offset=bevel, segments=3, profile=.5, affect='EDGES', clamp_overlap=True)
    me = bpy.data.meshes.new('ex'); bm.to_mesh(me); bm.free(); return smooth(me, math.radians(35))
def slab(name, w, h, d, r, m, loc=(0, 0, 0), rot=(0, 0, 0), bevel=.03, parent=None): return new_obj(name, slab_mesh(w, h, d, r, bevel), m, loc, rot, parent)

def lathe(name, prof, m, loc=(0, 0, 0), seg=64, parent=None, wob=None, rot=(0, 0, 0), smooth_angle=50):
    """Spins an (r, z) profile round Z. wob(angle, r) adds to z, for hand-made shapes."""
    vs, fs = [], []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        for r, z in prof: vs.append((r * math.cos(a), r * math.sin(a), z + (wob(a, r) if wob else 0)))
    n = len(prof)
    for i in range(seg):
        j = (i + 1) % seg
        for k in range(n - 1): fs.append((i * n + k, j * n + k, j * n + k + 1, i * n + k + 1))
    me = bpy.data.meshes.new(name); me.from_pydata(vs, [], fs); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free()
    return new_obj(name, smooth(me, math.radians(smooth_angle)), m, loc, rot, parent)
def cyl(name, r, h, m, loc=(0, 0, 0), rot=(0, 0, 0), seg=32, parent=None, bev=.03):
    b = min(bev, r * .5, h * .4); return lathe(name, [(0, -h / 2), (r - b, -h / 2), (r, -h / 2 + b), (r, h / 2 - b), (r - b, h / 2), (0, h / 2)], m, loc, seg, parent, rot=rot)
def torus(name, R, r, m, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, seg=56):
    return lathe(name, [(R + r * math.cos(t), r * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 15)], m, loc, seg, parent, rot=rot, smooth_angle=80)
def sphere_mesh(r=1, seg=40, rings=20, scale=(1, 1, 1)):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r); bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    me = bpy.data.meshes.new('sph'); bm.to_mesh(me); bm.free(); return smooth(me)
def sphere(name, r, m, loc=(0, 0, 0), scale=(1, 1, 1), parent=None, seg=40): return new_obj(name, sphere_mesh(r, seg, seg // 2, scale), m, loc, parent=parent)
def tube_curve(name, pts, r, m, parent=None, loc=(0, 0, 0)):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 4; cu.use_fill_caps = True
    sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts): p.co = (*q, 1)
    return to_mesh(new_obj(name, cu, m, loc, parent=parent), True)
def to_mesh(o, sm=False):
    bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    n = new_obj(o.name, None, None, o.location, o.rotation_euler, o.parent); bpy.data.objects.remove(n); n = bpy.data.objects.new(o.name, me)
    n.location, n.rotation_euler, n.parent = o.location, o.rotation_euler, o.parent; link(n); bpy.data.objects.remove(o)
    if sm: smooth(me, math.radians(50))
    return n
_f = {}
def text(s, size, m, loc=(0, 0, 0), rot=(0, 0, 0), depth=.04, bevel=.008, font='sign', parent=None, align='CENTER', track=1., fit=None):
    """Raised letters facing -Y, centred on loc. fit = the widest they may be."""
    if font not in _f: _f[font] = bpy.data.fonts.load(font if os.path.isabs(font) else os.path.join(BUILD, 'fonts', font + '.ttf'))
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.font = _f[font]; cu.size = size; cu.align_x = align; cu.align_y = 'CENTER'
    cu.extrude = depth; cu.bevel_depth = bevel; cu.bevel_resolution = 1; cu.space_character = track; cu.resolution_u = 6
    o = to_mesh(new_obj('txt_' + s, cu, m)); me = o.data
    v = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3)
    if align == 'CENTER': v[:, 0] -= (v[:, 0].min() + v[:, 0].max()) / 2
    cap = size * .686; v[:, 1] -= (v[:, 1].min() + v[:, 1].max()) / 2 if '\n' in s else 0
    if '\n' not in s: v[:, 1] += -cap / 2 + (cap / 2 - 0) - (v[:, 1].min() + v[:, 1].max()) / 2
    w = v[:, 0].max() - v[:, 0].min(); k = min(1, fit / w) if fit else 1
    v[:, :2] *= k; me.vertices.foreach_set('co', np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).ravel()); me.update()
    o.location = loc; o.rotation_euler = rot; o.parent = parent; o['w'] = float(w * k); o['h'] = float(v[:, 1].max() - v[:, 1].min()); return o
def join(objs, name):
    """Bakes several objects into one mesh, in the first object's parent space."""
    bpy.context.view_layer.update(); bm = bmesh.new(); mats = []
    for o in objs:
        t = o.data.copy(); t.transform(o.matrix_basis); idx = []
        for m in o.data.materials:
            if m not in mats: mats.append(m)
            idx.append(mats.index(m))
        for p in t.polygons: p.material_index = idx[p.material_index] if idx else 0
        bm.from_mesh(t); bpy.data.meshes.remove(t); bpy.data.objects.remove(o)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    return me

# ------------------------------------------------------------------------------- the marble people
R = .5
_people = {}
def person_mesh(col, mood):
    k = (col, mood)
    if k in _people: return _people[k]
    d = lin(col); shade = mat('body' + col, col, .22, coat=1., sss=.0)
    white, black = mat('eyewhite', '#FFFFFF', .12, coat=1.), mat('pupil', '#0A0A0C', .08, coat=1.)
    glint = mat('glint', '#FFFFFF', .3, emit=1.2); mouth = mat('mouth', '#2A0B10', .4); p = []
    p.append(sphere('b', R, shade, seg=56))
    big = 1.12 if mood == 'scared' else 1.
    for s in (-1, 1):
        ex, ey, ez = s * .165, -.375, .13
        p.append(sphere('e', .158 * big, white, (ex, ey, ez), seg=32))
        px = ex - s * (.03 if mood in ('dizzy',) else .012); pz = ez + (-.02 if mood in ('worry', 'tired') else 0)
        p.append(sphere('p', .088 if mood != 'scared' else .062, black, (px, ey - .112 * big, pz), scale=(1, .66, 1), seg=24))
        p.append(sphere('g', .024, glint, (px + .03, ey - .112 * big - .045, pz + .04), seg=12))
        if mood in ('worry', 'scared'):
            b = rbox('br', (.19, .055, .05), black, (s * .185, -.425, .345), (0, math.radians(s * 20), 0), r=.024); p.append(b)
    arc = lambda R0, a0, a1, z0, y: [(R0 * math.cos(math.radians(a)), y - .0, z0 + R0 * math.sin(math.radians(a))) for a in np.linspace(a0, a1, 14)]
    push = lambda q, e=.012: [tuple(Vector((x, -math.sqrt(max(.0001, R * R - x * x - z * z)) - e, z))) for x, _, z in q]
    if mood == 'happy':
        pts = [(x, 0, z) for x, z in [(.15 * math.cos(math.radians(a)), -.09 + .15 * math.sin(math.radians(a))) for a in np.linspace(195, 345, 18)]]
        p.append(tube_curve('mo', push(pts), .022, mouth))
    elif mood == 'scared': p.append(sphere('mo', .075, mouth, (0, -.455, -.185), scale=(1, .4, 1.25), seg=20))
    elif mood in ('worry', 'tired', 'dizzy'): p.append(tube_curve('mo', push(arc(.085, 25, 155, -.24, 0)), .019, mouth))
    _people[k] = join(p, f'person{col}{mood}'); return _people[k]
_lids = {}
def lid_mesh(col):
    if col not in _lids:
        c = lin(col); m = mat('lid' + col, col, .3, coat=.6); m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*[x * .62 for x in c], 1); p = []
        for s in (-1, 1): p.append(lathe('lid', [(.168 * math.cos(a), .168 * math.sin(a)) for a in np.linspace(0, math.pi / 2, 9)], m, (s * .165, 0, 0), seg=28))
        _lids[col] = join(p, 'lid' + col)
    return _lids[col]

class Person:
    """One visitor: a glossy marble with eyes. lid angle: -40 wide open, 5 sleepy, 88 shut."""
    def __init__(s, i, col=None, mood='worry', lid=-62, scale=1.):
        s.i = i; s.col = col or PEOPLE[(i * 5 + i // 8) % 8]; s.mood = mood; s.size = scale
        s.o = new_obj(f'P{i}', person_mesh(s.col, mood)); s.o.rotation_mode = 'QUATERNION'; s.o.scale = (scale,) * 3
        s.lid = new_obj(f'L{i}', lid_mesh(s.col), loc=(0, -.375, .13), parent=s.o); s.lid.rotation_euler.x = math.radians(lid); s.lid0 = lid
    def beard(s):
        w = mat('beard', '#F4F1EA', .9); rnd = random.Random(s.i); p = []
        for row, (z, wd, r) in enumerate(((-.17, .30, .10), (-.27, .29, .125), (-.38, .25, .13), (-.50, .19, .12), (-.61, .12, .10), (-.70, .05, .07))):
            n = max(1, 6 - row)
            for k in range(n):
                x = wd * (2 * k / (n - 1) - 1) if n > 1 else 0; y = -math.sqrt(max(.10, .245 - x * x - min(.13, z * z))) - .015
                p.append(sphere('bd', r * rnd.uniform(.92, 1.1), w, (x, y, z + rnd.uniform(-.02, .02) - .05 * (1 - abs(x) / .3)), scale=(1, .8, 1.25), seg=16))
        for q in (-1, 1): p.append(sphere('bw', .055, w, (q * .19, -.44, .35), scale=(1.9, .8, .8), seg=14)); p.append(sphere('mu', .06, w, (q * .09, -.51, -.13), scale=(1.7, .7, .75), seg=14))
        s.bd = new_obj(f'B{s.i}', join(p, 'beard'), parent=s.o); return s.bd

def amma():
    """The one who always gets through: grey bun, jasmine, gold studs and round glasses."""
    p = Person(900, '#C9A6E8', 'happy', lid=-70, scale=1.12); hair, gold = mat('hair', '#8D8894', .6), mat('gold', '#E8AE2E', .22, metal=1.)
    cap = lathe('hair', [(.522 * math.cos(a), .522 * math.sin(a)) for a in np.linspace(.0, math.pi / 2, 14)], hair, (0, .035, .06), rot=(math.radians(-38), 0, 0), parent=p.o)
    sphere('bun', .21, hair, (0, .17, .56), scale=(1, 1, .86), parent=p.o)
    for k in range(9):
        a = 2 * math.pi * k / 9; sphere('jas', .045, mat('jasmine', '#FFFDF4', .5), (.17 * math.cos(a), .17 + .17 * math.sin(a), .47), parent=p.o, seg=12)
    for s in (-1, 1):
        torus('rim', .185, .016, gold, (s * .19, -.545, .13), (math.pi / 2, 0, 0), parent=p.o); sphere('stud', .05, gold, (s * .5, -.06, -.06), parent=p.o, seg=16)
    tube_curve('nose', [(-.03, -.555, .16), (0, -.57, .175), (.03, -.555, .16)], .014, gold, parent=p.o)
    return p

def chef():
    """The hopper seller, twice everyone's size."""
    p = Person(901, '#C98352', 'happy', lid=-48, scale=2.3); w = mat('hat', '#FBFAF6', .75)
    cyl('band', .34, .2, w, (0, .03, .46), parent=p.o, bev=.03)
    for k in range(7):
        a = 2 * math.pi * k / 7; sphere('puff', .19, w, (.2 * math.cos(a), .03 + .2 * math.sin(a), .66), parent=p.o, seg=24)
    sphere('puff', .24, w, (0, .03, .74), parent=p.o, seg=24)
    b = mat('tache', '#23130C', .5)
    for s in (-1, 1): o = sphere('ta', .085, b, (s * .085, -.5, -.045), scale=(1.35, .5, .6), parent=p.o, seg=20); o.rotation_euler.y = math.radians(s * 14)
    return p

def red_dot():
    """Nawora's red dot, the one that turns the lights on."""
    red = mat('dot', '#E1251B', .16, coat=1., emit=.35); _m['body#E1251B'] = red
    p = Person(902, '#E1251B', 'happy', lid=-70, scale=1.35)
    return p

# ------------------------------------------------------------------------------- the marble run
LV = dict(
    trackA=((-6.4, 57.9), (5.4, 55.4)), trackB=((7.3, 51.6), (-1.0, 48.6)), table=(-3.6, 47.2, 3.1),
    trackC=((-7.6, 41.2), (-.6, 39.4)), bridge=((-.6, 39.4), (4.6, 39.0)), pad=((4.6, 39.0), (8.0, 38.4)),
    stairs=((7.4, 33.6), (.9, 28.4)), tube=(0, 0, 27.0, 6.6), counter=(0, 3.3))
TW = 2.3  # track width

def track(name, p0, p1, floor, rail, stripes=True, back=.75, w=TW, y=0., cap0=False, cap1=False):
    """A sloped tray from p0 to p1 (x, z): a back rail, and a low striped kerb at the front."""
    if p1[0] < p0[0]: p0, p1, cap0, cap1 = p1, p0, cap1, cap0
    (x0, z0), (x1, z1) = p0, p1; L = math.hypot(x1 - x0, z1 - z0); a = math.atan2(z1 - z0, x1 - x0)
    root = empty(name, ((x0 + x1) / 2, y, (z0 + z1) / 2), (0, -a, 0)); th = .22
    rbox(name + 'f', (L, w, th), floor, (0, 0, -th / 2), parent=root, r=.05)
    rbox(name + 'b', (L, .2, back + th + .12), rail, (0, w / 2 + .1, (back - th - .12) / 2), parent=root, r=.07)
    rbox(name + 's', (L, .16, .34), rail, (0, -w / 2 - .06, -.13), parent=root, r=.05)
    if stripes:
        n = int(L / .55); r, c = mat('kerbR', '#C8102E', .35, coat=.4), mat('kerbW', '#F7F2E8', .35, coat=.4)
        for i in range(n): rbox('k', (L / n - .015, .15, .13), (r, c)[i % 2], (-L / 2 + (i + .5) * L / n, -w / 2 - .045, .09), parent=root, r=.035, seg=2)
    if cap0: rbox('c', (.2, w + .3, back + .3), rail, (-L / 2 - .05, 0, back / 2 - .1), parent=root, r=.07)
    if cap1: rbox('c', (.2, w + .3, back + .3), rail, (L / 2 + .05, 0, back / 2 - .1), parent=root, r=.07)
    return root
def pole(x, y, z0, z1, r=.15, m=None): return cyl('pole', r, z1 - z0, m or wood(), (x, y, (z0 + z1) / 2), seg=20)

def hopper_dish(parent, loc, s=1., rot=(0, 0, 0)):
    """An egg hopper: a crisp lace-edged bowl, a soft white middle and a yolk."""
    m = _m.get('hopper')
    if not m:
        m = mat('hopper', '#E9B66A', .5); nt = m.node_tree; n = nt.nodes; g = n.new('ShaderNodeTexCoord'); ln = n.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'
        no = n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 7; ad = n.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = .22; cr = n.new('ShaderNodeValToRGB')
        e = cr.color_ramp.elements; e[0].position = .42; e[0].color = (*lin('#FFF6E2'), 1); e[1].position = 1.08; e[1].color = (*lin('#8E4A14'), 1); q = e.new(.72); q.color = (*lin('#F0BE6C'), 1); q = e.new(.92); q.color = (*lin('#CC8330'), 1)
        l = nt.links.new; l(g.outputs['Object'], ln.inputs[0]); l(no.outputs[0], ad.inputs[0]); l(ln.outputs['Value'], ad.inputs[2]); l(ad.outputs[0], cr.inputs[0]); l(cr.outputs[0], n['Principled BSDF'].inputs['Base Color'])
    e = empty('hop', loc, rot, parent); e.scale = (s,) * 3
    prof = [(0, 0), (.3, .012), (.5, .07), (.7, .2), (.86, .4), (.95, .6), (.99, .62), (.93, .42), (.76, .17), (.55, .02), (.3, -.045), (0, -.05)]
    lathe('hopper', prof, m, parent=e, seg=96, wob=lambda a, r: (.055 * math.sin(11 * a) + .035 * math.sin(23 * a + 1)) * max(0, (r - .6) / .4))
    sphere('white', .36, mat('eggwhite', '#FFFDF6', .3, coat=.5), (0, 0, .03), (1, 1, .2), parent=e); sphere('yolk', .19, mat('yolk', '#FF9A0E', .15, coat=1.), (.02, -.02, .1), (1, 1, .62), parent=e)
    return e

def phone(day):
    e = empty('phone', (-6.7, 1.75, 64.2), (math.radians(-3), math.radians(3), math.radians(6)))
    slab('ph', 6.0, 11.6, .62, .85, mat('phbody', '#15161B', .25, coat=.6), parent=e, bevel=.1)
    slab('scr', 5.6, 11.2, .06, .68, mat('phscr', '#F7F3EC' if day else '#23222C', .3, emit=.55 if day else .30), (0, -.32, 0), parent=e, bevel=.02)
    slab('isl', 1.5, .36, .05, .18, mat('isl', INK, .2), (0, -.37, 5.1), parent=e, bevel=.01)
    tx = mat('scrtxt', '#6d6877' if not day else '#8a8580', .5, emit=.35)
    sphere('av', .28, mat('avatar', '#E1251B', .3, emit=.5), (-2.25, -.38, 4.35), (1, .25, 1), parent=e); text('The Hopper Stall', .4, mat('scrtx2', '#F5F2ED' if not day else '#1b1b1b', .5, emit=.35), (-1.75, -.37, 4.45), align='LEFT', parent=e, depth=.01, bevel=0); text('Sponsored', .3, tx, (-1.75, -.37, 4.1), align='LEFT', parent=e, depth=.01, bevel=0)
    slab('ad', 5.1, 6.0, .1, .42, mat('ad', '#C8102E', .35, emit=.28 if not day else .1), (0, -.37, .72), parent=e, bevel=.03)
    text('HOPPERS', 1.02, mat('adtxt', '#FFF3DC', .4, emit=.45), (0, -.5, 2.95), parent=e, depth=.08, bevel=.02, font='cap', fit=4.5)
    hopper_dish(e, (0, -.72, .2), 1.75, (math.radians(62), 0, 0))
    btn = slab('btn', 4.5, 1.15, .3, .57, mat('btn', '#F7B21B', .3, coat=.6, emit=.35), (0, -.42, -3.35), parent=e, bevel=.07); text('ORDER NOW', .62, mat('btntx', '#1B1206', .5), (0, -.62, -3.35), parent=e, font='cap')
    for i, w in enumerate((3.6, 2.4)): slab('ln', w, .16, .04, .08, tx, (-2.55 + w / 2, -.36, -4.45 - i * .4), parent=e, bevel=.0)
    return e

def monitor():
    """The loading screen. The spinner's dots are returned so a shot can animate them."""
    e = empty('monitor', (3.6, 1.9, 60.6), (math.radians(4), 0, math.radians(-9)))
    slab('mb', 5.6, 4.5, .5, .5, mat('monb', '#16171D', .3, coat=.5), parent=e, bevel=.09); slab('ms', 5.1, 4.0, .05, .32, mat('mons', '#1D1F2E', .25, emit=.25), (0, -.27, 0), parent=e, bevel=.01)
    dots = []
    for k in range(10):
        a = math.pi / 2 - 2 * math.pi * k / 10; o = sphere('sp', .15, mat('spin', '#DCE6FF', .4, emit=5.), (1.0 * math.cos(a), -.36, .42 + 1.0 * math.sin(a)), (1, .5, 1), parent=e, seg=20); dots.append(o)
    text('LOADING...', .46, mat('ldtx', '#A9B9FF', .4, emit=2.2), (0, -.33, -1.35), parent=e, font='cap', depth=.02)
    pole(3.7, 2.2, 52.4, 58.6, .13, mat('blk', '#1a1a1f', .4)); return e, dots
def gate():
    e = empty('gate', (5.0, -TW / 2 - .22, 55.9)); n = 6; r, c = mat('kerbR', '#C8102E'), mat('kerbW', '#F7F2E8')
    cyl('gp', .15, 1.7, mat('blk', '#1a1a1f', .4), (5.0, TW / 2 + .4, 55.9)); arm = empty('arm', (5.0, TW / 2 + .3, 56.35))
    for i in range(n): rbox('ga', (.17, .5, .26), (r, c)[i % 2], (0, -.25 - i * .5, 0), parent=arm, r=.05)
    sphere('gl', .14, mat('galight', '#FF3B2A', .3, emit=6.), (5.0, TW / 2 + .4, 56.85)); bpy.data.objects.remove(e); return arm

SIGNS = [('MENU', -1, '#7B4BE0', 5.55, 12), ('HOME', 1, '#F5A623', 4.9, -14), ('ALSO MENU', 1, '#12A594', 4.15, 9), ('BLOG?', -1, '#F1E6D2', 3.55, -6), ('SHOP??', 1, '#2F8FEF', 2.85, -8), ('OLD SHOP', -1, '#F2668B', 2.5, 16), ('CLICK HERE', 1, '#F2762E', 1.85, 13)]
def arrow(txt, side, col, loc, yaw=0, tilt=0, w=2.5, h=.62, parent=None, size=.36, glow=0.):
    a, t = .42, h / 2; pts = [(0, -t), (w - a, -t), (w - a, -t - .16), (w + .28, 0), (w - a, t + .16), (w - a, t), (0, t)]
    if side < 0: pts = [(-x, z) for x, z in pts]
    e = empty('arrow', loc, (0, math.radians(tilt), math.radians(yaw)), parent)
    new_obj('ar', extrude_mesh(pts, .16, .035), mat('sg' + col, col, .45, coat=.3, emit=glow), parent=e)
    text(txt, size, mat('sgtx', '#14110F', .5) if col in ('#F1E6D2', '#F5A623', '#F7B21B') else mat('sgtx2', '#FFF8EC', .5, emit=.1), (side * (w / 2 - .02), -.1, 0), parent=e, fit=w - .75, depth=.02, bevel=.004); return e
def signpost(day):
    x, z, _ = LV['table']; e = empty('signpost', (x, 0, z)); cyl('sp', .13, 6.6, wood(), (0, 0, 3.3), parent=e, seg=20)
    if not day:
        for i, (t, s, c, h, tl) in enumerate(SIGNS): arrow(t, s, c, (s * .05, -.17, h), yaw=(-12, 16, -9, 14, 10, -17, 20)[i], tilt=tl, parent=e)
        sphere('kn', .2, mat('gold'), (0, 0, 6.65), parent=e, seg=20)
    return e
def turntable(day):
    x, z, r = LV['table']; e = empty('table', (x, 0, z)); b = .09
    lathe('tt', [(0, 0), (r - .35, 0), (r - .3, .0), (r - b, 0), (r, -b), (r, -.24), (r - .1, -.32), (0, -.32)], mat('floor', CREAM, .5, coat=.15), parent=e, seg=96)
    torus('rim', r + .02, .12, mat('fixd', '#E1251B', .3, coat=.7) if day else mat('rail', CRIMSON, .35, coat=.4), (0, 0, -.2), parent=e, seg=96)
    for k in range(12):  # menu dividers, so the spin can be seen
        a = 2 * math.pi * k / 12; o = rbox('dv', (r * .55, .05, .012), mat('dv', '#C9B48F', .6), (.68 * r * math.cos(a), .68 * r * math.sin(a), .004), (0, 0, a), r=.004, parent=e)
    pole(x, 0, 0, z - .3, .3); return e

def bridge(day):
    (x0, z0), (x1, z1) = LV['bridge']; L = x1 - x0; planks = []; n = 12; rope = mat('rope', '#C7A36B', .9)
    sag = lambda u: -1.0 * 4 * u * (1 - u) * .75
    if day:
        t = track('fix', (x0, z0), (x1, z1), mat('fixp', '#FFFFFF', .25, coat=.8), mat('fixd', '#E1251B', .3, coat=.7), stripes=False)
        for y in (-1, 1):
            for u in np.linspace(0, 1, 5): cyl('ps', .07, 1.0, mat('fixd'), (x0 + u * L, y * (TW / 2 + .06), z0 + (z1 - z0) * u + .4))
        return []
    for i in range(n):
        if i in (3, 6, 7, 10): continue
        u = (i + .5) / n; planks.append(rbox(f'plank{i}', (L / n * .74, TW * .96, .11), wood('plankw', '#8B5A2E', '#5B3517'), (x0 + u * L, 0, z0 + (z1 - z0) * u + sag(u)), (math.radians((i * 37 % 9 - 4) * 1.6), math.radians((i * 53 % 11 - 5) * 1.6), 0), r=.03))
    for y in (-1, 1):
        for h in (0, 1.0): tube_curve('rp', [(x0 + u * L, y * (TW / 2 + .05), z0 + (z1 - z0) * u + sag(u) + h) for u in np.linspace(0, 1, 24)], .045, rope)
        for x, z in ((x0, z0), (x1, z1)): cyl('pst', .12, 1.6, wood(), (x, y * (TW / 2 + .08), z + .4), seg=16)
    return planks
def review_sign(day):
    e = empty('rev', (2.2, 2.4, 43.6), (0, math.radians(-3), math.radians(-6)))
    if day: return e
    slab('rv', 4.6, 2.2, .2, .25, mat('board', '#D9D2C6', .6), parent=e, bevel=.05); text('0 REVIEWS', .66, mat('sgtx'), (0, -.12, .42), parent=e, font='cap')
    for k in range(5): star(e, (-1.5 + k * .75, -.12, -.5), .33, mat('starx', '#A49B8B', .6))
    pole(2.2, 2.6, 0, 42.6, .13); return e
def star(parent, loc, r, m, d=.12):
    p = [((r if i % 2 == 0 else r * .5) * math.sin(math.pi * i / 5), (r if i % 2 == 0 else r * .5) * math.cos(math.pi * i / 5)) for i in range(10)]
    return new_obj('star', extrude_mesh(p, d, r * .1), m, loc, parent=parent)

FIELDS = ['NAME', 'EMAIL', 'CONFIRM EMAIL', 'PHONE', 'FAX NUMBER', 'ADDRESS', 'PASSWORD', 'NEW PASSWORD', "PET'S NAME"]
def stairs(day):
    (x0, z0), (x1, z1) = LV['stairs']; n = len(FIELDS); e = empty('stairs')
    if day:
        track('slide', (x0 + .3, z0), (x1, z1), mat('fixp', '#FFFFFF', .25, coat=.8), mat('fixd', '#E1251B', .3, coat=.7), stripes=False, w=3.0); return e
    dx = (x0 - x1) / n
    for i, f in enumerate(FIELDS):
        x = x0 - (i + .5) * dx; z = z0 - (i + .5) * (z0 - z1) / n; H = 5.2
        rbox('st', (dx - .03, 3.4, H), mat('form', '#EDEAF6', .45, coat=.25), (x, 0, z - H / 2), r=.05, parent=e)
        t = text(f, .30, mat('formtx', '#2A2740', .5), (x - .02, -.05, z + .012), parent=e, depth=.006, bevel=0, fit=2.7); t.rotation_euler = (math.radians(-90), 0, math.radians(-90))
        o = rbox('cur', (.36, .05, .012), mat('cursor', '#C8102E', .4, emit=.4), (x - .02, 1.52, z + .006), r=.004, parent=e)
    return e
def popup():
    """The pop-up that lands on everyone. Its origin is at the middle of its bottom edge."""
    e = empty('popup'); slab('pw', 7.0, 7.8, .4, .5, mat('popw', '#F4F1FA', .4, coat=.3), (0, 0, 3.9), parent=e, bevel=.08)
    slab('ph', 7.04, 1.7, .46, .5, mat('poph', '#C8102E', .35, coat=.4), (0, 0, 6.97), parent=e, bevel=.08); text('WAIT!!', 1.05, mat('popt', '#FFF6EA', .4, emit=.1), (-.2, -.26, 6.95), parent=e, font='cap')
    cyl('px', .36, .1, mat('popx', '#7E0A18', .4), (2.85, -.26, 7.0), (math.pi / 2, 0, 0), parent=e); text('×', .7, mat('popt'), (2.85, -.34, 7.0), parent=e, font='cap')
    text('JOIN OUR', .8, mat('sgtx'), (0, -.23, 5.35), parent=e, font='cap'); text('NEWSLETTER!', .92, mat('sgtx'), (0, -.23, 4.35), parent=e, font='cap', fit=6.1)
    slab('pi', 5.9, 1.0, .1, .22, mat('popi', '#B9B4CC', .5), (0, -.22, 2.9), parent=e, bevel=.03); text('you@email.com', .42, mat('popit', '#6F6A88', .5), (-2.6, -.3, 2.9), align='LEFT', parent=e, depth=.01, bevel=0)
    slab('pb', 5.9, 1.25, .3, .6, mat('btn'), (0, -.26, 1.35), parent=e, bevel=.07); text('SUBSCRIBE', .62, mat('btntx'), (0, -.46, 1.35), parent=e, font='cap')
    b = empty('bdg', (-3.2, -.45, 7.7), (0, math.radians(-12), 0), e); p = [((1.25 if i % 2 == 0 else 1.05) * math.sin(math.pi * i / 12), (1.25 if i % 2 == 0 else 1.05) * math.cos(math.pi * i / 12)) for i in range(24)]
    new_obj('bg', extrude_mesh(p, .22, .04), mat('badge', '#F5A623', .35, coat=.5), parent=b); text('5%', .8, mat('sgtx'), (0, -.13, .22), parent=b, font='cap'); text('OFF*', .42, mat('sgtx'), (0, -.13, -.42), parent=b, font='cap')
    return e

def funnel_and_tube(day):
    x, y, z1, z0 = LV['tube']; rail = mat('rail', CRIMSON, .35, coat=.4); m = mat('fixd', '#E1251B', .3, coat=.7) if day else rail
    lathe('funnel', [(1.02, -1.5), (1.02, -1.2), (2.3, .3), (2.42, .3), (2.42, .15), (1.16, -1.3), (1.16, -1.5)], m, (x, y, z1 + 1.4), seg=64)
    lathe('tube', [(1.0, z0), (1.0, z1)], glass(), (x, y, 0), seg=64)
    for z in np.linspace(z0 + .1, z1, 6): torus('ring', 1.03, .07, m, (x, y, z))
def register():
    e = empty('till', (0, .1, LV['counter'][1])); g = mat('till', '#0E7C6B', .3, coat=.6)
    rbox('t0', (2.7, 2.0, .55), mat('tillb', '#E9DEC8', .4, coat=.3), (0, 0, .28), parent=e, r=.1); rbox('t1', (2.5, 1.8, 1.25), g, (0, .05, 1.15), parent=e, r=.18)
    dr = rbox('dr', (2.3, .3, .36), mat('tilld', '#D8CBB0', .4), (0, -.92, .3), parent=e, r=.05); rbox('hd', (.6, .1, .08), mat('gold'), (0, -1.1, .3), parent=e, r=.03)
    slab('ds', 1.7, .62, .06, .1, mat('disp', '#071A14', .2), (0, -.86, 1.3), parent=e, bevel=.02); tx = text('LKR 0', .4, mat('dispt', '#7CFFCB', .3, emit=3.), (0, -.92, 1.3), parent=e, font='cap', depth=.01, bevel=0)
    lathe('hopf', [(.42, 0), (.5, .05), (1.12, .78), (1.22, .8), (1.22, .7), (.62, 0), (.6, -.1), (.42, -.1)], mat('goldp', GOLD, .3, coat=.6), (0, .05, 1.85), parent=e, seg=64)
    return e, tx
def counter():
    z = LV['counter'][1]; e = empty('counter'); rbox('ct', (11.4, 3.6, .32), mat('floor', CREAM, .5, coat=.15), (0, .1, z - .16), r=.1, parent=e)
    rbox('cb', (10.6, 2.9, z - .3), mat('stall', '#A80F20', .4, coat=.3), (0, .1, (z - .3) / 2), r=.08, parent=e)
    for k in range(9): rbox('sl', (.05, .04, z - .7), mat('stalld', '#7E0A18', .5), (-4.7 + k * 1.175, -1.36, (z - .3) / 2), r=.01, seg=1, parent=e)
    text('HOPPERS', 1.75, mat('stallt', '#FFF1D8', .35, coat=.5, emit=.06), (0, -1.45, 1.5), parent=e, font='cap', depth=.12, bevel=.03)
    for x, s in ((-4.4, .55), (4.1, .6)): cyl('pl', s * 1.25, .06, mat('plate', '#FFFFFF', .2, coat=1.), (x, -.6, z + .03), parent=e); hopper_dish(e, (x, -.6, z + .1), s)
    lathe('bell', [(0, .42), (.1, .41), (.28, .3), (.34, .06), (.4, 0), (0, 0)], mat('gold'), (1.75, -1.25, z), parent=e, seg=32); sphere('bk', .06, mat('gold'), (1.75, -1.25, z + .46), parent=e, seg=12)
    return e
def palm(x, y, h, s, lean):
    pts = [(x + lean * (t ** 2), y, h * t) for t in np.linspace(0, 1, 12)]; tube_curve('pt', pts, .5 * s, mat('palmt', '#3B2C22', .9)); top = Vector(pts[-1]); rnd = random.Random(int(x * 10)); vs, fs = [], []
    for k in range(13):
        a = 2 * math.pi * k / 13 + rnd.random() * .3; L = (6.5 + rnd.random() * 2) * s; up = .25 + rnd.random() * .65; d = Vector((math.cos(a), math.sin(a), 0)); sd = Vector((-math.sin(a), math.cos(a), 0)); N = 26
        P = [top + d * L * t + Vector((0, 0, L * (up * t - 1.2 * t * t))) for t in np.linspace(0, 1, N + 1)]
        for i in range(1, N):
            t = i / N; ln = 1.9 * s * math.sin(math.pi * min(1, .12 + .86 * t)) ** .7; tan = (P[i + 1] - P[i - 1]).normalized()
            for q in (-1, 1):
                b = len(vs); w0 = tan * .13 * s; tip = P[i] + sd * q * ln * .8 + tan * ln * .55 - Vector((0, 0, ln * (.35 + .4 * t))); vs += [P[i] - w0, P[i] + w0, (P[i] + tip) / 2 + w0 + Vector((0, 0, .06 * s)), tip, (P[i] + tip) / 2 - w0 * .6 + Vector((0, 0, .06 * s))]; fs.append((b, b + 1, b + 2, b + 3, b + 4))
    me = bpy.data.meshes.new('fr'); me.from_pydata([tuple(v) for v in vs], [], fs); new_obj('fr', me, mat('palmf', '#1F4A38', .7))

def lamp(x, y, z, day):
    """A bare bulb on a wire: the only friendly thing in the night."""
    e = empty('lamp', (x, y, z)); cyl('w', .025, 40, mat('blk', '#1a1a1f', .4), (0, 0, 20.6), parent=e, seg=8); cyl('sk', .16, .4, mat('blk'), (0, 0, .5), parent=e, seg=16)
    b = sphere('bulb', .3, mat('bulb' + str(day), '#FFC873', .3, emit=2. if day else 26.), (0, 0, 0), (1, 1, 1.15), parent=e, seg=24); b.visible_shadow = False; return e

def build(day):
    """The whole tower. day=False is the bad website; day=True is the one Nawora has fixed."""
    floor, rail = mat('floor', CREAM, .5, coat=.15), mat('rail', CRIMSON, .35, coat=.4); g, gd = mat('fixp', '#FFFFFF', .25, coat=.8), mat('fixd', '#E1251B', .3, coat=.7); w = {}
    w['phone'] = phone(day)
    track('A', *LV['trackA'], floor if not day else mat('fixp', '#FFFFFF', .25, coat=.8), rail, stripes=not day, cap0=True)
    track('B', *LV['trackB'], floor, rail, cap0=False); rbox('stop', (.35, 3.0, 5.6), mat('stopr', '#C8102E', .35, coat=.4), (8.3, 0, 53.4), r=.16); rbox('stop2', (.35, 3.0, 5.6), mat('stopr'), (-8.9, 0, 43.4), r=.16); rbox('stop3', (.35, 3.0, 5.0), mat('stopr'), (8.9, 0, 36.4), r=.16)
    track('C', *LV['trackC'], floor, rail); track('D', *LV['pad'], floor, rail); track('E', (8.4, 34.3), (7.35, 33.7), floor, rail, stripes=False, w=3.2)
    if not day: w['mon'], w['dots'] = monitor(); w['arm'] = gate()
    w['table'] = turntable(day); w['post'] = signpost(day); w['planks'] = bridge(day); w['rev'] = review_sign(day); w['stairs'] = stairs(day)
    rbox('lip', (1.4, 3.2, .3), floor, (.95 - .5, 0, 28.25), r=.08) if False else None
    funnel_and_tube(day); w['till'], w['price'] = register(); w['counter'] = counter()
    for x, y, z in ((-5.6, 1.5, 57.3), (4.9, 1.5, 55.2), (6.4, 1.5, 51.0), (-6.9, 1.5, 40.7), (-.6, 1.5, 39.2), (4.7, 1.5, 38.8), (7.6, 1.5, 38.2), (6.9, 1.4, 28.6), (3.2, 1.4, 26.4), (-2.6, 2.2, 27.6)): pole(x, y, 0, z)
    rbox('ground', (400, 400, 1), mat('ground' + str(day), '#FFCB52' if day else '#1B2444', .75), (0, 0, -.5), r=.01, seg=1)
    for a in ((-15, 26, 15, 1.1, 3), (-21, 34, 21, 1.3, -3), (15, 30, 19, 1.25, -3.5), (23, 24, 13, 1.0, 3), (31, 40, 24, 1.4, 4), (-34, 44, 26, 1.5, 3)): palm(*a)
    return w
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for d in (_m, _people, _lids, _f): d.clear()
