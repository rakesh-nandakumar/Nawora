# The launch film's score and sound design, synthesised from nothing on the film's own timeline:
# 150 beats a minute, F minor, one hit for every cut in film.js. Output: .build/score.wav
#   pip install numpy scipy soundfile pedalboard pyloudnorm && python3 score.py
import os
import numpy as np, soundfile as sf, pyloudnorm
from scipy import signal
from pedalboard import Pedalboard, Reverb, Compressor, HighpassFilter, LowpassFilter, Limiter, Delay, Distortion, Chorus, HighShelfFilter
here = os.path.dirname(os.path.abspath(__file__)); os.makedirs(os.path.join(here, '.build'), exist_ok=True)
SR, BEAT, BAR, END = 48000, .4, 1.6, 50.4
N = int((END + 2) * SR); rng = np.random.default_rng(3)
B = lambda bar, beat=0: bar * BAR + beat * BEAT
T = lambda d: np.arange(int(d * SR)) / SR
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
bus = {k: np.zeros((2, N), np.float32) for k in ('drum', 'bass', 'synth', 'lead', 'fx', 'sub')}
def put(b, t, x, g=1., pan=0.):
	i = int(round(t * SR)); x = np.atleast_2d(x)
	if x.shape[0] == 1: x = np.vstack([x * np.cos((pan + 1) * np.pi / 4) * 1.414, x * np.sin((pan + 1) * np.pi / 4) * 1.414])
	if i < 0: x = x[:, -i:]; i = 0
	n = min(x.shape[1], N - i)
	if n > 0: bus[b][:, i:i + n] += g * x[:, :n]
def filt(x, f, kind='low', o=2): return signal.sosfilt(signal.butter(o, np.clip(np.array(f) / (SR / 2), 1e-4, .98), kind, output='sos'), x)
def sweep(x, f0, f1, q=.35, kind='band', curve=1.): # a filter that moves, in short overlapping blocks
	n = len(x); L = 1024; w = np.hanning(2 * L); y = np.zeros(n + 2 * L); xp = np.concatenate([np.zeros(L), x, np.zeros(2 * L)]); F = np.fft.rfftfreq(2 * L, 1 / SR) + 1
	for i in range(0, n + L, L):
		fc = f0 * (f1 / f0) ** (min(1, i / n) ** curve); r = np.log2(F / fc)
		H = np.exp(-(r / q) ** 2 / 2) if kind == 'band' else 1 / (1 + (F / fc) ** 4) if kind == 'low' else 1 / (1 + (fc / F) ** 4)
		s = np.fft.irfft(np.fft.rfft(xp[i:i + 2 * L] * w) * H); y[i:i + 2 * L] += s[:max(0, min(2 * L, len(y) - i))]
	return y[L:L + n]
noise = lambda d: rng.standard_normal(int(d * SR))
fade = lambda x, a=.003, r=.01: x * np.minimum(1, np.arange(len(x)) / (a * SR + 1)) * np.minimum(1, np.arange(len(x))[::-1] / (r * SR + 1))

# --- instruments ---
def kick(p=1.): t = T(.42); return fade(np.tanh(2.2 * np.sin(2 * np.pi * (46 * t + 22 * (1 - np.exp(-t * 26)) * p * .28 * 5 / 5 + 3.2 * (1 - np.exp(-t * 160)))) * np.exp(-t * 8.5)) + .25 * filt(noise(.42), 3000, 'high') * np.exp(-t * 260), .0005)
def clap(): t = T(.35); n = filt(noise(.35), [900, 7500], 'band'); e = sum(np.where(t >= d, np.exp(-(t - d) * k), 0) for d, k in ((0, 130), (.011, 130), (.023, 130), (.034, 17))); return fade(n * e * .8 + .35 * np.sin(2 * np.pi * 190 * t) * np.exp(-t * 34), .0005)
def hat(o=False): t = T(.25 if o else .06); return fade(filt(noise(len(t) / SR + .0001)[:len(t)], 8200, 'high', 4) * np.exp(-t * (15 if o else 75)), .0005)
def b808(m, d, glide=0): t = T(d); f = hz(m) * 2 ** (glide / 12 * np.minimum(1, t / max(d * .5, .01))) * (1 + 1.4 * np.exp(-t * 55)); s = np.sin(2 * np.pi * np.cumsum(f) / SR); return fade(np.tanh(2.6 * s * np.exp(-t * 1.1)) * .75, .002, .03)
def reese(m, d): t = T(d); s = sum(signal.sawtooth(2 * np.pi * hz(m) * x * t + p) for x, p in ((1, 0), (1.007, 1), (.993, 2), (2.003, 3))); return fade(np.tanh(sweep(s, 300, 1500, kind='low') * .8), .004, .02)
def saws(ms, d, cut=6000, det=.012, a=.01, r=.12):
	t = T(d); L = np.zeros(len(t)); R = np.zeros(len(t))
	for m in ms:
		for k in range(7): f = hz(m) * (1 + det * (k - 3) / 3); s = signal.sawtooth(2 * np.pi * f * t + rng.random() * 6.28); q = k / 6; L += s * (1 - q * .8); R += s * (.2 + q * .8)
	x = np.vstack([filt(L, cut), filt(R, cut)]) / (len(ms) * 3); return np.vstack([fade(x[0], a, r), fade(x[1], a, r)])
def pluck(m, d=.35, br=5000): t = T(d); s = signal.sawtooth(2 * np.pi * hz(m) * t) * .5 + signal.square(2 * np.pi * hz(m) * 1.003 * t) * .35; return fade(sweep(s, br, 260, kind='low', curve=.4) * np.exp(-t * 9), .001)
def bell(m, d=2.): t = T(d); f = hz(m); return fade(sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * k) for r, a, k in ((1, 1, 2.6), (2.76, .5, 4.5), (5.4, .28, 8), (8.93, .12, 14))), .001) * .6
def boom(d=2.6, f=34): t = T(d); return fade(np.tanh(2.4 * np.sin(2 * np.pi * (f * t + 7 * (1 - np.exp(-t * 14)))) * np.exp(-t * 1.7)) + .9 * sweep(noise(d), 5200, 120, kind='low', curve=.35) * np.exp(-t * 3.4) * .5, .0005, .2)
def slam(): t = T(.5); return fade(np.tanh(3 * np.sin(2 * np.pi * (58 * t + 5 * (1 - np.exp(-t * 40)))) * np.exp(-t * 11)) * .8 + filt(noise(.5), [250, 3800], 'band') * np.exp(-t * 28) * .9 + filt(noise(.5), 5000, 'high') * np.exp(-t * 90) * .6, .0003)
def whoosh(d, up=True, lo=250, hi=7000): t = np.linspace(0, 1, int(d * SR)); e = t ** 2.2 if up else (1 - t) ** 2; x = sweep(noise(d), lo if up else hi, hi if up else lo, q=.6) * e; y = sweep(noise(d), lo if up else hi, hi if up else lo, q=.6) * e; return np.vstack([fade(x * .8 + y * .3), fade(y * .8 + x * .3)]) * 1.6
def riser(d, m0=41, m1=65): t = T(d); k = t / d; f = hz(m0 + (m1 - m0) * k ** 1.6); s = sum(signal.sawtooth(2 * np.pi * np.cumsum(f * x) / SR) for x in (1, 1.008, .992, 1.5)); return fade(sweep(s, 300, 9000, kind='low') * k ** 1.7 * .4, .01, .004)
def braam(m, d=1.6): x = saws([m - 12, m, m + 7], d, 1500, .02, .01, .4); t = T(d); return np.tanh(x * 3.2) * np.exp(-t * 1.5)
def tick(f=2500, d=.03): t = T(d); return fade(np.sin(2 * np.pi * f * t) * np.exp(-t * 160) + .4 * filt(noise(d + .001)[:len(t)], 4000, 'high') * np.exp(-t * 300), .0003)
def pop(m): t = T(.16); return fade(np.sin(2 * np.pi * np.cumsum(hz(m) * (1 + 1.6 * np.exp(-t * 60))) / SR) * np.exp(-t * 24), .001)
def rev(x): return x[..., ::-1]

K, C, H, O = kick(), clap(), hat(), hat(True); kicks = []
def k(t, g=1.): put('drum', t, K, .95 * g); kicks.append(t)
CH = [[53, 56, 60, 63], [49, 53, 56, 60], [56, 60, 63, 67], [51, 55, 58, 65]]; RT = [29, 25, 32, 27] # Fm9 Db Ab Eb
chord = lambda b: CH[int(b) % 4]; root = lambda b: RT[int(b) % 4]

# --- 0: every screen: a wall of pixels switching on
put('fx', 0, slam(), .8); put('sub', 0, boom(1.4), .55)
for i in range(64): t = .04 + i * .0245; put('fx', t, tick(700 * 2 ** rng.integers(0, 4) * [1, 1.189, 1.498][i % 3], .024), .16 + .1 * i / 64, rng.uniform(-.9, .9))
for i in range(8): put('lead', i * .2, pluck([65, 72, 77, 72, 68, 75, 80, 75][i], .25, 7000), .3, (-1) ** i * .5)
put('synth', 0, saws([41, 53, 60], 1.6, 900, .015, .3, .05), .35); put('fx', .8, whoosh(.8), .5)
# --- 1: every page: the press
for i, g in enumerate([1, .4, .7, .4]): put('fx', B(1, i), slam(), .75 * g + .1); put('drum', B(1, i + .5), filt(clap(), 2500, 'high'), .35)
for i in range(16): put('fx', B(1, i / 4), filt(noise(.03), [1800, 5200], 'band') * np.exp(-T(.03) * 120), .5 if i % 4 else .8, -.4 + .8 * (i % 2))
put('synth', B(1), saws([49, 53, 56, 60], 1.6, 1800, .015, .02, .05), .5); put('fx', B(1, 2), whoosh(.8), .5); put('bass', B(1), b808(25 + 12, 1.5), .5)
# --- 2: starts with / one dot
put('fx', B(2), slam(), 1.); put('synth', B(2), braam(41, .8), .5); put('sub', B(2), boom(1.), .5)
put('fx', B(2, 2), slam(), .8); put('lead', B(2, 2), bell(77, 2.4), .6); put('lead', B(2, 2), bell(84, 2.), .25); put('sub', B(2, 2), boom(1.6, 40), .7)
# --- 3: the fall
d = 1.72; t = T(d); put('fx', B(4) - d, fade(np.sin(2 * np.pi * np.cumsum(hz(89 - 36 * (t / d) ** 1.4)) / SR) * (.25 + .75 * t / d), .05, .02), .13)
put('fx', B(3), whoosh(1.56, True, 150, 9000), 1.1); put('synth', B(3), riser(1.55), .8)
for i in range(22): x = 1 - (1 - i / 22) ** 1.8; put('drum', B(3) + x * 1.5, filt(clap(), 1200, 'high'), .1 + .3 * i / 22)
# --- 4–5: the hit, in slow motion
def hit(t, g=1.): put('sub', t, boom(3.2, 32), 1.15 * g); put('fx', t, slam(), 1.1 * g); put('synth', t, braam(41, 2.4), .75 * g); c = filt(noise(2.6), 3500, 'high') * np.exp(-T(2.6) * 1.7); put('fx', t, np.vstack([c, np.roll(c, 700)]), .3 * g)
hit(B(4))
for i in range(120): u = rng.random() ** 1.6 * 2.9; put('lead', B(4) + .1 + u, bell(rng.choice([77, 80, 84, 87, 89, 92, 96]), .7), .05 + .05 * rng.random(), rng.uniform(-1, 1)) # droplets
put('synth', B(4), saws([41, 48, 56], 3.2, 700, .02, .4, .3), .5)
for i in range(4): put('sub', B(5, i), b808(29, .3), .35 + .1 * i)
put('fx', B(5), whoosh(1.6, True, 200, 9000), .8); put('synth', B(5), riser(1.6, 41, 65), .5)
for i in range(16): put('drum', B(5, i / 4), C, .06 + .4 * (i / 16) ** 2)

# --- a groove for any run of bars ---
MOT = [65, 68, 72, 75, 72, 68, 63, 67]
def groove(b0, bars, kind, oct=0, up=0):
	for b in range(bars):
		s = b0 + b; c = chord(s - 6); r = root(s - 6)
		if kind == 'half':
			for x, g in ((0, 1), (1.5, .7), (2.75, .6)): k(B(s, x), g)
			put('drum', B(s, 2), C, .85)
			for i in range(16): put('drum', B(s, i / 4), H, .2 + .12 * (i % 2 == 0), .3)
			if b % 2: [put('drum', B(s, 3 + i / 6), H, .28, -.3) for i in range(6)]
			put('bass', B(s), b808(r + 12, .55), .8); put('bass', B(s, 1.5), b808(r + 12, .45), .7); put('bass', B(s, 2.75), b808(r + 12, .5, 5 if b % 2 else 0), .7)
		if kind == 'drive':
			for i in range(4): k(B(s, i)); put('drum', B(s, i + .5), O, .32)
			for x in (1, 3): put('drum', B(s, x), C, .75)
			for i in range(16): put('drum', B(s, i / 4), H, .22 + .1 * (i % 4 == 2), .4 * (-1) ** i)
			for i in range(8):
				if i % 2: put('bass', B(s, i / 2), reese(r + 12, .19), .55)
				put('bass', B(s, i / 2 + .25), reese(r + 12 + (12 if i % 4 == 3 else 0), .09), .4)
			for i in range(16): put('lead', B(s, i / 4), pluck(c[[0, 2, 1, 3, 2, 0, 3, 1][i % 8]] + 12 + 12 * ((i // 4) % 2), .22, 3000 + 250 * i + 800 * b), .26, .6 * (-1) ** i)
		if kind == 'bounce':
			for x, g in ((0, 1), (1, .9), (2, 1), (2.75, .7), (3, .9)): k(B(s, x), g)
			for x in (1, 3): put('drum', B(s, x), C, .85)
			for i in range(8): put('drum', B(s, i / 2 + .25), H, .3, .3); put('drum', B(s, i / 2), tick(5200, .02), .25, -.5)
			for x, n in ((0, 0), (.75, 0), (1.5, 12), (2.25, 0), (3, 7), (3.5, 12)): put('bass', B(s, x), np.tanh(b808(r + 12 + n, .24) * 1.6), .62)
			for x in (0, .75, 1.5, 2.5, 3.25): put('synth', B(s, x), saws([n + 12 for n in c], .2, 5200, .014, .004, .06), .62)
		if kind == 'anthem':
			for i in range(4): k(B(s, i)); put('drum', B(s, i + .5), O, .4)
			for x in (1, 3): put('drum', B(s, x), C, .95)
			for i in range(16): put('drum', B(s, i / 4), H, .24, .3 * (-1) ** i)
			put('synth', B(s), saws([n + up for n in c] + [c[0] + 12, c[2] + 12], BAR, 7500, .016, .006, .05), 1.0)
			for i in range(8): put('bass', B(s, i / 2), np.tanh(b808(r + 12, .19) * 1.5) if i % 2 else b808(r + 12, .19), .66)
			for i, m in enumerate([72, 0, 75, 77, 0, 80, 79, 75] if b % 2 == 0 else [72, 0, 68, 72, 0, 75, 77, 84]):
				if m: put('lead', B(s, i / 2), saws([m, m + 12], .24, 9000, .008, .004, .08), .42)
# --- 6–7: the name; the dot bounces on every beat
hit(B(6), .6); groove(6, 2, 'half')
for i in range(8): put('lead', B(6, i), bell(MOT[i] + 12, 1.2), .34, -.6 + i * .17); put('lead', B(6, i), pluck(MOT[i], .5, 6000), .4)
for b in (6, 7): put('synth', B(b), saws(chord(b - 6), BAR, 2200, .015, .02, .1), .6)
# --- 8–9: the island
put('fx', B(8), whoosh(1.25, True, 180, 5000), 1.1); put('synth', B(8), saws(chord(2), BAR, 3000, .02, .2, .1), .7); put('synth', B(9), saws(chord(3), BAR, 3600, .02, .02, .1), .7)
for i in range(16): put('lead', B(8, i / 4), pluck([56, 60, 63, 67, 68, 72, 75, 79][i % 8] + 12 * (i // 8), .3, 2500 + 300 * i), .28, np.sin(i))
W = B(8) + 1.3; hit(W, .55); put('lead', W, bell(80, 2.5), .5); put('lead', W + .4, bell(84, 2), .3); put('lead', W + .8, bell(87, 2), .25)
for x in (0, .1, .2): put('fx', B(8, 3) + x, slam(), .4)
for x, g in ((1.0, .7), (2, 1), (2.75, .7), (3.5, .8)): k(B(9, x), g)
put('drum', B(9, 2), C, .8); [put('drum', B(9, 2 + i / 8), C, .1 + .3 * i / 16) for i in range(16)]
put('fx', B(9), whoosh(1.6, True, 200, 10000), .8); put('synth', B(9, 2), riser(.8, 53, 77), .6)
# --- 10–12: Innovations, flat out
hit(B(10), .8); groove(10, 3, 'drive')
for i in range(12): put('fx', B(10, i), whoosh(.3, False, 300, 6500), .3 + .1 * (i in (0, 1, 8, 10)), .6 * (-1) ** i)
for i in (0, 1, 8, 10): put('synth', B(10, i), braam(41, .5), .35)
put('fx', B(12, 2), whoosh(.8, True, 300, 11000), .9); put('synth', B(12, 2), riser(.8, 53, 77), .5)
# --- 13–15: Media, all bounce
hit(B(13), .7); groove(13, 3, 'bounce')
for i in range(5): t = B(13, 2 * i); put('fx', t, whoosh(.22, False, 500, 8000), .5); [put('lead', t + j * .028, pop([65, 68, 72, 77, 80, 84][j]), .32, -.5 + j * .2) for j in range(6)]
for i in range(26): put('fx', B(15, 3) + i * .4 / 26, pop(60 + i), .05 + .012 * i, rng.uniform(-.8, .8)) # the dots close
# --- 16–18: Printing, the press as a drum kit
hit(B(16), .5); put('synth', B(16), saws(chord(2), BAR, 1500, .02, .01, .2), .6); put('bass', B(16), b808(32 + 12, .9), .7)
for i in range(4): put('fx', B(16, i), slam(), .5); put('lead', B(16, i), bell([68, 72, 75, 79][i], 1.4), .35, [.6, .2, -.2, -.6][i])
for i in range(50): put('fx', B(16, 2.2) + rng.random() * .75, pop(rng.integers(55, 86)), .13, rng.uniform(-1, 1))
put('fx', B(16, 2), whoosh(.8), .7)
for i in range(4): put('fx', B(17, i), slam(), 1.); put('sub', B(17, i), boom(.5, 44), .5); put('synth', B(17, i), saws(chord(3)[:i + 1], BEAT, 2500 + 900 * i, .014, .004, .05), .6)
for i in range(4): put('fx', B(18, i), slam(), 1.05); k(B(18, i)); put('drum', B(18, i), C, .5); put('synth', B(18, i), saws([[53, 56, 60], [56, 60, 63], [58, 61, 65], [60, 64, 67]][i], .3, 6500, .015, .003, .08), .85); put('bass', B(18, i), b808([29, 32, 34, 36][i] + 12, .3), .7)
for i in range(32): b = B(17, i / 4); put('fx', b, filt(noise(.03), [1800, 5200], 'band') * np.exp(-T(.03) * 120), .55 if i % 4 == 2 else .3, .5 * (-1) ** i)
for i in range(26): put('fx', B(18, 3) + i * .4 / 26, pop(70 - i), .05 + .012 * i, rng.uniform(-.8, .8))
# --- 19–20: three marks, then one
for i, m in enumerate((53, 56, 60)): put('sub', B(19, i), boom(1.2, 38), .7); put('fx', B(19, i), slam(), .6); put('synth', B(19, i), saws([m, m + 12, m + 7], 1.6 - i * .2, 2600, .016, .004, .5), .75, ); put('lead', B(19, i), bell(m + 24, 2), .5, -.6 + .6 * i)
put('synth', B(20), saws(chord(1), 1.5, 3000, .02, .3, .02), .6); put('synth', B(20), riser(1.52, 41, 77), .9); put('fx', B(20), whoosh(1.52, True, 150, 12000), 1.1)
for i in range(24): x = 1 - (1 - i / 24) ** 1.7; put('drum', B(20) + x * 1.5, C, .06 + .45 * (i / 24) ** 2)
# --- 21–24: one website, the anthem
hit(B(21), 1.); groove(21, 4, 'anthem')
for x in (3.2, 4.4, 5.4, 6.4): put('fx', B(21, x), whoosh(.45, True, 400, 7000), .45)
put('fx', B(23), whoosh(.7, False, 200, 8000), .8); hit(B(24), .7); put('fx', B(23, 2), whoosh(.8, True, 300, 11000), .7)
# --- 25: everything falls back into the dot
x = rev(saws([53, 56, 60, 63, 68], 1.2, 7000, .02, .3, .01)); t = T(1.2); put('synth', B(25), x * (t / 1.2) ** 1.5, 1.1); put('fx', B(25), whoosh(1.2, True, 120, 10000), 1.2); put('fx', B(25), rev(boom(1.2, 36)), .5)
put('lead', B(25, 3), bell(77, .5), .3); put('sub', B(25, 3), b808(29, .12), .4)
# --- 26–end: the mark
hit(B(26), 1.25)
for b, c in enumerate(([41, 53, 60, 63, 68], [37, 49, 56, 60, 65], [44, 56, 60, 63, 68], [39, 51, 58, 63, 67])): put('synth', B(26 + b), saws(c, BAR + .1, 2600 + 500 * b, .016, .02 if b == 0 else .06, .15), .8); put('bass', B(26 + b), b808([29, 25, 32, 27][b] + 12, 1.5), .55)
for b in range(4): k(B(26 + b), .9); put('drum', B(26 + b, 2), C, .6); k(B(26 + b, 2.75), .5); [put('drum', B(26 + b, i / 2), H, .16, .3) for i in range(8)]
for i, m in enumerate([77, 80, 84, 87, 84, 80, 75, 79, 80, 84, 87, 92, 91, 87, 82, 79]): put('lead', B(26, i), bell(m, 1.8), .26, .5 * np.sin(i * 1.3))
put('fx', B(27) - .25, whoosh(.45, True, 300, 8000), .7); put('fx', B(27) + .1, slam(), .6)
for i in range(9): put('fx', B(28) + i * .055, tick(1900 + 140 * (i % 3), .03), .5, .1) # typing the address
put('fx', B(28), slam(), .5); put('lead', B(29), bell(89, 2.4), .3)
t0 = B(30); hit(t0, .55); put('synth', t0, saws([41, 53, 60, 65, 68, 72], 1.6, 3000, .016, .01, 1.2), .9); put('lead', t0, bell(77, 2), .4); put('lead', t0, bell(84, 2), .3)

# --- mix ---
duck = np.ones(N)
for q in kicks: i = int(q * SR); n = int(.26 * SR); e = 1 - .72 * np.exp(-np.arange(n) / SR * 16) ; duck[i:i + n] = np.minimum(duck[i:i + n], e[:max(0, N - i)])
fxs = {'drum': [Compressor(-14, 3, 4, 80), HighShelfFilter(9000, 1.5)], 'bass': [HighpassFilter(30), Distortion(4), LowpassFilter(3800)], 'sub': [LowpassFilter(5200)], 'synth': [HighpassFilter(110), Chorus(.6, .2, 7, 0, .3), Reverb(.55, .5, .22, .85, 1.)], 'lead': [HighpassFilter(250), Delay(.3, .32, .22), Reverb(.75, .4, .3, .8, 1.)], 'fx': [HighpassFilter(35), Reverb(.5, .5, .14, .9, 1.)]}
gain = {'drum': .95, 'bass': .39, 'sub': .34, 'synth': 1.05, 'lead': 1.15, 'fx': .36}
mix = np.zeros((2, N))
for n, x in bus.items():
	y = Pedalboard(fxs[n])(x.astype(np.float32), SR) * gain[n]
	if n in ('bass', 'synth', 'sub'): y = y * (duck if n != 'sub' else np.sqrt(duck))
	y = np.tanh(y * .9) / .9; mix += y # each bus rounds off its own peaks
low = signal.sosfiltfilt(signal.butter(2, 120 / (SR / 2), output='sos'), mix); mix = mix - low + low.mean(0) # the low end is mono
end = int(END * SR); mix = mix[:, :end]
# the shape of the whole: quiet before each drop, full after it (seconds, dB)
SHAPE = [(0, 0), (1.55, -1.5), (1.6, -1.5), (3.15, -2), (3.2, -1.5), (4.8, -7), (6.3, -2), (6.4, 1.5), (7.2, -3), (8, -5), (9.5, -2), (9.6, -.5), (12.7, -.5), (12.8, -5), (14, -3), (14.1, 0), (15.9, -1.5), (16, .5), (20.7, .5), (20.8, .5), (25.5, .5), (25.6, -2), (27.1, -2), (27.2, -.5), (30.3, -.5), (30.4, -2.5), (32, -6), (33.5, -1.5), (33.6, 1.5), (39.9, 1.5), (40, -4), (41.1, -2), (41.2, -8), (41.55, -8), (41.6, 2), (43, -2), (43.2, -1), (48, -1.5), (50.4, -2)]
mix = mix * 10 ** (np.interp(np.arange(end) / SR, *zip(*SHAPE)) / 20)
mix = Pedalboard([HighpassFilter(28), Compressor(-10, 1.6, 20, 200)])(mix.astype(np.float32), SR).astype(np.float64)
for a, b in ((B(4) - .045, B(4)), (B(21) - .05, B(21)), (B(26) - .16, B(26))): mix[:, int(a * SR):int(b * SR)] *= np.linspace(1, 0, int(b * SR) - int(a * SR)) ** .5 # a breath before the biggest hits
mix[:, -int(1.0 * SR):] *= np.linspace(1, 0, int(1.0 * SR)) ** 1.4
from scipy.ndimage import minimum_filter1d, uniform_filter1d
def limit(x, ceil): # look-ahead limiter on 4x oversampled peaks
	pk = np.abs(signal.resample_poly(x, 4, 1, axis=1)).max(0)[:x.shape[1] * 4].reshape(-1, 4).max(1); g = np.minimum(1, ceil / np.maximum(pk, 1e-9)); w = int(.006 * SR); return x * uniform_filter1d(minimum_filter1d(g, 2 * w), w)
M = pyloudnorm.Meter(SR); g = 1.
for _ in range(5): y = limit(mix * g, .86); l = M.integrated_loudness(y.T); g *= 10 ** ((-13 - l) / 20)
mix = y
print('loudness', round(l, 1), 'LUFS, peak', round(float(np.abs(mix).max()), 2))
sf.write(os.path.join(here, '.build', 'score.wav'), mix.T, SR, subtype='PCM_24')
P = lambda a, b: 10 * np.log10((signal.sosfilt(signal.butter(4, [a / (SR / 2), b / (SR / 2)], 'band', output='sos'), mix.mean(0)) ** 2).mean())
print('bands dB:', {f'{a}-{b}': round(P(a, b), 1) for a, b in ((28, 60), (60, 120), (120, 250), (250, 1000), (1000, 4000), (4000, 9000), (9000, 18000))})
print('bars:', ' '.join(f'{b}:{20 * np.log10(np.sqrt((mix[:, int(B(b) * SR):int(B(b + 1) * SR)] ** 2).mean()) + 1e-9):.0f}' for b in range(31)))
