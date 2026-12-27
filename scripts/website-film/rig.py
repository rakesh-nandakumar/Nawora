"""Camera, light and render settings, and baking of motion to keyframes."""
import bpy, math, json, os
import numpy as np
from mathutils import Vector, Quaternion, Matrix
from bpy_extras import anim_utils
import world as W

def settings(w, h, spp, blur=True):
    sc = bpy.context.scene; r = sc.render; r.engine = 'CYCLES'; c = sc.cycles; r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100
    r.fps = W.FPS; r.film_transparent = True; r.use_persistent_data = True; r.threads_mode = 'FIXED' if os.environ.get('BL_THREADS') else 'AUTO'
    if os.environ.get('BL_THREADS'): r.threads = int(os.environ['BL_THREADS'])
    c.samples = spp; c.use_adaptive_sampling = False; c.max_bounces = 4; c.diffuse_bounces = 2; c.glossy_bounces = 2; c.transmission_bounces = 2; c.transparent_max_bounces = 10
    c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 3; c.sample_clamp_direct = 30; c.blur_glossy = 1.
    c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; c.denoising_quality = 'BALANCED'; c.denoising_prefilter = 'FAST'
    r.use_motion_blur = blur; r.motion_blur_shutter = .42; sc.view_layers[0].use_pass_mist = True
    im = r.image_settings
    try: im.media_type = 'MULTI_LAYER_IMAGE'
    except Exception: pass
    im.file_format = 'OPEN_EXR_MULTILAYER'; im.color_depth = '16'; im.exr_codec = 'DWAA'

def sky(top, bottom, strength):
    """What the marbles reflect and what fills the shadows. The camera itself never sees it."""
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; nt = w.node_tree; n = nt.nodes; bg = n['Background']
    tc = n.new('ShaderNodeTexCoord'); sp = n.new('ShaderNodeSeparateXYZ'); mr = n.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -.35; mr.inputs['From Max'].default_value = .8
    mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; l = nt.links.new; l(tc.outputs['Generated'], sp.inputs[0]); l(sp.outputs['Z'], mr.inputs['Value']); l(mr.outputs[0], mx.inputs['Factor'])
    cols = [i for i in mx.inputs if i.type == 'RGBA']; cols[0].default_value = (*W.lin(bottom), 1); cols[1].default_value = (*W.lin(top), 1)
    l([o for o in mx.outputs if o.type == 'RGBA'][0], bg.inputs[0]); bg.inputs[1].default_value = strength
    lp, ms, b2, im = (n.new('ShaderNode' + k) for k in ('LightPath', 'MixShader', 'Background', 'TexImage')); im.name = 'painted'; im.extension = 'EXTEND'
    l(lp.outputs['Is Camera Ray'], ms.inputs[0]); l(bg.outputs[0], ms.inputs[1]); l(b2.outputs[0], ms.inputs[2]); l(tc.outputs['Window'], im.inputs[0]); l(im.outputs[0], b2.inputs[0]); l(ms.outputs[0], n['World Output'].inputs[0]); return bg
def paint_sky(a):
    """Hangs a painted sky (h, w, 3; linear; top row first) behind the set, seen by the camera only."""
    h, w = a.shape[:2]; im = bpy.data.images.get('painted') or bpy.data.images.new('painted', w, h, float_buffer=True, is_data=True)
    im.pixels.foreach_set(np.dstack([a[::-1], np.ones((h, w), np.float32)]).astype(np.float32).ravel()); im.update(); bpy.context.scene.world.node_tree.nodes['painted'].image = im; bpy.context.scene.render.film_transparent = False
def area(name, off, col, power, size, parent, target=(0, 0, 0)):
    l = bpy.data.lights.new(name, 'AREA'); l.shape = 'DISK'; l.color = W.lin(col) if isinstance(col, str) else col; l.energy = power; l.size = size
    o = W.link(bpy.data.objects.new(name, l)); o.location = off; o.rotation_euler = (Vector(target) - Vector(off)).to_track_quat('-Z', 'Y').to_euler(); o.parent = parent; o.visible_camera = False; return o
def bulb(loc, power, col='#FFB256', r=.35, parent=None):
    l = bpy.data.lights.new('bulb', 'POINT'); l.energy = power; l.color = W.lin(col); l.shadow_soft_size = r; o = W.link(bpy.data.objects.new('bulb', l)); o.location = loc; o.parent = parent; o.visible_camera = False; return o

def lights(day, k=1.):
    """k scales the rig: 1 for a view about 14 units high. It hangs from an empty that follows the action."""
    f = W.empty('focus'); f.scale = (k, k, k); s = k * k; L = {'focus': f}
    if day:
        L['sky'] = sky('#FFF1D6', '#FFB04A', .6); L['key'] = area('key', (-8, -11, 13), '#FFE6BF', 3500 * s, 5 * k, f); L['rim'] = area('rim', (9, 7, 8), '#FFE0A8', 1900 * s, 5 * k, f); L['fill'] = area('fill', (8, -12, 1), '#FFE9DA', 380 * s, 9 * k, f)
    else:
        L['sky'] = sky('#3C5AA8', '#141B38', .42); L['key'] = area('key', (-9, -7, 12), '#A9C2FF', 1700 * s, 4 * k, f); L['rim'] = area('rim', (8, 9, 7), '#7F9BFF', 3600 * s, 5 * k, f); L['fill'] = area('fill', (7, -13, -2), '#B4567E', 260 * s, 9 * k, f)
    return L

class Cam:
    def __init__(s, lens=50, fstop=0.):
        c = bpy.data.cameras.new('cam'); s.o = W.link(bpy.data.objects.new('cam', c)); bpy.context.scene.camera = s.o; c.sensor_fit = 'VERTICAL'; c.sensor_height = 36; c.lens = lens; c.clip_end = 900
        s.o.rotation_mode = 'QUATERNION'; c.dof.use_dof = fstop > 0; c.dof.aperture_fstop = fstop or 8; s.c = c
    def bake(s, frames, pos, tgt, roll=None, focus=None, shake=.012):
        """pos/tgt: (n, 3). A little hand-held drift keeps it alive."""
        n = len(frames); t = np.array(frames) / W.FPS; d = np.linalg.norm(np.array(pos) - np.array(tgt), axis=1)[:, None]
        dr = lambda a: np.stack([np.sin(t * 1.3 + a) + .5 * np.sin(t * 2.9 + a * 2), np.zeros(n), np.sin(t * 1.7 + a * 3) + .5 * np.sin(t * 2.3 + a)], 1) * shake * d * .12
        P, T = np.array(pos) + dr(.4), np.array(tgt) + dr(2.); q = []
        for i in range(n):
            v = (Vector(T[i]) - Vector(P[i])).to_track_quat('-Z', 'Y'); v = v @ Quaternion((0, 0, 1), roll[i] if roll is not None else 0); q.append(v)
        s.P, s.Q = P, q; bake(s.o, frames, P, q)
        bake_value(s.c, 'dof.focus_distance', frames, [f for f in (np.linalg.norm(P - np.array(focus), axis=1) if focus is not None else d[:, 0])]); return s

def _bag(idb):
    ad = idb.animation_data or idb.animation_data_create()
    if not ad.action: ad.action = bpy.data.actions.new(idb.name)
    if not ad.action_slot: ad.action_slot = ad.action.slots.new(idb.id_type, idb.name)
    return anim_utils.action_ensure_channelbag_for_slot(ad.action, ad.action_slot)
def _curve(idb, path, idx, frames, vals, const=False):
    fc = _bag(idb).fcurves.new(path, index=idx); n = len(frames); fc.keyframe_points.add(n)
    fc.keyframe_points.foreach_set('co', np.stack([np.array(frames, float), np.array(vals, float)], 1).ravel()); fc.keyframe_points.foreach_set('interpolation', [0 if const else 1] * n); fc.update()
def bake(o, frames, loc=None, quat=None, scale=None):
    if loc is not None:
        for i in range(3): _curve(o, 'location', i, frames, np.array(loc)[:, i])
    if quat is not None:
        o.rotation_mode = 'QUATERNION'; q = np.array([tuple(x) for x in quat])
        for i in range(1, len(q)):
            if np.dot(q[i], q[i - 1]) < 0: q[i] *= -1
        for i in range(4): _curve(o, 'rotation_quaternion', i, frames, q[:, i])
    if scale is not None:
        sc = np.array(scale); sc = np.repeat(sc[:, None], 3, 1) if sc.ndim == 1 else sc
        for i in range(3): _curve(o, 'scale', i, frames, sc[:, i])
def bake_value(idb, path, frames, vals, idx=0, const=False): _curve(idb, path, idx, frames, vals, const)
def bake_rot(o, frames, axis, ang): _curve(o, 'rotation_euler', axis, frames, ang)
def show(o, frames, on):
    """Hides or shows an object and everything under it."""
    for x in [o, *o.children_recursive]: _curve(x, 'hide_render', 0, frames, [0. if v else 1. for v in on], True)

def dump_cam(cam, path, frames):
    json.dump({'f0': int(frames[0]), 'lens': cam.c.lens, 'P': np.round(cam.P, 5).tolist(), 'Q': [[round(v, 6) for v in q] for q in cam.Q]}, open(path, 'w'))
def mist(start, depth):
    m = bpy.context.scene.world.mist_settings; m.start, m.depth, m.falloff = start, depth, 'LINEAR'
def render(frame, path):
    sc = bpy.context.scene; sc.frame_set(frame); sc.render.filepath = path; bpy.ops.render.render(write_still=True)
