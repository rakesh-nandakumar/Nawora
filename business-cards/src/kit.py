"""Drawing kit for the Nawora business cards.

Everything is in millimetres, origin at the top left of the trimmed card, y down.
A Face collects vector shapes once; the same shapes are written as SVG (screen) and CMYK PDF (press).
Text is always converted to outlines, so the PDFs contain no fonts.
"""
import json, math, re, functools
from pathlib import Path
import uharfbuzz as hb
import pypdf
from reportlab.pdfgen import canvas
from reportlab.lib.colors import CMYKColor, CMYKColorSep
from reportlab.lib.units import mm

HERE = Path(__file__).parent
REPO = HERE.parent.parent
W, H, BLEED = 90, 55, 3
PT = 25.4 / 72
ME = json.loads((HERE.parent / 'contact.json').read_text())

# ------------------------------------------------------------------ colours: screen hex, press CMYK
INKS = {
    'ink': ('#081120', (88, 72, 40, 82)), 'text': ('#0A1424', (60, 40, 0, 96)), 'navy': ('#0B1431', (100, 88, 30, 62)),
    'paper': ('#FAF8F5', (0, 0, 0, 0)), 'white': ('#FFFFFF', (0, 0, 0, 0)), 'red': ('#E1251B', (3, 97, 100, 0)),
    'redDeep': ('#A81A14', (18, 100, 100, 18)), 'black': ('#0C0D0F', (60, 50, 50, 100)), 'K': ('#1A1A1A', (0, 0, 0, 100)),
    'green': ('#0C2A23', (88, 48, 70, 68)), 'oxblood': ('#3E0A14', (38, 100, 72, 66)), 'granite': ('#24272B', (68, 56, 50, 62)),
    'cobalt': ('#123C9C', (100, 84, 0, 4)), 'stone': ('#E4DED3', (8, 8, 14, 3)), 'cream': ('#F4EDDF', (2, 5, 13, 0)),
    'mist': ('#DCE3E8', (12, 6, 5, 0)), 'coral': ('#FF7A59', (0, 64, 62, 0)), 'slate': ('#5B6678', (62, 48, 32, 18)),
    'jet': ('#0A0A0A', (60, 50, 50, 100)), 'graphite': ('#66676A', (0, 0, 0, 72)), 'mred': ('#D81836', (6, 98, 72, 0)), 'mgrey': ('#C9CBCE', (18, 12, 12, 0)),
    'cyan': ('#00A5E3', (100, 0, 0, 0)), 'magenta': ('#E6007E', (0, 100, 0, 0)), 'yellow': ('#FFE600', (0, 0, 100, 0)),
}
FOILS = {'gold': ('#CDA655', (18, 32, 78, 4), 'FOIL GOLD'), 'copper': ('#CF8660', (14, 52, 64, 2), 'FOIL COPPER'),
         'silver': ('#C3C8CE', (22, 14, 13, 1), 'FOIL SILVER')}


class Ink:
    def __init__(s, hexv, cmyk, foil=None): s.hex, s.cmyk, s.foil = hexv, cmyk, foil


def C(c):
    if isinstance(c, Ink): return c
    if c in FOILS: h, k, f = FOILS[c]; return Ink(h, k, f)
    return Ink(*INKS[c])


def mix(a, b, t):
    """a → b, t from 0 to 1. A flat tint, so nothing on press depends on transparency."""
    a, b = C(a), C(b)
    p = [int(a.hex[i:i + 2], 16) * (1 - t) + int(b.hex[i:i + 2], 16) * t for i in (1, 3, 5)]
    return Ink('#%02X%02X%02X' % tuple(round(v) for v in p), tuple(round(x * (1 - t) + y * t, 1) for x, y in zip(a.cmyk, b.cmyk)))


# ------------------------------------------------------------------ type
FONT_FILES = {
    'archivo': REPO / 'scripts/brand/fonts/Archivo-Variable.ttf', 'mono': REPO / 'scripts/brand/fonts/IBMPlexMono-Medium.ttf',
    'serif': HERE / 'fonts/SourceSerif4-Variable.ttf', 'serifi': HERE / 'fonts/SourceSerif4-Italic-Variable.ttf',
}


@functools.lru_cache(None)
def _font(name, axes):
    f = hb.Font(hb.Face(hb.Blob.from_file_path(str(FONT_FILES[name]))))
    if axes: f.set_variations(dict(axes))
    return f


def _glyph(font, gid):
    segs = []
    fn = hb.DrawFuncs(); cur = [0, 0]
    def mv(x, y, _): segs.append(['M', x, y]); cur[:] = [x, y]
    def ln(x, y, _): segs.append(['L', x, y]); cur[:] = [x, y]
    def cu(a, b, c, d, x, y, _): segs.append(['C', a, b, c, d, x, y]); cur[:] = [x, y]
    def qu(a, b, x, y, _):
        x0, y0 = cur
        segs.append(['C', x0 + 2 / 3 * (a - x0), y0 + 2 / 3 * (b - y0), x + 2 / 3 * (a - x), y + 2 / 3 * (b - y), x, y]); cur[:] = [x, y]
    fn.set_move_to_func(mv); fn.set_line_to_func(ln); fn.set_cubic_to_func(cu); fn.set_quadratic_to_func(qu)
    fn.set_close_path_func(lambda _: segs.append(['Z']))
    font.draw_glyph(gid, fn, None)
    return segs


@functools.lru_cache(None)
def _shape(s, name, axes, features):
    f = _font(name, axes); b = hb.Buffer(); b.add_str(s); b.guess_segment_properties()
    hb.shape(f, b, dict(features))
    upm = f.face.upem
    return [([[g[0], *[v / upm for v in g[1:]]] for g in _glyph(f, i.codepoint)], p.x_advance / upm, p.x_offset / upm, p.y_offset / upm)
            for i, p in zip(b.glyph_infos, b.glyph_positions)]


def outline(s, size, font='archivo', wght=500, wdth=100, opsz=None, track=0, feat=None):
    """Outlines of s at the given size in mm, baseline at 0,0. Returns (segments, advance width)."""
    axes = {'archivo': (('wdth', wdth), ('wght', wght)), 'mono': ()}.get(font)
    if axes is None: axes = (('opsz', opsz or max(8, min(60, size / PT))), ('wght', wght))
    out, x = [], 0
    gl = _shape(s, font, axes, tuple(sorted((feat or {'kern': True}).items())))
    for segs, adv, dx, dy in gl:
        for g in segs: out.append([g[0], *[(x + (v + dx) * size) if i % 2 == 0 else -(v + dy) * size for i, v in enumerate(g[1:])]])
        x += (adv + track) * size
    return out, x - track * size


def bbox(segs):
    xs = [v for g in segs for v in g[1::2]]; ys = [v for g in segs for v in g[2::2]]
    return min(xs), min(ys), max(xs), max(ys)


def tf(segs, sx=1, dx=0, dy=0, rot=0, sy=None):
    sy = sx if sy is None else sy; c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot)); out = []
    for g in segs:
        o = [g[0]]
        for i in range(1, len(g), 2):
            x, y = g[i] * sx, g[i + 1] * sy; o += [x * c - y * s + dx, x * s + y * c + dy]
        out.append(o)
    return out


def poly(pts, close=False):
    s = [['M', *pts[0]]] + [['L', *p] for p in pts[1:]]
    return s + [['Z']] if close else s


def smooth(pts, close=False):
    """Catmull-Rom spline through points, as cubic curves."""
    n = len(pts); g = (lambda i: pts[i % n]) if close else (lambda i: pts[max(0, min(n - 1, i))])
    s = [['M', *pts[0]]]
    for i in range(n if close else n - 1):
        a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        s.append(['C', b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, *c])
    return s + [['Z']] if close else s


def circ(x, y, r, rev=False):
    k = .5522847498 * r
    s = [['M', x + r, y], ['C', x + r, y + k, x + k, y + r, x, y + r], ['C', x - k, y + r, x - r, y + k, x - r, y],
         ['C', x - r, y - k, x - k, y - r, x, y - r], ['C', x + k, y - r, x + r, y - k, x + r, y], ['Z']]
    return tf(s, 1, 0, 2 * y, 0, -1) if rev else s


def arc(x, y, r, a0, a1):
    """Open arc, degrees, clockwise on screen from 3 o'clock."""
    n = max(1, math.ceil(abs(a1 - a0) / 45)); d = math.radians((a1 - a0) / n); k = 4 / 3 * math.tan(d / 4) * r; s = []
    for i in range(n):
        t0 = math.radians(a0) + i * d; t1 = t0 + d
        p0 = (x + r * math.cos(t0), y + r * math.sin(t0)); p1 = (x + r * math.cos(t1), y + r * math.sin(t1))
        if not i: s.append(['M', *p0])
        s.append(['C', p0[0] - k * math.sin(t0), p0[1] + k * math.cos(t0), p1[0] + k * math.sin(t1), p1[1] - k * math.cos(t1), *p1])
    return s


def svgpath(d):
    """Absolute M L C Q H V A Z path data (the brand SVGs use nothing else)."""
    out, cur = [], (0, 0)
    for cmd, args in re.findall(r'([MLCQHVAZ])([^MLCQHVAZ]*)', d):
        n = [float(v) for v in re.findall(r'-?\d*\.?\d+', args)]
        if cmd == 'Z': out.append(['Z']); continue
        if cmd == 'H': out.append(['L', n[0], cur[1]]); cur = (n[0], cur[1]); continue
        if cmd == 'V': out.append(['L', cur[0], n[0]]); cur = (cur[0], n[0]); continue
        if cmd == 'A':  # small round corners only: radius, end point, sweep
            r, sw, end = n[0], n[4], (n[5], n[6]); dx, dy = end[0] - cur[0], end[1] - cur[1]; q = math.hypot(dx, dy)
            h = math.sqrt(max(0, r * r - q * q / 4)); g = (1 if sw != n[3] else -1); cx, cy = (cur[0] + end[0]) / 2 - g * h * dy / q, (cur[1] + end[1]) / 2 + g * h * dx / q
            a0, a1 = math.degrees(math.atan2(cur[1] - cy, cur[0] - cx)), math.degrees(math.atan2(end[1] - cy, end[0] - cx))
            if sw and a1 < a0: a1 += 360
            if not sw and a1 > a0: a1 -= 360
            out += arc(cx, cy, r, a0, a1)[1:]; cur = end; continue
        step = {'M': 2, 'L': 2, 'C': 6, 'Q': 4}[cmd]
        for i in range(0, len(n), step):
            a = n[i:i + step]
            if cmd == 'Q': a = [cur[0] + 2 / 3 * (a[0] - cur[0]), cur[1] + 2 / 3 * (a[1] - cur[1]), a[2] + 2 / 3 * (a[0] - a[2]), a[3] + 2 / 3 * (a[1] - a[3]), a[2], a[3]]
            out.append(['C' if cmd == 'Q' else cmd, *a]); cur = tuple(a[-2:])
    return out


@functools.lru_cache(None)
def brand(name):
    """Shapes of an official logo file with the part each plays: fg, sub, acc or ghost."""
    t = (REPO / f'public/brand/{name}-on-dark.svg').read_text()
    vb = [float(v) for v in re.search(r'viewBox="([^"]+)"', t)[1].split()]
    out, st, inh = [], [(1, 0, 0)], []
    for tag, attrs in re.findall(r'<(/?\w+)([^>]*)>', t):
        a = dict(re.findall(r'([\w-]+)="([^"]*)"', attrs))
        if tag == 'g':
            k, x, y = st[-1]
            m = re.search(r'translate\(([-\d.]+) ([-\d.]+)\)', a.get('transform', '')); s = re.search(r'scale\(([-\d.]+)\)', a.get('transform', ''))
            if m: x, y = x + k * float(m[1]), y + k * float(m[2])
            st.append((k * (float(s[1]) if s else 1), x, y)); inh.append(a.get('fill') or (inh[-1] if inh else None))
        elif tag == '/g': st.pop(); inh.pop()
        elif tag in ('circle', 'path'):
            o = float(a.get('fill-opacity', 1)); fl = (a.get('fill') or inh[-1]).upper(); role = 'acc' if fl in ('#E1251B', '#D81836') else 'sub' if fl == '#A9A9A9' else 'fg' if o == 1 else 'sub' if o > .5 else 'ghost'
            k, x, y = st[-1]
            segs = circ(float(a['cx']), float(a['cy']), float(a['r'])) if tag == 'circle' else svgpath(a['d'])
            out.append((role, tf(segs, k, x - vb[0], y - vb[1]), a.get('fill-rule') == 'evenodd'))
    return vb[2], vb[3], out


# the 7 × 7 halftone N itself: (column, row, radius in cells, is the red dot, is a ghost dot)
def n_dots():
    t = (REPO / 'public/brand/nawora-symbol-on-dark.svg').read_text(); out = []
    for m in re.finditer(r'cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)" fill="(#\w+)"( fill-op)?', t):
        x, y, r = (float(v) / 100 for v in m.group(1, 2, 3))
        out.append((round(x * 7 - .5), round(y * 7 - .5), r * 7, m[4] == '#E1251B', bool(m[5])))
    return out


N_DOTS = n_dots()


def in_n(x, y, sw=2 / 7):
    """Is a point of the unit square inside the letter N?"""
    return 0 <= x <= 1 and 0 <= y <= 1 and (x < sw or x > 1 - sw or y * (1 - sw) <= x <= y * (1 - sw) + sw)


# ------------------------------------------------------------------ a card face
class Face:
    def __init__(s, bg, rough=.75):
        s.bg, s.ops, s.rough = C(bg), [], rough
        s.path(poly([(-9, -9), (W + 9, -9), (W + 9, H + 9), (-9, H + 9)], True), s.bg)

    def add(s, segs, fill=None, stroke=None, w=0, layer='art', mult=False, clip=None, cap=1, eo=False):
        s.ops.append(dict(d=segs, fill=C(fill) if fill else None, stroke=C(stroke) if stroke else None, w=w, layer=layer, mult=mult, clip=clip, cap=cap, eo=eo))

    def path(s, segs, fill, **k): s.add(segs, fill=fill, **k)
    def line(s, segs, col, w, **k): s.add(segs, stroke=col, w=w, **k)
    def dot(s, x, y, r, col, **k): s.add(circ(x, y, r), fill=col, **k)
    def rect(s, x, y, w, h, col, **k): s.add(poly([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], True), fill=col, **k)

    def dots(s, pts, col, **k):
        """Many dots of one colour as a single shape."""
        d = [g for x, y, r in pts if -4 < x < W + 4 and -4 < y < H + 4 and r > .02 for g in circ(x, y, r)]
        if d: s.add(d, fill=col, **k)

    def text(s, t, x, y, pt, col='text', font='archivo', wght=500, wdth=100, track=0, a='l', rot=0, layer='art', opsz=None, feat=None):
        segs, w = outline(t, pt * PT, font, wght, wdth, opsz, track, feat)
        ox = {'l': 0, 'c': -w / 2, 'r': -w}[a]
        segs = tf(tf(segs, 1, ox, 0), 1, x, y, rot)
        s.path(segs, col, layer=layer); return w

    def fit(s, t, x, y, w, col, **k):
        """Set text so its ink is exactly w wide with its left edge at x, baseline y. Returns ink height."""
        segs, _ = outline(t, 1, **k); b = bbox(segs); q = w / (b[2] - b[0])
        s.path(tf(segs, q, x - b[0] * q, y), col); return -b[1] * q

    def brand(s, name, x, y, w, fg='paper', sub=None, acc='red', ghost=None, a='l', layer='art'):
        vw, vh, parts = brand(name); q = w / vw; x -= {'l': 0, 'c': w / 2, 'r': w}[a]
        cols = {'fg': fg, 'sub': sub or fg, 'acc': acc, 'ghost': ghost}
        for role, segs, eo in parts:
            if cols[role]: s.path(tf(segs, q, x, y), cols[role], layer=layer, eo=eo)
        return vh * q

    def symbol(s, x, y, size, fg='paper', acc='red', ghost=None): s.brand('nawora-symbol', x, y, size, fg, acc=acc, ghost=ghost)

    def emboss(s, x, y, r, layer='emboss', lift=.16):
        """Blind embossed dot: a finishing plate on press; on screen a highlight and a shadow stand in for it."""
        hi, lo = mix(s.bg, 'white', .95), mix(s.bg, 'ink', .16)
        s.dot(x + lift, y + lift, r, lo, layer='sim'); s.dot(x - lift, y - lift, r, hi, layer='sim'); s.dot(x, y, r - .03, mix(s.bg, 'ink', .012), layer='sim')
        s.dot(x, y, r, 'K', layer=layer)

    def finishes(s):
        f = sorted({(o['fill'] or o['stroke']).foil for o in s.ops if o['layer'] == 'art' and (o['fill'] or o['stroke']).foil})
        return f + [{'uv': 'SPOT UV', 'emboss': 'EMBOSS', 'die': 'DIE CUT'}[l] for l in ('uv', 'emboss', 'die') if any(o['layer'] == l for o in s.ops)]


# ------------------------------------------------------------------ writers
def n(v): return ('%.3f' % v).rstrip('0').rstrip('.') or '0'
def dstr(segs): return ''.join(g[0] + ' '.join(n(v) for v in g[1:]) for g in segs)


def svg(face, mode='flat', bleed=0):
    """mode: flat (as printed, finishes simulated) · albedo (ink only) · foil | uv | emboss (white on black masks)"""
    out, clips = [], 0
    for o in face.ops:
        L = o['layer']; col = o['fill'] or o['stroke']
        if mode in ('flat', 'albedo'):
            if L == 'die': continue
            if L not in ('art', 'sim', 'simuv') or (mode == 'albedo' and L != 'art'): continue
            hexv = col.hex
        elif mode == 'foil':
            if L != 'art': continue
            hexv = '#fff' if col.foil else '#000'
        else:
            if L != mode: continue
            hexv = '#fff'
        a = f'fill="{hexv}"' if o['fill'] else f'fill="none" stroke="{hexv}" stroke-width="{n(o["w"])}" stroke-linejoin="round" stroke-linecap="{("butt", "round")[o["cap"]]}"'
        if o['eo']: a += ' fill-rule="evenodd"'
        if o['mult'] and mode in ('flat', 'albedo'): a += ' style="mix-blend-mode:multiply"'
        if o['clip']: clips += 1; out.append(f'<clipPath id="c{clips}"><path d="{dstr(o["clip"])}"/></clipPath>'); a += f' clip-path="url(#c{clips})"'
        out.append(f'<path d="{dstr(o["d"])}" {a}/>')
    b = bleed; bgr = '' if mode in ('flat', 'albedo') else f'<rect x="-9" y="-9" width="{W + 18}" height="{H + 18}" fill="#000"/>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-b} {-b} {W + 2 * b} {H + 2 * b}" width="{W + 2 * b}mm" height="{H + 2 * b}mm">{bgr}{"".join(out)}</svg>'


def _col(c, spot=True):
    k = [v / 100 for v in c.cmyk]
    return CMYKColorSep(*k, spotName=c.foil, density=1) if c.foil and spot else CMYKColor(*k)


def draw(cv, face, mode='art', bleed=BLEED):
    """Draw a face; the current origin is the trim's top-left with y down and 1 unit = 1 mm. mode 'art' or a finish name."""
    cv.saveState()
    p = cv.beginPath(); p.rect(-bleed, -bleed, W + 2 * bleed, H + 2 * bleed); cv.clipPath(p, stroke=0, fill=0)
    want = {'SPOT UV': 'uv', 'EMBOSS': 'emboss', 'DIE CUT': 'die'}.get(mode)
    for o in face.ops:
        col = o['fill'] or o['stroke']
        if mode in ('art', 'proof'):
            if o['layer'] != 'art' and not (mode == 'proof' and o['layer'] in ('sim', 'simuv')): continue
            c = _col(col, mode == 'art')
        elif want:
            if o['layer'] != want: continue
            c = CMYKColor(0, 0, 0, 1)
        else:
            if o['layer'] != 'art': continue
            c = CMYKColor(0, 0, 0, 1 if col.foil == mode else 0)
        cv.saveState()
        if o['mult'] and mode in ('art', 'proof'): cv.setBlendMode('Multiply')
        if o['clip']: _p(cv, o['clip'], clip=True)
        if want == 'die': cv.setStrokeColor(c); cv.setLineWidth(.1); _p(cv, o['d'], 0, 1)
        elif o['fill']: cv.setFillColor(c); _p(cv, o['d'], 1, 0, eo=o['eo'])
        else: cv.setStrokeColor(c); cv.setLineWidth(o['w']); cv.setLineCap(o['cap']); cv.setLineJoin(1); _p(cv, o['d'], 0, 1)
        cv.restoreState()
    cv.restoreState()


def _p(cv, segs, fill=0, stroke=0, clip=False, eo=False):
    p = cv.beginPath()
    for g in segs:
        v = [round(x, 4) for x in g[1:]]
        {'M': p.moveTo, 'L': p.lineTo, 'C': p.curveTo, 'Z': p.close}[g[0]](*v)
    cv.clipPath(p, stroke=0, fill=0) if clip else cv.drawPath(p, fill=fill, stroke=stroke, fillMode=0 if eo else 1)


def marks(cv, x0, y0, x1, y1, off=BLEED + .6, ln=4):
    cv.saveState(); cv.setStrokeColor(CMYKColor(1, 1, 1, 1)); cv.setLineWidth(.09)
    for x in (x0, x1): cv.line(x, y0 - off, x, y0 - off - ln); cv.line(x, y1 + off, x, y1 + off + ln)
    for y in (y0, y1): cv.line(x0 - off, y, x0 - off - ln, y); cv.line(x1 + off, y, x1 + off + ln, y)
    cv.restoreState()


def label(cv, t, x, y, pt=4.6, a='l', col=None):
    segs, w = outline(t, pt * PT, 'archivo', 500, 100, None, .01)
    cv.setFillColor(col or CMYKColor(0, 0, 0, 1)); _p(cv, tf(segs, 1, x - {'l': 0, 'r': w, 'c': w / 2}[a], y), 1, 0)


def press_pdf(path, no, name, faces):
    """Page 1 side A, page 2 side B, then one 100% black plate per finish and side."""
    m = 11; pw, ph = W + 2 * m, H + 2 * m
    cv = canvas.Canvas(str(path), pagesize=(pw * mm, ph * mm), pageCompression=1)
    cv.setTitle(f'Nawora business card {no:02d} {name}'); cv.setAuthor('Nawora Innovations'); cv._preamble = '1 0 0 1 0 0 cm'
    pages = [(s, f, 'art') for s, f in zip('AB', faces)] + [(s, f, x) for s, f in zip('AB', faces) for x in f.finishes()]
    for side, f, mode in pages:
        cv.setTrimBox((m * mm, m * mm, (m + W) * mm, (m + H) * mm)); b = m - BLEED
        cv.setBleedBox((b * mm, b * mm, (pw - b) * mm, (ph - b) * mm))
        cv.translate(m * mm, (m + H) * mm); cv.scale(mm, -mm)
        draw(cv, f, mode); marks(cv, 0, 0, W, H)
        what = 'artwork' if mode == 'art' else f'{mode} plate (100% K = finish)'
        label(cv, f'Nawora {no:02d} {name}  |  Side {side}  |  {what}  |  trim 90 x 55 mm, bleed 3 mm', 1.5, -6)
        cv.showPage()
    cv.save(); drop_fonts(path)


def drop_fonts(path):
    """reportlab always lists Helvetica; nothing here uses it, and an unembedded font fails preflight."""
    w = pypdf.PdfWriter(clone_from=str(path))
    for p in w.pages: p['/Resources'].get_object().pop('/Font', None)
    w.compress_identical_objects(remove_orphans=True); w.write(str(path))
