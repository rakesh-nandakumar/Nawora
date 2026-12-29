# Turns the raw woodcut pictures into the reel's artwork: cuts them out of their background, maps
# their colours onto the Nawora palette and makes the few hand-cut variations each one is animated with.
#   python3 prep.py <folder with the raw pictures>      -> art/*.webp and art/index.json
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
raw = sys.argv[1]; only = set(sys.argv[2:])
here = os.path.dirname(os.path.abspath(__file__)); outdir = os.path.join(here, 'art')
rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)
PAPER, INK, RED, CRIMSON, NAVY = map(rgb, ('#F5F2ED', '#0B0B0B', '#E1251B', '#8B0D1A', '#0B1431'))
sm = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))

def field(shape, scale, seed):
	"""Smooth random displacement, about -1..1."""
	r = np.random.default_rng(seed); h, w = shape
	g = r.uniform(-1, 1, (int(h / scale) + 4, int(w / scale) + 4)); y, x = np.mgrid[0:h, 0:w]
	return nd.map_coordinates(g, [y / scale + 1, x / scale + 1], order=3, mode='nearest')
def warp(a, dx, dy):
	h, w = a.shape[:2]; y, x = np.mgrid[0:h, 0:w].astype(np.float32); c = [y - dy, x - dx]
	return np.stack([nd.map_coordinates(a[..., k], c, order=1, mode='constant', cval=0) for k in range(a.shape[2])], -1)

def key(a, keep_holes=True):
	"""RGB picture on off-white -> ink, red and paper in our colours, with a clean cut-out alpha."""
	lum = a @ [.299, .587, .114]; bgc = np.median(np.concatenate([a[:12].reshape(-1, 3), a[-12:].reshape(-1, 3)]), 0); L0 = bgc @ [.299, .587, .114]
	redness = np.clip((a[..., 0] - np.maximum(a[..., 1], a[..., 2])) / 110, 0, 1)
	ink = 1 - sm(lum / L0, .22, .80); r = sm(redness, .22, .6)
	solid = np.maximum(ink, r)
	free = solid < .3; lab, n = nd.label(free); edge = set(np.unique(np.concatenate([lab[0], lab[:, 0], lab[:, -1], lab[-1]]))) - {0}
	outside = np.isin(lab, list(edge))
	if not keep_holes:  # big holes (between an arm and the body) are background too
		size = nd.sum(free, lab, np.arange(n + 1)); outside |= np.isin(lab, np.where(size > 900)[0])
	near = nd.binary_dilation(outside, iterations=2)
	alpha = np.where(near, solid, 1.0); alpha[outside & ~nd.binary_dilation(~outside, iterations=1)] = 0
	# loose specks go
	lab, n = nd.label(alpha > .4); size = nd.sum(alpha > .4, lab, np.arange(n + 1)); alpha[np.isin(lab, np.where(size < 220)[0]) & (lab > 0)] = 0
	shade = np.clip(lum / 95, 0, 1)[..., None]; redc = CRIMSON * (1 - shade) + RED * shade
	body = PAPER * (1 - ink[..., None]) + INK * ink[..., None]; body = body * (1 - r[..., None]) + redc * r[..., None]
	body = np.where((near & (r < .5))[..., None], INK, body)
	return np.dstack([body, alpha * 255])

def crop(a, pad=24):
	ys, xs = np.where(a[..., 3] > 20); h, w = a.shape[:2]
	return a[max(0, ys.min() - pad):min(h, ys.max() + pad), max(0, xs.min() - pad):min(w, xs.max() + pad)]
def premul(a): b = a.copy(); b[..., :3] *= b[..., 3:] / 255; return b
def unpremul(a): b = a.copy(); m = np.maximum(b[..., 3:], 1) / 255; b[..., :3] = np.where(b[..., 3:] > 1, b[..., :3] / m, 0); return b
def save(name, frames, q=92):
	files = []
	for i, f in enumerate(frames):
		im = Image.fromarray(np.clip(f, 0, 255).astype(np.uint8), 'RGBA' if f.shape[2] == 4 else 'RGB'); fn = f'{name}-{i}.webp'
		im.save(os.path.join(outdir, fn), quality=q, method=4); files.append(fn)
	print(name, len(files), im.size); return files
def boiled(a, n=3, amp=1.7, seed=0):
	p = premul(a); h, w = a.shape[:2]
	return [unpremul(warp(p, field((h, w), 34, seed + i) * amp, field((h, w), 34, seed + 50 + i) * amp)) for i in range(n)]
def windy(a, mask, n=6, amp=16, k=95, up=.35, seed=0):
	"""A loop in which the masked part (hem, braid, loose cloth) ripples, on top of the boil."""
	p = premul(a); h, w = a.shape[:2]; y, x = np.mgrid[0:h, 0:w]; out = []
	for i in range(n):
		ph = 2 * np.pi * i / n; s = np.sin((x * .8 + y * .7) / k - ph)
		out.append(unpremul(warp(p, field((h, w), 34, seed + i) * 1.4 + mask * amp * up * np.cos(y / k - ph), field((h, w), 34, seed + 50 + i) * 1.4 + mask * amp * s)))
	return out
ERASE = json.load(open(os.path.join(here, 'art', 'erase.json')))  # outlines of things the picture should not have (an extra hand, …)
FILL = {'a_night': (680, 985)}  # the colour to paint with is picked here
def load(n):
	im = Image.open(os.path.join(raw, n + '.png')).convert('RGB'); d = ImageDraw.Draw(im)
	for poly in ERASE.get(n, []): d.polygon([tuple(p) for p in poly], fill=im.getpixel(tuple(FILL.get(n, (6, 6)))))
	return np.asarray(im, float)
def ramp(shape, x0, x1, axis): h, w = shape; y, x = np.mgrid[0:h, 0:w]; return sm((x / w) if axis == 'x' else (y / h), min(x0, x1), max(x0, x1)) if x0 < x1 else 1 - sm((x / w) if axis == 'x' else (y / h), x1, x0)

idx_path = os.path.join(outdir, 'index.json'); idx = json.load(open(idx_path)) if os.path.exists(idx_path) else {}
def want(n): return (not only or n in only) and os.path.exists(os.path.join(raw, SRC[n] + '.png'))
SRC = dict(hand='a_hand', back='a_back', walk='a_walk', raise_='a_raise', balance='a_balance', sit='a_sit', edge='a_edge2', phone='a_phone', night='a_night', sky='a_sky', ground='a_ground', crows='a_crows')

if want('hand'):
	a = key(load('a_hand')); h, w = a.shape[:2]; T, R = 620, 860
	b = np.zeros((h + T, w + R, 4)); b[T:, :w] = a; y, x = np.mgrid[0:h + T, 0:w + R]; yy = y - T
	# the forearm goes on past the picture's edge, so it can always reach out of frame
	far = np.clip(x - 1024, 0, None); top = 150 + (x - 750) * -.77 + 9 * np.sin(far / 90); bot = 370 + (x - 850) * -.70 + 7 * np.sin(far / 70); arm = (yy > top) & (yy < bot) & (x > 860) & ~((x < w) & (yy >= 0))
	b[arm] = [*INK, 255]; rng = np.random.default_rng(3)
	for _ in range(34):  # carved lights along it
		x0 = rng.uniform(1000, 1750); l = rng.uniform(40, 170); f = rng.beta(.5, .5) * .8 + .1; m = np.abs(yy - (top * (1 - f) + bot * f)) < 2.6 * np.sin(np.clip((x - x0) / l, 0, 1) * np.pi); b[m & arm & (x > x0) & (x < x0 + l)] = [*PAPER, 255]
	idx['hand'] = save('hand', boiled(b, 3, 1.5))
if want('back'): a = crop(key(load('a_back'))); idx['back'] = save('back', windy(a, ramp(a.shape[:2], .55, 1, 'x') * ramp(a.shape[:2], .3, .7, 'y'), amp=9))
if want('walk'):  # one step in six frames: the legs close under the saree and open again
	a = crop(key(load('a_walk'), False)); h, w = a.shape[:2]; y, x = np.mgrid[0:h, 0:w].astype(float); fr = windy(a, ramp((h, w), .5, 0, 'x') * (1 - ramp((h, w), .68, .78, 'y')), amp=20); mid = w * .555
	for i in range(6):
		k = 1 - .56 * (.5 - .5 * np.cos(2 * np.pi * i / 6)); f = 1 + (k - 1) * ramp((h, w), .5, .93, 'y'); f = np.where(x < mid, f, 1 + (f - 1) * .8)
		p = premul(fr[i]); fr[i] = unpremul(np.stack([nd.map_coordinates(p[..., c], [y, mid + (x - mid) / f], order=1, cval=0) for c in range(4)], -1))
	idx['walk'] = save('walk', fr)
if want('raise_'): a = crop(key(load('a_raise'), False)); idx['raise'] = save('raise', windy(a, ramp(a.shape[:2], .45, 1, 'y') * .6, amp=10))
if want('balance'): a = crop(key(load('a_balance'), False)); idx['balance'] = save('balance', windy(a, ramp(a.shape[:2], .42, 0, 'x') * ramp(a.shape[:2], .25, .5, 'y'), amp=20))
if want('sit'): a = crop(key(load('a_sit'), False)); idx['sit'] = save('sit', windy(a, ramp(a.shape[:2], .3, 0, 'x'), amp=9))
if want('edge'): a = crop(key(load('a_edge2'), False)); idx['edge'] = save('edge', windy(a, ramp(a.shape[:2], .42, 0, 'x'), amp=24))
if want('phone'): idx['phone'] = save('phone', boiled(key(load('a_phone')), 3, 1.5))
if want('ground'):  # printed in sand, so the figure in front of it stays the darkest thing in the picture
	a = key(load('a_ground')[:491, 20:1324]); al = a[..., 3:]; k = (a[..., :3] @ [.299, .587, .114] / 242)[..., None]; r = np.clip((a[..., :3].max(-1) - a[..., :3].min(-1)) / 120, 0, 1)[..., None]
	c = rgb('#B9A584') * (1 - k) + rgb('#EFE7D9') * k; c = c * (1 - r * .75) + rgb('#B5473F') * r * .75
	al = np.maximum(al, np.maximum.accumulate(nd.binary_erosion(al[..., 0] > 200, iterations=2), 0)[..., None] * 255.)  # solid from the hilltops down
	idx['ground'] = save('ground', [crop(np.dstack([c, al]), 0)])
if want('crows'):
	a = key(load('a_crows'), False); lab, n = nd.label(nd.binary_dilation(a[..., 3] > 60, iterations=6)); fr = []
	for i in range(1, n + 1):
		ys, xs = np.where(lab == i)
		if len(ys) < 9000: continue
		c = np.where((lab == i)[..., None], a, 0)[ys.min():ys.max(), xs.min():xs.max()]; c = c[:, ::-1] if xs.mean() > a.shape[1] * .66 else c  # all face right
		s = np.zeros((420, 420, 4)); h, w = c.shape[:2]; k = min(1, 400 / max(h, w))
		if k < 1: c = np.asarray(Image.fromarray(np.clip(c, 0, 255).astype(np.uint8), 'RGBA').resize((int(w * k), int(h * k)), 1), float); h, w = c.shape[:2]
		s[(420 - h) // 2:(420 - h) // 2 + h, (420 - w) // 2:(420 - w) // 2 + w] = c; fr.append(s)
	idx['crows'] = save('crows', fr)
def grade(a):
	"""Full-frame pictures: turn their reds, golds and blues to ours."""
	h, sa, v = [c.astype(float) for c in np.moveaxis(np.asarray(Image.fromarray(a.astype(np.uint8)).convert('HSV')), -1, 0)]; d = h * 360 / 255
	pull = lambda c, w: np.clip(1 - np.abs((d - c + 180) % 360 - 180) / w, 0, 1) ** .5
	r = pull(345, 32); y = pull(50, 22); u = pull(222, 40); q = lambda to: ((to - d + 180) % 360 - 180)
	d = (d + r * q(3) * .9 + y * q(43) * .75 + u * q(226) * .6) % 360; sa = sa * (1 - .16 * y); v = v * (1 - .04 * y) + u * 6
	return np.asarray(Image.fromarray(np.stack([d * 255 / 360, np.clip(sa, 0, 255), np.clip(v, 0, 255)], -1).astype(np.uint8), 'HSV').convert('RGB'), float)
if want('sky'):
	a = grade(load('a_sky')[30:1316, 30:740]); a = np.asarray(Image.fromarray(a.astype(np.uint8)).resize((1230, int(1230 * a.shape[0] / a.shape[1])), 1), float); h, w = a.shape[:2]; y, x = np.mgrid[0:h, 0:w]
	idx['sky'] = save('sky', [warp(a, 7 * np.sin((x * .5 + y) / 120 - 2 * np.pi * i / 6) + field((h, w), 40, i) * 2, 9 * np.sin((x - y * .4) / 140 - 2 * np.pi * i / 6) + field((h, w), 40, 9 + i) * 2)[12:-12, 12:-12] for i in range(6)], 86)
if want('night'):
	a = grade(load('a_night')[29:1312, 33:737]); im = Image.fromarray(a.astype(np.uint8)).resize((1300, int(1300 * a.shape[0] / a.shape[1])), 1); a = np.asarray(im, float); h, w = a.shape[:2]
	bl = nd.gaussian_filter(a, (1.6, 1.6, 0)); a = np.clip(a + (a - bl) * .9, 0, 255)
	idx['night'] = save('night', [warp(a, field((h, w), 40, i) * 1.6, field((h, w), 40, 9 + i) * 1.6)[6:-6, 6:-6] for i in range(3)], 88)
json.dump(idx, open(idx_path, 'w'), indent=1)
