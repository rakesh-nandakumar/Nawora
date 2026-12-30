"""Designs 11 to 20."""
import qrcode
from designs_a import *


def chairman():
    A = Face('cream', .95)
    A.line(poly([(5, 5), (85, 5), (85, 50), (5, 50)], True), 'gold', .5); A.line(poly([(6.3, 6.3), (83.7, 6.3), (83.7, 48.7), (6.3, 48.7)], True), 'gold', .2)
    A.brand('nawora-stacked', 45, 15.6, 33.5, 'gold', sub='text', acc='red', a='c')
    B = Face('cream', .95); s = dict(font='serif', col='text')
    B.text(NAME.upper(), 45, 19.6, 13.6, wght=420, opsz=36, track=.13, a='c', **s)
    B.text(TITLE, 45, 25.6, 9.4, font='serifi', col='text', wght=400, opsz=10, a='c')
    stack(B, [TEL, WEB], 7, 44.2, 3.9, pt=7.8, wght=430, opsz=8, **s); B.text(CO, 83, 44.2, 7.8, wght=620, opsz=8, a='r', **s); B.text(MAIL, 83, 48.1, 7.8, wght=430, opsz=8, a='r', **s)
    B.line(poly([(41.5, 31), (48.5, 31)]), 'gold', .3)
    return A, B


def module():
    q = 13.75
    def tile(f, kind, x, y, a, b, rot=0):
        e = .07; c = poly([(x - e, y - e), (x + q + e, y - e), (x + q + e, y + q + e), (x - e, y + q + e)], True); f.rect(x - .02, y - .02, q + .04, q + .04, a)
        cor = [(x, y), (x + q, y), (x + q, y + q), (x, y + q)][rot]
        mid = [(x + q / 2, y), (x + q, y + q / 2), (x + q / 2, y + q), (x, y + q / 2)][rot]
        if kind == 'quarter': f.add(circ(*cor, q), fill=b, clip=c)
        if kind == 'half': f.add(circ(*mid, q / 2), fill=b, clip=c)
        if kind == 'dot': f.dot(x + q / 2, y + q / 2, q * .475, b)
        if kind == 'small': f.dot(x + q / 2, y + q / 2, q * .2, b)
        if kind == 'rings':
            for k, r in enumerate((q, q * .75, q * .5, q * .25)): f.add(circ(*cor, r), fill=(b, a)[k % 2], clip=c)
        if kind == 'four': f.dots([(x + q * u, y + q * v, q * .19) for u in (.27, .73) for v in (.27, .73)], b)
        if kind == 'leaf':
            o = [(x, y), (x + q, y), (x + q, y + q), (x, y + q)][(rot + 2) % 4]
            k = .5522847498 * q; p, r_ = [(x + q, y), (x, y + q)] if rot % 2 == 0 else [(x, y), (x + q, y + q)]
            u, v = ((x, y), (x + q, y + q)) if rot % 2 == 0 else ((x + q, y), (x, y + q))
            t = .5522847498
            f.path([['M', *u], ['C', u[0] + (p[0] - u[0]) * t, u[1] + (p[1] - u[1]) * t, v[0] + (p[0] - v[0]) * t, v[1] + (p[1] - v[1]) * t, *v],
                    ['C', v[0] + (r_[0] - v[0]) * t, v[1] + (r_[1] - v[1]) * t, u[0] + (r_[0] - u[0]) * t, u[1] + (r_[1] - u[1]) * t, *u], ['Z']], b)
    I, P, R, S, N = 'ink', 'paper', 'red', 'stone', 'slate'
    plan = [
        [('dot', S, I), ('quarter', I, P, 2), ('half', R, P, 2), ('four', P, I), ('quarter', I, S, 1), ('rings', P, I, 0), ('half', I, S, 0), ('quarter', P, R, 1)],
        [('quarter', R, P, 3), ('rings', P, I, 1), ('quarter', R, P, 0), ('half', I, S, 2), ('quarter', S, I, 3), ('leaf', I, P, 1), ('dot', I, R), ('half', S, I, 1)],
        [('leaf', I, P, 0), ('quarter', I, R, 3), ('four', P, I), ('quarter', P, N, 1), ('dot', S, I), ('rings', R, P, 2), ('quarter', P, I, 0), ('dot', P, R)],
        [('half', I, S, 1), ('leaf', N, P, 1), ('quarter', I, S, 0), ('dot', R, I), ('quarter', P, R, 2), ('four', I, P), ('half', S, I, 3), ('quarter', R, P, 1)],
        [('quarter', P, I, 1), ('dot', P, I), ('half', S, R, 0), ('rings', I, P, 3), ('quarter', S, I, 1), ('quarter', I, N, 2), ('leaf', P, R, 1), ('four', I, P)],
    ]
    draw_tile = lambda f, t, x, y: tile(f, t[0], x, y, t[1], t[2], t[3] if len(t) > 3 else 0)
    A = Face('ink', .85)
    for r_, line in enumerate(plan):
        for c, t in enumerate(line): draw_tile(A, t, -10 + c * q, -q / 2 + r_ * q)
    B = Face('paper', .85)
    for r_, t in enumerate([('quarter', I, S, 1), ('dot', I, R), ('rings', P, I, 2), ('leaf', R, P, 1), ('dot', S, I)]): draw_tile(B, t, 79.5, -q / 2 + r_ * q)
    B.text(FIRST, 7, 14, 17.5, wght=780, track=-.02); B.text(LAST, 7, 20.8, 17.5, wght=780, track=-.02); B.text(TITLE, 7, 26.4, 8, wght=500)
    B.text(CO, 7, 37.2, 7.2, wght=750); stack(B, [TEL, MAIL, WEB], 7, 40.9, 3.7, pt=7.2, wght=500)
    return A, B


def dumbara():
    def on(i, j):
        """Is a stitch raised? i across, j down from the centre line."""
        a = abs(j)
        if a <= 13:                                   # the great diamonds
            d = abs((i % 28) - 14) + a
            if d in (0, 1): return True
            if 4 <= d <= 5 or 8 <= d <= 8 or 11 <= d <= 13: return True
            e = 14 - abs((i % 28) - 14) + (14 - a)    # small diamonds in the corners between them
            return e <= 3 or e == 6
        if a in (15, 23): return True                 # rules
        if 17 <= a <= 21:                             # chevrons and stitches
            z = abs((i % 8) - 4); return z == a - 17 or z == a - 18
        if a in (25, 26): return (i % 4) in (0, 1)
        return a >= 28 and (i + a) % 2 == 0
    A = Face('oxblood', .9)
    def shifted(f, col, off, lo, hi, red):
        """The weave as separate stitches; off places it, red marks one diamond's heart."""
        g, r_ = [], []
        for j in range(-31, 32):
            for i in range(-60, 130):
                x, y = i + off, 27.5 + (j - .5)
                if x < lo or x > hi or not on(i, j): continue
                c = abs((i % 28) - 14) + abs(j) <= 1 and i // 28 == red
                (r_ if c else g).extend(poly([(x, y), (x + .86, y), (x + .86, y + .86), (x, y + .86)], True))
        f.path(g, col)
        if r_: f.path(r_, 'red')
    shifted(A, 'gold', 45 - 42.43, -5, 95, 1)
    B = Face('oxblood', .9)
    shifted(B, 'gold', 45 - 42.43 + 34.0, 62.4, 95, 1)
    B.text(FIRST, 7, 14.6, 18, col='cream', font='serif', wght=420, opsz=44); B.text(LAST, 7, 21.9, 18, col='cream', font='serif', wght=420, opsz=44)
    B.text(TITLE, 7, 27.8, 8.6, col='gold', font='serifi', wght=430, opsz=9)
    stack(B, [CO, TEL, MAIL, WEB], 7, 37.2, 3.7, pt=7, col='cream', wght=450)
    return A, B


def bloom():
    def flower(f, cx, cy, c, n0, n1, rmax, q0, q1, bg, clip=None):
        G = math.pi * (3 - math.sqrt(5)); by = {}
        for k in range(n0, n1):
            r = c * math.sqrt(k); x, y = cx + r * math.cos(k * G), cy + r * math.sin(k * G)
            if not (-4 < x < 94 and -4 < y < 59) or (clip and x < clip): continue
            t = r / rmax; col = round(min(1, t) * 14) / 14; by.setdefault(col, []).append((x, y, q0 + (q1 - q0) * min(1, t) ** .8))
        for t, pts in by.items():
            c_ = mix('red', 'coral', t / .38) if t < .38 else mix('coral', 'paper', (t - .38) / .4) if t < .78 else mix('paper', bg, min(1, (t - .78) / .22) * .82)
            f.dots(pts, c_)
    A = Face('ink', .8); flower(A, 45, 27.5, 1.19, 5, 2600, 52, .24, .82, 'ink'); A.dot(45, 27.5, 2.1, 'red')
    B = Face('ink', .8); flower(B, 90, 27.5, 1.05, 5, 760, 28, .22, .66, 'ink', 62); B.dot(90, 27.5, 1.9, 'red')
    B.text(NAME, 7, 14, 13.2, col='paper', wght=560, wdth=112, track=-.005); B.text(TITLE, 7, 19, 7.6, col='coral', wght=500)
    B.text(CO, 7, 37.2, 7, col='paper', wght=650); stack(B, [TEL, MAIL, WEB], 7, 40.9, 3.7, pt=7, col='paper', wght=430)
    return A, B


def moonstone():
    def stone(f, cx, cy, q, col, up=1, a0=180, a1=360, red=True):
        """Concentric bands of the half-moon threshold stones of Anuradhapura, drawn with Nawora's dots."""
        pol = lambda r, a: (cx + r * q * math.cos(math.radians(a)), cy + r * q * math.sin(math.radians(a)))
        def petal(r0, r1, a, w, inner=.0, fill=None, line=None):
            m = r0 + (r1 - r0) * .5
            p0, p1 = pol(r0, a - w * .34), pol(r0, a + w * .34); tip = pol(r1, a)
            l1, l2 = pol(m - (r1 - r0) * .1, a - w * .62), pol(r1 - (r1 - r0) * .2, a - w * .30); k1, k2 = pol(r1 - (r1 - r0) * .2, a + w * .30), pol(m - (r1 - r0) * .1, a + w * .62)
            d = [['M', *p0], ['C', *l1, *l2, *tip], ['C', *k1, *k2, *p1], ['Z']]
            f.path(d, fill) if fill else f.line(d, col, line)
        ring = lambda r, w: f.line(circ(cx, cy, r * q), col, w)
        def petals(r0, r1, n_, fillinner=True):
            w = 360 / n_
            for k in range(n_): petal(r0, r1, k * w + w / 2, w, line=.2); petal(r0 + (r1 - r0) * .06, r0 + (r1 - r0) * .62, k * w + w / 2, w * .55, fill=col)
            for k in range(n_): f.path(circ(*pol(r1 - (r1 - r0) * .16, k * w), .3 * q ** .5), col)
        petals(3.2, 10.2, 16); ring(11, .3)
        f.dots([(*pol(12.6, k * 360 / 56), .52 * q) for k in range(56)], col); ring(14.2, .3)
        # the vine: a wave with a dot in every bend
        N = 28; pts = [pol(18 + 2.1 * math.sin(math.radians(N * a / 2)), a) for a in np.arange(0, 360, 2.5)]; f.line(smooth(pts, True), col, .32)
        for k in range(N): f.dot(*pol(18 - (1.7 if k % 2 == 0 else -1.7) * 1, (k + .5) * 360 / N), .95 * q, col); f.line(circ(*pol(18 - (1.7 if k % 2 == 0 else -1.7), (k + .5) * 360 / N), 1.5 * q), col, .2)
        ring(21.8, .3); f.dots([(*pol(23.1, k * 360 / 100), .42 * q) for k in range(100)], col); ring(24.4, .3)
        petals(25, 36, 36); ring(37, .3)
        f.dots([(*pol(38.5, k * 360 / 120), .6 * q) for k in range(120)], col); ring(40, .3)
        N = 64                                           # flames
        for k in range(N):
            a = k * 360 / N; w = 360 / N
            f.path([['M', *pol(41, a - w * .42)], ['C', *pol(43.6, a - w * .55), *pol(44.6, a + w * .1), *pol(47.6, a + w * .32)], ['C', *pol(45.4, a + w * .42), *pol(43.4, a + w * .55), *pol(41, a + w * .42)], ['Z']], col)
        ring(48.8, .45); f.dots([(*pol(50.6, k * 360 / 150), .5 * q) for k in range(150)], mix('granite', 'silver', .45))
        f.dot(cx, cy, 2.3 * q, 'red')
    A = Face('granite', .95); stone(A, 45, 55, 1.0, 'silver')
    B = Face('granite', .95); stone(B, 90, 0, .80, 'silver')
    B.text(FIRST, 7, 14.4, 15.5, col='paper', font='serif', wght=440, opsz=36); B.text(LAST, 7, 20.7, 15.5, col='paper', font='serif', wght=440, opsz=36)
    B.text(TITLE, 7, 25.8, 7.4, col='silver', wght=480)
    stack(B, [CO, TEL, MAIL, WEB], 7, 37.2, 3.7, pt=7, col='paper', wght=450)
    return A, B


def source():
    words = 'websites online stores custom software mobile apps erp crm hrm pos ai cybersecurity cloud data analytics branding social media campaigns seo design print signage packaging stationery '
    A = Face('ink', .85); pt = 4.7; cw, lh = .6 * pt * PT, 1.86; S = 45; x0, y0 = 22.5, 5; c = S / 7
    rx, ry = x0 + 6.5 * c, y0 + .5 * c; k = 0; grp = {}
    gl = {ch: outline(ch, pt * PT, 'mono')[0] for ch in set(words + '_') if ch != ' '}
    for j in range(-2, 32):
        k = (j * 37) % len(words)
        for i in range(-3, 96):
            ch = words[k % len(words)]; k += 1; x, y = i * cw - .2, 1.1 + j * lh; mx, my = x + cw / 2, y - .55
            d = math.hypot(mx - rx, my - ry)
            if d < c * .475 + .6: continue
            inside = in_n((mx - x0) / S, (my - y0) / S)
            if ch == ' ':
                if not inside: continue
                ch = '_'
            grp.setdefault('on' if inside else round(.11 + .15 * math.exp(-(d / 22) ** 2), 2), []).extend(tf(gl[ch], 1, x, y))
    for t, d in grp.items(): A.path(d, 'paper' if t == 'on' else mix('ink', 'paper', t))
    A.line(grp['on'], 'paper', .08)                      # a touch of weight on the N
    A.dot(rx, ry, c * .475, 'red')
    B = Face('ink', .85); dim = mix('ink', 'paper', .52); m = lambda t, x, y, col: B.text(t, x, y, 7.3, col=col, font='mono')
    rows = [('name', NAME), ('role', TITLE), ('company', CO), ('phone', TEL), ('email', MAIL), ('web', WEB)]; adv = .6 * 7.3 * PT
    y = 9.8; m('rakesh', 13, y, 'coral'); m('= {', 13 + 7 * adv, y, dim); m('1', 7, y, mix('ink', 'paper', .34))
    for i, (a, b) in enumerate(rows):
        y += 5.1; m(str(i + 2), 7, y, mix('ink', 'paper', .34)); m(a + ':', 13 + 2 * adv, y, dim); m(f"'{b}'", 13 + 11 * adv, y, 'paper'); 
        m(',', 13 + (13 + len(b)) * adv, y, dim)
    y += 5.1; m('8', 7, y, mix('ink', 'paper', .34)); m('}', 13, y, dim); B.dot(13 + 2.1 * adv, y - .9, .95, 'red')
    B.symbol(76.5, 41.5, 6.8, 'paper')
    return A, B


def blueprint():
    A = Face('cobalt', .85); m1, m2, L = mix('cobalt', 'white', .10), mix('cobalt', 'white', .22), 'white'
    def grid(f, a, b, x0=-4, x1=94, y0=-4, y1=59, phx=0, phy=2.5):
        for x in range(-5, 96):
            if x0 <= x + phx <= x1: f.line(poly([(x + phx, y0), (x + phx, y1)]), b if x % 5 == 0 else a, .1 if x % 5 else .14)
        for y in range(-7, 60):
            if y0 <= y + phy <= y1: f.line(poly([(x0, y + phy), (x1, y + phy)]), b if y % 5 == 0 else a, .1 if y % 5 else .14)
    grid(A, m1, m2); S = 35; x0, y0 = 27.5, 10; c = S / 7
    for i, j, r, red, g in N_DOTS:
        x, y = x0 + (i + .5) * c, y0 + (j + .5) * c
        if red: A.dot(x, y, r * c, 'red'); A.line(circ(x, y, r * c), L, .2)
        elif g: A.line(poly([(x - .5, y), (x + .5, y)]), L, .12); A.line(poly([(x, y - .5), (x, y + .5)]), L, .12)
        else: A.line(circ(x, y, r * c), L, .24); A.dot(x, y, .16, L)
    fa = mix('cobalt', 'white', .62)
    for x in (x0, x0 + 2 * c, x0 + 5 * c, x0 + S): A.line(poly([(x, y0 - 5), (x, y0 + S + 5)]), fa, .13)
    for y in (y0, y0 + S): A.line(poly([(x0 - 7, y), (x0 + S + 7, y)]), fa, .13)
    A.line(poly([(x0 - .0, y0), (x0 + 5 * c, y0 + S)]), fa, .13); A.line(poly([(x0 + 2 * c, y0), (x0 + S, y0 + S)]), fa, .13)
    def dim(x, y, x2, y2, t, tx, ty, rot=0):
        A.line(poly([(x, y), (x2, y2)]), L, .16)
        for p, q in (((x, y), (x2, y2)), ((x2, y2), (x, y))):
            a = math.atan2(q[1] - p[1], q[0] - p[0]); A.path(poly([p] + [(p[0] + 1.3 * math.cos(a + s), p[1] + 1.3 * math.sin(a + s)) for s in (-.26, .26)], True), L)
        A.text(t, tx, ty, 5.4, col=L, font='mono', a='c', rot=rot)
    dim(x0, y0 + S + 3.4, x0 + 2 * c, y0 + S + 3.4, '2/7', x0 + c, y0 + S + 6.6); dim(x0 + 2 * c, y0 + S + 3.4, x0 + 5 * c, y0 + S + 3.4, '3/7', x0 + 3.5 * c, y0 + S + 6.6)
    dim(x0 + 5 * c, y0 + S + 3.4, x0 + S, y0 + S + 3.4, '2/7', x0 + 6 * c, y0 + S + 6.6); dim(x0 - 5, y0, x0 - 5, y0 + S, '7 dots', x0 - 6.4, y0 + S / 2, -90)
    rx, ry = x0 + 6.5 * c, y0 + .5 * c
    A.line(poly([(rx + 1.75, ry - 1.65), (rx + 6.5, ry - 5.4), (rx + 9.2, ry - 5.4)]), L, .16); A.text('nava, new', rx + 9.9, ry - 4.8, 5.4, col=L, font='mono')
    A.line(poly([(rx, ry + 2 * c), (rx + 6.5, ry + 2 * c + 3), (rx + 9.2, ry + 2 * c + 3)]), L, .16); A.text('r = 0.475', rx + 9.9, ry + 2 * c + 3.6, 5.4, col=L, font='mono')
    B = Face('white', .85); k = 'cobalt'; grid(B, mix('white', k, .08), mix('white', k, .17)); B.rect(5, 5, 80, 45, 'white')
    ln = lambda *p, w=.18: B.line(poly(list(p)), k, w)
    B.line(poly([(5, 5), (85, 5), (85, 50), (5, 50)], True), k, .4); ln((5, 25), (85, 25)); ln((5, 37.5), (85, 37.5)); ln((62, 5), (62, 25)); ln((45, 25), (45, 50)); 
    lab = lambda t, x, y: B.text(t, x, y, 5.4, col=mix('white', k, .72), font='mono')
    lab('Name', 7.4, 8.8); B.text(NAME, 7.4, 16.4, 12.6, col=k, wght=700, track=-.01); B.text(TITLE, 7.4, 21.4, 7.6, col=k, wght=500)
    B.symbol(67, 8.6, 13, k)
    for t, v, x, y in (('Company', CO, 7.4, 25), ('Phone', TEL, 47.4, 25), ('Email', MAIL, 7.4, 37.5), ('Web', WEB, 47.4, 37.5)): lab(t, x, y + 3.8); B.text(v, x, y + 8.7, 7, col=k, wght=600, track=-.004)
    return A, B


def silk():
    def ribbon(f, cols, n_, y0, amp, ph=0., w=.15, x0=-5, x1=95):
        for k in range(n_):
            u = k / (n_ - 1); pts = []
            for x in np.arange(x0, x1 + .1, 2.0):
                s = (x + 5) / 100; tw = s * 6.4 + ph; env = amp * (.62 + .38 * math.sin(s * 5.1 + 1.2 + ph))
                pts.append((x, y0 + 7.5 * math.sin(s * 5.6 + .4 + ph) + env * math.cos(u * math.pi * 1.25 + tw) + 3.0 * math.sin(u * 5 + s * 9)))
            v = u * (len(cols) - 1); q = min(int(v), len(cols) - 2); f.line(smooth(pts), mix(cols[q], cols[q + 1], v - q), w)
    A = Face('paper', .8); ribbon(A, ['redDeep', 'red', 'coral', 'red', 'redDeep'], 128, 27.5, 22, w=.17)
    A.dot(80.7, 45.7, 2.3, 'ink')
    B = Face('red', .8); ribbon(B, [mix('red', 'paper', .75), mix('red', 'paper', .25), mix('red', 'paper', .75)], 46, 28.2, 5.6, 2.05, .14)
    B.text(NAME, 7, 11.6, 13.4, col='paper', wght=640, wdth=106, track=-.01); B.text(TITLE, 7, 16.1, 7.8, col='paper', wght=500)
    stack(B, [CO, WEB], 7, 44.4, 3.7, pt=7.2, col='paper', wght=560); stack(B, [TEL, MAIL], 83, 44.4, 3.7, a='r', pt=7.2, col='paper', wght=560)
    return A, B


def vcard():
    last, first = NAME.split(' ', 1)[1], NAME.split(' ', 1)[0]
    return '\n'.join(['BEGIN:VCARD', 'VERSION:3.0', f'N:{last};{first}', f'FN:{NAME}', f'ORG:{CO}', f'TITLE:{TITLE}', f"TEL:{TEL.replace(' ', '')}", f'EMAIL:{MAIL}', f'URL:https://{WEB}', 'END:VCARD'])


def scan():
    qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, border=0); qr.add_data(vcard(), optimize=0); qr.make(fit=True); M = qr.get_matrix(); n_ = len(M)
    A = Face('paper', .85); S = 43; q = S / n_; x0, y0 = 90 - 6 - S, 6
    finder = lambda i, j: (i < 7 and j < 7) or (i >= n_ - 7 and j < 7) or (i < 7 and j >= n_ - 7)
    A.dots([(x0 + (i + .5) * q, y0 + (j + .5) * q, q * .5) for j in range(n_) for i in range(n_) if M[j][i] and not finder(i, j)], 'text')
    for i, j in ((0, 0), (n_ - 7, 0), (0, n_ - 7)):
        x, y = x0 + (i + 3.5) * q, y0 + (j + 3.5) * q
        rr = lambda h, r: [['M', x - h + r, y - h], ['L', x + h - r, y - h], ['C', x + h - r * .45, y - h, x + h, y - h + r * .45, x + h, y - h + r], ['L', x + h, y + h - r], ['C', x + h, y + h - r * .45, x + h - r * .45, y + h, x + h - r, y + h], ['L', x - h + r, y + h], ['C', x - h + r * .45, y + h, x - h, y + h - r * .45, x - h, y + h - r], ['L', x - h, y - h + r], ['C', x - h, y - h + r * .45, x - h + r * .45, y - h, x - h + r, y - h], ['Z']]
        A.path(rr(3.5 * q, 1.7 * q), 'text'); A.path(rr(2.5 * q, 1.0 * q), 'paper'); A.path(rr(1.5 * q, .75 * q), 'red' if i else 'text')
    A.text('Point', 7, 13.6, 17.5, wght=800, track=-.02); A.text('your', 7, 20.2, 17.5, wght=800, track=-.02); A.text('camera.', 7, 26.8, 17.5, wght=800, track=-.02)
    stack(A, ['Saves my name, number', 'and email to your phone.'], 7, 44.9, 3.5, pt=6.8, wght=480, col='slate')
    B = Face('ink', .85)
    B.brand('nawora-logo', 7, 7, 34, 'paper')
    B.text(NAME, 7, 32.6, 15.5, col='paper', wght=720, wdth=102, track=-.015); B.text(TITLE, 7, 37.6, 7.8, col=mix('ink', 'paper', .72), wght=480)
    row(B, [TEL, MAIL, WEB], 48, 7, 83, pt=7.2, col='paper', wght=480)
    return A, B


def aperture():
    c = 11.6; hx, hy = 74, 14; hr = c * .475
    def hole(f, x, y):  # screen only: the red core of the board showing on the cut edge
        f.dot(x, y, hr, 'red', layer='sim'); f.add(circ(x + .42, y + .5, hr), fill='mist', layer='sim', clip=circ(x, y, hr))
    A = Face('ink', .85)
    for i, j, r, red, g in N_DOTS:
        x, y = hx + (i - 6) * c, hy + j * c
        if red: A.dot(x, y, hr, 'ink', layer='die'); hole(A, x, y)
        elif not g: A.dot(x, y, r * c, 'paper')
    B = Face('paper', .85); x = W - hx
    B.dot(x, hy, hr, 'ink', layer='die'); hole(B, x, hy)
    B.text(NAME, 10.0, 32.2, 14.5, wght=780, wdth=102, track=-.015); B.text(TITLE, 10.0, 36.9, 7.8, wght=480, col='slate')
    B.brand('nawora-logo', 83, 8.5, 32, 'text', a='r')
    row(B, [TEL, MAIL, WEB], 48, 10, 83, pt=7.2, wght=530)
    return A, B
