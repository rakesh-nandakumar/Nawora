# The reel's soundtrack: an original 15-second piece at 120 BPM, synthesised here from scratch, with
# every sound effect placed on the moment it belongs to in film.js. Writes .build/sound.wav (48 kHz).
#
#   pip install numpy scipy soundfile pedalboard pyloudnorm && python3 sound.py
import os
import numpy as np, soundfile as sf, pyloudnorm
from scipy import signal
from pedalboard import Pedalboard, Reverb, Compressor, HighpassFilter, HighShelfFilter, Limiter, Delay

here = os.path.dirname(os.path.abspath(__file__))
SR, END = 48000, 15.0
N = int((END + 2) * SR)
rng = np.random.default_rng(11)
tt = lambda s: np.arange(int(s * SR)) / SR
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def filt(x, kind, f, order=2): return signal.sosfilt(signal.butter(order, f, kind, fs=SR, output='sos'), x)
hp = lambda x, f: filt(x, 'high', f); lp = lambda x, f: filt(x, 'low', f); bp = lambda x, a, b: filt(x, 'band', [a, b])
noise = lambda s: rng.uniform(-1, 1, int(s * SR))
def fade(x, a=.002, r=.01):
	n, m = max(1, int(a * SR)), max(1, int(r * SR)); x = x.copy(); x[:n] *= np.linspace(0, 1, n); x[-m:] *= np.linspace(1, 0, m); return x
bus = {k: np.zeros((N, 2)) for k in ('drums', 'bass', 'music', 'fx', 'air')}
def put(b, x, t, gain=1.0, pan=0.0):
	i = int(round(t * SR)); a = 0
	if i < 0: a, i = -i, 0
	x = x[a:a + N - i]
	if x.ndim == 1: x = np.stack([x * np.cos((pan + 1) * np.pi / 4), x * np.sin((pan + 1) * np.pi / 4)], 1) * 1.414
	bus[b][i:i + len(x)] += x * gain
def saw(f, n, ph=0.):
	d = f / SR; p = (ph + d * np.arange(n)) % 1; y = 2 * p - 1
	m = p < d; x = p[m] / d; y[m] -= x + x - x * x - 1
	m = p > 1 - d; x = (p[m] - 1) / d; y[m] -= x * x + x + x + 1; return y
def sweep(f, amp): return np.sin(2 * np.pi * np.cumsum(f) / SR) * amp
def moving(x, lo, hi, q=1.6):
	"""Noise through a band that glides from lo to hi (arrays or numbers), in short overlapping blocks."""
	n = len(x); out = np.zeros(n); B = 1024; w = np.hanning(B); c = np.geomspace(lo, hi, n) if np.isscalar(lo) else lo
	for i in range(0, n - B, B // 2):
		f = c[i + B // 2]; X = np.fft.rfft(x[i:i + B] * w); k = np.fft.rfftfreq(B, 1 / SR) + 1; out[i:i + B] += np.fft.irfft(X * np.exp(-(np.log2(k / f) * q) ** 2), B)
	return out

# --- instruments ------------------------------------------------------------------------------------
def kick(big=0.):
	t = tt(.42 + .5 * big); f = 47 + 150 * np.exp(-t / .028) + 380 * np.exp(-t / .004)
	y = sweep(f, np.exp(-t / (.15 + .22 * big))); y += hp(noise(len(t) / SR + 1e-4)[:len(t)], 2500) * np.exp(-t / .003) * .35
	return fade(np.tanh(y * 1.9) * .9, .0005, .03)
def clap():
	t = tt(.32); e = sum((t >= d) * np.exp(-np.maximum(t - d, 0) / .006) for d in (0, .010, .021)) * .7 + (t > .021) * np.exp(-np.maximum(t - .021, 0) / .075)
	return bp(noise(.32), 950, 5200) * e * .8
def hat(d): t = tt(d * 6); return hp(noise(d * 6), 8200) * np.exp(-t / d) * .5
def stab(notes, d=.17, bright=1.):
	n = int(.55 * SR); t = tt(.55); y = np.zeros((n, 2))
	for m in notes:
		for det, pan in ((-.09, -.7), (0, 0), (.09, .7)):
			s = saw(hz(m + det), n, rng.uniform()); y[:, 0] += s * (1 - pan) / 2; y[:, 1] += s * (1 + pan) / 2
	env = np.exp(-t / d); out = np.zeros_like(y)
	for c in (0, 1): a, b = lp(y[:, c], 900), lp(y[:, c], 4200 * bright); out[:, c] = a * env + b * np.exp(-t / (d * .32)) * .8
	return out * (np.minimum(1, t / .002) * np.minimum(1, (.55 - t) / .05))[:, None] / len(notes) * 1.5
def bell(m, d=.9, br=1.):
	t = tt(d * 3); f = hz(m); return fade(sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / (d * k)) for r, a, k in ((1, 1, 1), (2.001, .5 * br, .6), (3.01, .28 * br, .35), (5.43, .16 * br, .12), (8.9, .07 * br, .05))), .001, .05) * .4
def pop(f0=520, f1=1150, d=.05): t = tt(d * 4); return fade(sweep(f0 + (f1 - f0) * (1 - np.exp(-t / .012)), np.exp(-t / d)), .001, .01) * .6
def tick(f=3200, d=.006): t = tt(.05); return fade((bp(noise(.05), f * .6, min(f * 1.7, 20000)) * 1.5 + np.sin(2 * np.pi * f * .5 * t) * .5) * np.exp(-t / d), .0003, .01)
def mouse(): x = np.zeros(int(.12 * SR)); a, b = tick(2600, .004), tick(3500, .003); x[:len(a)] += a; i = int(.045 * SR); x[i:i + len(b)] += b * .55; return x
def key(): return np.concatenate([tick(rng.uniform(1900, 2700), .007) + np.pad(lp(noise(.03), 500) * np.exp(-tt(.03) / .006) * 1.6, (0, int(.05 * SR) - int(.03 * SR)))])
def whoosh(d, lo, hi, peak=.6, sharp=2.2): t = np.linspace(0, 1, int(d * SR)); e = np.where(t < peak, (t / peak) ** sharp, ((1 - t) / (1 - peak)) ** 1.5); c = lo * (hi / lo) ** np.sin(np.pi * np.clip(t, 0, 1) * .75); return moving(noise(d)[:len(t)], c, hi) * e * 2.2
def swipe(t, d, lo, hi, g, a, b, peak=.6):
	x = whoosh(d, lo, hi, peak); p = np.linspace(a, b, len(x)); put('fx', np.stack([x * np.cos((p + 1) * np.pi / 4), x * np.sin((p + 1) * np.pi / 4)], 1) * 1.414, t, g)
def boom(d=1.4, f0=95, f1=36): t = tt(d); return fade(np.tanh(sweep(f1 + (f0 - f1) * np.exp(-t / .13), np.exp(-t / (d * .3))) * 1.5) * .85, .001, .1)
def boing(m, g=1.): t = tt(.5); f = hz(m) * (1 + .22 * np.exp(-t / .03) + .035 * np.sin(2 * np.pi * 15 * t) * np.exp(-t / .16)); return fade(sweep(f, np.exp(-t / .13)) + .35 * sweep(2 * f, np.exp(-t / .06)), .001, .05) * g * .6
def riser(d, lo, hi): t = np.linspace(0, 1, int(d * SR)); return moving(noise(d)[:len(t)], lo, hi, 1.1) * t ** 2.4 * 2
KICK, BIGK, CLAP, CH, OH = kick(), kick(1.), clap(), hat(.014), hat(.09)

# --- harmony: A minor, landing on C major with the logo --------------------------------------------
Am, F, C, G = [57, 60, 64, 69], [53, 57, 60, 67], [55, 60, 64, 71], [55, 59, 62, 69]
kicks = []
def K(t, g=1., big=False): put('drums', BIGK if big else KICK, t, .92 * g); kicks.append((t, g))

# 0-3: one hit to a word
for i, (t, ch) in enumerate([(0, Am), (.5, Am), (1, F), (1.5, F), (2, G)]):
	K(t); put('music', stab([m + 12 for m in ch] + [ch[0]], .15), t, .62)
	put('drums', CH, t + .375, .30, .25)
	if i in (1, 3): put('drums', CLAP, t, .42); swipe(t - .16, .2, 700, 5200, .20, -.4, .3, .85)
	if i in (0, 2): put('drums', CH, t + .25, .18, -.3)
put('fx', pop(420, 300, .03), 2.02, .5, .35)
put('fx', fade(sweep(260 * 2 ** (np.linspace(0, 1, int(.30 * SR)) ** .7 * 1.9), np.linspace(1, 0, int(.30 * SR)) ** 1.2), .002, .02) * .4, 2.56, .50, .35) # the dot jumps
for i in range(8): put('fx', tick(3400 - i * 230, .010), 2.565 + .034 * i, .42, -.6 + i * .15); put('fx', pop(560 - 40 * i, 240, .028), 2.58 + .034 * i, .20, -.6 + i * .15)
swipe(2.60, .40, 3000, 280, .34, -.4, .2, .35)
# 3-4: the bubble
put('drums', boom(.9, 110, 40), 3.0, .85); put('fx', pop(300, 760, .09), 3.0, .55)
for (t, m, p) in ((3.25, 57, -.6), (3.5, 64, .55), (3.75, 69, 0)): put('fx', boing(m), t, .95, p); put('drums', KICK, t, .30); put('music', bell(m + 24, .5, .6), t, .16, p)
put('air', riser(.96, 260, 9000), 3.03, .30); put('fx', fade(sweep(np.geomspace(110, 880, int(.94 * SR)), np.linspace(0, 1, int(.94 * SR)) ** 3), .01, .01) * .28, 3.05, .7)

# 4-10.5: the groove
bars = [(4, Am), (5, F), (6, C), (7, Am), (8, F), (9, C), (10, G)]
chord = lambda t: next(c for a, c in reversed(bars) if t >= a - 1e-6)
for b in np.arange(4, 10.5, .5):
	K(b); i = int(round((b - 4) / .5))
	if i % 2 == 1: put('drums', CLAP, b, .62)
	put('drums', OH, b + .25, .30, .2)
	for s in (.125, .375): put('drums', CH, b + s, .20, -.25)
	ch = chord(b); root = 36 if ch is C else ch[0] - 24 if ch[0] > 54 else ch[0] - 12
	for s, up in ((.125, 0), (.25, 0), (.375, 12)):
		n = int(.115 * SR); t = tt(.115); x = (np.sin(2 * np.pi * hz(root + up) * t) + .42 * lp(saw(hz(root + up), n), 520)) * np.minimum(1, t / .003) * np.exp(-t / .12); put('bass', fade(x, .002, .015), b + s, .44)
	put('music', stab([m + 12 for m in ch], .10, .8), b + (.25 if i % 2 else .375), .34)
	if i % 4 == 0: put('music', stab([m + 12 for m in ch] + [ch[0]], .24), b, .55)
arp = [0, 2, 1, 3, 2, 3, 1, 2]
for i, t in enumerate(np.arange(7, 10.5, .125)): put('music', bell(chord(t)[arp[i % 8]] + 24, .16, .7), t, .085 + .035 * ((t - 7) / 3.5), .5 if i % 2 else -.5)
# design
for i in range(6): put('fx', pop(360 + 70 * i, 640 + 90 * i, .032), 4.02 + .032 * i, .40, -.5 + .2 * i)
put('fx', tick(1500, .012), 4.30, .7, .5); put('fx', pop(700, 420, .03), 4.30, .45, .5); put('fx', tick(1700, .008), 4.45, .35, .5)
put('fx', mouse(), 4.5, .75, .4)
n = int(.24 * SR); put('fx', fade(sweep(np.geomspace(240, 940, n), np.sin(np.pi * np.linspace(0, 1, n)) ** .7) + .3 * lp(saw(300, n), 1400) * np.sin(np.pi * np.linspace(0, 1, n)), .004, .02) * .34, 4.61, .55, .25)
for i in range(10): put('fx', tick(4200, .003), 4.62 + .023 * i, .20, .3)
put('fx', mouse(), 4.86, .6, .4)
# develop
for i in range(7): put('fx', key(), 5.0 + .0625 * i, .62, -.35 + .11 * i)
put('fx', key(), 5.44, .5); put('fx', bell(88, .25, .8), 5.5, .30, .4); put('fx', pop(900, 320, .04), 5.56, .42, .4)
# print: the sheet runs through the press, then the stamp
put('fx', bp(noise(.09), 180, 2600) * np.exp(-tt(.09) / .02), 6.0, 1.0); swipe(5.98, .52, 500, 3800, .52, -.8, .8, .45)
for i in range(9): put('fx', bp(noise(.03), 500, 3000) * np.exp(-tt(.03) / .006), 6.03 + .05 * i, .34, -.6 + .15 * i)
for i in range(5): put('fx', pop(500 + 90 * i, 900 + 120 * i, .02), 6.29 + .035 * i, .26, -.3 + .15 * i)
put('drums', boom(.5, 150, 52), 6.5, .55); put('fx', bp(noise(.12), 220, 3200) * np.exp(-tt(.12) / .018), 6.5, .95, .3)
n = int(.17 * SR); put('fx', fade(sweep(np.geomspace(1300, 260, n), np.linspace(.3, 1, n)), .004, .01) * .3, 6.84, .55)
# the hill: a swipe and a note for every service
put('fx', boing(45, 1.1), 7.0, .75); scale = [76, 79, 81, 84, 88]
for i, t in enumerate((7.1, 7.5, 8, 8.5, 9)):
	a = -1 if i % 2 else 1; swipe(t - .14, .27, 800, 6800, .47, a * .9, 0, .52); put('music', bell(scale[i], .5), t + .01, .26, a * .15); put('fx', pop(300, 620, .045), t - .03, .34)
swipe(9.29, .36, 300, 5200, .62, 0, 0, .55)
# clicks
for i in range(6): put('fx', pop(300 + 45 * i, 520 + 60 * i, .03), 9.47 + .036 * i, .26, -.5 + .2 * i)
for i in range(64): u = rng.uniform() ** .7; put('fx', pop(rng.uniform(700, 1900), rng.uniform(1400, 3000), .012), 9.62 + .88 * u, .11 + .05 * u, rng.uniform(-.9, .9))
for t, p in ((9.98, -.5), (10.05, .05), (10.11, .55), (10.23, -.7), (10.30, .7), (10.36, .4), (10.42, -.2)): put('fx', mouse(), t, .62, p)
put('air', riser(.44, 400, 7000), 10.52, .46); put('fx', fade(sweep(np.geomspace(140, 1250, int(.40 * SR)), np.linspace(0, 1, int(.40 * SR)) ** 2), .01, .008) * .32, 10.54, .8)
for i in range(16): put('fx', tick(2000 + 200 * i, .005), 10.55 + .38 * (1 - (1 - i / 16) ** 2), .14 + .018 * i, rng.uniform(-.6, .6))
# into customers
K(11, 1, True); put('music', stab([m + 12 for m in F] + [41], .5), 11, .75); put('drums', CLAP, 11, .5); put('fx', bell(84, .7), 11.02, .30, .3)
put('drums', CH, 11.25, .2, .3); K(11.25, .45); put('drums', CH, 11.375, .2, -.3); K(11.5, .7); put('music', stab([m + 12 for m in G], .14), 11.5, .5)
for i in range(110): u = rng.uniform(); put('fx', tick(rng.uniform(3000, 8500), .004), 11.56 + .38 * u, .05 + .08 * u, rng.uniform(-.9, .9)); 
put('air', riser(.42, 600, 11000), 11.54, .42); r = bell(91, .5)[: int(.42 * SR)][::-1]; put('fx', r, 11.53, .28)
# the mark, the name, the promise
K(12, 1.05, True); put('drums', boom(2.4, 105, 32.7), 12, .75); put('drums', hp(noise(1.8), 5200) * np.exp(-tt(1.8) / .42), 12, .15)
K(12.5, .85); put('drums', CLAP, 12.5, .45); put('music', stab([60, 67, 72, 76, 83], .5), 12, .55); put('music', stab([60, 64, 67, 72, 79], .55), 12.5, .48)
n = int(3.0 * SR); t = tt(3.0); pad = np.zeros((n, 2))
for m in (48, 55, 60, 64, 71, 74):
	for det, p in ((-.07, -.8), (.07, .8), (0, 0)): s = lp(saw(hz(m + det), n, rng.uniform()), 1500); pad[:, 0] += s * (1 - p) / 2; pad[:, 1] += s * (1 + p) / 2
put('music', pad * (np.minimum(1, t / .03) * np.exp(-t / 1.25) * np.minimum(1, (3 - t) / .5))[:, None] / 6, 12.0, .34)
for t, m, p in ((12.0, 84, .3), (12.5, 79, -.3), (13.0, 88, .3), (13.075, 91, -.2), (13.15, 95, .2), (13.225, 96, 0), (14.0, 84, .25), (14.0, 91, -.25)): put('music', bell(m, .9, .7), t, .27, p)
for i in range(9): put('fx', key(), 13.5 + .035 * i, .28, -.2 + .05 * i)
put('fx', mouse(), 13.86, .5); put('drums', boom(.8, 70, 38), 13.0, .28); put('drums', boom(.8, 70, 38), 14.0, .24)

# --- mix ------------------------------------------------------------------------------------------------
pump = np.ones(N)
for t, g in kicks: i = int(t * SR); m = min(int(.3 * SR), N - i); pump[i:i + m] = np.minimum(pump[i:i + m], 1 - .62 * g * np.exp(-tt(.3)[:m] / .085))
fx = lambda x, *b: Pedalboard(list(b))(x.T.astype(np.float32), SR).T.astype(float)
bus['bass'] *= pump[:, None]; bus['music'] *= (.25 + .75 * pump)[:, None]; bus['air'] *= (.5 + .5 * pump)[:, None]
music = fx(bus['music'], HighpassFilter(140), Reverb(room_size=.45, damping=.5, wet_level=.16, dry_level=.9, width=1.0))
sfx = fx(bus['fx'] + bus['air'] * .8, HighpassFilter(120), Reverb(room_size=.3, damping=.6, wet_level=.10, dry_level=.95, width=1.0))
drums = fx(bus['drums'], Compressor(threshold_db=-10, ratio=2.5, attack_ms=8, release_ms=90))
mix = drums * .74 + bus['bass'] * .85 + music * .82 + sfx * .80
mix = fx(mix, HighpassFilter(28), HighShelfFilter(9000, 1.5), Compressor(threshold_db=-12, ratio=2, attack_ms=15, release_ms=120))[: int(END * SR)]
mix[-int(.35 * SR):] *= np.linspace(1, 0, int(.35 * SR))[:, None] ** 1.5
meter = pyloudnorm.Meter(SR)
mix = fx(mix * 10 ** ((-19 - meter.integrated_loudness(mix)) / 20), Limiter(threshold_db=-4, release_ms=80))
mix *= 10 ** ((-14 - meter.integrated_loudness(mix)) / 20)
peak = np.abs(signal.resample_poly(mix, 4, 1, axis=0)).max()
if peak > 10 ** (-1 / 20): mix *= 10 ** (-1 / 20) / peak
sf.write(os.path.join(here, '.build', 'sound.wav'), mix, SR, subtype='PCM_24')
print(f'{meter.integrated_loudness(mix):.1f} LUFS, true peak {20 * np.log10(np.abs(signal.resample_poly(mix, 4, 1, axis=0)).max()):.1f} dB')
if os.environ.get('REPORT'):
	for a in np.arange(0, 15, .5):
		i, j = int(a * SR), int((a + .5) * SR); db = lambda x: 20 * np.log10(np.sqrt((x[i:j] ** 2).mean()) + 1e-6); print(f'{a:5.1f}  drums {db(drums):6.1f}  bass {db(bus["bass"]):6.1f}  music {db(music):6.1f}  fx {db(sfx):6.1f}  mix {db(mix):6.1f}')
