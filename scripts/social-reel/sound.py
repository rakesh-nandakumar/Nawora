# The reel's sound: an original score at 97.93 BPM written on the cuts (the logo lands on beat 64),
# the tea, the machines and the drops that follow the picture, and the narration on top.
# Guitar, piano, strings, pizzicato and bells come from the FluidR3 General MIDI soundfont; the rest is synthesised.
#   python3 sound.py [soundfont.sf2]     -> .build/mix.wav
import json, os, subprocess, sys, tempfile
import numpy as np, soundfile as sf, mido, pyloudnorm
from scipy import signal
from pedalboard import Pedalboard, Reverb, Compressor, HighpassFilter, LowShelfFilter, HighShelfFilter, Limiter
here = os.path.dirname(os.path.abspath(__file__)); build = os.path.join(here, '.build')
SF2 = sys.argv[1] if len(sys.argv) > 1 else '/usr/share/sounds/sf2/FluidR3_GM.sf2'
T = json.load(open(os.path.join(here, 'timeline.json'))); L = T['lines']
SR, BPM, O = 48000, 97.93, 0.58; B = 60 / BPM; at = lambda b: O + b * B
DUR = T['duration']; N = int((DUR + .02) * SR); rng = np.random.default_rng(5); tt = lambda n: np.arange(n) / SR
HIT = T['impact']
def bus(): return np.zeros((N, 2))
def add(dst, x, t, g=1., pan=0.):
	i = int(round(t * SR))
	if i < 0: x = x[-i:]; i = 0
	if i >= N: return
	x = x[:N - i]
	if x.ndim == 1: x = np.stack([x * np.cos((pan + 1) * np.pi / 4), x * np.sin((pan + 1) * np.pi / 4)], 1) * 1.414
	dst[i:i + len(x)] += x * g
flt = lambda x, f, kind, o=2: signal.sosfilt(signal.butter(o, f, kind, fs=SR, output='sos'), x, axis=0)
fx = lambda x, *p: Pedalboard(list(p))(x.T.astype(np.float32), SR).T.astype(float)

# ------------------------------------------------------------------ score
# chord by chord: (first beat, beats, bass, notes)
CH = dict(D=(38, [62, 66, 69]), Bm=(35, [59, 62, 66]), G=(31, [59, 62, 67]), A=(33, [61, 64, 69]), Em=(40, [59, 64, 67]), Fsm=(30, [57, 61, 66]), Asus=(33, [62, 64, 69]), Dadd=(38, [62, 64, 66, 69]), Gm=(31, [58, 62, 67]), Dm=(38, [57, 62, 65]))
prog = [(-1, 3, 'D'), (2, 2, 'G'), (4, 4, 'Dm'), (8, 4, 'Dm'), (12, 3.3, 'Dm'), (15.3, 4.5, 'Gm'), (19.8, 3.2, 'Dm'), (24.4, 1.8, 'D'), (26.2, 1.8, 'G'), (28, 2.5, 'Bm'), (30.5, 2.5, 'Em'), (33, 1.6, 'A'),
	(38, 2, 'D'), (40, 2, 'Bm'), (42, 2.5, 'G'), (44.5, 2.2, 'A'), (47, 3.5, 'D'), (50.5, 4, 'G'), (54.5, 4, 'A'), (58.6, 2.4, 'Bm'), (61, 3, 'Asus'), (64, 3, 'D'), (67, 3, 'G'), (70, 5, 'Dadd')]
ev = {}  # program -> notes (t, dur, pitch, vel)
def note(p, b, d, m, v): ev.setdefault(p, []).append((at(b), d * B, int(m), int(np.clip(v, 1, 127))))
PIANO, PIZZ, STR, CEL, GLOCK, CELLO, HARP, TAIKO, CLAR, GTR, TABLA, FLUTE = 0, 45, 48, 8, 9, 42, 46, 116, 71, 24, 117, 73
def strum(b, d, n, root, v, pat=(0, .75, 1.5, 2, 2.75, 3.5)):  # her music: a guitar with a lilt
	note(GTR, b, d, root + 12, v + 8)
	for i, o in enumerate(pat):
		if o < d - .05: [note(GTR, b + o + k * .035, .9, x, v - (0 if i % 3 == 0 else 14)) for k, x in enumerate(n[(i % 2):] + [n[0] + 12])]
for b, d, c in prog:
	root, n = CH[c]
	if b < 4: strum(b, d, n, root, 74); note(CELLO, b, d, root + 12, 48)
	elif b < 15: # the machine: the same small bar, over and over
		for i in range(int(round(d * 2))): note(CEL, b + i / 2, .3, [74, 69, 77, 69][i % 4], 64 if i % 2 == 0 else 50); note(PIZZ, b + i / 2, .25, [38, 45][i % 2] + 12, 66 if i % 2 == 0 else 44)
	elif b < 24: # ... and a thousand more of it, then the lights go out
		if b < 19: [note(STR, b, d, x, 58) for x in n]; note(CELLO, b, d, root + 12, 64)
		for i in range(int(d * 4) if b < 19 else 5): note(PIZZ, b + i / 4, .2, n[i % 3] + 12 * (i // 3 % 2), 60 + i if b < 19 else 60 - i * 8); note(CEL, b + i / 4, .2, n[(i + 1) % 3] + 12, 46 if b < 19 else 40 - i * 5)
		if b > 19: note(CELLO, b, d + .6, root, 54); note(CEL, b + 2.4, 1.5, 74, 34)
	elif b < 28: strum(b, d, n, root, 86, (0, .5, .75, 1.25, 1.5)); [note(STR, b, d, x + o, 78) for x in n for o in (0, 12)]; note(CELLO, b, d, root + 12, 80); [note(HARP, b + i / 4, .8, n[i % 3] + 12 * (1 + i // 3 % 2), 60 + i * 4) for i in range(int(d * 4))]
	elif b < 38: # three jokes
		for o, k in [(0, 0), (.75, 1), (1.5, 2), (2, 1)]:
			if o < d: note(PIZZ, b + o, .3, n[k] + 12, 84); note(GTR, b + o, .4, n[k], 70)
		note(PIZZ, b, .5, root + 12, 92)
	elif b < 42: strum(b, d, n, root, 58, (0, 1, 1.5)); [note(STR, b, d, x + 12, 40) for x in n]; [note(HARP, b + i / 2, 1.4, n[i % 3] + 12 * (1 + i // 3), 50) for i in range(int(d * 2))]
	elif b < 47: v = 66 if b < 44 else 82; strum(b, d, n, root, v, (0, .5, .75, 1.25, 1.5, 2)); [note(STR, b, d, x + o, v) for x in n for o in (0, 12)]; note(CELLO, b, d, root + 12, v); note(PIANO, b, d, root + 12, v)
	elif b < 58: # the machines, put to good use: the same bar, but it dances now
		for i in range(int(d * 4)): note(PIZZ, b + i / 4, .2, [n[0], n[2], n[1], n[2], n[0] + 12, n[2], n[1], n[2]][i % 8] + 12, 76 if i % 4 == 0 else 54)
		for i in range(int(d * 2)): note(CEL, b + i / 2, .3, [n[0], n[2], n[1], n[2]][i % 4] + 12, 52)
		strum(b, d, n, root, 60, (.5, 1.5, 2.5, 3.5)); note(CELLO, b, d, root + 12, 56)
	elif b < 64: v = 60 + (b - 58) * 8; strum(b, d, n, root, v, (0, .75, 1.5, 2)); [note(STR, b, d, x, v) for x in n + [n[0] + 12]]; note(CELLO, b, d, root + 12, v); note(PIANO, b, d, root + 12, v)
	else: v = 98 if b == 64 else 74 if b == 67 else 60; strum(b, d, n, root, v - 14, (0, .75, 1.5, 2.25)); [note(STR, b, d, x + o, v) for x in n for o in (0, 12)]; [note(PIANO, b, d, x, v) for x in n + [root, root + 12]]; note(CELLO, b, d, root, v); note(CELLO, b, d, root + 12, v)
for b, m, d in [(-.3, 78, .7), (.5, 81, .7), (1.25, 83, .5), (1.75, 81, 1), (2.75, 79, 1), (24.4, 86, 1.2), (25.6, 83, .6), (26.2, 81, .8), (27, 83, .9), (38, 78, 1), (39, 81, 1.4), (40.5, 83, .5), (41, 81, 1), (42, 83, 1), (43, 86, 1.4), (44.5, 85, 1), (45.5, 88, 1.1), (58.6, 78, .8), (59.4, 81, .8), (60.2, 83, .8), (61, 86, 1.4), (62.4, 88, 1.4)]: note(FLUTE, b, d, m, 66 if b < 24 or 37 < b < 42 else 84)
for b, m in [(28, 71), (28.75, 74), (29.5, 73), (30.5, 71), (31.25, 76), (32, 74), (33, 73), (33.75, 76)]: note(CLAR, b, .5, m, 72)
for i in range(16): note(HARP, 34.6 + i * .17, .4, 93 - [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33, 36][i], 84 - i)  # the tea falls
for i in range(15): note(HARP, 62.4 + i / 9.4, .5, 62 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33][i], 48 + i * 4)
for b, m, v in [(64, 86, 92), (64.5, 90, 80), (65, 93, 86), (66, 98, 76), (67, 91, 66), (68, 95, 62), (70, 90, 66), (71, 93, 58), (72, 98, 52)]: note(GLOCK, b, 2, m, v)
for i, b in enumerate([24.4, 25.4, 26.2, 26.95, 27.4, 42, 43, 43.5, 44.5, 45, 45.5, 46, 61, 62, 62.5, 63, 63.25, 63.5, 63.75, 64, 65.5, 67]): note(TAIKO, b, .5, 45 if i % 2 else 41, 104 if b == 64 else 66 + (b % 3) * 12)
for a_, b_ in ((-.0, 4), (24.4, 28), (28, 34), (42, 46.5), (58.6, 63)):  # hand drums whenever she is there
	x = a_
	while x < b_ - .1: k = round((x - a_) * 4) % 8; v = [84, 0, 46, 66, 0, 56, 72, 40][k]; v and note(TABLA, x, .3, [48, 0, 60, 55, 0, 62, 50, 64][k], v * (.7 if a_ < 1 else .85)); x += .25
def play(prog_no, notes):
	mid = mido.MidiFile(ticks_per_beat=960); tr = mido.MidiTrack(); mid.tracks.append(tr); tr.append(mido.MetaMessage('set_tempo', tempo=500000)); tr.append(mido.Message('program_change', program=prog_no))
	msgs = sorted([(t + rng.normal(0, .003) * (prog_no != CEL), 1, m, v) for t, d, m, v in notes] + [(t + d, 0, m, 0) for t, d, m, v in notes]); last = 0
	for t, on, m, v in msgs: k = int(max(0, t) * 1920); tr.append(mido.Message('note_on' if on else 'note_off', note=m, velocity=v, time=max(0, k - last))); last = max(k, last)
	with tempfile.TemporaryDirectory() as d:
		mid.save(d + '/a.mid'); subprocess.run(['fluidsynth', '-ni', '-g', '.6', '-R', '0', '-C', '0', '-r', str(SR), '-F', d + '/a.wav', SF2, d + '/a.mid'], check=True, capture_output=True); a, _ = sf.read(d + '/a.wav')
	out = bus(); a = a[:N]; out[:len(a)] = a; return out
GAIN = {PIANO: .9, PIZZ: 1.1, STR: .8, CEL: .8, GLOCK: .5, CELLO: .9, HARP: .75, TAIKO: 1.0, CLAR: .6, GTR: 1.25, TABLA: .55, FLUTE: .5}
music = sum(play(p, n) * GAIN[p] for p, n in ev.items())
def kick(): n = int(.4 * SR); t = tt(n); return np.sin(2 * np.pi * np.cumsum(46 + 95 * np.exp(-t / .03)) / SR) * np.exp(-t / .16)
def click(f=2400, d=.012): n = int(.08 * SR); t = tt(n); return (np.sin(2 * np.pi * f * t) + .5 * np.sin(2 * np.pi * f * 1.51 * t)) * np.exp(-t / d)
def shake(): n = int(.1 * SR); t = tt(n); return flt(rng.uniform(-1, 1, n), [5000, 12000], 'band') * np.minimum(1, t / .008) * np.exp(-t / .03)
for i in range(47, 58): add(music, kick(), at(i), .18); [add(music, shake(), at(i + s / 4), .10 if s % 2 else .05, -.3) for s in range(4)]
music = fx(music, HighpassFilter(28), Reverb(room_size=.6, damping=.45, wet_level=.18, dry_level=.87, width=1))

# ------------------------------------------------------------------ effects
sfx = bus()
W = lambda l, i: L[l]['words'][i]
def whoosh(d, lo, hi, peak=.6):
	n = int(d * SR); k = np.linspace(0, 1, n); out = np.zeros(n); x = rng.uniform(-1, 1, n); step = 1024; z = None
	for i in range(0, n, step):
		f = lo * (hi / lo) ** (k[i]); s = signal.butter(2, [f * .6, min(f * 1.7, SR * .47)], 'band', fs=SR, output='sos'); z = np.zeros((s.shape[0], 2)) if z is None else z; out[i:i + step], z = signal.sosfilt(s, x[i:i + step], zi=z)
	return out * np.where(k < peak, (k / peak) ** 2, ((1 - k) / (1 - peak)) ** 1.5)
def boom(d=2.4, f=38): n = int(d * SR); t = tt(n); return np.tanh(1.6 * np.sin(2 * np.pi * np.cumsum(f + 70 * np.exp(-t / .05)) / SR) * np.exp(-t / (d / 4))) + flt(rng.uniform(-1, 1, n), 320, 'low') * np.exp(-t / .12) * 1.4
def ding(f, d=.9): n = int(d * SR); t = tt(n); return sum(np.sin(2 * np.pi * f * m * t) * np.exp(-t / (d * q)) * a for m, q, a in [(1, .3, 1), (2.76, .12, .4), (5.4, .06, .2)]) * np.minimum(1, t / .002)
def thunk(f=110, d=.05): n = int(.25 * SR); t = tt(n); return np.sin(2 * np.pi * np.cumsum(f * (1 + 1.4 * np.exp(-t / .01))) / SR) * np.exp(-t / d) + flt(rng.uniform(-1, 1, n), [600, 3200], 'band') * np.exp(-t / .012) * .9
def plip(f): n = int(.14 * SR); t = tt(n); return np.sin(2 * np.pi * np.cumsum(f * (1 + .9 * np.clip(t / .05, 0, 1) ** 2)) / SR) * np.exp(-t / .03) * np.minimum(1, t / .002)  # a drop of water: the bubble's pitch rises
def pouring(d, f0=420, f1=900, rate=70, a=.06):
	"""Tea into a glass: a thin hiss, and bubbles whose pitch climbs as the glass fills."""
	n = int(d * SR); x = flt(rng.uniform(-1, 1, n), [1400, 6500], 'band') * .16; k = int(SR / 24); m = len(np.arange(0, n + k, k)); x *= np.interp(np.arange(n), np.arange(0, n + k, k), rng.uniform(.5, 1, m))
	for t0 in rng.uniform(0, max(.01, d - .1), int(d * rate)): b = plip((f0 + (f1 - f0) * t0 / d) * rng.uniform(.75, 1.7)) * rng.uniform(.08, .4); i = int(t0 * SR); b = b[:n - i]; x[i:i + len(b)] += b
	return x * np.minimum(1, tt(n) / a) * np.minimum(1, (d - tt(n)) / a)
def splash(d=.7): n = int(d * SR); t = tt(n); return flt(rng.uniform(-1, 1, n), [500, 7000], 'band') * np.exp(-t / .11) * np.minimum(1, t / .004) + np.pad(pouring(d * .9, 500, 700, 60), (0, n))[:n] * .8
ms = L['machine']['t'] - .12; add(sfx, pouring(ms + .05, 380, 760, 80), 0, .55)
# the machine: a clunk as it steps, a jet of tea as it rests
tn, ts, dark, he = L['name']['t'], L['sites']['t'], L['nobody']['t'], L['hers']['t']
for i in range(-1, 24):
	b0 = at(i)
	if ms - .1 < b0 < dark + .3 and not tn < b0 < ts: add(sfx, thunk(95), b0 + .2, .30 if b0 < tn else .22, -.1); add(sfx, whoosh(.24, 500, 900, .5), b0, .14)
	if ms < b0 + .27 < dark and not tn - .1 < b0 + .27 < ts: add(sfx, pouring(.27, 500, 1300, 60, .02), b0 + .27, .34 if b0 < tn else .5)
n = int((dark - ms + .3) * SR); h = tt(n); add(sfx, (np.sin(2 * np.pi * 50 * h) + .5 * np.sin(2 * np.pi * 100 * h + .4) + flt(rng.uniform(-1, 1, n), 400, 'low')) * np.minimum(1, h / .1) * np.minimum(1, (h[-1] - h) / .5), ms, .035)
for i in range(3): add(sfx, click(1900, .02), L['cup']['t'] + .03 + i * .05, .16, -.4 + i * .4)
add(sfx, whoosh(.35, 700, 2600, .7), L['level']['t'] - .02, .2); add(sfx, whoosh(.45, 400, 1600, .6), tn - .12, .28)
for i in range(9): add(sfx, thunk(260 + 20 * (i % 3), .02), tn + .25 + i * .17, .24, .1)
add(sfx, whoosh(1.4, 240, 3600, .5), ts - .12, .45)
for i in range(9): add(sfx, thunk(150 - i * 8, .06), dark + .06 + i * .13, .42, -.5 + i * .12)
add(sfx, thunk(70, .1), dark + 1.15, .5); n = int(1.3 * SR); add(sfx, np.sin(2 * np.pi * 100 * tt(n)) * (.6 + .4 * rng.uniform()) * np.minimum(1, tt(n) / .02) * np.minimum(1, (1.3 - tt(n)) / .2), dark + 1.15, .02)
add(sfx, click(3000, .02), he - .1, .3); add(sfx, ding(1175, 1.8), he - .06, .12); add(sfx, whoosh(1.6, 200, 900, .5), he - .1, .2)  # her lamp
for i in range(30): add(sfx, flt(rng.uniform(-1, 1, 2200), [180, 900], 'band') * np.exp(-tt(2200) / .011), he + .3 + i * .062 + rng.uniform(0, .04), .16, rng.uniform(-.8, .8))
h1 = W('strong', 3); add(sfx, boom(1.0, 50), h1, .6); add(sfx, whoosh(.3, 300, 2400, .9), h1 - .3, .35)
s0 = L['sweet']['t'] - .08; n = int((L['high']['t'] - .1 - s0) * SR); x = flt(rng.uniform(-1, 1, n), [3500, 11000], 'band') * np.interp(np.arange(n), np.arange(0, n + 1200, 1200), rng.uniform(.5, 1, len(np.arange(0, n + 1200, 1200)))); add(sfx, x * np.minimum(1, tt(n) / .05) * np.minimum(1, (n / SR - tt(n)) / .08), s0, .34, .1); add(sfx, ding(1568, .8), W('sweet', 3), .08)
p0, p1 = W('high', 3) - .1, L['high']['end'] + .25; n = int((p1 - p0) * SR); k = np.linspace(0, 1, n); add(sfx, np.sin(2 * np.pi * np.cumsum(1500 * (260 / 1500) ** k + 14 * np.sin(2 * np.pi * 7 * tt(n))) / SR) * np.sin(np.pi * k) ** .4, p0, .07)
add(sfx, pouring(p0 - L['high']['t'] + .2, 700, 900, 30), L['high']['t'] - .1, .3); add(sfx, whoosh(p1 - p0, 300, 3000, .75), p0, .55); add(sfx, splash(), p1 - .1, .75); add(sfx, boom(.8, 60), p1 - .1, .3); add(sfx, pouring(L['eyes']['t'] - p1, 420, 800, 110), p1, .6)
be = L['eyes']['t'] - .12; add(sfx, whoosh(.3, 900, 250, .7), be - .26, .4); add(sfx, whoosh(1.9, 300, 700, .4), be + .1, .16); add(sfx, whoosh(1.1, 350, 1800, .5), L['yours']['t'] - .3, .34)
for i in range(4): add(sfx, whoosh(.9, 300 + 80 * i, 900 + 200 * i, .35), L['yours']['t'] + .35 + i * .16, .15, -.6 + i * .4)
w0, w1 = L['wash']['t'] - .12, L['pour']['t'] - .14; n = int((w1 - w0) * SR); h = tt(n); add(sfx, flt(rng.uniform(-1, 1, n), [250, 1500], 'band') * (.6 + .4 * np.sin(2 * np.pi * 6.5 * h)) * np.minimum(1, h / .1) * np.minimum(1, (h[-1] - h) / .1), w0, .11); add(sfx, pouring(w1 - w0, 500, 800, 26), w0, .2)
for i in range(46, 60):
	if w0 < at(i) < w1 - .2: add(sfx, thunk(105), at(i) + .2, .2)
for l, i in (('inv', 0), ('stock', 1), ('mid', 2)):
	t0 = W(l, 1) - .1; pan = -.5 + i * .5; add(sfx, whoosh(.26, 600, 2200, .8), t0 - .18, .34, pan); add(sfx, click(1300, .02), t0 + .08, .26, pan); add(sfx, thunk(85, .08), t0 + .42, .75, pan); add(sfx, ding((1175, 1319, 1568)[i]), t0 + .46, .13, pan)
add(sfx, pouring(T['assemble'] - w1 + .1, 380, 820, 85), w1, .5); add(sfx, whoosh(.5, 500, 1600, .5), T['assemble'] - .1, .35)
a0 = T['assemble'] + .2; sc = [0, 2, 4, 7, 9]  # drops: each one a note, climbing with the letter
for i in range(48): k = (i + .5) / 48; m = 69 + int(k * 14) // 5 * 12 + sc[int(k * 14) % 5]; add(sfx, plip(440 * 2 ** ((m - 69) / 12)), a0 + .05 + (HIT - .17 - a0) * k + rng.uniform(-.01, .01), .26, rng.uniform(-.6, .6))
add(sfx, whoosh(.5, 1800, 300, .9), HIT - .5, .4); add(sfx, boom(3.0, 37), HIT, .85); add(sfx, splash(.9), HIT, .5); add(sfx, plip(294), HIT, .5); add(sfx, ding(1175, 2.4), HIT, .12)
for x in (L['slogan']['end'] + .5,): add(sfx, plip(660), x, .3); add(sfx, plip(880), x + .12, .25)
sfx = fx(sfx, HighpassFilter(30), Reverb(room_size=.3, damping=.6, wet_level=.09, dry_level=.95, width=.9))

# ------------------------------------------------------------------ narration and mix
v, vs = sf.read(os.path.join(build, 'vo.wav')); v = signal.resample_poly(v, SR // vs, 1); vo = bus(); add(vo, v, 0)
vo = fx(vo, HighpassFilter(75), LowShelfFilter(170, 1.5), Compressor(threshold_db=-22, ratio=3, attack_ms=6, release_ms=110), HighShelfFilter(6500, 2.5), Reverb(room_size=.12, damping=.7, wet_level=.035, dry_level=1))
meter = pyloudnorm.Meter(SR); norm = lambda x, l: x * 10 ** ((l - meter.integrated_loudness(x)) / 20)
vo = norm(vo, -16); music = norm(music, -21); sfx = norm(sfx, -23.5)
e = signal.sosfiltfilt(signal.butter(2, 3.2, 'low', fs=SR, output='sos'), np.abs(vo).max(1)); duck = 1 - .5 * np.clip(e / .055, 0, 1); duck2 = 1 - .28 * np.clip(e / .055, 0, 1)
mix = vo + music * duck[:, None] + sfx * duck2[:, None]
fade = np.clip((DUR - tt(N)) / .7, 0, 1) ** .7; mix *= fade[:, None]
mix = norm(mix, -14.5); mix = fx(mix, Limiter(threshold_db=-2.2, release_ms=90)); mix = norm(mix, -14); mix *= min(1, 10 ** (-1.2 / 20) / np.abs(signal.resample_poly(mix, 4, 1, axis=0)).max())
sf.write(os.path.join(build, 'mix.wav'), mix, SR, subtype='PCM_24')
print('LUFS', round(meter.integrated_loudness(mix), 2), 'peak dB', round(20 * np.log10(np.abs(mix).max()), 2), 'length', round(len(mix) / SR, 2))
for n_, x in (('voice', vo), ('music', music * duck[:, None]), ('effects', sfx * duck2[:, None])): print(n_, [round(20 * np.log10(np.sqrt((x[int(a * SR):int((a + 4) * SR)] ** 2).mean()) + 1e-9)) for a in range(0, 47, 4)])
