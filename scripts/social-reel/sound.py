# The reel's sound: an original score at 98.75 BPM written on the cuts (the logo lands on beat 67),
# the chalk, compass and paper effects that follow the drawing, and the narration on top.
# Piano, strings, pizzicato and bells come from the FluidR3 General MIDI soundfont; the rest is synthesised.
#   python3 sound.py [soundfont.sf2]     -> .build/mix.wav
import json, os, subprocess, sys, tempfile
import numpy as np, soundfile as sf, mido, pyloudnorm
from scipy import signal
from pedalboard import Pedalboard, Reverb, Compressor, HighpassFilter, LowShelfFilter, HighShelfFilter, Limiter
here = os.path.dirname(os.path.abspath(__file__)); build = os.path.join(here, '.build')
SF2 = sys.argv[1] if len(sys.argv) > 1 else '/usr/share/sounds/sf2/FluidR3_GM.sf2'
T = json.load(open(os.path.join(here, 'timeline.json'))); L = T['lines']
SR, BPM, O = 48000, 98.75, 0.58; B = 60 / BPM; at = lambda b: O + b * B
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
prog = [(-1, 4, 'D'), (3, 4, 'G'), (7, 4, 'D'), (11, 2, 'Bm'), (13, 2, 'G'), (15, 1.5, 'A'), (16.5, 4, 'Dm'), (20.5, 4, 'Dm'), (24.5, 1.8, 'Gm'), (27, 3, 'Dm'),
	(30, 3, 'D'), (33, 3, 'G'), (36, 3, 'Em'), (39, 2, 'G'), (41, 3, 'A'), (44, 3, 'Dadd'), (47, 3.5, 'Bm'), (50.5, 3, 'G'), (53.5, 3, 'D'), (56.5, 2.5, 'A'), (59, 3, 'G'), (62, 2.5, 'D'), (64.5, 2.5, 'Asus'), (67, 4, 'D'), (71, 3, 'G'), (74, 6, 'Dadd')]
ev = {}  # program -> notes (t, dur, pitch, vel)
def note(p, b, d, m, v): ev.setdefault(p, []).append((at(b), d * B, int(m), int(np.clip(v, 1, 127))))
PIANO, PIZZ, STR, CEL, GLOCK, CELLO, HARP, TAIKO, CLAR = 0, 45, 48, 8, 9, 42, 46, 116, 71
for b, d, c in prog:
	root, n = CH[c]
	if b < 11:  # a person draws: a small curious tune, plucked
		for i, k in enumerate([0, 2, 1, 2] if d >= 4 else [0, 2]): note(PIZZ, b + i, .5, n[k % 3] + (12 if i == 1 else 0), 74 - i * 4)
		note(PIZZ, b, .5, root + 12, 78); note(PIANO, b, d, root + 12, 44); note(PIANO, b + .5, 2, n[1], 38)
	elif b < 16.5:  # a million more: faster and faster
		m = int(d * (4 if b < 13 else 6)); [note(PIZZ, b + i * d / m, .2, n[i % 3] + 12 * (i // 3 % 2), 58 + (b - 11) * 7 + i) for i in range(m)]; note(STR, b, d, root + 24, 52 + (b - 11) * 7); [note(STR, b, d, x, 46 + (b - 11) * 8) for x in n]
	elif b < 27:  # the wall: a music box that has nothing to say
		for i in range(int(d * 2)): note(CEL, b + i / 2, .4, [n[0], n[2], n[1], n[2]][i % 4] + 12, 62 if i % 2 == 0 else 48)
		note(CELLO, b, d, root, 50); note(CELLO, b, d, root + 7, 40)
	elif b < 30: note(CELLO, b, d, root, 62); note(CELLO, b, d, root + 12, 46); note(PIANO, b + 1, 2, 74, 40)
	elif b < 39:  # it wobbles: warm, off-balance, with a grin
		for i, (o, k) in enumerate([(0, 0), (.75, 2), (1.5, 1), (2, 2), (2.5, 0)]): note(PIZZ, b + o, .4, n[k] + 12, 84 - i * 4)
		note(PIZZ, b, .5, root + 12, 90); note(PIZZ, b + 1.5, .5, root + 19, 74); [note(STR, b, d, x, 44) for x in n]
	elif b < 47:  # nobody else could have drawn it
		v = 58 if b < 41 else 74 if b < 44 else 92
		[note(STR, b, d, x, v) for x in n + [n[0] + 12]]; note(CELLO, b, d, root + 12, v); note(CELLO, b, d, root, v)
		for i in range(int(d * 2)): note(HARP, b + i / 2, 1, n[i % 3] + 12 * (i // 3 % 3), 58 + i * 3)
		for i in range(int(d)): note(PIANO, b + i, 1, n[i % 3] + 12, 60 + i * 5 if b < 44 else 80)
		note(PIANO, b, d, root, 72); note(PIANO, b, d, root + 12, 72)
	elif b < 59:  # the machines get to work
		for i in range(int(d * 4)): note(PIZZ, b + i / 4, .2, [n[0], n[2], n[1], n[2], n[0] + 12, n[2], n[1], n[2]][i % 8] + 12, (72 if i % 4 == 0 else 50) - (10 if b >= 50 else 0))
		note(CELLO, b, d, root + 12, 58); [note(STR, b, d, x, 40 if b < 50 else 54) for x in n]
	elif b < 67:  # and a human hand
		[note(PIANO, b + o, 1.6, x, v) for o, x, v in [(0, n[0], 60), (.5, n[1], 50), (1, n[2], 56), (1.5, n[1] + 12, 62), (2, n[2], 52)] if o < d]; note(PIANO, b, d, root + 12, 62)
		v = 44 + (b - 59) * 7; [note(STR, b, d, x, v) for x in n]; note(CELLO, b, d, root + 12, v)
		if b > 64: [note(HARP, b + i / 6, .5, 62 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33][i], 48 + i * 4) for i in range(15)]
	else:  # the logo
		v = 98 if b == 67 else 74 if b == 71 else 60
		[note(STR, b, d, x + o, v) for x in n for o in (0, 12)]; [note(PIANO, b, d, x, v) for x in n + [root, root + 12, n[0] + 12]]; note(CELLO, b, d, root, v); note(CELLO, b, d, root + 12, v)
		if b < 74:
			for i in range(int(d * 2)): note(HARP, b + i / 2, 1, n[i % 3] + 12 * (i // 3 % 2), 56)
for b, m, v in [(3, 81, 50), (5, 78, 44), (44, 86, 78), (44.5, 90, 70), (45, 93, 74), (67, 86, 92), (67.5, 90, 80), (68, 93, 86), (69, 98, 76), (71, 91, 66), (72, 95, 62), (74, 90, 66), (75, 93, 58), (76, 98, 52)]: note(GLOCK, b, 2, m, v)
for b, m in [(30, 78), (31.5, 81), (32.25, 79), (33, 78), (34.5, 74), (36, 76), (37.5, 79), (38.25, 71)]: note(CLAR, b, .9 if b % 1 else 1.3, m, 60)
for b, m, d in [(59, 74, 1.5), (60.5, 78, .5), (61, 79, 1), (62, 81, 1.5), (63.5, 78, 1), (64.5, 76, 1), (65.5, 81, 1.5)]: note(PIANO, b, d, m + 0, 74)
for i, b in enumerate([27, 27.4, 28.6, 29, 41, 42, 43, 43.5, 44, 44.75, 45.5, 46, 65, 65.5, 66, 66.25, 66.5, 66.75, 67, 67.75, 68.5]): note(TAIKO, b, .5, 45 if i % 2 else 41, 70 if b < 40 else 104 if b in (44, 67) else 64 + (b % 3) * 12)
def play(prog_no, notes):
	mid = mido.MidiFile(ticks_per_beat=960); tr = mido.MidiTrack(); mid.tracks.append(tr); tr.append(mido.MetaMessage('set_tempo', tempo=500000)); tr.append(mido.Message('program_change', program=prog_no))
	msgs = sorted([(t + rng.normal(0, .003) * (prog_no != CEL), 1, m, v) for t, d, m, v in notes] + [(t + d, 0, m, 0) for t, d, m, v in notes]); last = 0
	for t, on, m, v in msgs: k = int(max(0, t) * 1920); tr.append(mido.Message('note_on' if on else 'note_off', note=m, velocity=v, time=max(0, k - last))); last = max(k, last)
	with tempfile.TemporaryDirectory() as d:
		mid.save(d + '/a.mid'); subprocess.run(['fluidsynth', '-ni', '-g', '.6', '-R', '0', '-C', '0', '-r', str(SR), '-F', d + '/a.wav', SF2, d + '/a.mid'], check=True, capture_output=True); a, _ = sf.read(d + '/a.wav')
	out = bus(); a = a[:N]; out[:len(a)] = a; return out
GAIN = {PIANO: 1.0, PIZZ: 1.15, STR: .8, CEL: .75, GLOCK: .5, CELLO: .9, HARP: .8, TAIKO: 1.0, CLAR: .6}
music = sum(play(p, n) * GAIN[p] for p, n in ev.items())
# a soft pulse while the machines work, and the clockwork behind the wall
def kick(): n = int(.4 * SR); t = tt(n); return np.sin(2 * np.pi * np.cumsum(46 + 95 * np.exp(-t / .03)) / SR) * np.exp(-t / .16)
def click(f=2400, d=.012): n = int(.08 * SR); t = tt(n); return (np.sin(2 * np.pi * f * t) + .5 * np.sin(2 * np.pi * f * 1.51 * t)) * np.exp(-t / d)
def shake(): n = int(.1 * SR); t = tt(n); return flt(rng.uniform(-1, 1, n), [5000, 12000], 'band') * np.minimum(1, t / .008) * np.exp(-t / .03)
for i in range(47, 59): add(music, kick(), at(i), .20 if i < 50 else .14); [add(music, shake(), at(i + s / 4), .10 if s % 2 else .05, -.3) for s in range(4)]
for i in range(20): b = 16.5 + i / 2; add(music, click(1900 if i % 4 else 2500, .006), at(b), .035, .3 if i % 2 else -.3)
music = fx(music, HighpassFilter(28), Reverb(room_size=.62, damping=.45, wet_level=.2, dry_level=.85, width=1))
# the wipe swallows the music, and the dark opens in near silence
g = np.ones(N); t = tt(N); w0 = L['but']['t'] - .86; g *= 1 - np.clip((t - w0) / .7, 0, 1) * np.clip((L['but']['t'] - .05 - t) / .02, 0, 1); music *= g[:, None]

# ------------------------------------------------------------------ effects
sfx = bus(); hash_ = lambda i: rng.uniform()
def scratch(d, f=(1700, 6500), rough=26, a=.02):
	"""Chalk on paper: grainy noise that catches as it is dragged."""
	n = int(d * SR); x = flt(rng.uniform(-1, 1, n), list(f), 'band'); k = int(SR / rough); m = np.interp(np.arange(n), np.arange(0, n + k, k), rng.uniform(.25, 1, len(np.arange(0, n + k, k)))); grit = flt((rng.uniform(0, 1, n) > .9985) * rng.uniform(-1, 1, n), [900, 5000], 'band') * 7
	e = np.minimum(1, tt(n) / a) * np.minimum(1, (d - tt(n)) / .06); return (x * m + grit) * e
def whoosh(d, lo, hi, peak=.6):
	n = int(d * SR); k = np.linspace(0, 1, n); out = np.zeros(n); x = rng.uniform(-1, 1, n); step = 1024; z = None
	for i in range(0, n, step):
		f = lo * (hi / lo) ** (k[i]); s = signal.butter(2, [f * .6, min(f * 1.7, SR * .47)], 'band', fs=SR, output='sos'); z = np.zeros((s.shape[0], 2)) if z is None else z; out[i:i + step], z = signal.sosfilt(s, x[i:i + step], zi=z)
	return out * np.where(k < peak, (k / peak) ** 2, ((1 - k) / (1 - peak)) ** 1.5)
def boom(d=2.4, f=38): n = int(d * SR); t = tt(n); return np.tanh(1.6 * np.sin(2 * np.pi * np.cumsum(f + 70 * np.exp(-t / .05)) / SR) * np.exp(-t / (d / 4))) + flt(rng.uniform(-1, 1, n), 320, 'low') * np.exp(-t / .12) * 1.4
def pop(f=520): n = int(.09 * SR); t = tt(n); return np.sin(2 * np.pi * np.cumsum(f * (1 + 1.2 * np.exp(-t / .012))) / SR) * np.exp(-t / .02)
def ding(f, d=.9): n = int(d * SR); t = tt(n); return sum(np.sin(2 * np.pi * f * m * t) * np.exp(-t / (d * q)) * a for m, q, a in [(1, .3, 1), (2.76, .12, .4), (5.4, .06, .2)]) * np.minimum(1, t / .002)
def flap(): n = int(.09 * SR); t = tt(n); return flt(rng.uniform(-1, 1, n), [250, 1500], 'band') * np.sin(np.pi * np.clip(t / .09, 0, 1)) ** 2
W = lambda l, i: L[l]['words'][i]
end = L['ask']['end'] + .18; add(sfx, scratch(end + .05), 0, .42, -.05)  # the hand draws
add(sfx, whoosh(.5, 500, 1600), end + .05, .25, .5)
tc = W('now', 2) - .1; td = L['flaw']['t'] - .12; d = td - tc  # the compass
n = int(d * SR); add(sfx, np.sin(2 * np.pi * np.cumsum(np.linspace(420, 840, n)) / SR) * np.sin(np.pi * np.linspace(0, 1, n)) ** .5 * .5, tc, .05)
for i in range(36): k = (i + .5) / 36; add(sfx, click(3200, .003), tc + d * (.5 - np.cos(np.pi * k) / 2 if False else (k / 4) ** (1 / 3) if k < .5 else 1 - ((1 - k) / 4) ** (1 / 3)), .10, .2)
add(sfx, click(1500, .02), tc - .4, .14); add(sfx, ding(1760, .7), td, .10)
for i in (0, 1): add(sfx, pop(620 + 90 * i), W('every', i), .30, .4 - i * .8)
a, b = L['another']['t'] + .05, L['million']['end'] + .1  # a million copies
for i in range(150): r = np.exp(rng.uniform(0, np.log(2600))) if i > 14 else i + 1; add(sfx, pop(500 + 700 * np.log(r) / 8 + rng.uniform(-60, 60)), a + np.log(r) / np.log(2600) * (b - a), .16 if r < 12 else .06, rng.uniform(-.8, .8))
add(sfx, whoosh(b - a + .2, 180, 3800, .93), a, .30); add(sfx, boom(1.0, 52), b + .1, .22)
tw = W('websites', 4) - .25; add(sfx, whoosh(.8, 2600, 400, .2), L['websites']['t'] - .16, .22)  # circles turn into pages
for i in range(26): add(sfx, click(1100 + 60 * (i % 5), .008), tw + i * .036, .07, -.7 + i / 18)
for i in range(5): add(sfx, flt(rng.uniform(-1, 1, 2600), 500, 'low') * np.exp(-tt(2600) / .012), L['websites']['t'] + .35 + i * .4, .5, -.5 + i * .12)  # footsteps
add(sfx, click(900, .03), L['flaw2']['t'], .2); add(sfx, whoosh(1.1, 3800, 900, .3), W('forgot', 2) - .1, .10)
for i in range(5): add(sfx, scratch(.30, (300, 3200), 40, .01), w0 + .02 + i * .115, .62, (-.5, .5)[i % 2])  # black ink
add(sfx, boom(2.0, 36), L['but']['t'] - .12, .5)
add(sfx, scratch(L['but']['end'] + .24 - L['but']['t'], (1200, 9000), 50), L['but']['t'] - .1, .42); add(sfx, whoosh(.62, 200, 5200, .9), L['wob']['t'] - .5, .5)
for m in (L['lean']['t'] - .22, L['close']['t'] - .2): add(sfx, whoosh(.55, 260, 700, .5), m - .28, .42); add(sfx, scratch(.5, (500, 2200), 18), m - .25, .22); add(sfx, pop(210), m + .24, .4)
for i in range(44): add(sfx, flap(), W('close', 2) + i * .043 + rng.uniform(0, .02), .20 * (1 - i / 50), rng.uniform(0, .9))
f0, f1 = W('noone', 4) - .1, L['noone']['end'] + .15  # filling it in
def filling(f0, f1, n=17, g=.42):
	for i in range(n):
		inv = lambda k: .5 - np.sin(np.arcsin(1 - 2 * k) / 3); a, b = f0 + (f1 - f0) * inv(i / n), f0 + (f1 - f0) * inv((i + 1) / n); add(sfx, scratch(max(.05, b - a), (1300, 5600), 40, .006), a, g, .4 * (1 if i % 2 else -1))
filling(f0, f1); add(sfx, whoosh(1.0, 300, 2600, .6), L['thats']['t'] - .6, .4); add(sfx, boom(2.6, 37), W('thats', 2), .55)
add(sfx, scratch(.34, (300, 3000), 40), L['so']['t'] - .3, .5); add(sfx, whoosh(.6, 300, 1300, .4), L['so']['t'] - .15, .32)
s0, s1 = W('so', 2) - .1, L['inv']['t'] - .32
for i in range(28): add(sfx, click(1700 + 45 * i, .01), s0 + (s1 - s0) * (i / 28) ** .8 + .16, .11, -.3 + .2 * (i % 4))
for l, f in (('inv', 1175), ('stock', 1319), ('mid', 1568)): t0 = W(l, 1) - .06; add(sfx, whoosh(.46, 700, 3000, .8), t0 - .42, .2, .4); add(sfx, ding(f), t0 + .44, .16, .4); add(sfx, ding(f * 1.5, .7), t0 + .52, .10, .4)
n = int((L['and']['t'] - L['inv']['t']) * SR); c = tt(n); cr = sum(np.sin(2 * np.pi * f * c) * (np.sin(2 * np.pi * r * c) > .2) * (np.sin(2 * np.pi * 27 * c) > 0) for f, r in ((4300, .9), (4750, .7))); add(sfx, flt(cr, [3800, 5400], 'band') * np.minimum(1, c / .4) * np.minimum(1, (c[-1] - c) / .3), L['inv']['t'] - .1, .018, -.4)  # crickets
c0, c1 = W('and', 3) - .05, W('one', 2) - .05; add(sfx, scratch(c1 - c0, rough=30), c0, .5, .2); filling(c1 + .1, L['one']['end'] + .1)
add(sfx, whoosh(HIT - T['assemble'] + .02, 160, 5200, .97), T['assemble'], .55)
for i in range(48): add(sfx, pop(420 + 12 * i), T['assemble'] + .42 + (HIT - T['assemble'] - .42) * (.15 + .85 * rng.uniform()), .13, rng.uniform(-.8, .8))
add(sfx, boom(3.2, 36), HIT, .85); add(sfx, scratch(.12, (900, 7000)), HIT, .5); add(sfx, ding(1175, 2.4), HIT, .12)
at_ = L['slogan']['end'] + .45; add(sfx, scratch(.4, (400, 3600), 40), at_, .34); add(sfx, pop(700), at_ + .3, .2)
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
