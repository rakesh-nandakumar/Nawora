"""Turns positions into performances: where people look, how they wobble, squash, blink and tumble."""
import numpy as np, math
from mathutils import Quaternion, Vector
import rig, world as W

ease = lambda x: (lambda u: u * u * (3 - 2 * u))(np.clip(x, 0, 1))
def ramp(t, a, b): return ease((np.asarray(t, float) - a) / (b - a))
def keys(t, ks):
    """Smooth values through [(time, value), ...]; values may be vectors. Eases in and out at both ends."""
    t = np.atleast_1d(np.asarray(t, float)); T = np.array([k[0] for k in ks], float); V = np.array([np.atleast_1d(k[1]) for k in ks], float); n = len(T); M = np.zeros_like(V)
    for i in range(1, n - 1): M[i] = (V[i + 1] - V[i - 1]) / (T[i + 1] - T[i - 1])
    o = np.zeros((len(t), V.shape[1]))
    for j, x in enumerate(np.clip(t, T[0], T[-1])):
        i = min(n - 2, max(0, int(np.searchsorted(T, x, 'right') - 1))); h = T[i + 1] - T[i]; u = (x - T[i]) / h
        o[j] = (2 * u ** 3 - 3 * u ** 2 + 1) * V[i] + (u ** 3 - 2 * u ** 2 + u) * h * M[i] + (-2 * u ** 3 + 3 * u ** 2) * V[i + 1] + (u ** 3 - u ** 2) * h * M[i + 1]
    return o if V.shape[1] > 1 else o[:, 0]
def spring(t, t0, dur=.45, over=1.7):
    """0 to 1 with a playful overshoot."""
    x = np.clip((np.asarray(t, float) - t0) / dur, 0, 1); return np.where(x <= 0, 0, 1 + (over + 1) * (x - 1) ** 3 + over * (x - 1) ** 2)
def hop(p0, p1, u, h):
    u = np.clip(u, 0, 1); p0, p1 = np.array(p0, float), np.array(p1, float); return p0 + (p1 - p0) * u + np.array([0, 0, 4 * h * u * (1 - u)])

def perform(person, frames, pos, look, vel=None, ground=None, scale=None, tumble=None, seed=0, blink=True, lid=None, wobble=1., smooth=.22, squash=True, roll=None):
    """pos (n,3); look (n,3) = the point each frame looks at; tumble = the time a panicked spin begins."""
    n = len(frames); t = np.array(frames) / W.FPS; r = np.random.default_rng(seed * 7 + 1); pos = np.array(pos); vel = np.gradient(pos, axis=0) * W.FPS if vel is None else vel
    d = np.array(look) - pos; yaw = np.unwrap(np.arctan2(d[:, 0], -d[:, 1])); pit = np.arctan2(d[:, 2], np.hypot(d[:, 0], d[:, 1])); ph = r.uniform(0, 6.28, 3); lag = r.uniform(.7, 1.3)
    for a in (yaw, pit):
        for i in range(1, n): a[i] = a[i - 1] + (a[i] - a[i - 1]) * min(1, smooth * lag)
    sp = np.linalg.norm(vel, axis=1); w = np.clip(sp / 7, .15, 1) * wobble; rl = w * .16 * np.sin(t * 9 * lag + ph[0]) + np.clip(-vel[:, 0] * .02, -.25, .25) * wobble + (roll if roll is not None else 0); pit = np.clip(pit, -1.1, 1.1) + w * .07 * np.sin(t * 11 * lag + ph[1]); ax = Vector(r.normal(size=3)).normalized(); q = []
    for i in range(n):
        x = Quaternion((0, 0, 1), yaw[i]) @ Quaternion((1, 0, 0), -pit[i]) @ Quaternion((0, 1, 0), rl[i])
        if tumble is not None and t[i] > tumble: x = Quaternion(ax, (t[i] - tumble) * r.uniform(6.5, 6.51)) @ x
        q.append(x)
    s = np.ones((n, 3)) * person.size
    if squash:
        k = 0.; kv = 0.
        for i in range(1, n):
            dv = vel[i, 2] - vel[i - 1, 2]
            if dv > 3.2: kv -= min(.12, dv * .010)
            kv += (-k * .42 - kv * .34); k += kv; k = max(-.3, min(.25, k)); s[i] *= (1 - k * .5, 1 - k * .5, 1 + k)
    if scale is not None: s = s * np.maximum(np.array(scale), .001)[:, None]
    rig.bake(person.o, frames, pos, q, s); L = np.full(n, float(person.lid0)) if lid is None else np.array(lid, float)
    if blink:
        x = r.uniform(0, 2.2)
        while x < n / W.FPS:
            for j, v in enumerate((.5, 1, 1, .45)):
                i = int(x * W.FPS) + j
                if i < n: L[i] = L[i] + (88 - L[i]) * v
            x += r.uniform(1.4, 3.6)
    rig.bake_rot(person.lid, frames, 0, np.radians(L)); return person
def carry(o, frames, pos, rot=None, scale=None):
    """A plain object: rot is (n,3) Euler angles."""
    from mathutils import Euler
    rig.bake(o, frames, pos, [Euler(e).to_quaternion() for e in rot] if rot is not None else None, scale)
def confetti(frames, origin, t0, n=140, speed=11., seed=5, spread=1., up=.6, size=.2, g=9.):
    r = np.random.default_rng(seed); t = np.array(frames) / W.FPS; cols = ['#E1251B', '#FFFFFF', '#12A594', '#7B4BE0', '#2F8FEF', '#F2668B', '#FF9F1C']; out = []
    ms = [W.rbox_mesh(size, size * .62, .025, .008, 1) for _ in cols]
    for i, m in enumerate(ms): m.materials.append(W.mat('conf' + cols[i], cols[i], .45, coat=.3))
    for i in range(n):
        d = r.normal(size=3); d /= np.linalg.norm(d); d[2] = abs(d[2]) * .6 + up; v = d * speed * r.uniform(.35, 1.) * np.array([spread, .8, 1]); k = 1.9; u = np.maximum(0, t - t0)[:, None]; e = (1 - np.exp(-k * u)) / k; vt = np.array([0, 0, -g / k * r.uniform(.28, .5)])
        p = np.array(origin) + v * e + vt * (u - e) + np.stack([.22 * np.sin(t * r.uniform(3, 6) + i), .15 * np.cos(t * 4 + i), np.zeros(len(t))], 1) * np.minimum(1, u); a = r.uniform(-9, 9, 3); b = r.uniform(0, 6, 3); o = W.new_obj('cf', ms[i % len(ms)])
        carry(o, frames, p, b + a * u, np.where(t < t0, 0.001, r.uniform(.7, 1.3))); out.append(o)
    return out
def shards(frames, origin, t0, m, n=26, speed=9., seed=2, box=(2.6, .3, 2.), size=.55, g=18.):
    r = np.random.default_rng(seed); t = np.array(frames) / W.FPS
    for i in range(n):
        o = W.rbox('sh', tuple(r.uniform(.35, 1, 3) * (size, size * .5, size)), m[i % len(m)], r=.05, seg=2); off = r.uniform(-1, 1, 3) * box; v = off / np.linalg.norm(box) * speed * 1.6 + r.normal(size=3) * 2 + [0, -3, 4]; u = np.maximum(0, t - t0)[:, None]
        carry(o, frames, np.array(origin) + off + v * u - np.array([0, 0, g / 2]) * u ** 2, r.uniform(0, 6, 3) + r.uniform(-7, 7, 3) * u, np.where(t < t0, .001, 1.))
