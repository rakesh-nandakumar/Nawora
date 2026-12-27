"""Everything typed on top of the picture: captions, the visitor counter, the speech bubble and the end card.

overlay(t, anchors) returns a 1080 x 1920 RGBA layer for that moment of the film.
"""
import math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__)); BUILD = os.path.join(HERE, '.build')
W, H, SS = 1080, 1920, 2  # sprites are drawn at twice the size and scaled down
RED, INK, PAPER, GOLD = (225, 37, 27), (13, 13, 16), (250, 248, 245), (255, 182, 30)
STYLES = dict(paper=(PAPER, INK, (170, 162, 150)), ink=(INK, PAPER, (0, 0, 0)), red=(RED, (255, 255, 255), (128, 12, 14)), gold=(GOLD, INK, (168, 100, 0)))

def font(size, name='brand'): return ImageFont.truetype(os.path.join(BUILD, 'fonts', name + '.ttf'), size)

def shadowed(body, pad=60, blur=16, dy=18, strength=.42):
    """Adds room round a sprite and a soft shadow under it."""
    w, h = body.width + pad * 2 * SS, body.height + pad * 2 * SS
    out = Image.new('RGBA', (w, h)); a = Image.new('L', (w, h)); a.paste(body.getchannel('A'), (pad * SS, pad * SS + dy * SS))
    a = a.filter(ImageFilter.GaussianBlur(blur * SS)).point(lambda v: int(v * strength)); out.paste((0, 0, 0, 255), (0, 0), a)
    out.alpha_composite(body, (pad * SS, pad * SS)); return out

def down(im): return im.resize((im.width // SS, im.height // SS), Image.LANCZOS)

_cache = {}
def pill(text, style, size, maxw=940):
    key = ('pill', text, style, size)
    if key not in _cache:
        fill, ink, edge = STYLES[style]; f = font(size * SS)
        box = f.getbbox(text); tw = box[2] - box[0]
        if tw > (maxw - size * .9) * SS: size = int(size * (maxw - size * .9) * SS / tw); f = font(size * SS); box = f.getbbox(text); tw = box[2] - box[0]
        cap = f.getbbox('H'); ch = cap[3] - cap[1]; w, h = tw + int(size * .9) * SS, int(ch * 1.78); lip = int(size * .11) * SS; r = int(h * .26)
        body = Image.new('RGBA', (w, h + lip)); d = ImageDraw.Draw(body)
        d.rounded_rectangle((0, lip, w - 1, h + lip - 1), r, fill=edge + (255,)); d.rounded_rectangle((0, 0, w - 1, h - 1), r, fill=fill + (255,))
        d.text(((w - tw) / 2 - box[0], (h - ch) / 2 - cap[1]), text, font=f, fill=ink + (255,))
        _cache[key] = down(shadowed(body))
    return _cache[key]

def marble(d, gold=False):
    """A small flat marble person for the counter."""
    key = ('marble', d, gold)
    if key not in _cache:
        s = d * SS * 2; im = Image.new('RGBA', (s, s)); g = ImageDraw.Draw(im); base = GOLD if gold else RED
        y, x = np.mgrid[0:s, 0:s].astype(np.float32) / s * 2 - 1; r = np.hypot(x, y)
        light = np.clip(1.12 - .55 * np.hypot(x + .35, y + .45), .5, 1.15)
        rgb = np.clip(np.array(base, np.float32) * light[..., None] + (np.exp(-((x + .42) ** 2 + (y + .52) ** 2) * 30) * 200)[..., None], 0, 255)
        im = Image.fromarray(np.dstack([rgb, np.clip((1 - r) * s / 2, 0, 1) * 255]).astype(np.uint8), 'RGBA'); g = ImageDraw.Draw(im)
        for ex in (.33, .67):
            g.ellipse((s * (ex - .14), s * .30, s * (ex + .14), s * .58), fill=(255, 255, 255, 255)); g.ellipse((s * (ex - .06), s * .38, s * (ex + .08), s * .55), fill=(10, 10, 12, 255))
        g.arc((s * .32, s * .45, s * .68, s * .78), 25, 155, fill=(45, 8, 8, 255), width=max(2, s // 28))
        _cache[key] = im.resize((d, d), Image.LANCZOS)
    return _cache[key]

def counter(value, gold):
    key = ('counter', value, gold)
    if key not in _cache:
        f = font(66 * SS); w, h = 300 * SS, 112 * SS
        body = Image.new('RGBA', (w, h)); d = ImageDraw.Draw(body)
        fill = GOLD if gold else INK; d.rounded_rectangle((0, 0, w - 1, h - 1), h // 2, fill=fill + (236,))
        body.alpha_composite(marble(84 * SS, False), (18 * SS, 14 * SS))
        text = str(value); box = f.getbbox(text); cap = f.getbbox('0')
        d.text((195 * SS - (box[2] - box[0]) / 2 - box[0], (h - (cap[3] - cap[1])) / 2 - cap[1]), text, font=f, fill=(INK if gold else PAPER) + (255,))
        _cache[key] = down(shadowed(body, 40, 12, 10))
    return _cache[key]

def bubble(text):
    key = ('bubble', text)
    if key not in _cache:
        f = font(58 * SS); box = f.getbbox(text); tw = box[2] - box[0]; w, h, tail = tw + 90 * SS, 128 * SS, 46 * SS
        body = Image.new('RGBA', (w, h + tail)); d = ImageDraw.Draw(body)
        d.rounded_rectangle((0, 0, w - 1, h - 1), 56 * SS, fill=PAPER + (255,)); d.polygon([(w * .50, h - 4), (w * .64, h - 4), (w * .66, h + tail - 1)], fill=PAPER + (255,))
        cap = f.getbbox('H'); d.text((45 * SS - box[0], (h - (cap[3] - cap[1])) / 2 - cap[1]), text, font=f, fill=INK + (255,))
        _cache[key] = down(shadowed(body))
    return _cache[key]

def wordmark():
    """The logo's lettering (without the symbol, which the 3D marbles build themselves)."""
    key = 'wordmark'
    if key not in _cache: _cache[key] = Image.open(os.path.join(BUILD, 'wordmark.png')).convert('RGBA')
    return _cache[key]

# start, end, centre y, text, style, size, tilt
CAPTIONS = [
    (0.00, 5.30, 372, '100 PEOPLE CLICKED', 'paper', 88, -1.6),
    (3.70, 5.30, 500, 'ONLY 1 CAME OUT', 'red', 88, 1.6),
    (5.45, 6.90, 372, 'BASED ON A', 'ink', 82, -1.8),
    (5.75, 6.90, 494, 'TRUE CHECKOUT', 'red', 92, 1.4),
    (7.00, 11.10, 372, 'STILL LOADING…', 'ink', 92, -1.4),
    (9.40, 11.10, 494, 'THEY’RE STILL WAITING', 'paper', 60, 1.2),
    (11.35, 14.30, 372, 'LOST IN THE MENU', 'ink', 90, -1.6),
    (14.45, 17.38, 372, '0 REVIEWS', 'red', 116, 1.5),
    (17.55, 19.55, 372, 'AND THE REST?', 'ink', 90, -1.4),
    (19.70, 21.32, 372, 'MET THE POP-UP', 'red', 92, 1.6),
    (21.55, 23.00, 372, '1 SALE', 'gold', 120, -2.0),
    (24.45, 26.90, 372, '1 SURVIVOR', 'gold', 116, -1.8),
    (25.60, 26.90, 500, '(IT WAS YOUR AMMA)', 'paper', 68, 1.4),
    (27.15, 28.80, 372, 'YOU DON’T NEED', 'ink', 82, -1.5),
    (27.55, 28.80, 494, 'MORE CLICKS', 'red', 102, 1.5),
    (28.90, 30.85, 372, 'YOU NEED A WEBSITE', 'ink', 78, -1.4),
    (29.75, 30.85, 494, 'PEOPLE SURVIVE', 'gold', 94, 1.6),
    (31.20, 32.92, 372, 'NAWORA TURNS', 'paper', 92, -1.6),
    (32.00, 32.92, 500, 'THE LIGHTS ON', 'red', 96, 1.6),
    (33.02, 34.02, 392, 'FAST', 'ink', 176, -2.2),
    (34.12, 35.16, 392, 'CLEAR', 'ink', 176, 2.0),
    (35.28, 36.36, 392, 'TRUSTED', 'ink', 164, -1.8),
    (36.48, 37.90, 392, 'NO POP-UPS', 'ink', 132, 1.8),
    (38.00, 41.82, 372, 'SAME CLICKS', 'ink', 100, -1.6),
    (39.15, 41.82, 505, 'EVERYONE GETS THROUGH', 'red', 76, 1.4),
    (43.75, 46.10, 258, 'SO, WHO’S STUCK', 'paper', 80, -1.4),
    (44.35, 46.10, 376, 'IN YOURS?', 'red', 104, 1.6),
]
# the visitor count steps down as they are lost, and climbs back once the lights are on
COUNT = [(0, 100), (7.7, 97), (8.1, 91), (8.6, 88), (9.4, 82), (10.1, 74), (10.6, 64), (11.6, 63), (13.0, 55), (13.4, 44), (13.8, 37), (14.3, 31), (15.6, 27), (16.1, 21), (16.7, 16), (17.4, 12), (18.4, 9), (19.66, 6), (19.82, 4), (20.0, 2), (20.3, 1)]

def spring(x, over=2.2):
    x = min(max(x, 0.), 1.); return 0. if x <= 0 else 1 + (over + 1) * (x - 1) ** 3 + over * (x - 1) ** 2

def put(layer, sprite, cx, cy, scale=1., angle=0., alpha=1.):
    if alpha <= .004 or scale <= .02: return
    im = sprite
    if abs(scale - 1) > .002: im = im.resize((max(1, int(im.width * scale)), max(1, int(im.height * scale))), Image.BICUBIC)
    if abs(angle) > .05: im = im.rotate(angle, Image.BICUBIC, expand=True)
    if alpha < .996: im = im.copy(); im.putalpha(im.getchannel('A').point(lambda v: int(v * alpha)))
    x, y = int(round(cx - im.width / 2)), int(round(cy - im.height / 2))
    full = Image.new('RGBA', layer.size); full.paste(im, (x, y)); layer.alpha_composite(full)

def state(t, t0, t1, dur=.34):
    """Scale and opacity of something that pops in at t0 and leaves at t1."""
    k = spring((t - t0) / dur); a = min(1., (t - t0) / .09)
    if t > t1 - .12: u = (t - (t1 - .12)) / .12; a *= 1 - u; k *= 1 - .08 * u
    return .55 + .45 * k, max(0., a)

def count_at(t):
    if t >= 37.9:  # the day side: everyone arrives
        u = min(1., max(0., (t - 38.1) / 3.0)); return int(round(1 + 99 * u ** 1.15)), u >= 1, 38.1 + 3.0 if u >= 1 else t
    v, since = 100, 0.
    for at, val in COUNT:
        if t >= at: v, since = val, at
    return v, False, since

def overlay(t, anchors=None):
    layer = Image.new('RGBA', (W, H))
    for t0, t1, y, text, style, size, tilt in CAPTIONS:
        if not t0 <= t < t1: continue
        s, a = state(t, t0 - (.2 if t0 == 0 else 0), t1)  # the very first frame must already read
        wob = .35 * math.sin((t - t0) * 2.6)
        put(layer, pill(text, style, size), W / 2, y, s, -(tilt + wob), a)
    for t0, t1 in ((0., 26.9), (37.95, 41.85)):
        if t0 <= t < t1:
            v, full, since = count_at(t); bump = 1 + .14 * max(0., 1 - (t - since) / .22) if since > t0 else 1.
            s, a = state(t, t0 - (.2 if t0 == 0 else 0), t1)
            put(layer, counter(v, t0 > 30 and full), W / 2, 222, s * bump, 0, a)
    if anchors and 'amma' in anchors and 23.05 <= t < 24.38:
        s, a = state(t, 23.05, 24.38, .3); x, y = anchors['amma']; b = bubble('Hello, darling!')
        put(layer, b, min(max(x - 40, b.width / 2 - 30), W - b.width / 2 + 40), y - 170, s, 3, a)
    if t >= 42.45:
        s, a = state(t, 42.45, 99, .5); wm = wordmark(); put(layer, wm, W / 2, 1270 + 30 * (1 - min(1, (t - 42.45) / .5)) ** 2, .9 + .1 * s, 0, a)
    if t >= 43.0:
        s, a = state(t, 43.0, 99); put(layer, pill('nawora.lk', 'red', 74), W / 2, 1500, s, 0, a)
    return layer
