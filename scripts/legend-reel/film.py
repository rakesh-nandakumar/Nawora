"""Puts the film together: clips, grade, words on screen, subtitles, the search and the logo.

  python3 film.py                      the finished reel (.build/legend-of-senkadagala.mp4)
  python3 film.py --still 30.5 out.png one frame
  python3 film.py --from 20 --to 36    part of the film, without sound
  python3 film.py --clean              without subtitles and big words, for other languages
"""
import math, os, re, subprocess, sys
from functools import lru_cache
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import search
from cut import at, build, END, FPS, H, LINES, SHOTS, W, WORDS
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.join(here, '..', '..')
arg = lambda f, d=None: sys.argv[sys.argv.index(f) + 1] if f in sys.argv else d
CLEAN = '--clean' in sys.argv
GOLD, PAPER, RED, INK = (246, 203, 96), (250, 248, 245), (225, 37, 27), (8, 17, 32)
ARCHIVO = os.path.join(root, 'scripts', 'brand', 'fonts', 'Archivo-Variable.ttf'); SERIF = os.path.join(here, 'fonts', 'Marcellus-Regular.ttf')
@lru_cache(None)
def font(kind, size, wght=700, wdth=100):
    f = ImageFont.truetype(SERIF if kind == 'serif' else ARCHIVO, size)
    if kind != 'serif':
        axes = [a['name'] for a in f.get_variation_axes()]
        f.set_variation_by_axes([wght if b'eight' in a else wdth for a in axes])
    return f
ease = lambda x: 1 - (1 - min(1, max(0, x))) ** 3
io = lambda x: (lambda u: u * u * (3 - 2 * u))(min(1, max(0, x)))

# ---------------------------------------------------------------- clips
SKIP = 3   # the first frames settle from the still into motion
def ff_frames(path, vf, w, h):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-vf', vf, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, h, w, 3)
def tone(name, v):
    """The motion model adds contrast, and its light dips in the first frames: bring every frame back to the opening picture."""
    st = np.asarray(Image.open(f'{build}/stills/{name}.png').convert('RGB').resize((144, 256), Image.BOX), np.float32)
    small = v[:, ::4, ::4].astype(np.float32); late = small[8:]
    m0, s0, m1, s1 = st.mean((0, 1)), st.std((0, 1)), late.mean((0, 1, 2)), late.std((1, 2)).mean(0)
    k = np.clip(s0 / s1, .75, 1.2); k, o = k * .8 + .2, (m0 - m1 * k) * .8
    out = np.empty_like(v)
    for i, f in enumerate(v):
        w = np.clip((9 - i) / 3, .6, 1); g = 1 + w * (np.clip(s1 / small[i].std((0, 1)), .7, 1.4) - 1); b = w * m1 + (1 - w) * small[i].mean((0, 1)) - small[i].mean((0, 1)) * g
        lut = np.clip((np.arange(256)[:, None] * g + b) * k + o, 0, 255).astype(np.uint8)
        for c in range(3): out[i, ..., c] = lut[f[..., c], c]
    return out
@lru_cache(3)
def clip(name):
    """Frames at 48 a second (in-between frames are estimated from motion), enlarged once and kept on disk."""
    src = f'{build}/clips/{name}.mp4'
    if not os.path.exists(src):   # not animated yet: the still, with only the camera moving
        return np.asarray(fit(Image.open(f'{build}/stills/{name}.png')))[None].repeat(2, 0)
    big = f'{build}/big/{name}.mp4'; os.makedirs(f'{build}/big', exist_ok=True)
    if not os.path.exists(big) or os.path.getmtime(big) < os.path.getmtime(src):
        w, h = map(int, subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height', '-of', 'csv=p=0:s=x', src], capture_output=True, text=True, check=True).stdout.strip().split('x'))
        v = tone(name, ff_frames(src, 'null', w, h))
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{w}x{h}', '-r', '24', '-i', '-', '-vf', f'minterpolate=fps=48:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1,scale={W}:-2:flags=lanczos,crop={W}:{H},unsharp=5:5:0.55:3:3:0.2',
                        '-c:v', 'libx264', '-crf', '10', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', big], input=v.tobytes(), check=True)
    return ff_frames(big, 'null', W, H)
def fit(im): k = W / im.width; return im.convert('RGB').resize((W, round(im.height * k)), Image.LANCZOS).crop((0, 0, W, H))
@lru_cache(2)
def photo(name): return Image.open(f'{here}/photos/{name}').convert('RGB')
@lru_cache(4)
def credit(text): return crop(with_shadow(layer(lambda dr, im: dr.text((W / 2, 1572), text, font=font('sans', 27, 560), fill=PAPER + (255,), anchor='ms')), 8, .8, 1))
def shot_frame(s, t):
    if 'photo' in s:
        im = photo(s['photo']); u = (t - s['t']) / (s['end'] - s['t']); u = .7 * u + .3 * io(u); k = im.height / H; x = s['pan'][0] + (s['pan'][1] - s['pan'][0]) * u
        return np.asarray(im.transform((W, H), Image.AFFINE, (k, 0, x, 0, k, 0), Image.BICUBIC).filter(ImageFilter.UnsharpMask(2, 60, 2)))
    fr = clip(s['clip'])
    if len(fr) == 2: u = (t - s['t']) / (s['end'] - s['t']); return zoom(fr[0], 1.02 + .10 * u)
    fr = fr[2 * SKIP:]
    if s.get('back'): fr = fr[::-1]
    a = s.get('from', 0) * 48; need = (s['end'] - s['t']) * 48
    sp = min(s.get('speed', 1), (len(fr) - 1 - a) / need)
    img = fr[min(len(fr) - 1, int(round(a + (t - s['t']) * 48 * sp)))]
    z0, z1 = s.get('zoom', (1.0, 1.025)); z = z0 + (z1 - z0) * (t - s['t']) / (s['end'] - s['t'])
    return zoom(img, z)
def zoom(img, z, dx=0.0, dy=0.0):
    if z <= 1.0005 and not dx and not dy: return img
    w, h = W / z, H / z; x, y = (W - w) / 2 + dx, (H - h) / 2 + dy
    x, y = min(max(0, x), W - w), min(max(0, y), H - h)
    return np.asarray(Image.fromarray(img).resize((W, H), Image.BICUBIC, box=(x, y, x + w, y + h)))

# ---------------------------------------------------------------- grade
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); R2 = ((xx / W - .5) ** 2 * 1.1 + (yy / H - .5) ** 2 * 1.25)
VIG = np.clip(1.08 - R2 * 1.15, 0, 1)[..., None]
FOOT = np.clip((yy / H - .56) / .24, 0, 1)[..., None] * np.clip((1.02 - yy / H) / .1, 0, 1)[..., None]   # a soft shade under the subtitles
rng = np.random.default_rng(1); GRAIN = [rng.normal(0, 1, (H // 2, W // 2)).astype(np.float32) for _ in range(6)]
GRAIN = [np.asarray(Image.fromarray(g).resize((W, H), Image.BILINEAR))[..., None] for g in GRAIN]
def curve(x, c): return x + c * (x - .5) * 4 * x * (1 - x)
LUM = np.array([.2126, .7152, .0722], np.float32)
def grade(img, look, f, shade=.38):
    x = img.astype(np.float32) / 255; y = (x @ LUM)[..., None]
    if look == 'now': x = curve(x, .10) * np.array([1.02, 1.0, .985], np.float32); v, g = .5, .010
    elif look == 'grey': x = curve(y + (x - y) * .42, .12) * np.array([.95, .985, 1.03], np.float32) * .92; v, g = .9, .014
    elif look == 'night': x = curve(y + (x - y) * .72, .24) * np.array([.70, .84, .95], np.float32); v, g = 1.1, .020
    elif look == 'memory': x = curve(y + (x - y) * .35, .15) * np.array([1.16, 1.0, .74], np.float32) + .04; v, g = 1.7, .026
    else:
        x = curve(x, .05) + .008; x = x + (1 - y) ** 2 * np.array([-.012, .004, .012], np.float32) + y ** 2 * np.array([.020, .006, -.022], np.float32); v, g = .6, .015
    x = x * (1 - v * (1 - VIG)) * (1 - shade * FOOT * (0 if CLEAN else 1)) + GRAIN[f % 6] * g
    return x

# ---------------------------------------------------------------- words
def layer(draw_fn, size=(W, H)):
    im = Image.new('RGBA', size, (0, 0, 0, 0)); draw_fn(ImageDraw.Draw(im), im); return im
def with_shadow(im, blur=14, strength=.75, dy=3):
    a = im.getchannel('A'); sh = Image.new('RGBA', im.size, (0, 0, 0, 0)); m = Image.new('L', im.size, 0); m.paste(a, (0, dy))
    m2 = m.filter(ImageFilter.GaussianBlur(blur)).point(lambda v: min(255, int(v * 1.5 * strength))); m1 = m.filter(ImageFilter.GaussianBlur(3)).point(lambda v: int(v * .6))
    sh.putalpha(Image.fromarray(np.maximum(np.asarray(m1), np.asarray(m2)))); return Image.alpha_composite(sh, im)
def crop(im):
    b = im.getbbox(); return np.asarray(im.crop(b)).astype(np.float32) / 255, b[:2]
@lru_cache(None)
def subtitle(text, accent=GOLD, plate=False):
    f = font('sans', 55, 660); parts = []; on = False
    for w in text.split():
        st = w.startswith('*'); on = on or st; parts.append((w.replace('*', ''), on))
        if '*' in w[1:]: on = False
    sp = f.getlength(' '); total = sum(f.getlength(w) + sp for w, _ in parts); lim = 840
    n = max(1, math.ceil(total / lim))
    words_ = [(w, h, f.getlength(w)) for w, h in parts]; width = lambda r: sum(l for *_, l in r) + sp * (len(r) - 1)
    def wrap(limit):
        rows = [[]]
        for w in words_:
            if rows[-1] and width(rows[-1] + [w]) > limit: rows.append([])
            rows[-1].append(w)
        return rows
    if len(wrap(lim)) > n: n += 1
    rows = wrap(next(q for q in range(int(max(l for *_, l in words_)), lim + 60, 10) if len(wrap(q)) <= n))   # the most even lines that fit
    def d(dr, im):
        y = (1540 if plate else 1420) - (len(rows) - 1) * 35
        if plate:
            half = max(sum(l for *_, l in r) + sp * (len(r) - 1) for r in rows) / 2 + 40
            dr.rounded_rectangle((W / 2 - half, y - 76, W / 2 + half, y + (len(rows) - 1) * 70 + 42), 34, fill=INK + (235,))
        for r in rows:
            x = (W - sum(l for *_, l in r) - sp * (len(r) - 1)) / 2
            for w, h, l in r: dr.text((x, y), w, font=f, fill=(accent if h else PAPER) + (255,), anchor='ls'); x += l + sp
            y += 70
    return crop(with_shadow(layer(d)))
def spaced(dr, y, text, f, track, fill):
    w = sum(f.getlength(c) + track for c in text) - track; x = (W - w) / 2
    for c in text: dr.text((x, y), c, font=f, fill=fill, anchor='ls'); x += f.getlength(c) + track
    return w
@lru_cache(None)
def words(text, style):
    def d(dr, im):
        if style == 'title':
            size = 118; f = font('serif', size)
            while max(f.getlength(l) for l in text) + 8 * 12 > 930: size -= 2; f = font('serif', size)
            y = 700
            for l in text: spaced(dr, y, l, f, 6, PAPER + (255,)); y += int(size * 1.12)
            dr.rectangle((W / 2 - 60, y - 68, W / 2 + 60, y - 65), fill=GOLD + (255,))
            spaced(dr, y + 2, 'A SRI LANKAN FOLK LEGEND' if 'LEGEND' in text[0] else 'THE CITY WE KNOW AS KANDY', font('sans', 34, 700), 5, (255, 226, 150, 255))
        elif style == 'serif':
            f = font('serif', 78); y = 470
            for l in text: dr.text((W / 2, y), l, font=f, fill=PAPER + (255,), anchor='ms'); y += 92
        elif style == 'hit':
            size = 150 if len(text) == 1 else 112; f = font('sans', size, 880, 88)
            while max(f.getlength(l) for l in text) > 960: size -= 2; f = font('sans', size, 880, 88)
            y = 560
            for i, l in enumerate(text): dr.text((W / 2, y), l, font=f, fill=(GOLD if i == len(text) - 1 and len(text) > 1 else PAPER) + (255,), anchor='ms'); y += int(size * 1.0)
        else:
            f = font('sans', 104, 820, 96); y = 440
            for i, l in enumerate(text): dr.text((W / 2, y), l, font=f, fill=PAPER + (255,), anchor='ms'); y += 112
    return crop(with_shadow(layer(d), 26, .8, 4))
def put(x, spr, a=1.0, dy=0.0, scale=1.0):
    im, (px, py) = spr
    if a <= .003: return
    if scale != 1.0:
        h, w = im.shape[:2]; nw, nh = max(1, round(w * scale)), max(1, round(h * scale))
        im = np.asarray(Image.fromarray((im * 255).astype(np.uint8)).resize((nw, nh), Image.BICUBIC)).astype(np.float32) / 255; px, py = px - (nw - w) // 2, py - (nh - h) // 2
    py = int(round(py + dy)); x0, y0 = max(0, px), max(0, py); x1, y1 = min(W, px + im.shape[1]), min(H, py + im.shape[0])
    if x1 <= x0 or y1 <= y0: return
    s = im[y0 - py:y1 - py, x0 - px:x1 - px]; al = s[..., 3:] * a; x[y0:y1, x0:x1] = x[y0:y1, x0:x1] * (1 - al) + s[..., :3] * al

# ---------------------------------------------------------------- the search
SS = (900, 2034)
def ui(t):
    """The phone's screen: a plain search page (no real search engine or business is shown)."""
    im = Image.new('RGB', SS, (255, 255, 255)); d = ImageDraw.Draw(im); w = SS[0]; ink, sub, line = (24, 28, 36), (104, 112, 124), (226, 230, 236)
    n = min(len(search.QUERY), max(0, int((t - search.TYPE0) / search.TYPE_DT) + 1)) if t >= search.TYPE0 else 0; go = ease((t - search.GO) / .35)
    d.text((92, 34), '9:41', font=font('sans', 38, 650), fill=ink)
    d.rounded_rectangle((w - 160, 40, w - 98, 70), 9, outline=ink, width=3); d.rounded_rectangle((w - 154, 46, w - 114, 64), 5, fill=ink); d.rounded_rectangle((250, -40, 650, 84), 36, fill=(6, 6, 8))
    top = int(640 - 480 * io((t - search.GO) / .3))
    if go < 1 and top > 260: d.text((w / 2, top - 90), 'What are you looking for?', font=font('sans', 50, 700), fill=tuple(int(24 + (255 - 24) * go) for _ in range(3)), anchor='ms')
    d.rounded_rectangle((44, top, w - 44, top + 124), 62, fill=(255, 255, 255), outline=(188, 196, 208), width=4)
    d.ellipse((86, top + 38, 122, top + 74), outline=sub, width=6); d.line((118, top + 70, 134, top + 88), fill=sub, width=7)
    f = font('sans', 45, 520); q = search.QUERY[:n]; d.text((162, top + 63), q or 'Search', font=f, fill=ink if q else (160, 168, 180), anchor='lm')
    if t < search.GO and int(t * 3) % 2 == 0: cx = 164 + f.getlength(q); d.line((cx, top + 36, cx, top + 90), fill=RED, width=4)
    if t < search.GO:   # keyboard
        d.rectangle((0, 1410, w, SS[1]), fill=(214, 218, 225)); kf = font('sans', 44, 480)
        for r, row in enumerate(('qwertyuiop', 'asdfghjkl', 'zxcvbnm')):
            kw = 84; x0 = (w - kw * len(row)) / 2
            for i, c in enumerate(row):
                hot = q and q[-1] == c and (t - search.TYPE0) % search.TYPE_DT < search.TYPE_DT * .8
                d.rounded_rectangle((x0 + i * kw + 5, 1440 + r * 130, x0 + (i + 1) * kw - 5, 1550 + r * 130), 12, fill=(178, 186, 198) if hot else (255, 255, 255)); d.text((x0 + (i + .5) * kw, 1495 + r * 130), c, font=kf, fill=ink, anchor='mm')
        d.rounded_rectangle((210, 1832, w - 210, 1942), 12, fill=(255, 255, 255))
        return im
    # map
    y0 = 326 + int(60 * (1 - go)); m = Image.new('RGB', (w - 88, 720), (233, 238, 233)); e = ImageDraw.Draw(m)
    e.polygon([(0, 470), (190, 430), (300, 560), (240, 720), (0, 720)], fill=(188, 217, 236)); e.polygon([(560, 0), (812, 0), (812, 230), (640, 190)], fill=(205, 226, 198))
    for a, b, k in (((-20, 210), (840, 330), 30), ((250, -20), (430, 760), 26), ((620, -20), (520, 760), 20), ((-20, 60), (840, 90), 14), ((-20, 610), (840, 560), 18), ((100, -20), (60, 760), 12), ((740, 180), (700, 760), 12)): e.line((*a, *b), fill=(255, 255, 255), width=k)
    pin = min(1, max(0, (t - search.PIN) / .28)); px, py = 556, 306
    if pin > 0:
        for k in range(2):
            u = ((t - search.PIN - .22) / 1.0 - k * .5) % 1.0 if t > search.PIN + .22 else 0
            if u > 0: rr = 30 + 120 * u; c = tuple(int(b + (r - b) * .55 * (1 - u)) for r, b in zip(RED, (233, 238, 233))); e.ellipse((px - rr, py - rr * .6, px + rr, py + rr * .6), outline=c, width=7)
        b = 1 - (1 - pin) ** 2; b = b + .12 * math.sin(math.pi * pin) ; q0 = py - 300 * (1 - b)
        e.polygon([(px, q0), (px - 45, q0 - 78), (px + 45, q0 - 78)], fill=RED); e.ellipse((px - 56, q0 - 152, px + 56, q0 - 40), fill=RED); e.ellipse((px - 21, q0 - 117, px + 21, q0 - 75), fill=(255, 255, 255))
    mask = Image.new('L', m.size, 0); ImageDraw.Draw(mask).rounded_rectangle((0, 0, m.width - 1, m.height - 1), 40, fill=int(255 * go)); im.paste(m, (44, y0), mask)
    # results: the shop is the first one
    k = ease((t - search.PIN - .1) / .4)
    if k > 0:
        cy = 1090 + int(90 * (1 - k)); card = Image.new('RGB', im.size, (255, 255, 255)); card.paste(im); c = ImageDraw.Draw(card)
        c.rounded_rectangle((44, cy, w - 44, cy + 330), 36, fill=(255, 255, 255), outline=RED, width=6); th = thumb(); card.paste(th[0], (74, cy + 35), th[1])
        c.text((366, cy + 86), 'Handmade Baskets', font=font('sans', 46, 760), fill=ink, anchor='ls'); c.text((366, cy + 146), 'Craft shop, Kandy', font=font('sans', 38, 480), fill=sub, anchor='ls')
        c.text((366, cy + 202), 'Open now', font=font('sans', 38, 640), fill=(28, 128, 72), anchor='ls'); c.text((366 + font('sans', 38, 640).getlength('Open now '), cy + 202), ' 5 min walk', font=font('sans', 38, 480), fill=sub, anchor='ls')
        c.rounded_rectangle((366, cy + 230, 640, cy + 300), 35, fill=RED); c.text((503, cy + 266), 'Directions', font=font('sans', 36, 700), fill=(255, 255, 255), anchor='mm')
        for j in range(2):
            yy0 = cy + 370 + j * 230; c.rounded_rectangle((74, yy0, 244, yy0 + 170), 24, fill=line); c.rounded_rectangle((280, yy0 + 22, 700, yy0 + 56), 12, fill=line); c.rounded_rectangle((280, yy0 + 84, 560, yy0 + 112), 12, fill=(238, 241, 245))
        im = Image.blend(im, card, k)
    return im
@lru_cache(None)
def thumb():
    i = Image.open(f'{build}/stills/craft.png').convert('RGB'); a = i.width; i = i.crop((0, (i.height - a) // 2, a, (i.height + a) // 2)).resize((260, 260), Image.LANCZOS); m = Image.new('L', (260, 260), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, 259, 259), 26, fill=255); return i, m
def coeffs(dst, src):
    A = []
    for (x, y), (u, v) in zip(dst, src): A += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]
    return np.linalg.solve(np.array(A, float), np.array(src, float).reshape(8))
@lru_cache(None)
def phone():
    i = Image.open(f'{build}/stills/phone.png').convert('RGB'); s = W / i.width
    return i.resize((W, round(i.height * s)), Image.LANCZOS).crop((0, 0, W, H)), search.CORNERS and [(x * s, y * s) for x, y in search.CORNERS]
def search_frame(s, t):
    u = t - s['t']; bg, q = phone(); d = s['end'] - s['t']; k = 3   # draw the screen at 3x, then shrink, so its text stays sharp
    z0, z1 = search.ZOOM; e = io(u / d); z = z0 + (z1 - z0) * e; w, h = W / z, H / z; cx, cy = search.CENTRE; cx, cy = cx * W, cy * H
    x0, y0 = min(max(0, cx - w / 2), W - w), min(max(0, cy - h / 2), H - h)
    out = bg.resize((W, H), Image.BICUBIC, box=(x0, y0, x0 + w, y0 + h)); dst = [((x - x0) * z * 2, (y - y0) * z * 2) for x, y in q]
    scr = ui(u); c = coeffs(dst, [(0, 0), (SS[0], 0), SS, (0, SS[1])]); m = Image.new('L', SS, 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, SS[0] - 1, SS[1] - 1), search.RADIUS, fill=255)
    a = scr.transform((W * 2, H * 2), Image.PERSPECTIVE, c, Image.BICUBIC).resize((W, H), Image.LANCZOS); am = m.transform((W * 2, H * 2), Image.PERSPECTIVE, c, Image.BICUBIC).resize((W, H), Image.LANCZOS)
    out.paste(a, (0, 0), am); return np.asarray(out)

# ---------------------------------------------------------------- the logo
@lru_cache(None)
def mark():
    svg = open(os.path.join(root, 'public', 'brand', 'nawora-symbol-on-dark.svg')).read(); out = []
    for m in re.finditer(r'<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)" fill="(#\w+)"(?: fill-opacity="([\d.]+)")?', svg): out.append((float(m[1]), float(m[2]), float(m[3]), tuple(int(m[4][i:i + 2], 16) for i in (1, 3, 5)), float(m[5] or 1)))
    return out
@lru_cache(None)
def wordmark():
    f = font('sans', 190, 900, 104); return crop(layer(lambda d, im: d.text((W / 2, 1130), 'Nawora', font=f, fill=PAPER + (255,), anchor='ms')))
@lru_cache(None)
def tag(i):
    def d(dr, im):
        if i < 2: spaced_at(dr, 1262, ('Be seen.', 'Be discovered.'), i)
        else:
            f = font('sans', 50, 700); w = f.getlength('nawora.lk') + 92; dr.rounded_rectangle((W / 2 - w / 2, 1352, W / 2 + w / 2, 1452), 50, fill=RED + (255,)); dr.text((W / 2, 1401), 'nawora.lk', font=f, fill=(255, 255, 255, 255), anchor='mm')
    return crop(layer(d))
def spaced_at(dr, y, two, i):
    f = font('sans', 60, 560); a, g = f.getlength(two[0]), f.getlength('  '); x = (W - a - g - f.getlength(two[1])) / 2
    dr.text((x if i == 0 else x + a + g, y), two[i], font=f, fill=PAPER + (255,), anchor='ls')
def logo_frame(s, t):
    u = t - s['t']; S = 2; bg = Image.new('RGB', (W * S, H * S), INK); d = ImageDraw.Draw(bg); box = 420; ox, oy = (W - box) / 2, 480; r0 = np.random.default_rng(9)
    for x, y, r, c, a in mark():
        red = c == RED; ang, dist = r0.uniform(0, 6.283), r0.uniform(260, 900); k = ease((u - .03 - (x + y) / 200 * .32) / .55)
        X, Y, rr = ox + x * box / 100, oy + y * box / 100, r * box / 100
        if red:
            k = min(1, max(0, (u - .62) / .33)); 
            if k <= 0: continue
            Y -= 560 * (1 - k * k); rr *= 1 + .28 * math.sin(math.pi * min(1, max(0, (u - .95) / .3)))
            if .95 < u < 1.75: v = (u - .95) / .8; q = rr + 150 * ease(v); col = tuple(int(i + (c1 - i) * .7 * (1 - v)) for i, c1 in zip(INK, RED)); d.ellipse([(X - q) * S, (Y - q) * S, (X + q) * S, (Y + q) * S], outline=col, width=int(8 * S * (1 - v)) + 1)
        else: X += math.cos(ang) * dist * (1 - k); Y += math.sin(ang) * dist * (1 - k); a *= k
        col = tuple(int(i + (c1 - i) * a) for i, c1 in zip(INK, c)); d.ellipse([(X - rr) * S, (Y - rr) * S, (X + rr) * S, (Y + rr) * S], fill=col)
    x = np.asarray(bg.resize((W, H), Image.LANCZOS)).astype(np.float32) / 255
    k = ease((u - .22) / .5); put(x, wordmark(), k, 40 * (1 - k))
    t0 = at('8d', 0) - s['t']
    for i, o in enumerate((0, .55, 1.15)): k = ease((u - t0 - o) / .45); put(x, tag(i), k, 26 * (1 - k))
    return x

# ---------------------------------------------------------------- one frame
T_HIT, T_REV = at('4d', -.1), at('4e', -.05); DISSOLVE = {'kandy': .5, 'search': .0, 'overlook': .35, 'title': .25, 'aerial': .4}
def picture(i, t, f):
    s = SHOTS[i]; c = s['clip']
    if c == 'black': return np.zeros((H, W, 3), np.float32)
    if c == 'logo': return logo_frame(s, t)
    if c == 'search': return grade(search_frame(s, t), 'now', f, 0)
    return grade(shot_frame(s, t), s.get('look', 'story'), f)
def dim(x, k, y): return x * (1 - k * np.exp(-((yy - y) / 192) ** 2 - ((xx / W - .5) / .5) ** 2))[..., None].astype(np.float32)   # a soft shade behind words
def frame(f):
    t = f / FPS + 1e-6; i = max(k for k, s in enumerate(SHOTS) if s['t'] <= t); s = SHOTS[i]; x = picture(i, t, f)
    dv = DISSOLVE.get(s['clip'], 0)
    if dv and t - s['t'] < dv: a = io((t - s['t']) / dv); x = x * a + picture(i - 1, s['t'] - .5 / FPS, f) * (1 - a)
    if s['clip'] == 'eye': x = x * io((t - s['t']) / .25)
    for th, amt in ((T_HIT, 1.0), (T_REV, .5)):   # the turn: a flash and a shake
        u = t - th
        if 0 <= u < .5:
            j = 16 * amt * math.exp(-u * 9); x = zoom((np.clip(x, 0, 1) * 255).astype(np.uint8), 1 + .06 * amt * math.exp(-u * 8), j * math.sin(u * 90), j * math.cos(u * 73)).astype(np.float32) / 255; x = x + .55 * amt * math.exp(-u * 16)
    if s['clip'] != 'logo' and not CLEAN:
        for w in WORDS:
            if w['t'] <= t < w['end']:
                u, left = t - w['t'], w['end'] - t; st = w['style']; spr = words(tuple(w['text']), st)
                if st == 'hit': put(x, spr, min(1, u / .05) * min(1, left / .1), w['dy'], 1 + .35 * (1 - ease(u / .16)) + .02 * u)
                elif st == 'title': k = io(u / .45) * io(left / .3); x = dim(x, .5 * k, 778 + w['dy']); put(x, spr, k, w['dy'], .97 + .018 * u)
                else: k = ease(u / .4) * io(left / .25); x = dim(x, .42 * k, 500 + w['dy']) if st == 'serif' else x; put(x, spr, k, w['dy'] + 24 * (1 - ease(u / .4)))
        if 'credit' in s: put(x, credit(s['credit']), .85 * io((t - s['t']) / .3))
        ls = list(LINES.values())
        for n, l in enumerate(ls):
            if not l['en']: continue
            a, b = l['at'] - .05, l['at'] + l['len'] + .3
            if n + 1 < len(ls): b = min(b, ls[n + 1]['at'] - .06)
            if a <= t < b: k = ease((t - a) / .16); put(x, subtitle(l['en'], GOLD if t < at('7a', -.1) else (255, 122, 104), s['clip'] == 'search'), k * min(1, (b - t) / .1), 12 * (1 - k) + next(z for z in reversed(SHOTS) if z['t'] <= l['at'] + .2).get('sub', 0))
    if t > END - .5: x = x * io((END - t) / .5)
    return (np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)

if __name__ == '__main__':
    if '--still' in sys.argv: Image.fromarray(frame(round(float(arg('--still')) * FPS))).save(sys.argv[sys.argv.index('--still') + 2]); sys.exit()
    a, b = round(float(arg('--from', 0)) * FPS), round(float(arg('--to', END)) * FPS); part = '--from' in sys.argv or '--to' in sys.argv
    out = arg('--out', f"{build}/{'part' if part else 'legend-of-senkadagala' + ('-clean' if CLEAN else '')}.mp4")
    snd = [] if part else ['-i', arg('--sound', f'{build}/mix.wav'), '-c:a', 'aac', '-b:a', '256k', '-ar', '48000']
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', *snd, '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
                          '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-maxrate', '10M', '-bufsize', '20M', '-profile:v', 'high', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', out], stdin=subprocess.PIPE)
    for f in range(a, b): p.stdin.write(frame(f).tobytes())
    p.stdin.close(); sys.exit(p.wait())
