"""Skyline, group edition: the marks of the three companies built as three districts of one city.

Front: the city by day, with the name and contact details.   Back: the three companies, their services and the contact QR.
"""
import functools, math, re
import qrcode
from kit import *

NAME, TITLE, TEL, MAIL, WEB = (ME[k] for k in ('name', 'title', 'phone', 'email', 'web'))
FIRST, LAST = NAME.split(' ', 1)
GROUP = 'Nawora Group of Companies'
COMPANIES = [
    ('nawora-logo', 'red',
     ['Websites & online stores', 'Custom software & apps', 'ERP, CRM, HRM & POS', 'AI & data analytics', 'Cybersecurity', 'IT support & training']),
    ('nawora-media-logo', 'mred',
     ['Social media & ads', 'Digital marketing', 'Search optimisation (SEO)', 'Branding & design', 'Video & podcasts', 'Monthly packages']),
    ('nawora-printing-logo', 'red',
     ['Business cards & stationery', 'Signage, flex & stickers', 'Packaging & boxes', 'Brochures & flyers', 'Wedding cards', 'Business documents']),
]


# ------------------------------------------------------------------ the city
def ramp(stops, t):
    for (a, ca), (b, cb) in zip(stops, stops[1:]):
        if t <= b: return mix(ca, cb, max(0, min(1, (t - a) / (b - a))))
    return C(stops[-1][1])


def flat(segs, n=6):
    """Outline as a polygon, curves cut into n pieces."""
    pts, cur = [], None
    for g in segs:
        if g[0] == 'Z': continue
        if g[0] == 'C':
            a, b, c, d = cur, g[1:3], g[3:5], g[5:7]
            pts += [tuple((1 - t) ** 3 * a[k] + 3 * (1 - t) ** 2 * t * b[k] + 3 * (1 - t) * t * t * c[k] + t ** 3 * d[k] for k in (0, 1)) for t in (i / n for i in range(1, n + 1))]
        else: pts.append(tuple(g[1:]))
        cur = pts[-1]
    return pts


@functools.lru_cache(None)
def district(name):
    """A company symbol as footprints on a 7 × 7 grid: round towers (x, y, r, is red) and blocks (points, is red)."""
    towers, blocks = [], []; w, h, parts = brand(name)
    for role, segs, _ in parts:
        if role == 'ghost': continue
        segs = tf(segs, 7 / w, 0, 0)
        if [g[0] for g in segs] == ['M', 'C', 'C', 'C', 'C', 'Z']:
            x0, y0, x1, y1 = bbox(segs); towers.append(((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, role == 'acc'))
        else:
            sub = []
            for g in segs:
                if g[0] == 'M': sub.append([])
                sub[-1].append(g)
            blocks += [([(x, 3.5 if 'printing' in name and 3.45 < y < 3.7 else y) for x, y in flat(q)], role == 'acc') for q in sub]  # the block meets the last row of dots
    return towers, blocks


class City:
    """Isometric scene. Ground units are grid cells; (0, 0) sits at (ox, oy) in mm and one cell is s mm."""
    def __init__(c, f, s, ox, oy, sun=(.62, .18), **pal):
        c.f, c.s, c.ox, c.oy, c.sun, c.p, c.items = f, s, ox, oy, sun, pal, []

    def at(c, x, y, z=0): return c.ox + (x - y) * .866 * c.s, c.oy + (x + y) * .5 * c.s - z

    def add(c, name, gx, gy, height, tall=1.6):
        """height(x, y, r) in mm for the white parts; the red part stands `tall` times higher."""
        towers, blocks = district(name); c.n = getattr(c, 'n', 0) + 1
        for x, y, r, red in towers: c.items.append(('t', x + gx, y + gy, r, red, height(x, y, r) * (tall if red else 1), (c.n, 0, x + y)))
        for pts, red in blocks:
            cx, cy = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
            c.items.append(('b', cx + gx, cy + gy, [(x + gx, y + gy) for x, y in pts], red, height(cx, cy, .5) * (tall if red else 1), (c.n, 0 if red else 1, cx + cy)))

    def ground(c, x0, x1, y0, y1, col, r=.085, clear=(), size=lambda X, Y: 1):
        """The unlit dots of the grid, everywhere the city and the text (clear: boxes in mm) are not."""
        def busy(x, y):
            return any(math.hypot(x - i[1], y - i[2]) < i[3] + .14 for i in c.items if i[0] == 't') or any(inside(x, y, i[3], .12) for i in c.items if i[0] == 'b')
        d = []
        for i in range(x0, x1):
            for j in range(y0, y1):
                X, Y = c.at(i + .5, j + .5)
                q = r * size(X, Y)
                if q < .015 or any(a <= X <= b and t <= Y <= u for a, t, b, u in clear): continue
                if -4 < X < W + 4 and -4 < Y < H + 4 and not busy(i + .5, j + .5): d += tf(circ(0, 0, 1), q * c.s * 1.2247, X, Y, 0, q * c.s * .7071)
        c.f.path(d, col)

    def shadows(c, col):
        ux, uy = c.sun
        for it in c.items:
            h = it[5]
            if it[0] == 't':
                x, y = c.at(it[1], it[2]); a, b = it[3] * c.s * 1.2247, it[3] * c.s * .7071
                pts = [(x + a * math.cos(t), y + b * math.sin(t)) for t in (math.tau * k / 40 for k in range(40))]
            else: pts = [c.at(*p) for p in it[3]]
            d = poly(hull(pts + [(x + ux * h, y + uy * h) for x, y in pts]), True) if it[0] == 't' else sweep(pts, ux * h, uy * h)
            c.f.path(d, col); c.f.line(d, col, .1)

    def build(c, n=20, gloss=False):
        f, p = c.f, c.p
        for it in sorted(c.items, key=lambda i: i[6]):
            kind, gx, gy, foot, red, h, _ = it; side = p['red'] if red else p['side']; top = p['redtop'] if red else p['top']
            if kind == 't':
                x, y = c.at(gx, gy); a, b = foot * c.s * 1.2247, foot * c.s * .7071; el = lambda u: b * math.sqrt(max(0, 1 - u * u))
                m = max(5, round(n * min(1, foot / .45))); us = [-math.cos(math.pi * k / m) for k in range(m + 1)]
                for q in range(m):
                    u0, u1 = us[q], us[q + 1]; v = min(1, u1 + .05) if q < m - 1 else u1
                    f.path(poly([(x + a * u0, y - h), (x + a * v, y - h)] + [(x + a * w, y + el(w)) for w in (v + (u0 - v) * i / 5 for i in range(6))], True), ramp(side, (u0 + u1) / 2))
                f.path(tf(circ(0, 0, 1), a, x, y - h, 0, b), top)
                if gloss: f.path(poly([(x - a * u, y - h - el(u)) for u in us] + [(x + a * u, y + el(u)) for u in us], True), 'K', layer='uv')
            else:
                pts = foot; m = len(pts); area = sum(pts[i][0] * pts[(i + 1) % m][1] - pts[(i + 1) % m][0] * pts[i][1] for i in range(m)); walls = []
                for i in range(m):
                    (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % m]; nx, ny = (y1 - y0), -(x1 - x0)
                    if area < 0: nx, ny = -nx, -ny
                    q = math.hypot(nx, ny)
                    if q < 1e-6 or nx + ny <= 1e-6: continue
                    walls.append(((x0 + x1 + y0 + y1) / 2, (x0, y0), (x1, y1), max(-1, min(1, (nx - ny) / q / 1.4142))))
                for _, a, b, u in sorted(walls, key=lambda w: w[0]):
                    A, B = c.at(*a), c.at(*b); e = .05 / (math.dist(A, B) or 1); A, B = [(p[0] + (p[0] - q[0]) * e, p[1] + (p[1] - q[1]) * e) for p, q in ((A, B), (B, A))]; f.path(poly([(A[0], A[1] - h), (B[0], B[1] - h), B, A], True), ramp(side, u * .8))
                f.path(poly([c.at(x, y, h) for x, y in pts], True), top)
                if gloss: f.path(sweep([c.at(*p) for p in pts], 0, -h), 'K', layer='uv')


def inside(x, y, pts, pad=0):
    hit = False; n = len(pts)
    for i in range(n):
        (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % n]; dx, dy = x1 - x0, y1 - y0; q = dx * dx + dy * dy or 1
        t = max(0, min(1, ((x - x0) * dx + (y - y0) * dy) / q))
        if math.hypot(x - x0 - t * dx, y - y0 - t * dy) < pad: return True
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0: hit = not hit
    return hit


def hull(p):
    p = sorted(set(p)); cr = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    def half(p):
        o = []
        for q in p:
            while len(o) > 1 and cr(o[-2], o[-1], q) <= 0: o.pop()
            o.append(q)
        return o[:-1]
    return half(p) + half(p[::-1])


def sweep(pts, dx, dy):
    """Shadow of any footprint: the footprint, its copy, and a quad for each edge between them."""
    n = len(pts); out = poly(pts, True) + poly([(x + dx, y + dy) for x, y in pts], True)
    for i in range(n):
        a, b = pts[i], pts[(i + 1) % n]; q = [a, b, (b[0] + dx, b[1] + dy), (a[0] + dx, a[1] + dy)]
        s = sum(q[k][0] * q[(k + 1) % 4][1] - q[(k + 1) % 4][0] * q[k][1] for k in range(4)); out += poly(q if s > 0 else q[::-1], True)
    s = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n))
    return out if s > 0 else poly(pts[::-1], True) + poly([(x + dx, y + dy) for x, y in pts][::-1], True) + out[2 * (n + 1):]


REDS = dict(red=[(-1, mix('red', 'coral', .42)), (-.5, mix('red', 'coral', .22)), (0, 'red'), (.5, mix('red', 'redDeep', .8)), (1, mix('redDeep', 'ink', .35))],
            redtop=mix('red', 'coral', .62))
DAY = dict(side=[(-1, mix('stone', 'slate', .16)), (-.6, mix('stone', 'slate', .26)), (-.1, mix('stone', 'slate', .74)), (.3, mix('slate', 'ink', .38)), (.7, mix('slate', 'ink', .86)), (1, 'ink')],
           top='white', **REDS)
NIGHT = dict(side=[(-1, mix('stone', 'slate', .55)), (-.5, mix('stone', 'slate', .85)), (0, mix('slate', 'ink', .28)), (.5, mix('slate', 'ink', .58)), (1, mix('slate', 'ink', .74))],
             top='paper', **REDS)


def rise(H):
    """Heights that climb towards the back right corner of each district, where the red dot of the logo sits."""
    return lambda x, y, r: H * (min(r, .5) / .475) ** .9 * (.66 + .62 * max(0, min(1, (x + 7 - y) / 14)) ** 1.5)


def solid(H):
    """Printing: the solid half is one level block and the dots step up from it."""
    return lambda x, y, r: H * (min(r, .5) / .475) ** .5 * (.74 + .5 * max(0, (3.4 - y) / 3.4) * (x / 7) ** 1.0)


# ------------------------------------------------------------------ the QR: a contact card, so it works with no internet
def vcard():
    return '\n'.join(['BEGIN:VCARD', 'VERSION:3.0', f'N:{LAST};{FIRST}', f'FN:{NAME}', f'ORG:{GROUP}', f'TITLE:{TITLE}', f"TEL:{TEL.replace(' ', '')}", f'EMAIL:{MAIL}', 'END:VCARD'])


def qr(f, x0, y0, S, dark='ink', light='paper', red='red'):
    q_ = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_L, border=0); q_.add_data(vcard(), optimize=0); q_.make(fit=True); M = q_.get_matrix(); n_ = len(M); q = S / n_
    finder = lambda i, j: (i < 7 and j < 7) or (i >= n_ - 7 and j < 7) or (i < 7 and j >= n_ - 7)
    f.dots([(x0 + (i + .5) * q, y0 + (j + .5) * q, q * .5) for j in range(n_) for i in range(n_) if M[j][i] and not finder(i, j)], dark)
    for i, j in ((0, 0), (n_ - 7, 0), (0, n_ - 7)):
        x, y = x0 + (i + 3.5) * q, y0 + (j + 3.5) * q
        f.path(rr(x, y, 3.5 * q, 1.7 * q), dark); f.path(rr(x, y, 2.5 * q, 1.0 * q), light); f.path(rr(x, y, 1.5 * q, .75 * q), red if i else dark)
    return n_


def rr(x, y, h, r):
    k = r * .45
    return [['M', x - h + r, y - h], ['L', x + h - r, y - h], ['C', x + h - k, y - h, x + h, y - h + k, x + h, y - h + r], ['L', x + h, y + h - r], ['C', x + h, y + h - k, x + h - k, y + h, x + h - r, y + h],
            ['L', x - h + r, y + h], ['C', x - h + k, y + h, x - h, y + h - k, x - h, y + h - r], ['L', x - h, y - h + r], ['C', x - h, y - h + k, x - h + k, y - h, x - h + r, y - h], ['Z']]


# ------------------------------------------------------------------ the card
def front():
    A = Face('stone', .8); H = 6.0
    c = City(A, 3.04, 66.6, 11.2, **DAY)
    c.add('nawora-symbol', 0, 0, rise(H)); c.add('nawora-media-symbol', 0, 8.5, rise(H)); c.add('nawora-printing-symbol', 0, 17, solid(H))
    c.shadows(mix('stone', 'slate', .22))
    c.ground(-20, 28, -20, 40, mix('stone', 'slate', .34), .075, clear=[(4.5, 4, 40, 22.6), (4.5, 22, 25, 31), (46.5, 46.6, 86, 51.6), (60, 43, 86, 48), (70, 39.6, 86, 45)]); c.build(gloss=True)
    k = dict(wght=790, wdth=104, track=-.02)
    A.text(FIRST, 6, 10.4, 14.2, **k); A.text(LAST, 6, 16.0, 14.2, **k)
    A.text(TITLE, 6, 20.6, 7.3, wght=520)
    A.text('Nawora Group', 6, 26.0, 7.3, wght=740); A.text('of Companies', 6, 29.2, 7.3, wght=740)
    for i, t in enumerate([WEB, TEL, MAIL]): A.text(t, 84, 42.8 + i * 3.6, 7.3, wght=540, a='r')
    return A


def back():
    B = Face('ink', .8); H = 3.3
    c = City(B, 1.47, 14.9, 35.3, **NIGHT); q = 7.25
    for i, (n_, h) in enumerate((('nawora-symbol', rise(H)), ('nawora-media-symbol', rise(H)), ('nawora-printing-symbol', solid(H)))): c.add(n_, i * q, -i * q, h)
    c.ground(-50, 70, -50, 70, mix('ink', 'slate', .5), .1, size=lambda X, Y: max(0, min(1, (Y - 29.5) / 7)) if X < 62 else 0, clear=[(4.5, 47.6, 38, 51)]); c.build()
    for k, (logo, acc, services) in enumerate(COMPANIES):
        x = 6 + k * 26.9
        B.brand(logo, x, 6, 23.6, 'paper', sub='paper', acc=acc)
        for i, t in enumerate(services): B.text(t, x, 14.9 + i * 2.64, 6.2, col='paper', wght=470, wdth=91)
    B.text('Behind every better business.', 6, 50, 6.2, col=mix('ink', 'paper', .78), wght=520)
    B.path(poly([(62.8, 30.2), (94, 30.2), (94, 59), (62.8, 59)], True), 'stone'); qr(B, 76.4 - 8.6, 32, 17.2, light='stone')
    B.text('Scan to save my contact', 76.4, 52, 5.5, wght=560, a='c')
    return B


def skyline_group(): return front(), back()
