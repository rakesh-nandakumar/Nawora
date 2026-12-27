"""Turns the linear renders into finished frames: sky, moon and mist behind the set, then rain, glow, colour and grain."""
import numpy as np, cv2, json, math, os
import OpenEXR
cv2.setNumThreads(1)
def lin(h):
    h = h.lstrip('#'); c = np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], np.float32); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4).astype(np.float32)
def read(path):
    f = OpenEXR.File(path, separate_channels=True); ch = {k: v for p in f.parts for k, v in p.channels.items()}; g = lambda k: next(np.asarray(ch[c].pixels, np.float32) for c in ch if c.endswith(k))
    return np.stack([g('Combined.R'), g('Combined.G'), g('Combined.B'), g('Combined.A')], 2), g('Mist.Z')
def qrot(q, v):
    w, x, y, z = q; u = np.array([x, y, z]); return v + 2 * np.cross(u, np.cross(u, v) + w * v)
def project(cam, i, p, w, h):
    """World point to pixel, or None behind the camera."""
    q = cam['Q'][i]; v = qrot((q[0], -q[1], -q[2], -q[3]), np.array(p, float) - np.array(cam['P'][i])); 
    if v[2] > -.01: return None
    k = cam['lens'] / 36 * h; return np.array([w / 2 + v[0] / -v[2] * k, h / 2 - v[1] / -v[2] * k, k / -v[2]])
_n = {}
def noise(w, h, seed, cell):
    k = (w, h, seed, cell)
    if k not in _n:
        r = np.random.default_rng(seed); a = np.zeros((h, w), np.float32); amp = 1.
        for o in range(5):
            c = max(2, int(cell / 2 ** o)); g = r.random((h // c + 3, w // c + 3)).astype(np.float32); a += amp * cv2.resize(g, (w + 2 * c, h + 2 * c), interpolation=cv2.INTER_CUBIC)[:h, :w]; amp *= .5
        a = cv2.GaussianBlur(a, (0, 0), max(1., cell / 60)); _n[k] = (a - a.min()) / (a.max() - a.min())
    return _n[k]
def screen_y(cam, i, w, h, z=0., y=300.):
    p = project(cam, i, (cam['P'][i][0], y, z), w, h); return p[1] if p is not None else h * 2.
MOON = (9., 240., 92.)
def background(cam, i, w, h, day, t, flash=0.):
    """A painted sky at infinity, placed with the shot's own camera so it moves correctly."""
    yy = np.linspace(0, 1, h, dtype=np.float32)[:, None]; hz = screen_y(cam, i, w, h) / h
    k = cam['lens'] / 36 * h; dirz = np.clip((hz * h - yy * h) / k, -1, 2)  # height above the horizon as a slope
    def ramp(stops):
        s = np.array([a for a, _ in stops], np.float32); c = np.array([lin(b) for _, b in stops]); return np.stack([np.interp(dirz[:, 0], s, c[:, j]) for j in range(3)], 1).astype(np.float32)[:, None, :]
    if day: img = np.repeat(ramp([(-.2, '#FFB62E'), (0, '#FFC64D'), (.2, '#FFBB36'), (.6, '#FFA31C'), (1.3, '#F2800F')]), w, 1)
    else: img = np.repeat(ramp([(-.2, '#17224F'), (0, '#22306A'), (.12, '#1A2759'), (.4, '#0D163C'), (1.2, '#050920')]), w, 1)
    m = project(cam, i, MOON, w, h)
    X, Y = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32)); img = img.copy()
    if m is not None:
        r = 27 * m[2]; d = np.sqrt((X - m[0]) ** 2 + (Y - m[1]) ** 2)
        if day:
            img += np.exp(-(d / (r * 1.6)) ** 1.3)[..., None] * lin('#FFE08A') * .22; disc = np.clip((r - d) / 2 + .5, 0, 1)[..., None]; img = img * (1 - disc) + disc * lin('#FFF0DC') * 1.0
        else:
            img += (np.exp(-(d / (r * 1.5)) ** 1.0) * .50)[..., None] * lin('#7FA0FF'); disc = np.clip((r - d) / 2.5 + .5, 0, 1)
            u = np.clip(((X - m[0]) / r + 1) / 2, 0, 1); v = np.clip(((Y - m[1]) / r + 1) / 2, 0, 1); tex = cv2.remap(cv2.GaussianBlur(noise(512, 512, 5, 150), (0, 0), 2), (u * 511).astype(np.float32), (v * 511).astype(np.float32), cv2.INTER_LINEAR)
            sh = (.62 + .42 * np.sqrt(np.clip(1 - (d / r) ** 2, 0, 1))) * (.72 + .5 * np.clip((tex - .3) * 1.6, 0, 1)); img = img * (1 - disc[..., None]) + (disc * sh)[..., None] * lin('#E6ECFF') * 1.25
    if not day:
        st = np.random.default_rng(3); q = cam['Q'][i]
        for _ in range(130):
            p = np.array([st.uniform(-1.2, 1.2) * 300, 300, st.uniform(.05, 1.3) * 300]); s = project(cam, i, np.array(cam['P'][i]) + p, w, h); a = st.uniform(.15, .8); f = st.uniform(1, 5)
            if s is not None and 2 < s[0] < w - 3 and 2 < s[1] < h - 3 and (m is None or math.hypot(s[0] - m[0], s[1] - m[1]) > r * 1.05): cv2.circle(img, (int(s[0]), int(s[1])), max(1, w // 700), (lin('#CFDCFF') * a * (.7 + .3 * math.sin(t * f))).tolist(), -1, cv2.LINE_AA)
    # clouds: two drifting layers in front of the moon
    for j, (sp, cell, amt) in enumerate(((5, .55, .55), (11, .34, .5))):
        nw = int(w * 2.4); nh = int(h * 1.4); c = noise(nw, nh, 11 + j, int(w * cell)); c = cv2.resize(c, (nw, nh)); ox = int((t * sp * w / 720 + j * 300) % (nw - w)); oy = int(np.clip(nh * .2 + (hz - .9) * h * .25, 0, nh - h)); a = np.clip((c[oy:oy + h, ox:ox + w] - .52) * 3.2, 0, 1) * amt * np.clip(1.2 - np.abs(dirz - .32) * 1.5, .15, 1) * np.clip(dirz / .12, 0, 1)
        a = a * (.55 if day else 1); img = img * (1 - a[..., None]) + a[..., None] * (lin('#FFE7B0') if day else lin('#1A2552') + flash * lin('#B9C8FF') * .8) * 1.0
    return img + flash * lin('#8FA6FF') * .5
def rain(img, t, w, h, amt=1., seed=0):
    """Three depths of streaks, blowing slightly to the left."""
    lay = np.zeros((h, w), np.float32)
    for j, (n, ln, sp, a, th) in enumerate(((80, .035, 1.5, .10, 1), (34, .065, 2.4, .13, 1), (8, .13, 3.8, .14, 2))):
        r = np.random.default_rng(100 * j + seed); x0, y0, v = r.random(n) * 1.3 - .1, r.random(n), r.uniform(.85, 1.15, n)
        for x, y, vv in zip(x0, y0, v):
            q = (y + t * sp * vv) % 1.25 - .12; k = int((y + t * sp * vv) // 1.25); xx = ((x + .371 * k) % 1.3 - .1 - .16 * q) * w; cv2.line(lay, (int(xx * 8), int(q * h * 8)), (int((xx + ln * h * .16) * 8), int((q - ln) * h * 8)), a, max(1, th * w // 720), cv2.LINE_AA, 3)
    return img + (lay * amt)[..., None] * lin('#C4D4FF') * 1.6
def tone(x, day):
    """A soft film shoulder that keeps the brand colours honest."""
    x = np.maximum(x, 0); l = x.max(2, keepdims=True) + 1e-6; k = .72; f = lambda v: np.where(v < k, v, k + (1 - k) * (1 - np.exp(-(v - k) / (1 - k)))); a = x * (f(l) / l); b = f(x); y = a * .45 + b * .55
    return np.where(y <= .0031308, y * 12.92, 1.055 * np.power(np.maximum(y, 1e-8), 1 / 2.4) - .055)
def finish(rgba, mist, cam, i, t, day, fog=.0, exposure=1., flash=0., rain_amt=1., black=0., white=0., bg=True, size=None, seed=0, glow=.55, dark_bg=None):
    h, w = rgba.shape[:2]; c = rgba[..., :3] * exposure; a = np.clip(rgba[..., 3:], 0, 1); hzc = lin('#FFC64D') if day else lin('#22306A')
    if bg:  # the sky is already in the render (rig.paint_sky); only the mist in front of it is added here
        b = background(cam, i, w, h, day, t, flash) * (exposure ** .6); a = np.ones_like(a); mist = cv2.medianBlur(np.clip(mist, 0, 1).astype(np.float32), 3); f = mist[..., None]; f = np.maximum(f ** 1.2 * fog, np.clip((f - .8) / .19, 0, 1)); far = np.clip((mist[..., None] - .8) / .19, 0, 1); c = c * (1 - f) + a * f * ((hzc * (exposure ** .6) + flash * lin('#8FA6FF') * .4) * (1 - far) + b * far); c = c + (1 - a) * b
    elif dark_bg is not None: c = c + (1 - a) * dark_bg
    if size and size[0] != w: c = cv2.resize(c, size, interpolation=cv2.INTER_LANCZOS4 if size[0] > w else cv2.INTER_AREA); h, w = c.shape[:2]
    if rain_amt > 0 and not day: c = rain(c, t, w, h, rain_amt * exposure ** .5, seed)
    br = np.maximum(c - (.85 if not day else 1.05), 0); br = np.minimum(br, 6); s = cv2.resize(br, (w // 4, h // 4), interpolation=cv2.INTER_AREA); g = sum(cv2.GaussianBlur(s, (0, 0), w / 4 * k) * v for k, v in ((.012, .5), (.035, .33), (.09, .22))); c = c + cv2.resize(g, (w, h)) * glow
    X, Y = np.meshgrid(np.linspace(-1, 1, w, dtype=np.float32), np.linspace(-1, 1, h, dtype=np.float32)); v = 1 - (.10 if day else .34) * np.clip((X ** 2 * .8 + Y ** 2 * .8) - .25, 0, 1.4); c = c * v[..., None]
    o = tone(c, day); o = o + white * (1 - o); o = o * (1 - black); g = np.random.default_rng(int(t * 1000)).normal(0, .0045, (h, w, 1)).astype(np.float32); return np.clip(o + g * (1 if not day else .7), 0, 1)
def save(path, o): cv2.imwrite(path, (o[..., ::-1] * 255 + .5).astype(np.uint8))
def overlay(o, png):
    """Lays a caption frame (sRGB, premultiplied) over a finished one."""
    p = cv2.imread(png, cv2.IMREAD_UNCHANGED)
    if p is None: return o
    p = p.astype(np.float32) / 255; a = p[..., 3:]; return o * (1 - a) + p[..., 2::-1] * a
