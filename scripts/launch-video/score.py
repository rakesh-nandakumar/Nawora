# The launch film's score and sound design, synthesised from nothing on the film's own timeline:
# F minor, about 129 beats a minute (film.js's clock, stretched by its SLOW), one hit for every cut. Output: .build/score.wav
#   pip install numpy scipy soundfile pedalboard pyloudnorm && python3 score.py
import os
import numpy as np, soundfile as sf, pyloudnorm
from scipy import signal
from pedalboard import Pedalboard, Reverb, Compressor, HighpassFilter, LowpassFilter, Limiter, Delay, Distortion, Chorus, HighShelfFilter
here = os.path.dirname(os.path.abspath(__file__)); os.makedirs(os.path.join(here, '.build'), exist_ok=True)
S = 7 / 6; SR, BEAT, BAR, END = 48000, .4 * S, 1.6 * S, 44 * 1.6 * S # S turns the film's seconds into real ones
N = int((END + 2) * SR); rng = np.random.default_rng(3)
B = lambda bar, beat=0: bar * BAR + beat * BEAT
T = lambda d: np.arange(int(d * SR)) / SR
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
bus = {k: np.zeros((2, N), np.float32) for k in ('drum', 'bass', 'synth', 'lead', 'keys', 'fx', 'sub')}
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
def piano(m, d=2.6, v=1.):
	t = T(d); f = hz(m); x = sum(a * np.sin(2 * np.pi * f * n * np.sqrt(1 + 4e-4 * n * n) * t + n) * np.exp(-t * (.9 + .55 * n) * (f / 260) ** .4) for n, a in ((1, 1), (2, .55 * v), (3, .3 * v), (4, .2 * v), (5, .1 * v), (6, .07 * v), (7, .04 * v)))
	return fade(x * .5 + filt(noise(d), [300, 1800], 'band') * np.exp(-t * 90) * .12, .002, .2)
def strings(ms, d, cut=1800, a=.5, r=.5): t = T(d); return saws(ms, d, cut, .009, a * S, r * S) * (1 + .06 * np.sin(2 * np.pi * 5.1 * t))
def rev(x): return x[..., ::-1]

K, C, H, O = kick(), clap(), hat(), hat(True); kicks = []
def k(t, g=1.): put('drum', t, K, .95 * g); kicks.append(t)
CH = [[53, 56, 60, 63], [49, 53, 56, 60], [56, 60, 63, 67], [51, 55, 58, 65]]; RT = [29, 25, 32, 27] # Fm9 Db Ab Eb
chord = lambda b: CH[int(b) % 4]; root = lambda b: RT[int(b) % 4]

# The theme: two notes a bar over the four chords. It comes three times: for the name, for the news, for the mark.
THEME = [(72, 75), (77, 75), (72, 80), (79, 82)]
def theme(b0, bars, g=1., oct=0, soft=False):
	for b in range(bars):
		m, n = THEME[b % 4]; c = chord(b)
		for x, q in ((0, m), (2.5 if b % 2 == 0 else 2, n)): put('keys', B(b0 + b, x), piano(q + oct, 3.2, .6 if soft else 1.), g); put('keys', B(b0 + b, x), piano(q + oct - 12, 2.6, .5), .5 * g)
		for x, q in ((0, c[0] - 12), (1, c[2]), (1.5, c[1]), (3, c[3]), (3.5, c[2])): put('keys', B(b0 + b, x), piano(q, 2.2, .5), .3 * g, -.35)

# --- 0: Sri Lanka: a wall of pixels switching on
put('fx', 0, slam(), .7); put('sub', 0, boom(1.6), .5)
for i in range(64): t = .04 + i * .02 * S; put('fx', t, tick(700 * 2 ** rng.integers(0, 4) * [1, 1.189, 1.498][i % 3], .024), .16 + .1 * i / 64, rng.uniform(-.9, .9))
put('synth', 0, strings([41, 53, 60], BAR * 1.1, 900, .2, .2), .5); put('fx', B(0, 2), whoosh(BEAT * 2), .4)
# --- 1–2: it started with / one dot
put('fx', B(1), slam(), .8); put('sub', B(1), boom(1.6), .5); put('synth', B(1), strings([41, 53, 56, 60], BAR, 1200, .1, .3), .6); put('keys', B(1), piano(65, 3), .8); put('keys', B(1, 1.5), piano(68, 3), .7); put('fx', B(1, 1.5), slam(), .3); put('keys', B(1, 3), piano(72, 2.4), .6)
put('fx', B(2), slam(), .8); put('lead', B(2), bell(77, 2.8), .6); put('lead', B(2), bell(84, 2.4), .25); put('sub', B(2), boom(2., 40), .75); put('synth', B(2), strings([37, 49, 56, 60], BAR, 1500, .05, .2), .6); put('keys', B(2), piano(77, 3), .7); put('sub', B(2, 2), b808(29, .3), .4)
# --- 3: the fall
d = 1.72 * S; t = T(d); put('fx', B(4) - d, fade(np.sin(2 * np.pi * np.cumsum(hz(89 - 36 * (t / d) ** 1.4)) / SR) * (.25 + .75 * t / d), .05, .02), .13)
put('fx', B(3), whoosh(1.56 * S, True, 150, 9000), 1.1); put('synth', B(3), riser(1.55 * S), .7)
for i in range(22): x = 1 - (1 - i / 22) ** 1.8; put('drum', B(3) + x * 1.5 * S, filt(clap(), 1200, 'high'), .08 + .25 * i / 22)
# --- 4–5: the hit, in slow motion
def hit(t, g=1.): put('sub', t, boom(3.2, 32), 1.15 * g); put('fx', t, slam(), 1.1 * g); put('synth', t, braam(41, 2.4), .75 * g); c = filt(noise(2.6), 3500, 'high') * np.exp(-T(2.6) * 1.7); put('fx', t, np.vstack([c, np.roll(c, 700)]), .3 * g)
hit(B(4))
for i in range(120): u = rng.random() ** 1.6 * 2.9 * S; put('lead', B(4) + .1 + u, bell(rng.choice([77, 80, 84, 87, 89, 92, 96]), .7), .05 + .05 * rng.random(), rng.uniform(-1, 1)) # droplets
put('synth', B(4), strings([41, 48, 56, 60], BAR * 2, 1100, .5, .3), .7)
for i in range(4): put('sub', B(5, i), b808(29, .3), .35 + .1 * i)
put('fx', B(5), whoosh(BAR, True, 200, 9000), .7); put('synth', B(5), riser(BAR, 41, 65), .4)

# --- a groove for any run of bars ---
MOT = [65, 68, 72, 75, 72, 68, 63, 67]
def groove(b0, bars, kind, oct=0, up=0):
	for b in range(bars):
		s = b0 + b; c = chord(b); r = root(b)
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
# --- 6–8: the name
hit(B(6), .6); groove(6, 3, 'half'); theme(6, 3, 1.)
for b in range(3): put('synth', B(6 + b), strings(chord(b), BAR * 1.08, 2000 + 300 * b, .1, .2), .85)
for i in range(6): put('fx', B(6) + (.42 + i * .07) * S, slam(), .3, -.6 + i * .24) # the letters stand up
put('lead', B(7, 2), bell(84, 2.4), .4)
# --- 9–10: the island
put('fx', B(9), whoosh(1.25 * S, True, 180, 5000), 1.); put('synth', B(9), strings(chord(3), BAR, 2600, .2, .1), .8); put('synth', B(10), strings(chord(2), BAR, 3000, .05, .2), .8)
for i in range(16): put('lead', B(9, i / 4), pluck([56, 60, 63, 67, 68, 72, 75, 79][i % 8] + 12 * (i // 8), .3, 2500 + 200 * i), .22, np.sin(i))
W = B(9) + 1.3 * S; hit(W, .55); put('lead', W, bell(80, 2.5), .5); put('lead', W + BEAT, bell(84, 2), .3); put('lead', W + 2 * BEAT, bell(87, 2), .25)
for x in (0, .1, .2): put('fx', B(9, 3) + x * S, slam(), .35)
for x, g in ((1.0, .7), (2, .9), (2.75, .6)): k(B(10, x), g)
put('drum', B(10, 2), C, .7); put('fx', B(10, 2), whoosh(BEAT * 2, True, 200, 9000), .6)
# --- 11–13: the news: the drums stop
put('sub', B(11), boom(2.4, 36), .5); put('fx', B(11), slam(), .3)
for x in range(0, 10, 2): put('sub', B(11, x), b808(29, .22), .5); put('sub', B(11, x) + .17, b808(29, .2), .32) # a heartbeat
theme(11, 3, .95, 0, True)
for b in range(3): put('synth', B(11 + b), strings([[53, 60], [49, 56, 65], [56, 60, 63, 68]][b], BAR * 1.1, 900 + 600 * b, .4, .3), .6 + .15 * b)
put('fx', B(11, 2), slam(), .5); put('fx', B(12), slam(), .45)
for i in range(9): put('fx', B(12, 1 + i / 2), tick(1700 + 160 * (i % 3), .04), .95, .15 * (-1) ** i); put('lead', B(12, 1 + i / 2), pluck([65, 68, 72, 75, 77, 80, 84, 87, 89][i], .3, 4000), .3) # typing the address
put('fx', B(13, 2), slam(), .9); put('lead', B(13, 2), bell(89, 2), .6); put('sub', B(13, 2), boom(.9, 46), .6); put('synth', B(13, 2), riser(BEAT * 2, 53, 77), .8); put('fx', B(13, 2), whoosh(BEAT * 2, True, 200, 12000), 1.)
# --- 14–18: the site
hit(B(14), 1.); groove(14, 5, 'anthem')
for x in (3.2, 4.4, 5.4, 6.4): put('fx', B(14, x), whoosh(.45, True, 400, 7000), .45)
put('fx', B(16), whoosh(.9, False, 200, 8000), .7)
for x in (3, 3.5, 7, 7.5): put('fx', B(16, x), slam(), .45)
for x in (1.15, 2.55, 3.6): put('fx', B(16) + x * S, whoosh(.9, True, 300, 4000), .35) # the page scrolls
put('fx', B(18, 2), whoosh(BEAT * 2, True, 300, 11000), .8)
# --- 19–22: Innovations
hit(B(19), .8); groove(19, 4, 'drive')
for i in (0, 1, 3, 5, 7, 8, 9, 10, 11, 13): put('fx', B(19, i), whoosh(.3, False, 300, 6500), .35, .6 * (-1) ** i)
for i in (0, 1, 11, 13): put('synth', B(19, i), braam(41, .5), .35)
for b in range(4): put('synth', B(19 + b), strings(chord(b), BAR, 1600 + 300 * b, .05, .1), .4)
put('fx', B(22, 2), whoosh(BEAT * 2, True, 300, 11000), .9); put('synth', B(22, 2), riser(BEAT * 2, 53, 77), .5)
# --- 23–25: Media, all bounce
hit(B(23), .7); groove(23, 3, 'bounce')
for i in range(5): t = B(23, 2 * i); put('fx', t, whoosh(.22, False, 500, 8000), .5); [put('lead', t + j * .028, pop([65, 68, 72, 77, 80, 84][j]), .32, -.5 + j * .2) for j in range(6)]
for i in range(26): put('fx', B(25, 3) + i * BEAT / 26, pop(60 + i), .05 + .012 * i, rng.uniform(-.8, .8)) # the dots close
# --- 26–29: Printing, the press as a drum kit
hit(B(26), .5); put('synth', B(26), saws(chord(2), BAR, 1500, .02, .01, .2), .6); put('bass', B(26), b808(32 + 12, .9), .7)
for i in range(4): put('fx', B(26, i), slam(), .45); put('lead', B(26, i), bell([68, 72, 75, 79][i], 1.4), .35, [.6, .2, -.2, -.6][i])
for i in range(50): put('fx', B(26, 2.2) + rng.random() * .75 * S, pop(rng.integers(55, 86)), .13, rng.uniform(-1, 1))
put('fx', B(26, 2), whoosh(BEAT * 2), .7)
for i in range(4): put('fx', B(27, i), slam(), 1.); put('sub', B(27, i), boom(.5, 44), .5); put('synth', B(27, i), saws(chord(3)[:i + 1], BEAT, 2500 + 900 * i, .014, .004, .05), .6)
for i in range(4): b = B(28, 2 * i); put('fx', b, slam(), 1.); k(b); k(b + 1.5 * BEAT, .6); put('drum', b + BEAT, C, .75); put('synth', b, saws([[53, 56, 60], [56, 60, 63], [58, 61, 65], [60, 64, 67]][i], .5, 6000, .015, .003, .15), .85); put('synth', b + 1.5 * BEAT, saws([[53, 56, 60], [56, 60, 63], [58, 61, 65], [60, 64, 67]][i], .18, 5000, .015, .003, .06), .55); put('bass', b, b808([29, 32, 34, 36][i] + 12, .55), .7)
for i in range(48): b = B(27, i / 4); put('fx', b, filt(noise(.03), [1800, 5200], 'band') * np.exp(-T(.03) * 120), .55 if i % 4 == 2 else .3, .5 * (-1) ** i)
for i in range(26): put('fx', B(29, 3) + i * BEAT / 26, pop(70 - i), .05 + .012 * i, rng.uniform(-.8, .8))
# --- 30–31: three marks, then one
for i, m in enumerate((53, 56, 60)): put('sub', B(30, i), boom(1.2, 38), .7); put('fx', B(30, i), slam(), .6); put('synth', B(30, i), saws([m, m + 12, m + 7], 1.6 - i * .2, 2600, .016, .004, .5), .7); put('keys', B(30, i), piano(m + 19, 2.6), .8, -.4 + .4 * i); put('lead', B(30, i), bell(m + 24, 2), .4, -.6 + .6 * i)
put('synth', B(31), strings(chord(1), BAR * .95, 3000, .3, .02), .8); put('synth', B(31), riser(1.52 * S, 41, 77), .8); put('fx', B(31), whoosh(1.52 * S, True, 150, 12000), 1.)
for i in range(24): x = 1 - (1 - i / 24) ** 1.7; put('drum', B(31) + x * 1.5 * S, C, .05 + .35 * (i / 24) ** 2)
# --- 32–33: every page of it
hit(B(32), .9); groove(32, 2, 'anthem'); hit(B(33), .6); put('fx', B(32, 2), whoosh(BEAT * 2, True, 300, 11000), .6)
# --- 34: everything falls back into the dot
d = 3 * BEAT; x = rev(saws([53, 56, 60, 63, 68], d, 7000, .02, .3, .01)); t = T(d); put('synth', B(34), x * (t / d) ** 1.5, 1.); put('fx', B(34), whoosh(d, True, 120, 10000), 1.1); put('fx', B(34), rev(boom(d, 36)), .5)
put('lead', B(34, 3), bell(77, .6), .3); put('sub', B(34, 3), b808(29, .14), .4)
# --- 35–38: the mark, with the theme in full
hit(B(35), 1.25); theme(35, 4, 1.1)
for b in range(4): c = [root(b) + 12] + chord(b); put('synth', B(35 + b), strings(c + [chord(b)[2] + 12], BAR * 1.15, 2300 + 500 * b, .02 if b == 0 else .15, .3), 1.05); put('synth', B(35 + b), saws(c, BAR, 1800 + 500 * b, .014, .02, .2), .4); put('bass', B(35 + b), b808(root(b) + 12, 1.7), .55)
for b in range(4): k(B(35 + b), .9); put('drum', B(35 + b, 2), C, .55); b % 2 and k(B(35 + b, 2.75), .5)
for b in range(4): [put('lead', B(35 + b, x), saws([q, q + 12], 1.1, 5000, .008, .03, .4), .26) for x, q in ((0, THEME[b][0]), (2.5 if b % 2 == 0 else 2, THEME[b][1]))]
for i in range(6): put('fx', B(36) + (.05 + i * .07) * S, slam(), .28, -.6 + i * .24)
for i in range(9): put('fx', B(37) + (.22 + i * .055) * S, tick(1900 + 140 * (i % 3), .03), .5, .1)
put('fx', B(37), slam(), .45); put('lead', B(38), bell(89, 2.4), .3)
# --- 39: the dot lifts off
put('synth', B(39), strings(chord(0), BAR, 1400, .05, .1), .6); put('keys', B(39), piano(77, 3), .8); put('keys', B(39), piano(65, 3), .6); put('sub', B(39), boom(1.2, 40), .5)
for i in range(3): put('sub', B(39, i / 2), b808(29 + i, .16), .4)
d = 2.6 * BEAT; t = T(d); put('fx', B(39, 1.4), fade(np.sin(2 * np.pi * np.cumsum(hz(65 + 31 * (t / d) ** .8) * (1 + .006 * np.sin(2 * np.pi * 17 * t))) / SR) * (.9 - .5 * t / d), .06, .03), .16) # the whistle
put('fx', B(39, 1.4), whoosh(d, True, 300, 12000), 1.); put('synth', B(39, 1.4), riser(d, 44, 80), .5)
# --- 40–end: a new year. Fireworks, and Auld Lang Syne (traditional) in A flat
def burst(t, g, pan):
	put('sub', t, boom(1.5, 44), .55 * g); n = filt(noise(1.4), [500, 6000], 'band') * np.exp(-T(1.4) * 5); put('fx', t, fade(n, .001), .75 * g, pan)
	for i in range(int(46 * g)): put('fx', t + (.25 + 1.1 * rng.random() ** .8) * S, tick(rng.uniform(2200, 6500), .025), .3 * g * rng.uniform(.3, 1), float(np.clip(pan + rng.uniform(-.5, .5), -1, 1))) # crackle
hit(B(40), 1.1)
for x, g, pan in ((0, 1.1, 0), (2, .9, 0), (4, .55, -.6), (5, .5, .6), (7, .5, -.4), (8, .65, .4), (10, .5, -.6), (11, .5, .1), (12, .55, .6), (13.5, .45, -.3)): burst(B(40, x), g, pan)
for x, pan in ((3, -.6), (4, .6), (6, -.4), (7, .4), (9, -.6), (10, .1), (11, .6)): t = T(BEAT * .95); put('fx', B(40, x), fade(np.sin(2 * np.pi * np.cumsum(hz(82 + 14 * t / t[-1])) / SR) * np.exp(-t * 2), .03, .03), .035, pan)
AULD = [(-1, 75, 1), (0, 80, 1.5), (1.5, 80, .5), (2, 80, 1), (3, 84, 1), (4, 82, 1.5), (5.5, 80, .5), (6, 82, 1), (7, 84, 1), (8, 80, 1.5), (9.5, 80, .5), (10, 84, 1), (11, 87, 1), (12, 89, 2), (14, 87, 2)]
for x, m, l in AULD: t = B(40, x); put('keys', t, piano(m, 3), 1.05); put('keys', t, piano(m - 12, 2.6), .6); put('lead', t, bell(m, 2.2), .34, .3 * np.sin(x)); put('lead', t, saws([m, m - 12], l * BEAT, 4200, .008, .03, .25), .28)
for x, l, c in ((0, 4, [44, 56, 60, 63, 68]), (4, 4, [39, 55, 58, 63, 67]), (8, 4, [44, 56, 60, 63, 68]), (12, 2, [37, 56, 61, 65, 68]), (14, 2, [44, 56, 60, 63, 68])):
	put('synth', B(40, x), strings(c, l * BEAT * 1.12, 2900, .04, .3), 1.05); put('synth', B(40, x), saws(c[1:], l * BEAT, 2400, .014, .02, .2), .35); put('bass', B(40, x), b808(c[0], l * BEAT * .9), .55)
	for i, q in enumerate(c[1:] + c[3:1:-1]): i < l * 2 and put('keys', B(40, x + i / 2), piano(q, 2, .5), .28, -.35)
for b in range(3): k(B(40 + b), .9); k(B(40 + b, 2.5), .55); put('drum', B(40 + b, 2), C, .55); [put('drum', B(40 + b, i / 2), H, .14, .3) for i in range(8)]
k(B(43), .8); put('lead', B(43, 2), bell(92, 2), .25)

# --- mix ---
duck = np.ones(N)
for q in kicks: i = int(q * SR); n = int(.26 * SR); e = 1 - .72 * np.exp(-np.arange(n) / SR * 16) ; duck[i:i + n] = np.minimum(duck[i:i + n], e[:max(0, N - i)])
fxs = {'drum': [Compressor(-14, 3, 4, 80), HighShelfFilter(9000, 1.5)], 'bass': [HighpassFilter(30), Distortion(4), LowpassFilter(3800)], 'sub': [LowpassFilter(5200)], 'synth': [HighpassFilter(110), Chorus(.6, .2, 7, 0, .3), Reverb(.55, .5, .22, .85, 1.)], 'lead': [HighpassFilter(250), Delay(.75 * BEAT, .32, .22), Reverb(.75, .4, .3, .8, 1.)], 'keys': [HighpassFilter(90), Compressor(-18, 2.5, 8, 160), Reverb(.8, .45, .3, .85, 1.)], 'fx': [HighpassFilter(35), Reverb(.5, .5, .14, .9, 1.)]}
gain = {'drum': .95, 'bass': .39, 'sub': .34, 'synth': 1.05, 'lead': 1., 'keys': .95, 'fx': .33}
mix = np.zeros((2, N))
for n, x in bus.items():
	y = Pedalboard(fxs[n])(x.astype(np.float32), SR) * gain[n]
	if n in ('bass', 'synth', 'sub', 'keys'): y = y * (np.sqrt(duck) if n in ('sub', 'keys') else duck)
	y = np.tanh(y * .9) / .9; mix += y # each bus rounds off its own peaks
low = signal.sosfiltfilt(signal.butter(2, 120 / (SR / 2), output='sos'), mix); mix = mix - low + low.mean(0) # the low end is mono
end = int(END * SR); mix = mix[:, :end]
# the shape of the whole: quiet before each drop, full after it (bars, dB)
SHAPE = [(B(x), g) for x, g in ((0, -2), (1, -3), (3, -6), (3.95, -2), (4, 1.5), (4.6, -3), (5, -4), (5.97, -2), (6, -.5), (9, -1), (9.1, -4), (9.8, -1), (10.9, -1.5), (11, -.5), (11.05, -5), (13, -4), (13.95, -1.5), (14, 1.5), (19, 1.5), (26, 1.5), (26.05, -2), (27, -1), (30, -.5), (30.05, -2.5), (31, -5), (31.95, -1.5), (32, 1.5), (34, 1), (34.05, -4), (34.7, -2), (34.8, -8), (34.97, -8), (35, 2), (36, 0), (39, -1), (39.1, -4), (39.85, -1), (39.95, -5), (40, 2), (41, .5), (43, 0), (44, -1))]
mix = mix * 10 ** (np.interp(np.arange(end) / SR, *zip(*SHAPE)) / 20)
mix = Pedalboard([HighpassFilter(28), Compressor(-10, 1.6, 20, 200)])(mix.astype(np.float32), SR).astype(np.float64)
for a, b in ((B(4) - .045, B(4)), (B(14) - .06, B(14)), (B(35) - .18, B(35)), (B(40) - .07, B(40))): mix[:, int(a * SR):int(b * SR)] *= np.linspace(1, 0, int(b * SR) - int(a * SR)) ** .5 # a breath before the biggest hits
mix[:, -int(1.4 * SR):] *= np.linspace(1, 0, int(1.4 * SR)) ** 1.4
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
print('bars:', ' '.join(f'{b}:{20 * np.log10(np.sqrt((mix[:, int(B(b) * SR):int(B(b + 1) * SR)] ** 2).mean()) + 1e-9):.0f}' for b in range(44)))
