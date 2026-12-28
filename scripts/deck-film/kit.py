"""Shared studio for the presentation films: materials, lights, devices, camera.

Units: 1 = 10 cm. Every film is a seamless loop, so motion is written as a
function of the phase p (0..1) and comes back to where it began.
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix

TAU = math.tau
NAVY, RED, MRED, PAPER = '#081120', '#E1251B', '#D81836', '#FFFFFF'
SCREENS = os.environ.get('SCREENS', '')


def lin(hexcol):
    h = hexcol.lstrip('#')
    out = []
    for i in (0, 2, 4):
        v = int(h[i:i + 2], 16) / 255
        out.append(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


def wave(p, k=1, off=0.0):
    """Sine that repeats k whole times over the loop."""
    return math.sin(TAU * (k * p + off))


def smooth(x):
    x = min(1, max(0, x))
    return x * x * x * (x * (6 * x - 15) + 10)


# scene ----------------------------------------------------------------------

def studio(world_strength=0.35, world=(1, 1, 1), hdri=None, exposure=0.0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'OPTIX'
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == 'OPTIX'
    c = sc.cycles
    c.device = 'GPU'
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.02
    c.use_denoising = True
    c.denoiser = 'OPTIX'
    c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    c.max_bounces = 8
    c.diffuse_bounces = 3
    c.glossy_bounces = 4
    c.transmission_bounces = 8
    c.caustics_reflective = False
    c.caustics_refractive = False
    c.sample_clamp_indirect = 4
    c.seed = 7
    sc.render.use_persistent_data = True
    sc.render.film_transparent = False
    sc.view_settings.view_transform = 'Khronos PBR Neutral'
    sc.view_settings.look = 'None'
    sc.view_settings.exposure = exposure
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    n = w.node_tree
    bg = n.nodes['Background']
    bg.inputs[1].default_value = world_strength
    if hdri:
        root = os.path.join(bpy.utils.resource_path('LOCAL'), 'datafiles', 'studiolights', 'world', hdri + '.exr')
        t = n.nodes.new('ShaderNodeTexEnvironment')
        t.image = bpy.data.images.load(root)
        n.links.new(t.outputs[0], bg.inputs[0])
    else:
        bg.inputs[0].default_value = (*world, 1)
    return sc


def link(ob):
    bpy.context.scene.collection.objects.link(ob)
    return ob


def empty(name='rig', loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    ob = link(bpy.data.objects.new(name, None))
    ob.location, ob.rotation_euler = loc, rot
    if parent:
        ob.parent = parent
    return ob


def softbox(loc, target=(0, 0, 0), size=(4, 4), power=400, color=(1, 1, 1), visible=False, spread=180):
    d = bpy.data.lights.new('soft', 'AREA')
    d.shape, d.size, d.size_y = 'RECTANGLE', size[0], size[1]
    d.energy, d.color = power, color
    d.spread = math.radians(spread)
    ob = link(bpy.data.objects.new('soft', d))
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    ob.visible_camera = visible
    return ob


class Cam:
    def __init__(self, loc, target, lens=50, fstop=0, focus=None, shift=(0, 0)):
        d = bpy.data.cameras.new('cam')
        d.lens = lens
        d.shift_x, d.shift_y = shift
        self.ob = link(bpy.data.objects.new('cam', d))
        self.loc, self.target = Vector(loc), Vector(target)
        d.clip_end = 500
        if fstop:
            d.dof.use_dof = True
            d.dof.aperture_fstop = fstop / 10      # scene units are 10 cm
            self.focus = Vector(focus or target)
        else:
            self.focus = None
        bpy.context.scene.camera = self.ob
        self.orbit(0, 0, 0)

    def orbit(self, yaw=0.0, pitch=0.0, dolly=0.0):
        """Turn round the target by small angles (degrees) and move in by a share of the distance."""
        v = self.loc - self.target
        v = Matrix.Rotation(math.radians(yaw), 3, 'Z') @ v
        side = Vector((-v.y, v.x, 0)).normalized()
        v = Matrix.Rotation(math.radians(-pitch), 3, side) @ v
        v *= 1 - dolly
        self.ob.location = self.target + v
        self.ob.rotation_euler = (-v).to_track_quat('-Z', 'Y').to_euler()
        if self.focus is not None:
            f = -(self.ob.rotation_euler.to_matrix().transposed() @ (self.focus - self.ob.location)).z
            self.ob.data.dof.focus_distance = f


# materials ------------------------------------------------------------------

def mat(color='#ffffff', rough=0.5, metal=0.0, coat=0.0, coat_rough=0.05, emit=0.0, trans=0.0, ior=1.45,
        sheen=0.0, spec=0.5, sss=0.0, bump=0.0, bump_scale=300):
    m = bpy.data.materials.new('m')
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    col = lin(color) if isinstance(color, str) else color
    b.inputs['Base Color'].default_value = col
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = coat_rough
    b.inputs['Transmission Weight'].default_value = trans
    b.inputs['IOR'].default_value = ior
    b.inputs['Sheen Weight'].default_value = sheen
    b.inputs['Specular IOR Level'].default_value = spec
    if sss:
        b.inputs['Subsurface Weight'].default_value = sss
        b.inputs['Subsurface Radius'].default_value = (1, 0.3, 0.2)
        b.inputs['Subsurface Scale'].default_value = 0.1
    if emit:
        b.inputs['Emission Color'].default_value = col
        b.inputs['Emission Strength'].default_value = emit
    if bump:
        t = m.node_tree
        nz = t.nodes.new('ShaderNodeTexNoise')
        nz.inputs['Scale'].default_value = bump_scale
        bp = t.nodes.new('ShaderNodeBump')
        bp.inputs['Strength'].default_value = bump
        bp.inputs['Distance'].default_value = 0.01
        co = t.nodes.new('ShaderNodeTexCoord')
        t.links.new(co.outputs['Object'], nz.inputs['Vector'])
        t.links.new(nz.outputs[0], bp.inputs['Height'])
        t.links.new(bp.outputs[0], b.inputs['Normal'])
    return m


def picture(name):
    """Image for a screen or a printed surface. A folder of frames plays as a sequence."""
    folder = os.path.join(SCREENS, name)
    if os.path.isdir(folder):
        files = sorted(os.listdir(folder))
        img = bpy.data.images.load(os.path.join(folder, files[0]))
        if len(files) > 1:
            img.source = 'SEQUENCE'
        return img, len(files)
    return bpy.data.images.load(os.path.join(SCREENS, name + '.png')), 1


def tex(m, name):
    img, n = picture(name)
    t = m.node_tree.nodes.new('ShaderNodeTexImage')
    t.image = img
    t.interpolation = 'Cubic'
    t.extension = 'EXTEND'
    if n > 1:
        t.image_user.frame_duration = n
        t.image_user.frame_start = 1
        t.image_user.use_cyclic = True
        t.image_user.use_auto_refresh = True
    return t


def screen_mat(name, strength=1.0, gloss=0.12):
    """A lit display behind glass."""
    m = bpy.data.materials.new('screen')
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0, 0, 0, 1)
    b.inputs['Roughness'].default_value = 0.22
    b.inputs['Specular IOR Level'].default_value = gloss
    t = tex(m, name)
    m.node_tree.links.new(t.outputs[0], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = strength
    return m


def print_mat(name, rough=0.45, coat=0.0, bump=0.0):
    m = mat('#ffffff', rough, coat=coat, bump=bump)
    t = tex(m, name)
    m.node_tree.links.new(t.outputs[0], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    return m


# shapes ---------------------------------------------------------------------

def mesh(name, bm, material=None, parent=None, smooth_angle=40):
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    for poly in me.polygons:
        poly.use_smooth = True
    if smooth_angle:
        me.set_sharp_from_angle(angle=math.radians(smooth_angle))
    ob = link(bpy.data.objects.new(name, me))
    if material:
        me.materials.append(material)
    if parent:
        ob.parent = parent
    return ob


def outline(w, h, r, seg=14):
    r = min(r, w / 2 - 1e-4, h / 2 - 1e-4)
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def slab(w, h, d, r=0.1, bevel=0.02, material=None, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), seg=14, bseg=4, name='slab'):
    """Rounded plate: w × h in plan, d thick, centred on its own origin."""
    bm = bmesh.new()
    bevel = min(bevel, d / 2 - 1e-4)
    rings = []
    for i in range(bseg + 1):
        a = math.pi / 2 * i / bseg
        rings.append((bevel * (1 - math.sin(a)), -d / 2 + bevel * (1 - math.cos(a))))
    rings += [(ins, -z) for ins, z in reversed(rings)]
    loops = []
    for ins, z in rings:
        loops.append([bm.verts.new((x, y, z)) for x, y in outline(w - 2 * ins, h - 2 * ins, max(r - ins, 0.0005), seg)])
    n = len(loops[0])
    for a, b in zip(loops, loops[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bm.faces.new(list(reversed(loops[0])))
    bm.faces.new(loops[-1])
    ob = mesh(name, bm, material, parent)
    ob.location, ob.rotation_euler = loc, rot
    return ob


def card(w, h, r=0.0, material=None, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), seg=14, name='card'):
    """Flat rounded face with a 0..1 picture on it, facing +Z."""
    bm = bmesh.new()
    f = bm.faces.new([bm.verts.new((x, y, 0)) for x, y in (outline(w, h, r, seg) if r else ((w / 2, h / 2), (-w / 2, h / 2), (-w / 2, -h / 2), (w / 2, -h / 2)))])
    uv = bm.loops.layers.uv.new('uv')
    for lp in f.loops:
        lp[uv].uv = (lp.vert.co.x / w + 0.5, lp.vert.co.y / h + 0.5)
    ob = mesh(name, bm, material, parent, 0)
    ob.location, ob.rotation_euler = loc, rot
    return ob


def sheet(w, h, material, parent=None, nx=24, ny=32, thick=0.0, bend=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    """A sheet of paper; bend(x, y) gives its height."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('uv')
    grid = [[bm.verts.new((w * (i / nx - 0.5), h * (j / ny - 0.5), bend(i / nx - 0.5, j / ny - 0.5) if bend else 0)) for i in range(nx + 1)] for j in range(ny + 1)]
    for j in range(ny):
        for i in range(nx):
            f = bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
            for lp, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                lp[uv].uv = (a / nx, b / ny)
    ob = mesh('sheet', bm, material, parent, 0)
    ob.location, ob.rotation_euler = loc, rot
    if thick:
        s = ob.modifiers.new('s', 'SOLIDIFY')
        s.thickness = thick
    return ob


def ball(r, material, parent=None, loc=(0, 0, 0), seg=48):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=r)
    ob = mesh('ball', bm, material, parent, 0)
    ob.location = loc
    return ob


def rod(r, d, material, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.02, seg=72, r2=None):
    """Cylinder along Z with softened rims (or a cone when r2 is given)."""
    bm = bmesh.new()
    r2 = r if r2 is None else r2
    prof = []
    for i in range(5):
        a = math.pi / 2 * i / 4
        prof.append((r - bevel * (1 - math.sin(a)), -d / 2 + bevel * (1 - math.cos(a))))
    for i in range(5):
        a = math.pi / 2 * i / 4
        prof.append((r2 - bevel * (1 - math.cos(a)), d / 2 - bevel * (1 - math.sin(a))))
    loops = [[bm.verts.new((q * math.cos(TAU * k / seg), q * math.sin(TAU * k / seg), z)) for k in range(seg)] for q, z in prof]
    for a, b in zip(loops, loops[1:]):
        for k in range(seg):
            bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    bm.faces.new(list(reversed(loops[0])))
    bm.faces.new(loops[-1])
    ob = mesh('rod', bm, material, parent, 35)
    ob.location, ob.rotation_euler = loc, rot
    return ob


def cable(points, r, material, parent=None):
    cu = bpy.data.curves.new('cable', 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth, cu.bevel_resolution, cu.resolution_u = r, 6, 24
    sp = cu.splines.new('BEZIER')
    sp.bezier_points.add(len(points) - 1)
    for bp, p in zip(sp.bezier_points, points):
        bp.co = p
        bp.handle_left_type = bp.handle_right_type = 'AUTO'
    cu.materials.append(material)
    ob = link(bpy.data.objects.new('cable', cu))
    cu.use_fill_caps = True
    if parent:
        ob.parent = parent
    return ob


def cove(color, rough=0.55, depth=14, width=80, height=40, front=30, r=8, z=0.0, spec=0.3, coat=0.0):
    """Studio floor that curves up into the wall behind (wall at y = depth)."""
    prof = [(-front, z), (depth - r, z)]
    prof += [(depth - r + r * math.sin(math.pi / 2 * i / 24), z + r - r * math.cos(math.pi / 2 * i / 24)) for i in range(1, 25)]
    prof += [(depth, z + height)]
    bm = bmesh.new()
    rows = [(bm.verts.new((-width / 2, y, q)), bm.verts.new((width / 2, y, q))) for y, q in prof]
    for a, b in zip(rows, rows[1:]):
        bm.faces.new((a[0], a[1], b[1], b[0]))
    return mesh('cove', bm, color if not isinstance(color, str) else mat(color, rough, spec=spec, coat=coat), None, 0)


# devices --------------------------------------------------------------------

def phone(screen, parent=None, body='#101722', strength=1.0, w=0.74, h=1.6):
    """Standing on nothing: the face looks along +Z, the top is +Y."""
    g = empty('phone', parent=parent)
    slab(w, h, 0.082, 0.125, 0.026, mat(body, 0.28, 0.9), g)
    card(w - 0.022, h - 0.022, 0.115, mat('#020305', 0.06, spec=0.6), g, (0, 0, 0.0415))
    sw = w - 0.06
    card(sw, h - 0.06, 0.098, screen_mat(screen, strength), g, (0, 0, 0.0422))
    rod(0.018, 0.002, mat('#020305', 0.1), g, (0, h / 2 - 0.085, 0.043), bevel=0.0005, seg=32)
    btn = mat(body, 0.3, 0.9)
    slab(0.012, 0.2, 0.03, 0.005, 0.004, btn, g, (w / 2 + 0.003, 0.22, 0))
    slab(0.012, 0.11, 0.03, 0.005, 0.004, btn, g, (w / 2 + 0.003, 0.45, 0))
    return g


def tablet(screen, parent=None, w=2.5, h=1.79, body='#101722', strength=1.0):
    g = empty('tablet', parent=parent)
    slab(w, h, 0.075, 0.13, 0.024, mat(body, 0.28, 0.9), g)
    card(w - 0.02, h - 0.02, 0.12, mat('#020305', 0.06, spec=0.6), g, (0, 0, 0.038))
    card(w - 0.15, h - 0.15, 0.06, screen_mat(screen, strength), g, (0, 0, 0.0387))
    return g


def laptop(screen, parent=None, tilt=112, metal='#B9C0CC', strength=1.0):
    """Hinge at the origin, keyboard towards -Y, screen looks towards -Y."""
    g = empty('laptop', parent=parent)
    alu = mat(metal, 0.32, 1.0)
    dark = mat('#0b1019', 0.55, spec=0.3)
    W, D = 3.24, 2.24
    slab(W, D, 0.095, 0.14, 0.022, alu, g, (0, -D / 2 - 0.02, 0.06))
    slab(W - 0.36, 0.98, 0.012, 0.05, 0.003, mat(metal, 0.4, 1.0, spec=0.3), g, (0, -0.72, 0.1035))
    # keys
    rows = [(14, 0.13), (14, 0.17), (14, 0.17), (13, 0.17), (12, 0.17)]
    y = -0.30
    for n, kh in rows:
        kw = 2.74 / n
        for i in range(n):
            slab(kw - 0.026, kh - 0.024, 0.02, 0.022, 0.006, dark, g, (-1.37 + kw * (i + 0.5), y - kh / 2, 0.117), seg=4, bseg=2, name='key')
        y -= kh
    for x, kw in ((-1.27, 0.2), (-1.06, 0.2), (-0.85, 0.2), (-0.62, 0.24), (0.1, 1.16), (0.82, 0.24), (1.03, 0.16), (1.2, 0.16), (1.335, 0.07)):
        slab(kw - 0.026, 0.146, 0.02, 0.022, 0.006, dark, g, (x, y - 0.085, 0.117), seg=4, bseg=2, name='key')
    slab(1.14, 0.7, 0.006, 0.05, 0.002, mat(metal, 0.25, 1.0), g, (0, -1.74, 0.107))
    lid = empty('lid', (0, 0, 0.1), (math.radians(180 - tilt), 0, 0), g)
    lid.rotation_euler = (math.radians(90 - (tilt - 90)), 0, 0)
    LH = 2.12
    slab(W, LH, 0.05, 0.14, 0.018, alu, lid, (0, LH / 2, -0.025))
    card(W - 0.03, LH - 0.03, 0.125, mat('#020305', 0.08, spec=0.5), lid, (0, LH / 2, 0.0007))
    card(W - 0.17, (W - 0.17) / 1.6, 0.06, screen_mat(screen, strength), lid, (0, LH / 2 + 0.01, 0.0016))
    rod(1e-3 + 0.045, W - 0.7, mat('#1a202b', 0.4, 0.8), g, (0, 0.0, 0.085), (0, math.pi / 2, 0), 0.01, 32)
    return g


# output ---------------------------------------------------------------------

def shoot(name, anim, frames=180, still=None, w=2560, h=1440, samples=48, out='', step=1, first=1, last=None):
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.cycles.samples = samples
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_depth = '16'
    sc.render.image_settings.compression = 15
    todo = still if still else range(first, (last or frames) + 1, step)
    for f in todo:
        path = os.path.join(out, name, f'{f:04d}.png')
        if not still and os.path.exists(path) and os.path.getsize(path) > 1000:
            continue
        sc.frame_set(f)
        anim((f - 1) / frames)
        bpy.context.view_layer.update()
        sc.render.filepath = path
        bpy.ops.render.render(write_still=True)
