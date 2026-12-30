"""Designs 01 to 10. Each function returns (side A, side B): A carries the idea, B the name."""
import math, random
import numpy as np
import contourpy
from kit import *

NAME, TITLE, CO, TEL, MAIL, WEB = (ME[k] for k in ('name', 'title', 'company', 'phone', 'email', 'web'))
FIRST, LAST = NAME.split(' ', 1)
SLOGAN = 'Behind every better business.'


def stack(f, lines, x, y, lead, a='l', **k):
    for i, t in enumerate(lines): f.text(t, x, y + i * lead, a=a, **k)


def row(f, items, y, x0, x1, **k):
    """One line of details from x0 to x1 with equal gaps between them."""
    kk = {q: k[q] for q in ('font', 'wght', 'wdth', 'track', 'opsz') if q in k}
    ws = [outline(t, k['pt'] * PT, **kk)[1] for t in items]; gap = (x1 - x0 - sum(ws)) / (len(items) - 1); x = x0
    for t, w in zip(items, ws): f.text(t, x, y, **k); x += w + gap


def halftone():
    A = Face('ink', .8); p, S = 1.5, 44; x0, y0 = (W - S) / 2, (H - S) / 2; c = S / 7
    rx, ry = x0 + 6.5 * c, y0 + .5 * c; lit = {}; dim = {}
    for j in range(-3, 40):
        for i in range(-3, 64):
            x, y = 45 + (i - 30) * p + (j % 2) * p / 2, 27.5 + (j - 18) * p * .866
            if math.hypot(x - rx, y - ry) < c * .475 + .75: continue
            hit = sum(in_n((x + a * p / 5 - x0) / S, (y + b * p / 5 - y0) / S) for a in (-2, -1, 0, 1, 2) for b in (-2, -1, 0, 1, 2)) / 25
            d = math.hypot(x - rx, y - ry); glow = math.exp(-(d / 34) ** 2)
            if hit > .12: lit.setdefault(round(.5 + .5 * glow, 1), []).append((x, y, p * (.30 + .185 * glow) * hit ** .4))
            else: dim.setdefault(round(.16 + .30 * math.exp(-(d / 24) ** 2), 2), []).append((x, y, .1 + .20 * math.exp(-(d / 21) ** 2)))
    for t, pts in dim.items(): A.dots(pts, mix('ink', 'paper', t))
    for t, pts in lit.items(): A.dots(pts, mix('ink', 'paper', t))
    A.dot(rx, ry, c * .475, 'red')
    B = Face('paper', .85)
    B.symbol(7, 7, 9.5, 'text')
    B.text(NAME, 7, 32, 13.5, wght=800, wdth=104, track=-.012); B.text(TITLE, 7, 36.6, 7.6, col='slate', wght=500)
    B.text(CO, 7, 48, 7, wght=650)
    stack(B, [TEL, MAIL, WEB], 83, 40.8, 3.6, a='r', pt=7, wght=500)
    pts = [(83.2 - i * 1.5, 7.8 + j * 1.5, .66 * max(0, 1 - i / 34) ** 1.1 * (1 - j * .13)) for i in range(34) for j in range(6)]
    B.dots(pts[1 + 5 * 0:][0:], 'text'); B.dot(83.2, 7.8, .66, 'red')
    return A, B


def nava():
    A = Face('paper', .95); S = 41; x0, y0 = (W - S) / 2, (H - S) / 2
    for i, j, r, red, ghost in N_DOTS:
        x, y, q = x0 + (i + .5) * S / 7, y0 + (j + .5) * S / 7, r * S / 7
        if red: A.dot(x, y, q, 'red')
        elif not ghost and q > .8: A.emboss(x, y, q)
    B = Face('red', .85)
    B.text(FIRST, 7, 14.6, 21, col='paper', wght=700, wdth=100, track=-.025); B.text(LAST, 7, 22.6, 21, col='paper', wght=700, wdth=100, track=-.025)
    B.text(TITLE, 7, 29, 8, col='paper', wght=500)
    stack(B, [TEL, MAIL], 7, 44.4, 3.7, pt=7.2, col='paper', wght=550)
    stack(B, [CO, WEB], 83, 44.4, 3.7, a='r', pt=7.2, col='paper', wght=550)
    B.dot(80.2, 9.8, 2.8, 'paper')
    return A, B


def highland():
    xs, ys = np.meshgrid(np.linspace(-5, 95, 420), np.linspace(-5, 60, 280)); rng = random.Random(11)
    px, py = 60.5, 21
    z = 3.1 * np.exp(-(((xs - px) / 17) ** 2 + ((ys - py) / 13) ** 2)) + 1.5 * np.exp(-(((xs - 25) / 15) ** 2 + ((ys - 40) / 12) ** 2)) \
        + .9 * np.exp(-(((xs - 86) / 12) ** 2 + ((ys - 50) / 10) ** 2)) + .8 * np.exp(-(((xs - 14) / 13) ** 2 + ((ys - 6) / 9) ** 2))
    for k in range(18):
        fx, fy, ph = rng.uniform(-.24, .24), rng.uniform(-.24, .24), rng.uniform(0, 6.3); z += .085 * np.sin(fx * xs + fy * ys + ph)
    z += .16 * np.sin(.10 * xs + .16 * ys)
    gen = contourpy.contour_generator(xs, ys, z); top = z[(np.hypot(xs - px, ys - py) < 6)].max()
    k = np.argmax(np.where(np.hypot(xs - px, ys - py) < 8, z, -9)); px, py = xs.flat[k], ys.flat[k]

    def lines(face, col, lo, hi, step, w, heavy, clip=None):
        for q, lv in enumerate(np.arange(lo, hi, step)):
            for ln in gen.lines(lv):
                if len(ln) < 14: continue
                pts = [tuple(p) for p in ln[::4]]
                closed = np.hypot(*(ln[0] - ln[-1])) < .2
                if closed and len(pts) < 5: continue
                face.line(smooth(pts, closed), col, heavy if q % 5 == 0 else w, clip=clip)
    A = Face('green', .85); lines(A, 'copper', z.min(), top - .05, .125, .2, .36); A.dot(px, py, 1.25, 'red')
    B = Face('cream', .92)
    lines(B, mix('cream', 'green', .20), z.min(), top - .05, .125, .13, .24, clip=poly([(50, -5), (95, -5), (95, 60), (50, 60)], True))
    B.rect(-4, -4, 54, 63, 'green')
    B.text(FIRST, 7, 14.5, 17.5, col='cream', font='serif', wght=400, opsz=40, track=-.01); B.text(LAST, 7, 21.6, 17.5, col='cream', font='serif', wght=400, opsz=40, track=-.01)
    B.text(TITLE, 7, 27.2, 7.4, col='copper', wght=600)
    stack(B, [CO, TEL, MAIL, WEB], 7, 37.2, 3.7, pt=7, col='cream', wght=450)
    B.dot(px, py, 1.25, 'red')
    return A, B


def guilloche():
    def ring(f, cx, cy, r0, r1, nw, K, col, w, h=1, sq=1.0):
        m, a = (r0 + r1) / 2, (r1 - r0) / 2
        for k in range(K):
            ph = 2 * math.pi * k / K; N = nw * 14
            pts = []
            for q in range(N):
                t = 2 * math.pi * q / N; r = m + a * (math.cos(nw * t + ph) * .72 + .28 * math.cos(h * nw * t - 2 * ph))
                pts.append((cx + r * math.cos(t), cy + r * math.sin(t) * sq))
            f.line(smooth(pts, True), col, w)
    A = Face('navy', .75); cx, cy = 45, 27.5
    for r0, r1, nw, K, h in ((11.2, 16.5, 24, 7, 1), (16, 22.2, 18, 9, 2), (21.6, 25.2, 48, 5, 1), (25.2, 36, 20, 13, 2), (35.4, 40, 60, 5, 1), (40, 55, 22, 15, 2)):
        ring(A, cx, cy, r0, r1, nw, K, 'gold', .2, h)
    A.line(circ(cx, cy, 10.6), 'gold', .3); A.line(circ(cx, cy, 9.9), 'gold', .2)
    A.symbol(cx - 4.9, cy - 4.9, 9.8, 'gold')
    B = Face('navy', .75)
    for y0 in (4.6, 50.4):
        for k in range(7):
            ph = 2 * math.pi * k / 7
            B.line(smooth([(x / 2 - 4, y0 + 1.35 * (math.sin(x / 2 * .52 + ph) * .7 + .3 * math.sin(x / 2 * 1.04 - 2 * ph))) for x in range(0, 198)]), 'gold', .2)
    B.text(NAME, 45, 20.5, 16.5, col='gold', font='serif', wght=400, opsz=50, a='c'); B.text(TITLE, 45, 25.8, 8, col='paper', font='serif', wght=400, opsz=9, a='c')
    B.line(poly([(41, 30), (44.1, 30)]), 'gold', .2); B.line(poly([(45.9, 30), (49, 30)]), 'gold', .2); B.dot(45, 30, .55, 'red')
    B.text(CO, 45, 35.8, 7.2, col='paper', a='c', wght=600); B.text(f'{TEL}    {WEB}', 45, 39.6, 7, col='paper', a='c', wght=450)
    B.text(MAIL, 45, 43.2, 7, col='paper', a='c', wght=450)
    return A, B


def monolith():
    A = Face('black', .9); S = 104; x0, y0 = -13.5, -4.5; c = S / 7
    def gloss(f, x, y, q):
        f.dot(x, y, q, mix('black', 'white', .075), layer='simuv'); f.dot(x, y, q, 'K', layer='uv')
        f.line(arc(x, y, q - .12, 195, 300), mix('black', 'white', .34), .16, layer='simuv')
    for i, j, r, red, ghost in N_DOTS:
        x, y, q = x0 + (i + .5) * c, y0 + (j + .5) * c, r * c
        if red: A.dot(x, y, q, 'red'); A.dot(x, y, q, 'K', layer='uv')
        elif not ghost: gloss(A, x, y, q)
    B = Face('black', .9)
    for i in range(5):
        for j in range(9):
            q = 2.35 * (1 - .17 * (4 - i)); gloss(B, 66 + i * 6.0, 3.5 + j * 6.0, q)
    B.text(NAME, 7, 13, 11.5, col='paper', wght=600, wdth=108); B.text(TITLE, 7, 17.6, 7.2, col=mix('black', 'paper', .68), wght=450)
    stack(B, [CO, TEL, MAIL, WEB], 7, 37.2, 3.7, pt=7, col=mix('black', 'paper', .9), wght=450)
    return A, B


def rosette():
    A = Face('white', .55)
    def screen(ink, ang, cx, cy, R, p=1.32, mirror=1):
        ca, sa = math.cos(math.radians(ang)), math.sin(math.radians(ang)); pts = []
        n_ = int(R / p) + 2
        for i in range(-n_, n_ + 1):
            for j in range(-n_, n_ + 1):
                x, y = (i * ca - j * sa) * p, (i * sa + j * ca) * p; d = math.hypot(x, y) / R
                if d < 1: pts.append((cx + x, cy + y, p * .70 * (1 - d ** 1.7) ** .62))
        A.dots(pts, ink, mult=True)
    screen('cyan', 15, 27, 19, 27); screen('magenta', 75, 62, 17, 27); screen('yellow', 0, 46, 41, 27)
    def target(f, x, y, col='K', r=1.5):
        f.line(circ(x, y, r), col, .12); f.dot(x, y, r * .45, col); f.line(poly([(x - r * 1.7, y), (x + r * 1.7, y)]), col, .12); f.line(poly([(x, y - r * 1.7), (x, y + r * 1.7)]), col, .12)
    B = Face('white', .55)
    for i, c in enumerate(('cyan', 'magenta', 'yellow', 'K')):
        B.rect(-4, -4 if i == 0 else i * 13.75, 12, 13.75 + (4 if i in (0, 3) else 0), c)
        for q, t in enumerate((.75, .5, .25)): B.rect(8 + q * 2.4, -4 if i == 0 else i * 13.75, 2.4, 13.75 + (4 if i in (0, 3) else 0), mix('white', c, t))
    B.text(NAME, 21, 15, 15, col='K', wght=800, wdth=100, track=-.015); B.text(TITLE, 21, 19.8, 7.8, col='K', wght=450)
    stack(B, [TEL, MAIL, WEB], 21, 40.7, 3.7, pt=7.2, col='K', wght=500)
    B.text(CO, 21, 34.4, 7.2, col='K', wght=700); target(B, 81, 47)
    return A, B


def meridian():
    t = (REPO / 'public/images/world-dots.svg').read_text(); q = .108; ox, oy = 65.6 - 722.2 * q, 30 - 191.4 * q
    land = [(ox + (float(a) + 2.5) * q, oy + float(b) * q, .295) for a, b in re.findall(r'M([\d.]+) ([\d.]+)a2\.5', t)]
    ends = [(495.8, 65.3), (295.6, 84.7), (920, 305.3), (227.8, 102.8), (489.7, 98.9), (653.6, 141.1), (506.5, 70.9), (788.3, 205), (781.9, 200.6)]
    ctr = [(609, -17.6), (508.9, -56), (821.1, 118.4), (475, -58), (606, 18.8), (687.9, 113.9), (614.4, -10), (759, 140), (756, 136)]
    P = lambda p: (ox + p[0] * q, oy + p[1] * q); sx, sy = P((722.2, 191.4))
    A = Face('mist', .8); A.dots([p for p in land if math.hypot(p[0] - sx, p[1] - sy) > 2.2], mix('mist', 'navy', .62))
    for e, c in zip(ends, ctr):
        a, b = P(c), P(e)
        A.line([['M', sx, sy], ['C', sx + 2 / 3 * (a[0] - sx), sy + 2 / 3 * (a[1] - sy), b[0] + 2 / 3 * (a[0] - b[0]), b[1] + 2 / 3 * (a[1] - b[1]), *b]], 'red', .24); A.dot(*b, .55, 'red')
    for r in (2.6, 4.0): A.line(circ(sx, sy, r), 'red', .16)
    A.dot(sx, sy, 1.5, 'red')
    B = Face('navy', .8)
    for k in range(6): B.line(circ(92, 27.5, 5 + k * 5), mix('navy', 'mist', .46 - k * .05), .18)
    B.brand('nawora-logo', 7, 7, 32, 'paper')
    B.text(NAME, 7, 30.6, 14, col='paper', wght=600, wdth=108, track=-.005); B.text(TITLE, 7, 35.2, 7.4, col=mix('navy', 'mist', .78), wght=450)
    stack(B, [MAIL, f'{TEL}   {WEB}'], 7, 44.4, 3.7, pt=7, col='mist', wght=450)
    r = 25; a = math.radians(222); B.dot(92 + r * math.cos(a), 27.5 + r * math.sin(a), 1.5, 'red')
    return A, B


def broadside():
    A = Face('red', .85)
    s, _ = outline('Nawora', 1, 'archivo', 900, 104, track=-.02); b = bbox(s); q = 176 / (b[2] - b[0])
    A.path(tf(s, q, -2.6 - b[0] * q, 46), 'paper'); A.dot(82.6, 7.6, 2.9, 'ink')
    B = Face('paper', .85); k = dict(font='archivo', wght=900, wdth=62)
    segs = lambda t, wd: bbox(outline(t, 1, 'archivo', 900, wd)[0]); ht = lambda t, wd: -segs(t, wd)[1] * 80 / (segs(t, wd)[2] - segs(t, wd)[0])
    y = 5 + ht(FIRST.upper(), 112); B.fit(FIRST.upper(), 5, y, 80, 'red', **{**k, 'wdth': 112})
    y += 1.6 + ht(LAST.upper(), 74); B.fit(LAST.upper(), 5, y, 80, 'text', **{**k, 'wdth': 74})
    B.text(TITLE, 5, y + 4.6, 8.2, wght=750); B.text(CO, 85, y + 4.6, 8.2, wght=750, a='r')
    row(B, [TEL, MAIL, WEB], 50, 5, 85, pt=7.2, wght=550)
    return A, B


def engraved():
    def plate(f, col, p, S, x0, y0, lo, hi, amp, xr, bow=0):
        y = -6
        while y < 62:
            up, dn = [], []; x = xr[0]
            while x <= xr[1]:
                yy = y + amp * math.sin(x * .085 + y * .055) + amp * .5 * math.sin(x * .19 - y * .09)
                cov = sum(in_n((x + a - x0) / S, (yy + b - y0) / S) for a in (-.35, 0, .35) for b in (-.35, 0, .35)) / 9
                sh = .72 + .28 * math.sin((x + y) * .09 + 1); t = (lo + (hi - lo) * cov * sh) / 2
                up.append((x, yy - t)); dn.append((x, yy + t)); x += .38
            f.path(poly(up + dn[::-1], True), col); y += p
    A = Face('cream', .95); S = 43; x0, y0 = 23.5, 6; c = S / 7
    plate(A, 'navy', .92, S, x0, y0, .13, .70, 1.5, (-4, 94))
    rx, ry = x0 + 6.5 * c, y0 + .5 * c
    A.dot(rx, ry, c * .475 + .55, 'cream'); A.dot(rx, ry, c * .475, 'red')
    B = Face('cream', .95)
    y = -6
    while y < 62:
        pts = [(x, y + 1.5 * math.sin(x * .085 + y * .055) + .75 * math.sin(x * .19 - y * .09)) for x in np.arange(-4, 21, .5)]
        th = [.13 + .5 * max(0, math.sin((x + 4) / 24 * math.pi)) ** 1.5 for x, _ in pts]
        B.path(poly([(a, b - t / 2) for (a, b), t in zip(pts, th)] + [(a, b + t / 2) for (a, b), t in list(zip(pts, th))[::-1]], True), 'navy'); y += .92
    B.text(NAME, 27, 17, 15, col='navy', font='serif', wght=600, opsz=30, track=-.005); B.text(TITLE, 27, 22.2, 8.4, col='navy', font='serifi', wght=400, opsz=10)
    B.line(poly([(27, 27.4), (83, 27.4)]), 'navy', .15)
    B.text(CO, 27, 34.6, 8, col='navy', font='serif', wght=600, opsz=9)
    stack(B, [TEL, MAIL, WEB], 27, 41, 3.9, pt=7.8, col='navy', font='serif', wght=430, opsz=8)
    B.dot(82, 47.8, 1, 'red')
    return A, B


def skyline():
    def city(f, s, ox, oy, rng, H0, top, sides, ghost, redc, base=None, only=None):
        cells = {(i, j): (r, red, g) for i, j, r, red, g in N_DOTS}
        for d in range(2 * rng[0], 2 * rng[1]):
            for i in range(rng[0], rng[1]):
                j = d - i
                if not rng[0] <= j < rng[1]: continue
                r, red, g = cells.get((i, j), (.1, False, True))
                if only and (i, j) not in only: continue
                x, y = ox + (i - j) * .866 * s, oy + (i + j) * .5 * s
                if not (-12 < x < 102 and -12 < y < 80): continue
                a, b = (r if not g else .17) * s * 1.2247, (r if not g else .17) * s * .7071
                if g: f.path(tf(circ(0, 0, 1), a, x, y, 0, b), ghost); continue
                h = H0 * (r / .475) ** 1.1 * (1.35 if red else 1)
                # shadow falls to the right on the ground
                f.path(tf(circ(0, 0, 1), a, x + a * .55, y + b * .32, 0, b), base)
                sd = [redc[1], redc[2], redc[3]] if red else sides
                cuts = [-1, -.42, .38, 1]; el = lambda u: b * math.sqrt(max(0, 1 - u * u))
                for q in range(3):
                    us = np.linspace(cuts[q], cuts[q + 1] + (.03 if q < 2 else 0), 12)
                    f.path(poly([(x + a * u, y - h) for u in us] + [(x + a * u, y + el(u)) for u in us[::-1]], True), sd[q])
                f.path(tf(circ(0, 0, 1), a, x, y - h, 0, b), redc[0] if red else top)
    reds = [mix('red', 'coral', .35), 'red', mix('red', 'redDeep', .5), 'redDeep']
    A = Face('stone', .8)
    city(A, 7.1, 45, 13.5, (-9, 17), 9.5, 'white', [mix('stone', 'slate', .35), mix('slate', 'ink', .15), 'ink'], mix('stone', 'slate', .30), reds, mix('stone', 'slate', .42))
    B = Face('ink', .8)
    city(B, 3.5, 68.4, 12.5, (-12, 24), 6, 'paper', [mix('paper', 'slate', .45), mix('slate', 'ink', .1), mix('ink', 'slate', .55)], mix('ink', 'slate', .42), reds, mix('ink', 'black', .7))
    B.path(poly([(-4, -4), (46, -4), (46, 59), (-4, 59)], True), 'ink')
    B.text(FIRST, 7, 14, 16.5, col='paper', wght=750, wdth=104, track=-.02); B.text(LAST, 7, 20.6, 16.5, col='paper', wght=750, wdth=104, track=-.02)
    B.text(TITLE, 7, 26.4, 7.6, col='stone', wght=500)
    stack(B, [CO, TEL, MAIL, WEB], 7, 37.2, 3.7, pt=7, col='stone', wght=480)
    return A, B
