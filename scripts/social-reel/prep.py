# Turns the raw woodcut pictures into the reel's artwork: trims their printed border, paints out slips,
# brings the colours to the Nawora palette, adds room for captions and makes three pulls of each print,
# which differ a little, so the picture lives like hand-pulled prints shown one after another.
#   python3 prep.py <folder with the raw pictures> [names…]      -> art/*.webp and art/index.json
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
raw = sys.argv[1]; only = set(sys.argv[2:])
here = os.path.dirname(os.path.abspath(__file__)); outdir = os.path.join(here, 'art')

def field(shape, scale, seed):
	"""Smooth random displacement, about -1..1."""
	r = np.random.default_rng(seed); h, w = shape
	g = r.uniform(-1, 1, (int(h / scale) + 4, int(w / scale) + 4)); y, x = np.mgrid[0:h, 0:w]
	return nd.map_coordinates(g, [y / scale + 1, x / scale + 1], order=3, mode='nearest')
def warp(a, dx, dy):
	h, w = a.shape[:2]; y, x = np.mgrid[0:h, 0:w].astype(np.float32); c = [y - dy, x - dx]
	return np.stack([nd.map_coordinates(a[..., k], c, order=1, mode='constant', cval=0) for k in range(a.shape[2])], -1)


SPEC = json.load(open(os.path.join(outdir, 'spec.json')))  # per picture: raw file, border to trim, room to add, slips to paint out
def grade(a):
	"""Turns the picture's blues to our navy and its crimsons to our red. Skin and gold stay as printed."""
	h, sa, v = [c.astype(float) for c in np.moveaxis(np.asarray(Image.fromarray(a.astype(np.uint8)).convert('HSV')), -1, 0)]; d = h * 360 / 255
	pull = lambda c, w: np.clip(1 - np.abs((d - c + 180) % 360 - 180) / w, 0, 1) ** .5
	r = pull(350, 20) * (sa > 110); u = pull(215, 45); q = lambda to: ((to - d + 180) % 360 - 180)
	d = (d + r * q(1) * .7 + u * q(226) * .7) % 360; sa = sa * (1 + .08 * r); v = v * (1 + .06 * r)
	return np.asarray(Image.fromarray(np.stack([d * 255 / 360, np.clip(sa, 0, 255), np.clip(v, 0, 255)], -1).astype(np.uint8), 'HSV').convert('RGB'), float)
idx_path = os.path.join(outdir, 'index.json'); idx = json.load(open(idx_path)) if os.path.exists(idx_path) else {}
idx = {k: v for k, v in idx.items() if k in SPEC}
for name, sp in SPEC.items():
	p = os.path.join(raw, sp['raw'] + '.png')
	if (only and name not in only) or not os.path.exists(p): continue
	im = Image.open(p).convert('RGB')
	for poly, at in sp.get('paint', []):  # an outline, and the point its colour is taken from (or a colour)
		m = Image.new('L', im.size, 0); ImageDraw.Draw(m).polygon([tuple(q) for q in poly], fill=255); m = m.filter(ImageFilter.GaussianBlur(sp.get('soft', 2)))
		im.paste(Image.new('RGB', im.size, tuple(at) if len(at) == 3 else im.getpixel(tuple(at))), (0, 0), m)
	for poly, dx, dy in sp.get('clone', []):  # an outline that is covered with the picture dx, dy away
		m = Image.new('L', im.size, 0); ImageDraw.Draw(m).polygon([tuple(q) for q in poly], fill=255); m = m.filter(ImageFilter.GaussianBlur(3)); im.paste(Image.fromarray(np.roll(np.asarray(im), (-dy, -dx), (0, 1))), (0, 0), m)
	for f, bx, at in sp.get('graft', []):  # a part of another take: [file, its box, where its corner goes]
		q = Image.open(os.path.join(raw, f + '.png')).convert('RGB').crop(bx); m = Image.new('L', q.size, 0); ImageDraw.Draw(m).rectangle([34, -9, q.size[0], q.size[1] - 34], fill=255); im.paste(q, tuple(at), m.filter(ImageFilter.GaussianBlur(14)))
	x0, y0, x1, y1 = sp['trim']; a = grade(np.asarray(im.crop((x0, y0, x1, y1)), float)); l, t, r, b = sp.get('room', [0, 0, 0, 0])
	if l or r: a = np.pad(a, ((0, 0), (l, r), (0, 0)), 'reflect')
	if t:  # above the picture: its top edge, fading into one plain dark (or light) tone
		top = np.pad(a, ((t, 0), (0, 0), (0, 0)), 'edge'); k = np.clip(np.linspace(-.35, 1, t), 0, 1)[:, None, None] ** 1.2; tone = np.array(sp.get('tone', np.median(a[:8].reshape(-1, 3), 0)), float); top[:t] = nd.gaussian_filter1d(top[:t], 5, axis=1) * k + tone * (1 - k); a = top
	W2 = sp.get('width', 1240); im2 = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).resize((W2, round(W2 * a.shape[0] / a.shape[1])), Image.LANCZOS); a = np.asarray(im2, float)
	a = np.clip(a + (a - nd.gaussian_filter(a, (1.8, 1.8, 0))) * .9, 0, 255); h, w = a.shape[:2]; files = []
	for i in range(3):
		f = warp(np.pad(a, ((8, 8), (8, 8), (0, 0)), 'edge'), field((h + 16, w + 16), 46, i) * 1.5, field((h + 16, w + 16), 46, 9 + i) * 1.5)[8:-8, 8:-8]; fn = f'{name}-{i}.webp'
		Image.fromarray(np.clip(f, 0, 255).astype(np.uint8)).save(os.path.join(outdir, fn), quality=86, method=4); files.append(fn)
	idx[name] = files; print(name, w, h, 'on screen', 1080, round(1080 * h / w), 'scale', round(1080 / (x1 - x0 + l + r), 4))
json.dump(idx, open(idx_path, 'w'), indent=1)
