"""The film, shot by shot. Every shot builds its set, performs, and renders its own frames.

    python shots.py <shot> <width> <height> <samples> <step> <outdir> [part/parts | only<frame>]

Frames are numbered on the film's own clock (frame = seconds * FPS), so sound, captions and
pictures share one timeline. `step` 6 renders every 6th frame, for a quick look.
"""
import sys, os, json, math, time
import numpy as np
import bpy
import world as W, rig, act, post, shots_table as T
from shots_table import SHOTS
from sim import Sim, Box, Floor, Disc, Pole, tray
from world import LV, TW, R

FPS = W.FPS

class Shot:
    def __init__(s, name):
        s.t0, s.t1, s.day = SHOTS[name]; s.name = name; s.f0, s.f1 = round(s.t0 * FPS), round(s.t1 * FPS)
        s.F = list(range(s.f0 - 1, s.f1 + 2)); s.t = np.array(s.F) / FPS; s.n = len(s.F); s.u = act.ease((s.t - s.t0) / (s.t1 - s.t0)); s.mist = (0, 60)
        W.reset()
        if s.day < 2: s.X = W.build(bool(s.day))
    def light(s, k=1., focus=None):
        s.L = rig.lights(bool(s.day), k); f = np.array(focus); rig.bake(s.L['focus'], s.F, np.broadcast_to(f, (s.n, 3)) if f.ndim == 1 else f)
    def cam(s, pos, tgt, lens=50, fstop=0., roll=None, shake=.012, mist=60, kick=()):
        """pos and tgt are [(time, point), ...]. kick: [(time, strength)] shakes the camera when something lands."""
        P, T = act.keys(s.t, pos), act.keys(s.t, tgt)
        for t0, a in kick:
            x = np.maximum(0, s.t - t0); e = np.where(s.t >= t0, np.exp(-x * 7), 0) * a; T = T + np.stack([e * np.sin(x * 47), 0 * e, e * np.cos(x * 55)], 1)
        s.C = rig.Cam(lens, fstop); s.C.bake(s.F, P, T, roll=roll, shake=shake); d = np.linalg.norm(P - T, axis=1).mean(); rig.mist(d + 2, mist); return P, T
    def lamp(s, x, y, z, power=420, on=None):
        W.lamp(x, y, z, bool(s.day)); b = rig.bulb((x, y, z), power)
        if on is not None: rig.bake_value(b.data, 'energy', s.F, power * on(s.t))
    def at(s, *p): return np.tile(np.array(p, float), (s.n, 1))
    def simulate(s, sim, warm=0): return sim.run(s.F[0] / FPS, s.n, warm=warm)

def pre(s, P, i, born, a, dur=.16):
    """Before marble i is born into the physics it slides out from point a."""
    q = P[:, i].copy(); m = s.t < born
    if m.any(): u = act.ease((s.t[m] - (born - dur)) / dur)[:, None]; q[m] = np.array(a) + (P[0, i] - np.array(a)) * u
    return q
def toss(s, p, t0, v, g=22.):
    """From t0 the marble is thrown with speed v and just falls."""
    q = np.array(p, float).copy(); k = np.where(s.t >= t0)[0]
    if len(k):
        a = q[k[0]].copy(); x = (s.t[k] - s.t[k[0]])[:, None]; q[k] = a + np.array(v) * x - np.array([0, 0, g / 2]) * x ** 2
    return q
def hops(s, pts, h=.7, dur=.3):
    """pts: [(landing time, point), ...]; waits on each point, then hops to the next."""
    q = np.tile(np.array(pts[0][1], float), (s.n, 1))
    for (ta, a), (tb, b) in zip(pts, pts[1:]):
        d = min(dur, tb - ta); u = (s.t - (tb - d)) / d; m = u > 0; hh = max(h, (b[2] - a[2]) + .35 if b[2] > a[2] else h)
        q[m] = np.array([act.hop(a, b, x, hh) for x in u[m]])
    return q
def pick(i, moods): return moods[i % len(moods)]

# ------------------------------------------------------------------------------- night: the bad website
def enter(s):
    n = 34; born = np.array([-2.9 + .235 * i for i in range(n)]); (x0, z0), (x1, z1) = LV['trackA']
    S = Sim(n, tray((x0, z0), (5.0, 55.48), cap0=6, cap1=6), drag=1.0, seed=4); r = S.rng
    S.p[:] = np.stack([r.uniform(-5.6, -4.5, n), np.full(n, .3), np.full(n, 60.9)], 1); S.v[:] = np.stack([r.uniform(.5, 2.4, n), r.uniform(-1.6, -.4, n), r.uniform(1.5, 3.2, n)], 1); S.born = born
    P, V, G = s.simulate(S, 72)
    for i in range(n):
        p = pre(s, P, i, born[i], (P[0, i, 0], 1.9, 60.8)); q = W.Person(i, mood=pick(i, ['happy', 'happy', 'worry', 'happy', 'scared']))
        look = np.array([4., -14, 60]) + np.array([0, 0, -2.]) * act.ramp(s.t, 0, 4)[:, None]
        act.perform(q, s.F, p, look if i % 3 else p + [6, -7, .5], seed=i, scale=np.where(s.t < born[i] - .16, 0, act.spring(s.t, born[i] - .16, .3)))
    s.lamp(-1.0, -1.0, 62.6, 420); s.light(1, (-2.5, 0, 59.5))
    s.cam([(0, (-3.9, -20.5, 60.6)), (1.2, (-3.2, -23, 61.2)), (5.4, (-1.5, -22, 60.8))], [(0, (-4.6, 0, 60.6)), (1.2, (-3.4, 0, 61.3)), (5.4, (-1.9, 0, 60.9))], fstop=.35)
def tower(s):
    r = np.random.default_rng(3); (x0, z0), (x1, z1) = LV['trackA']
    for i in range(20):
        u = .06 + .044 * i; p = np.array([x0 + (x1 - x0) * u, (-.5, .5)[i % 2], z0 + (z1 - z0) * u + .52]); act.perform(W.Person(i), s.F, s.at(*p) + np.stack([.05 * np.sin(s.t * 9 + i), 0 * s.t, .06 * np.abs(np.sin(s.t * 8 + i))], 1), s.at(0, -60, 45), seed=i)
    s.dead(26, wide=True); s.lamp(-1.0, -1.0, 62.6, 900); s.lamp(-1.3, -1.6, 8.3, 900); s.light(5.4, (0, 0, 35))
    s.cam([(5.35, (3, -52, 57)), (6.95, (0, -114, 34))], [(5.35, (0, 0, 57)), (6.95, (0, 0, 37.5))], mist=150)

def dead(s, n, wide=False, seed=6, front=-8.5):
    """Everyone who did not make it, in a heap round the stall."""
    S = Sim(n, [Floor(0), Box((0, .1, 1.65), (5.7, 1.8, 1.65)), Box((0, front - .5, 2), (20, .5, 6)), Box((-6.4, -4, 2), (.5, 9, 6)), Box((6.4, -4, 2), (.5, 9, 6))], grip=4, bounce=.2, seed=seed); r = S.rng
    S.p[:] = np.stack([r.uniform(-5.6, 5.6, n), r.uniform(front + .6, -2.4, n), r.uniform(.6, 5, n)], 1); P, V, G = S.run(0, 1, warm=70)
    for i in range(n):
        p = W.Person(i, mood=pick(i, ['dizzy', 'tired', 'worry']), lid=(88, 30, 88, 20)[i % 4]); act.perform(p, s.F, s.at(*P[0, i]), s.at(P[0, i, 0] + r.uniform(-6, 6), -20, r.uniform(-4, 16)), seed=i, wobble=.05, blink=False, roll=np.full(s.n, r.uniform(-1.3, 1.3)))
Shot.dead = dead

def load(s):
    n = 15; S = Sim(n, tray(LV['trackA'][0], (5.0, 55.48), cap0=6, cap1=6), drag=.6, grip=2, seed=8)
    S.p[:] = [(4.2 - .62 * i, (-.55, .55)[i % 2], 57.2 + .14 * i) for i in range(n)]; P, V, G = s.simulate(S, 70); sp = np.array([9., -6.5, 63.5])
    later = 9.42; quit_ = {4: (8.05, (-1.2, -4.5, 6)), 9: (8.55, (-2, -4.2, 6.5)), 7: (10.55, (.6, -4.6, 6))}
    for i in range(n):
        p = P[:, i]; tu = None
        if i in quit_: tu = quit_[i][0]; p = toss(s, p, *quit_[i])
        lid = np.interp(s.t, [7, 8.9, 9.4, 11], [-62, (-8, 12, -20)[i % 3], (20, 40, 8)[i % 3], (52, 88, 30)[i % 3]])
        q = W.Person(i, mood=pick(i, ['worry', 'tired', 'worry', 'tired', 'happy'])); lk = np.tile(sp, (s.n, 1)); lk[s.t > later + .05 * (i % 4)] = [1.5 - .2 * i, -22, 59]
        act.perform(q, s.F, p, lk, seed=i, lid=lid, tumble=tu, wobble=.35)
        if i % 5 != 2 and i not in (4, 9): b = q.beard(); rig.bake(b, s.F, scale=np.where(s.t < later - .1, .001, 1.) * (1 + .12 * np.sin(np.maximum(0, s.t - later) * 22) * np.exp(-np.maximum(0, s.t - later) * 6)))
    for k, o in enumerate(s.X['dots']):  # the spinner: it stutters, stops, then starts all over again
        a = (np.floor(s.t * 9) - k) % 10; stuck = (s.t % 1.7) > 1.35; v = np.where(stuck, .5, 1 - a / 11); rig.bake(o, s.F, scale=.35 + .75 * v)
    s.lamp(.2, -1.0, 60.6, 380); s.light(1, (2.4, 0, 57.5))
    s.cam([(6.95, (1.2, -20.5, 59.6)), (11.2, (2.7, -17.6, 59.0))], [(6.95, (1.7, 0, 59.4)), (11.2, (2.5, 0, 58.9))], fstop=.35)

def menu(s):
    x, z, r = LV['table']; n = 17; w = lambda t: np.interp(t, [11.2, 12.2, 13.0, 13.8, 14.4], [.9, 2.2, 5.2, 8.2, 8.6]); let = 13.1
    S = Sim(n, [Disc((x, 0, z), r, w), Pole(x, 0, z, z + 7, .15)] + tray(*LV['trackB']), grip=3.2, drag=.05, bounce=.3, seed=5)
    for i in range(n):
        if i < 10: a = 2.4 * i; S.p[i] = (x + (1.1 + .55 * (i % 3)) * math.cos(a), (1.1 + .55 * (i % 3)) * math.sin(a), z + .55 + .3 * (i % 2))
        else: S.p[i] = (-.2 + .95 * (i - 10), (-.4, .4)[i % 2], 49.6 + .34 * (i - 10))
    def f(S, t, dt, a):
        d = S.p - [x, 0, z]; rr = np.hypot(d[:, 0], d[:, 1]); m = (rr > r - .55) & (d[:, 2] > -.1) & (S.p[:, 2] < z + 1.3) & (t < let)
        S.v[m, :2] -= d[m, :2] / rr[m][:, None] * 60 * dt * (rr[m] - (r - .55))[:, None] * 4; S.v[m, :2] *= .97
    S.force = f; P, V, G = s.simulate(S, 14)
    for i in range(n):
        off = np.where(P[:, i, 2] < z - .1)[0]; tu = s.t[off[0]] - .15 if len(off) and off[0] > 0 else None; sign = np.array([x, -4, z + 3 + i % 4])
        lk = P[:, i] + np.stack([np.cos(s.t * (2.2 + i % 3) + i) * 5, np.full(s.n, -5.), 1.5 + np.sin(s.t * 3 + i) * 1.5], 1); act.perform(W.Person(i, mood=pick(i, ['scared', 'dizzy', 'worry'])), s.F, P[:, i], lk, seed=i, tumble=tu)
    rig.bake_rot(s.X['table'], s.F, 2, np.cumsum(w(s.t)) / FPS)
    e = np.interp(s.t, [11.2, 12.8, 14.4], [.03, .16, .38]); ks = [c for c in s.X['post'].children if c.name.startswith('arrow')]
    for j, a in enumerate(ks): r0 = a.rotation_euler[2]; rig.bake_rot(a, s.F, 2, r0 + e * 1.5 * np.sin(s.t * (7 + j) + j * 2)); r1 = a.rotation_euler[1]; rig.bake_rot(a, s.F, 1, r1 + e * .5 * np.sin(s.t * (9 + j) + j))
    s.lamp(.1, -1.5, 52.2, 420); s.light(1, (x, 0, 49))
    s.cam([(11.2, (-2.4, -21.5, 54)), (14.35, (-3.6, -18.8, 52.4))], [(11.2, (-2.9, 0, 49.9)), (14.35, (-3.3, 0, 49.6))], fstop=.35, roll=np.interp(s.t, [11.2, 12.8, 14.4], [0, .02, -.07]))

def bridge(s):
    (x0, z0), (x1, z1) = LV['bridge']; L = x1 - x0; n = 14; hole = 4  # planks that give way
    sag = lambda u: -3. * u * (1 - u); planks = s.X['planks']; cols = tray(*LV['trackC'], cap0=4) + tray(*LV['pad']); fall = {5: 15.55, 8: 16.05, 4: 16.6}
    for o in planks:
        k = int(o.name[5:].split('.')[0]); c = np.array(o.location); on = (lambda t, k=k: t < fall[k]) if k in fall else None; cols.append(Box(c, (L / 24 * .8, TW / 2, .055), 0, on=on)); e0 = np.array(o.rotation_euler); shiver = .05 * np.sin(s.t * 13 + k)
        q = s.at(*c) + np.stack([0 * s.t, 0 * s.t, .04 * np.sin(s.t * 6 + k)], 1); ro = np.tile(e0, (s.n, 1)); ro[:, 1] += shiver
        if k in fall: q = toss(s, q, fall[k], (.3, -.6, .5)); ro = ro + np.array([2.2, 3.1, .6]) * np.maximum(0, s.t - fall[k])[:, None]
        act.carry(o, s.F, q, ro)
    S = Sim(n, cols, drag=.3, grip=1, bounce=.25, seed=3); S.p[:] = [(1.4 - .98 * i if i < 2 else -.9 - .82 * (i - 2), (-.45, .4, 0)[i % 3], 40.2 + (.0 if i < 2 else .22 * (i - 2) + .15)) for i in range(n)]
    def f(S, t, dt, a):
        m = S.p[:, 2] > 37.6; S.v[m, 0] += (2.7 - S.v[m, 0]) * 3.2 * dt; S.v[m, 1] += -S.p[m, 1] * 5 * dt * (np.abs(S.p[m, 1]) > .5)
    S.force = f; P, V, G = s.simulate(S, 0)
    for i in range(n):
        k = np.where(P[:, i, 2] < 37.9)[0]; tu = s.t[k[0]] - .1 if len(k) and k[0] > 0 else None; act.perform(W.Person(i, mood=pick(i, ['scared', 'worry', 'scared'])), s.F, P[:, i], np.where(P[:, i, 2:] > 38, s.at(8, -6, 44 if i % 2 else 36), s.at(1.5, -20, 41)), seed=i, tumble=tu)
    s.lamp(-.7, -1.6, 43.6, 420); s.light(1, (1.2, 0, 40))
    s.cam([(14.35, (.6, -20.5, 42.6)), (17.45, (2.1, -18.6, 41.6))], [(14.35, (.4, 0, 41.6)), (17.45, (1.9, 0, 40.9))], fstop=.35, kick=[(15.55, .12), (16.05, .12), (16.6, .12)])

def step(i, lane, r=R):
    """Where a marble stands on step i of the form."""
    (x0, z0), (x1, z1) = LV['stairs']; n = len(W.FIELDS); dx = (x0 - x1) / n; return np.array([x0 - (i + .5) * dx, lane, z0 - (i + .5) * (z0 - z1) / n + r])
def popup(s):
    slam = 19.62; r = np.random.default_rng(4); beat = [17.95, 18.45, 18.95, 19.4]; crew = [(3, -.95), (3.6, .55), (2, -.2), (1.2, -1.1), (1.4, .95), (0, -.35), (.2, .85), (-1, -.8)]
    base = np.array([2.9, -2.3, 29.0]); yaw = math.radians(-30); fw = np.array([math.sin(yaw), -math.cos(yaw), 0]); sc = .78
    for i, (st, ln) in enumerate(crew):
        pts = [(17.4, step(st, ln))]
        for j, b in enumerate(beat[: 2 + i % 3]): pts.append((b + .06 * i, step(min(8, st + j + 1), ln)))
        p = hops(s, pts, .55, .27); ang = r.uniform(0, 6.28); v = np.array([(-1) ** i * r.uniform(3, 8), r.uniform(-7, -2), r.uniform(6, 11)]); p = toss(s, p, slam + .02, v); up = s.at(1.8, -5, 40); fr = s.at(-3, -14, 36); lk = np.where((s.t > 19.2)[:, None], up, np.where((s.t > 18.4 + .1 * i)[:, None], p + [-2, -1.5, -2.5], fr))
        act.perform(W.Person(i + 2, mood='scared' if i % 2 else 'worry'), s.F, p, lk, seed=i, tumble=slam)
    P = W.popup(); d = np.maximum(0, s.t - (slam - .34)) / .34; z = np.where(d < 1, 16 * (1 - np.clip(d, 0, 1) ** 2), 0); x = np.maximum(0, s.t - slam); rock = np.where(s.t > slam, .10 * np.exp(-x * 4.5) * np.sin(x * 19), .05)
    act.carry(P, s.F, base + np.stack([0 * z, 0 * z, z], 1), np.stack([rock * .6, rock, np.full(s.n, yaw)], 1), np.where(s.t < slam - .36, .001, sc)); top = base + np.array([.9, .25, 7.8 * sc + .54])
    a = W.amma(); behind = top + [.2, 1.1, -2.2]; q = hops(s, [(17.4, step(-.6, .1, .56)), (18.5, step(.6, .1, .56)), (19.3, step(1.8, .1, .56)), (19.78, behind), (20.16, top), (21.02, top + fw * 1.6 + [-2.7, 0, -3.3]), (21.34, top + fw * 1.8 + [-4.9, 0, -8.6])], .7, .32)
    act.perform(a, s.F, q, np.where((s.t > 20.0)[:, None], s.at(-6.5, -16, 40), s.at(0, -5, 28)), seed=50); s.lamp(1.4, -3.4, 37.6, 420); s.light(1, (3, 0, 32))
    s.cam([(17.45, (-4.0, -15.5, 41)), (19.5, (-5.3, -15.6, 40.4)), (21.4, (-5.6, -16.2, 40.2))], [(17.45, (4.4, 0, 33.6)), (19.5, (3.1, 0, 32.6)), (21.4, (1.9, 0, 32.4))], fstop=.35, kick=[(slam, .5)])

def sale(s):
    e, tx = s.X['till'], s.X['price']; ding = 21.98; out = 22.55; s.dead(24)
    for j, (x, y, m) in enumerate(((2.35, -.95, 'dizzy'), (3.5, -.5, 'tired'), (4.6, -1.0, 'dizzy'), (2.95, .75, 'worry'))): act.perform(W.Person(40 + j, mood=m, lid=(20, 88, 10, 30)[j]), s.F, s.at(x, y, 3.8), s.at(x + (-1) ** j * 3, -20, 9 - 4 * j), seed=60 + j, wobble=.05, blink=False, roll=np.full(s.n, (.5, -1.1, .9, -.3)[j]))
    rows = [text_price(e, 'LKR 450')]; rig.show(tx, s.F, s.t < ding); rig.show(rows[0], s.F, s.t >= ding)
    x = np.maximum(0, s.t - ding); k = np.where(s.t > ding, np.exp(-x * 6) * np.sin(x * 34), 0); rig.bake(e, s.F, scale=np.stack([1 + .07 * k, 1 + .07 * k, 1 - .11 * k], 1)); top = np.array([0, .1, 5.95]); spot = np.array([-1.15, -1.0, 3.3 + .56])
    fall = np.stack([0 * s.t, 0 * s.t + .1, 20 - 11 * np.maximum(0, s.t - 20.95) ** 2 * 1.35], 1); q = np.maximum(fall, [-9, -9, 5.05]); m = s.t >= out; q[m] = np.array([act.hop((0, .1, 5.05), spot, v, 2.0) for v in np.clip((s.t[m] - out) / .5, 0, 1)])
    c = W.chef(); hello = act.ramp(s.t, 23.05, 23.3) * (1 - act.ramp(s.t, 24.2, 24.5)); q = q + hello[:, None] * np.array([-.08, .06, 0]) + np.stack([0 * s.t, 0 * s.t, np.where((s.t > 23.1) & (s.t < 24.2), .22 * np.abs(np.sin((s.t - 23.1) * 11)), 0)], 1)
    side = s.at(-4.6, -9, 5.4); lens = s.at(0, -20, 6.4); lk = np.where(((s.t > 23.0) & (s.t < 24.3))[:, None], side, lens); lk[s.t < 22.5] = [0, -20, 14]; act.perform(c, s.F, s.at(-2.95, .95, 4.42) + np.stack([0 * s.t, 0 * s.t, .13 * np.abs(np.sin(np.clip(s.t - 22.1, 0, 1.1) * 8.6))], 1), np.where((s.t < 21.95)[:, None], s.at(0, -2, 12), np.where((s.t < 24.4)[:, None], q, s.at(-.5, -18, 5.5))), seed=70, wobble=.2)
    a = W.amma(); act.perform(a, s.F, q, lk, seed=51, wobble=.5, tumble=None)
    s.confetti = act.confetti(s.F, (0, -.4, 6.6), ding + .02, n=26, speed=6, seed=9); s.lamp(-2.2, -2.2, 9.4, 460); s.light(1, (0, 0, 5.4))
    s.cam([(21.4, (.2, -23.5, 8.2)), (23.0, (-.1, -21, 7.0)), (24.4, (-.4, -18.5, 6.2)), (27.0, (-1.0, -13.8, 5.7))], [(21.4, (0, 0, 7.4)), (23.0, (0, 0, 6.6)), (24.4, (-.5, 0, 6.4)), (27.0, (-1.45, 0, 5.75))], fstop=.35, kick=[(ding, .12)])
def text_price(e, t):
    o = W.text(t, .4, W.mat('dispt', '#7CFFCB', .3, emit=3.), (0, -.92, 1.3), parent=e, font='cap', depth=.01, bevel=0, fit=1.5); return o

def still(s):
    s.dead(34); a = W.amma(); act.perform(a, s.F, s.at(-1.15, -1.0, 3.86), s.at(0, -30, 10), seed=52, wobble=.1); c = W.chef(); act.perform(c, s.F, s.at(-2.95, .95, 4.42), s.at(0, -30, 10), seed=71, wobble=.1)
    k = np.interp(s.t, [27, 28.5, 31], [1.6, 4.4, 5.4]); s.lamp(-1.0, -1.0, 62.6, 900); s.lamp(-2.2, -2.2, 9.4, 800); s.lamp(-1, -1.5, 52.2, 700); s.light(5.2, (0, 0, 34))
    s.cam([(27.0, (0, -34, 8.5)), (28.7, (0, -96, 30)), (30.95, (0, -112, 35))], [(27.0, (0, 0, 8.5)), (28.7, (0, 0, 33)), (30.95, (0, 0, 38))], mist=150)

# ------------------------------------------------------------------------------- the switch
CORD = np.array([1.2, -2.6, 0.]); BULB = np.array([.2, -1.6, 63.6])
def dot_path(t):
    """The red dot drops in, grabs the cord, pulls it down, and is flung up again."""
    return act.keys(t, [(30.9, (1.2, -2.6, 72)), (31.28, (1.2, -2.6, 61.5)), (31.45, (1.2, -2.6, 61.0)), (31.7, (1.2, -2.6, 61.15)), (31.95, (1.2, -2.6, 59.6)), (32.25, (1.2, -2.7, 62.4)), (32.55, (1.3, -2.8, 60.9)), (32.8, (1.3, -2.8, 61.4)), (33.1, (1.3, -2.8, 60.9))])
def cord(s):
    m = W.mat('cord', '#F0E2CB', .7); p = dot_path(s.t); b = np.full(s.n, 61.65); z = np.where(s.t < 31.28, 61.65, np.where(s.t < 32.0, p[:, 2] + .68, 61.65 + .5 * np.exp(-3 * np.maximum(0, s.t - 32.)) * np.sin(np.maximum(0, s.t - 32) * 18))); top = 80.
    o = W.cyl('cord', .045, 1, m, seg=10); act.carry(o, s.F, np.stack([0 * z + 1.2, 0 * z - 2.6, (z + top) / 2], 1), scale=np.stack([1 + 0 * z, 1 + 0 * z, top - z], 1)); k = W.sphere('knob', .17, W.mat('gold'), seg=20); act.carry(k, s.F, np.stack([0 * z + 1.2, 0 * z - 2.6, z], 1))
def switch(s):
    s.cordo = cord(s); d = W.red_dot(); act.perform(d, s.F, dot_path(s.t), np.where((s.t < 31.6)[:, None], s.at(0, -30, 61), np.where((s.t < 32)[:, None], s.at(1.2, -14, 68), s.at(0, -30, 62))), seed=80, wobble=.4, lid=np.where((s.t > 31.6) & (s.t < 32.0), -20, -72.), blink=False)
    n = 9; S = Sim(n, tray(LV['trackA'][0], (5.0, 55.48), cap0=6, cap1=6), drag=.6, grip=2, seed=8); S.p[:] = [(4.0 - .95 * i, (-.5, .5)[i % 2], 57.2 + .2 * i) for i in range(n)]; P, V, G = S.run(0, 1, warm=60)
    for i in range(n):
        j = np.where(s.t > 32.05 + .03 * i, 1.0 * np.abs(np.sin((s.t - 32.05 - .03 * i) * 6.4)), 0) if s.day else 0 * s.t; act.perform(W.Person(i, mood='happy' if s.day else 'worry', lid=-62 if s.day else -10), s.F, P[0, i] + np.stack([0 * j, 0 * j, j], 1), dot_path(s.t), seed=i, wobble=.3)
    s.light(1, (0, 0, 60)); s.cam([(30.95, (0, -25, 62.6)), (32.95, (0, -23.4, 62))], [(30.95, (0, 0, 61.9)), (32.95, (0, 0, 61.6))], fstop=.35, kick=[(31.97, .22)])
def nightfall(s): switch(s); s.L['key'].data.energy *= .55; s.L['rim'].data.energy *= .8
def daybreak(s): switch(s); act.confetti(s.F, (1.2, -2.6, 61.5), 31.98, n=150, speed=15, seed=12)

# ------------------------------------------------------------------------------- day: the site Nawora fixed
def convoy(s, n, path, speed, gap, t0, lanes=(-.45, .45), seed=0, hop=.0, look=None, moods=('happy',), first=0):
    """A happy line of marbles running along a polyline of (x, z) points."""
    pts = np.array(path, float); seg = np.hypot(*np.diff(pts, axis=0).T); cum = np.r_[0, np.cumsum(seg)]
    for i in range(n):
        d = (s.t - t0) * speed - i * gap; x = np.interp(d, cum, pts[:, 0]); z = np.interp(d, cum, pts[:, 1]); x = np.where(d < 0, pts[0, 0] + d * (pts[1, 0] - pts[0, 0]) / seg[0], x); z = np.where(d < 0, pts[0, 1] + d * (pts[1, 1] - pts[0, 1]) / seg[0], z); e = d - cum[-1]
        x = np.where(e > 0, pts[-1, 0] + e * (pts[-1, 0] - pts[-2, 0]) / seg[-1], x); z = np.where(e > 0, pts[-1, 1] - 22 / 2 * (np.maximum(e, 0) / speed) ** 2 + e * (pts[-1, 1] - pts[-2, 1]) / seg[-1], z)
        p = np.stack([x, np.full(s.n, lanes[i % len(lanes)]), z + R + hop * np.abs(np.sin(s.t * 9 + i * 1.3))], 1); act.perform(W.Person(first + i, mood=moods[i % len(moods)], lid=-70), s.F, p, look if look is not None else p + [4, -9, .8], seed=seed + i, wobble=.7, squash=False)
def buddy(s, pos, look=None, seed=90, t0=None):
    """The red dot, bobbing alongside."""
    b = np.stack([.12 * np.sin(s.t * 3), 0 * s.t, .22 * np.sin(s.t * 5.5)], 1); d = W.red_dot(); act.perform(d, s.F, (np.array(pos) if np.ndim(pos) == 2 else s.at(*pos)) + b, look if look is not None else s.at(0, -30, pos[2] if np.ndim(pos) == 1 else 60), seed=seed, wobble=.3, blink=False, lid=np.where((s.t % 1.9) > 1.78, 88., -72.)); return d

def fast(s):
    a, b = LV['trackA']; convoy(s, 26, [a, b], 25., .98, 32.62, seed=3); e = W.empty('ok', (3.0, 1.9, 60.9), (math.radians(4), 0, math.radians(-7))); k = act.spring(s.t, 33.0, .35); rig.bake(e, s.F, scale=np.maximum(k, .001))
    W.slab('okb', 5.4, 2.7, .5, .55, W.mat('okb', '#FFFFFF', .25, coat=.8), parent=e, bevel=.09); W.text('LOADED', 1.15, W.mat('okt', '#E1251B', .3, coat=.6), (0, -.27, .28), parent=e, font='cap', depth=.09, bevel=.02, fit=4.6); W.text('ALREADY', .6, W.mat('sgtx'), (0, -.27, -.72), parent=e, font='cap'); W.pole(3.0, 2.2, 52, 59.7, .13, W.mat('fixd'))
    for i in range(16):  # speed lines
        r = np.random.default_rng(i); x = -9 + ((s.t - 32.9) * r.uniform(34, 52) + r.uniform(0, 24)) % 24; y, z = r.uniform(-1.9, -1.3), r.uniform(.3, 2.6); o = W.rbox('sl', (r.uniform(1.4, 3.6), .03, .045), W.mat('speed', '#FFFFFF', .4, emit=1.4), r=.01, seg=1); act.carry(o, s.F, np.stack([x, 0 * x + y, 57.9 - .212 * (x + 6.4) + z], 1), np.tile([0, .209, 0], (s.n, 1)))
    buddy(s, act.keys(s.t, [(32.9, (-7.5, -2.2, 62.5)), (33.5, (-1.0, -2.2, 60.6)), (34.1, (-.2, -2.2, 60.6))])); s.light(1, (1.2, 0, 57.5))
    s.cam([(32.95, (.2, -20, 60.4)), (34.05, (1.4, -18.6, 59.8))], [(32.95, (.6, 0, 59.9)), (34.05, (1.3, 0, 59.4))], fstop=.35)

def clear(s):
    x, z, r = LV['table']; n = 15; e = W.empty('sg', (x, -.2, z + 3.7)); k = act.spring(s.t, 34.12, .4); rig.bake(e, s.F, scale=np.maximum(k, .001)); W.arrow('ORDER', -1, '#E1251B', (2.2, 0, 0), tilt=-3, w=4.3, h=1.35, size=.9, parent=e, glow=.12); W.cyl('sp', .16, 3.6, W.wood(), (x, 0, z + 1.8), seg=20)
    for i in range(n):  # in from the track, once round the table, off towards the order
        d = (s.t - 33.95) * 8.2 - i * 1.02 + 6.5; q = np.zeros((s.n, 3)); ra = 2.15; A0 = math.radians(28); arc = 3.6 * ra
        on = d < 0; q[on] = np.stack([x + ra * math.cos(A0) + .2 - d[on] * .94, np.full(on.sum(), ra * math.sin(A0) * .4), z + R + .15 - d[on] * .34], 1); c = (d >= 0) & (d < arc); a = A0 - d[c] / ra; q[c] = np.stack([x + ra * np.cos(a), ra * np.sin(a) * .95, np.full(c.sum(), z + R)], 1)
        g = d >= arc; a1 = A0 - 3.6; dd = d[g] - arc; v = dd / 8.2; q[g] = np.stack([x + ra * math.cos(a1) - dd * .75, ra * math.sin(a1) * .95 - dd * .1, z + R + 2.2 * v - 11 * v * v], 1)
        act.perform(W.Person(i + 5, mood='happy', lid=-70), s.F, q, q + [3, -9, 1.5], seed=i, squash=False, wobble=.5)
    rig.bake_rot(s.X['table'], s.F, 2, -(s.t - 34) * 1.6); buddy(s, (-.6, -2.4, 52.9)); s.light(1, (x, 0, 49)); s.cam([(34.05, (-2.6, -21, 53)), (35.2, (-3.4, -19.3, 52.4))], [(34.05, (-2.9, 0, 50)), (35.2, (-3.0, 0, 49.8))], fstop=.35)

def trusted(s):
    convoy(s, 22, [LV['trackC'][0], LV['trackC'][1], LV['bridge'][1], LV['pad'][1]], 8., 1.0, 34.0, look=None, seed=7, hop=.16)
    for k in range(5):
        a = math.radians(-20 + 10 * k); e = W.empty('st', (1.4 + 1.28 * (k - 2), -.9, 43.75 - .13 * (k - 2) ** 2)); W.star(e, (0, 0, 0), .68, W.mat('stargold', '#FFA412', .22, coat=1., emit=.12), .42); sp = act.spring(s.t, 35.32 + .11 * k, .36, 2.4); rig.bake(e, s.F, scale=np.maximum(sp, .001)); rig.bake_rot(e, s.F, 2, (1 - act.ramp(s.t, 35.3 + .11 * k, 35.85 + .11 * k)) * -5.5 + .16 * np.sin(s.t * 4 + k)); rig.bake_rot(e, s.F, 1, np.full(s.n, a * .8))
    act.confetti(s.F, (1.4, -1, 43.6), 35.85, n=46, speed=7, seed=21); buddy(s, act.keys(s.t, [(35.1, (6.5, -2.4, 47)), (35.6, (3.9, -2.4, 41.7)), (36.5, (4.3, -2.4, 41.6))])); s.light(1, (1.2, 0, 40.5)); s.cam([(35.2, (.6, -21, 42.6)), (36.4, (1.7, -19.4, 42.0))], [(35.2, (.9, 0, 42.0)), (36.4, (1.5, 0, 41.6))], fstop=.35)

def nopop(s):
    hit = 36.93; yaw = math.radians(-30); base = np.array([1.6, -2.4, 30.2]); P = W.popup(); z = act.keys(s.t, [(36.35, 13.), (36.78, .6), (36.95, .3)])
    act.carry(P, s.F, base + np.stack([0 * z, 0 * z, z], 1), np.stack([.05 * np.sin(s.t * 9), .06 * np.sin(s.t * 7), np.full(s.n, yaw)], 1), np.where(s.t < hit, .62, .001)); c = base + [0, 0, 2.7]
    m = [W.mat('popw'), W.mat('poph'), W.mat('btn')]; act.shards(s.F, c, hit, m, n=34, speed=10, box=(2.1, .3, 2.2), size=.62); act.confetti(s.F, c, hit, n=120, speed=13, seed=31)
    d = W.red_dot(); q = act.keys(s.t, [(36.3, (8, -5, 30)), (36.62, (5.6, -4.6, 31.4)), (36.8, (5.9, -4.6, 31.6)), (36.95, (1.9, -3.1, 32.9)), (37.15, (-1.4, -4.2, 34.4)), (37.5, (-1.7, -4.4, 33.2)), (38, (-1.5, -4.4, 33.6))]); act.perform(d, s.F, q, np.where((s.t < hit)[:, None], s.at(*c), s.at(-5.5, -16, 40)), seed=81, wobble=.4, blink=False, lid=np.where(s.t < hit, -15., -72.))
    convoy(s, 20, [(8.4, 34.3), (7.7, 33.8), (1.2, 28.6)], 9.5, .8, 36.2, lanes=(-.9, .1, 1.), look=s.at(-3, -14, 36), seed=9); s.light(1, (3, 0, 32)); s.cam([(36.4, (-4.6, -16.4, 41)), (37.95, (-5.4, -15.4, 40.2))], [(36.4, (2.9, 0, 32.9)), (37.95, (2.4, 0, 32.3))], fstop=.35, kick=[(hit, .4)])

def everyone(s):
    e, tx = s.X['till'], s.X['price']; n = 99; rate = 27.; born = 37.75 + np.arange(n) / rate; wall = [Box((0, -10.6, 2), (20, .5, 9)), Box((-6.9, -5, 2), (.5, 9, 14)), Box((6.9, -5, 2), (.5, 9, 14)), Box((0, 2.6, 2), (20, .5, 14))]
    S = Sim(n + 20, [Floor(0), Box((0, .1, 1.65), (5.7, 1.8, 1.65)), Box((0, .1, 4.3), (1.35, 1.0, 1.0)), Pole(-2.95, .95, 3, 7, 1.15), Pole(-1.75, -1.0, 3, 5, .62)] + wall, grip=1.6, bounce=.42, drag=.08, seed=11); r = S.rng; m = n + 20
    a = r.uniform(-1.25, 1.25, m) - math.pi / 2; sp = r.uniform(2.6, 6.4, m); S.p[:] = [0, -.1, 6.5]; S.v[:] = np.stack([np.cos(a) * sp * 1.05, np.sin(a) * sp, r.uniform(5.5, 9.5, m)], 1); S.born[:n] = born
    for j in range(20): S.p[n + j] = (r.uniform(-5.6, 5.6), r.uniform(-9, -3), .6 + j % 3); S.v[n + j] = 0; S.born[n + j] = -99
    def f(S, t, dt, a):  # they bounce for joy, now and then
        i = np.where(a & (S.p[:, 2] < .56))[0]; j = i[S.rng.random(len(i)) < 1.1 * dt]; S.v[j, 2] += S.rng.uniform(3.5, 6.5, len(j)); S.v[i, 1] += np.where(S.p[i, 1] > -2.6, -6, 0) * dt
    S.force = f; P, V, G = s.simulate(S, 40); cam = s.at(0, -34, 9)
    for i in range(m):
        q = P[:, i].copy(); b = S.born[i]; k = np.ones(s.n)
        if b > 0:
            u = s.t - b; q[u < 0] = np.stack([0 * u, 0 * u + .05, 6.5 - u * 17 * 1.], 1)[u < 0]; k = np.where(q[:, 2] > 26, 0, 1.)
        act.perform(W.Person(i, mood='happy', lid=-70), s.F, q, cam, seed=i, scale=k, smooth=.3)
    prices = ['LKR 450', 'LKR 9,900', 'LKR 18,450', 'LKR 27,000', 'LKR 36,450', 'LKR 45,000']; ts = [37.8, 38.5, 39.15, 39.8, 40.4, 41.0, 99]; rig.show(tx, s.F, s.t < 0)
    for j, p in enumerate(prices): o = text_price(e, p); rig.show(o, s.F, (s.t >= ts[j] if j else s.t > -9) & (s.t < ts[j + 1]))
    x = s.t * 13; rig.bake(e, s.F, scale=np.stack([1 + .03 * np.sin(x), 1 + .03 * np.sin(x), 1 - .045 * np.sin(x)], 1))
    c = W.chef(); act.perform(c, s.F, s.at(-2.95, .95, 4.42) + np.stack([0 * s.t, 0 * s.t, .3 * np.abs(np.sin(s.t * 6))], 1), cam, seed=72, wobble=.6); g = W.amma(); act.perform(g, s.F, s.at(-1.75, -1.0, 3.86) + np.stack([0 * s.t, 0 * s.t, .35 * np.abs(np.sin(s.t * 7 + 1))], 1), cam, seed=53, wobble=.6)
    buddy(s, act.keys(s.t, [(37.9, (5.5, -2.2, 11)), (38.5, (3.1, -2.2, 7.2)), (42, (2.9, -2.2, 7.0))]), look=cam); act.confetti(s.F, (0, -1, 7.5), 38.0, n=150, speed=15, seed=41, up=.9); act.confetti(s.F, (0, -2, 7.5), 39.2, n=130, speed=15, seed=42, up=1.)
    s.light(1.35, (0, -2, 5)); s.cam([(37.95, (0, -23, 7.8)), (39.6, (0, -28.5, 9.0)), (41.9, (0, -30.5, 9.6))], [(37.95, (0, 0, 6.9)), (39.6, (0, 0, 6.6)), (41.9, (0, 0, 6.7))], fstop=.35)

# ------------------------------------------------------------------------------- the marbles become the logo
DOTS = [6.79, 6.79, 4.31, 1.43, 1.43, 6.79, 6.79, 6.79, 6.79, 6.75, 2.44, 1.43, 6.79, 6.79, 6.79, 6.79, 6.79, 6.08, 1.43, 6.79, 6.79, 6.79, 6.79, 4.97, 6.79, 4.94, 6.79, 6.79, 6.79, 6.79, 1.43, 6.05, 6.79, 6.79, 6.79, 6.79, 6.79, 1.43, 2.44, 6.77, 6.79, 6.79, 6.79, 6.79, 1.43, 1.43, 4.31, 6.79, 6.79]
def end(s):
    """The symbol's 49 dots, at the logo's own sizes and spacing (1 unit = the logo's 14.286)."""
    r = np.random.default_rng(14); w = W.mat('logow', '#FAF8F5', .22, coat=1.); dim = W.mat('logod', '#2A2826', .5); red = 6
    for i, d in enumerate(DOTS):
        c, l = i % 7, i // 7; to = np.array([c - 3., 0, 3. - l]); rad = d / 14.286
        if i == red: continue
        if d < 2: o = W.sphere('d', rad, dim, seg=16); rig.bake(o, s.F, s.at(*to), scale=np.maximum(act.spring(s.t, 42.5 + .02 * i, .3), .001)); continue
        a = r.uniform(0, 6.28); fr = np.array([math.cos(a) * 9, -r.uniform(3, 12), math.sin(a) * 13]); t0 = 41.86 + .012 * ((c * 3 + l * 5) % 17); u = np.clip((s.t - t0) / .62, 0, 1); k = 1 - (1 - u) ** 3; q = fr + (to - fr) * k[:, None]; q[:, 2] += 2.4 * np.sin(math.pi * k) * (1 - k); land = np.maximum(0, s.t - t0 - .5); z = 1 + .22 * np.exp(-land * 9) * np.sin(land * 26) * (land > 0)
        q[:, 1] -= .35 * np.exp(-((s.t - 43.0 - .045 * (c + l)) / .09) ** 2); act.carry(W.sphere('d', rad, w, seg=40), s.F, q, scale=z)
    d = W.red_dot(); d.size = (6.79 / 14.286) / .5; to = np.array([3., 0, 3.]); q = act.keys(s.t, [(41.8, (1.2, -6, 11)), (42.35, (2.2, -3.2, 5.2)), (42.62, (3., -.1, 3.0)), (42.8, (3., -.35, 3.35)), (42.98, to), (46.1, to)])
    lens = s.at(0, -30, -1); act.perform(d, s.F, q, np.where((s.t < 42.6)[:, None], s.at(3, -2, 0), np.where((s.t < 45.05)[:, None], lens, s.at(3.6, 30, 3))), seed=82, wobble=.0, blink=False, lid=np.where((s.t > 44.0) & (s.t < 44.22), 88., -72.), squash=False)
    n = 12.; sc = bpy.context.scene; s.L = {}; f = W.empty('focus'); rig.sky('#8A8F9E', '#1A0A0C', .55); rig.area('key', (-7, -10, 9), '#FFF6EC', 3000, 6, f); rig.area('rimR', (9, 5, 3), '#FF9A86', 700, 5, f); rig.area('rimL', (-9, 6, -2), '#C9D4FF', 600, 5, f)
    s.cam([(41.9, (1.6, -29, 1.5)), (43.2, (0, -31, 0)), (46.0, (0, -29.6, 0))], [(41.9, (0, 0, -1.9)), (43.2, (0, 0, -1.9)), (46.0, (0, 0, -1.9))], fstop=0, shake=.004, mist=100, lens=50)

if __name__ == '__main__':
    name, w, h, spp, stp, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5]), sys.argv[6]; sel = sys.argv[7] if len(sys.argv) > 7 else '0/1'
    t0 = time.time(); s = Shot(name); rig.settings(w, h, spp, True); globals()[name](s); os.makedirs(out, exist_ok=True); rig.dump_cam(s.C, f'{out}/{name}.json', s.F); CAM = json.load(open(f'{out}/{name}.json')); print('SETUP', name, round(time.time() - t0, 1), flush=True)
    fs = list(range(s.f0, s.f1, stp)); fs = [int(sel[4:])] if sel.startswith('only') else fs[int(sel.split('/')[0])::int(sel.split('/')[1])]
    for f in fs:
        p = f'{out}/{name}_{f:04d}.exr'
        if os.path.exists(p) and os.path.getsize(p) > 1000: continue
        if s.day < 2: k = T.look(name, f / FPS); x = k['exposure']; rig.paint_sky(post.background({**CAM}, f - s.F[0], w, h, bool(s.day), f / FPS, k.get('flash', 0.)) * x ** -.4)
        t0 = time.time(); rig.render(f, p + '.tmp.exr'); os.replace(p + '.tmp.exr', p)
    print('DONE', name, len(fs), flush=True)
