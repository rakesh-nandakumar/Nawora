"""A small marble solver: spheres against boxes, discs, funnels and each other, at 240 steps a second."""
import numpy as np, math
import world as W

class Box:
    def __init__(s, c, half, a=0., on=None, vel=(0, 0, 0)):
        """Centre, half sizes and a tilt round Y, the same way round as the tracks."""
        s.c = np.array(c, float); s.h = np.array(half, float); ca, sa = math.cos(a), math.sin(a); s.R = np.array([[ca, 0, -sa], [0, 1, 0], [sa, 0, ca]]); s.on = on; s.v = np.array(vel, float)
    def hit(s, p, r, t):
        q = (p - s.c) @ s.R.T; k = np.clip(q, -s.h, s.h); d = q - k; L = np.linalg.norm(d, axis=1); inside = L < 1e-9; n = np.zeros_like(q); m = ~inside; n[m] = d[m] / L[m][:, None]; dep = r - L
        if inside.any():
            g = s.h - np.abs(q); j = np.argmin(g, 1); i = np.where(inside)[0]; n[i, j[i]] = np.sign(q[i, j[i]]); dep[i] = np.broadcast_to(r, len(p))[i] + g[i, j[i]]
        return dep, n @ s.R, s.v
class Floor:
    on = None
    def __init__(s, z=0.): s.z = z
    def hit(s, p, r, t): n = np.zeros_like(p); n[:, 2] = 1; return r - (p[:, 2] - s.z), n, np.zeros(3)
class Disc:
    """A turntable: a flat round top that drags what stands on it."""
    on = None
    def __init__(s, c, rad, w): s.c = np.array(c, float); s.rad = rad; s.w = w
    def hit(s, p, r, t):
        d = p - s.c; rr = np.hypot(d[:, 0], d[:, 1]); k = np.minimum(1, s.rad / np.maximum(rr, 1e-9)); q = np.stack([d[:, 0] * k, d[:, 1] * k, np.minimum(0, d[:, 2])], 1); q[:, 2] = np.clip(d[:, 2], -.35, 0); e = d - q; L = np.maximum(np.linalg.norm(e, axis=1), 1e-9)
        w = s.w(t); return r - L, e / L[:, None], np.stack([-d[:, 1] * w, d[:, 0] * w, np.zeros(len(p))], 1)
class Pole:
    on = None
    def __init__(s, x, y, z0, z1, rad): s.p = (x, y, z0, z1, rad)
    def hit(s, p, r, t):
        x, y, z0, z1, rad = s.p; d = np.stack([p[:, 0] - x, p[:, 1] - y, np.zeros(len(p))], 1); L = np.maximum(np.hypot(d[:, 0], d[:, 1]), 1e-9); dep = r + rad - L; dep[(p[:, 2] < z0) | (p[:, 2] > z1)] = -1; return dep, d / L[:, None], np.zeros(3)

def tray(p0, p1, w=W.TW, back=6., front=6., y=0., cap0=0, cap1=0, on1=None):
    """Colliders for world.track. The front wall is invisible: it keeps everyone in view."""
    if p1[0] < p0[0]: p0, p1, cap0, cap1 = p1, p0, cap1, cap0
    (x0, z0), (x1, z1) = p0, p1; L = math.hypot(x1 - x0, z1 - z0); a = -math.atan2(z1 - z0, x1 - x0); c = np.array([(x0 + x1) / 2, y, (z0 + z1) / 2]); u = np.array([math.cos(a), 0, -math.sin(a)]); n = np.array([math.sin(a), 0, math.cos(a)])
    o = [Box(c - n * .5, (L / 2, w / 2 + .2, .5), a), Box(c + n * back / 2 + [0, w / 2 + .5, 0], (L / 2, .5, back / 2), a), Box(c + n * front / 2 - [0, w / 2 + .5, 0], (L / 2, .5, front / 2), a)]
    if cap0: o.append(Box(c - u * (L / 2 + .5) + n * cap0 / 2, (.5, w, cap0 / 2), a))
    if cap1: o.append(Box(c + u * (L / 2 + .5) + n * cap1 / 2, (.5, w, cap1 / 2), a, on=on1))
    return o

class Sim:
    def __init__(s, n, cols, r=W.R, g=24., drag=.05, bounce=.35, grip=1.2, seed=0):
        s.n = n; s.p = np.zeros((n, 3)); s.v = np.zeros((n, 3)); s.r = np.full(n, r, float); s.born = np.full(n, -1e9); s.cols = cols; s.g = g; s.drag = drag; s.e = bounce; s.grip = grip; s.rng = np.random.default_rng(seed); s.force = None; s.pre = None; s.ghost = np.zeros(n, bool)
    def run(s, t0, frames, sub=8, warm=0):
        """Returns positions, speeds and contact flags for each frame."""
        dt = 1 / W.FPS / sub; P, V, G = [], [], []; t = t0 - warm / W.FPS
        for f in range(-warm, frames):
            if f >= 0: P.append(s.p.copy()); V.append(s.v.copy()); G.append(s.touch.copy() if f + warm > 0 else np.zeros(s.n, bool))
            for _ in range(sub):
                a = s.born <= t; s.v[a, 2] -= s.g * dt; s.v[a] *= 1 - s.drag * dt
                if s.force: s.force(s, t, dt, a)
                s.p[a] += s.v[a] * dt; s.touch = np.zeros(s.n, bool); i = np.where(a & ~s.ghost)[0]
                for it in range(3):
                    if len(i) > 1:
                        d = s.p[i][:, None] - s.p[i][None]; L = np.sqrt((d ** 2).sum(2)) + np.eye(len(i)) * 9; o = s.r[i][:, None] + s.r[i][None] - L; hit = o > 0
                        if hit.any():
                            nn = d / L[..., None]; s.p[i] += (nn * (np.where(hit, o, 0) * .42)[..., None]).sum(1)
                            if it == 0: rv = ((s.v[i][:, None] - s.v[i][None]) * nn).sum(2); j = np.where(hit & (rv < 0), -rv * .5 * (1 + s.e * .6), 0); s.v[i] += (nn * j[..., None]).sum(1) * .8
                    for c in s.cols:
                        if c.on and not c.on(t): continue
                        dep, nr, sv = c.hit(s.p[i], s.r[i], t); h = dep > 0
                        if not h.any(): continue
                        k = i[h]; s.p[k] += nr[h] * dep[h][:, None]; s.touch[k] = True
                        if it == 0:
                            sv = sv[h] if np.ndim(sv) == 2 else sv; v = s.v[k] - sv; vn = (v * nr[h]).sum(1); vt = v - nr[h] * vn[:, None]; e = np.where(vn < -1.5, s.e, 0); s.v[k] = sv + vt * (1 - min(1, s.grip * dt)) + nr[h] * np.where(vn < 0, -vn * e, vn)[:, None]
                t += dt
        return np.array(P), np.array(V), np.array(G)
