# The film's soundtrack: an original score at 120 BPM that follows the cuts, sound effects on the
# picture's events, and the voice on top with the music ducked under it.
# Writes .build/mix.wav (mastered to -14 LUFS, the level social apps play at).
#   python3 sound.py [soundfont.sf2]      (REPORT=1 prints the voice/music balance per line)
import json, os, subprocess, sys, tempfile
import numpy as np, soundfile as sf, mido
from scipy import signal
from pedalboard import Pedalboard, Reverb, Compressor, HighpassFilter, LowpassFilter, PeakFilter, Chorus, Delay
here = os.path.dirname(os.path.abspath(__file__)); build = os.path.join(here, '.build')
SF2 = sys.argv[1] if len(sys.argv) > 1 else '/usr/share/sounds/sf2/FluidR3_GM.sf2'
film = json.load(open(os.path.join(here, 'film.json'))); AT = film['at']
SR, BEAT, END, HIT = 48000, 60 / film['bpm'], film['end'], film['impact']
BAR = 4 * BEAT; N = int(END * SR); rng = np.random.default_rng(11)
tt = lambda n: np.arange(n) / SR
hz = lambda m: 440 * 2 ** ((m - 69) / 12)

# what plays when: (from, layers and their strength)
PLAN = [
	(0, dict(muf=.9, tick=.5, sub=.5)), (3, dict()), (4, dict(piano=.7, pad=.5, sub=.5, soft=.6)), (6, dict(piano=.7, pad=.6, sub=.55, soft=.7, shak=.4, pluck=.45)),
	(8, dict(pluck=.9, pad=.6, shak=.6, sub=.6, soft=.6)), (10.5, dict(kick=1, bass=.9, clap=.7, hat=.6, pluck=.8, pad=.5, saw=.6)),
	(12, dict(pad=1, piano=.6, sub=.7, strings=.55)), (16.5, dict(soft=.9, bass=.7, pluck=.7, hat=.45, shak=.45, piano=.45, pad=.4)), (19.5, dict(kick=.85, bass=.8, pluck=.8, hat=.6, clap=.5, pad=.4)),
	(22, dict(pad=.8, sub=.7, muf=.7, tick=.4, strings=.4)), (24.5, dict(strings=.6, pad=.5)), (25.5, dict(kick=1, bass=1, clap=.85, hat=.75, ohat=.6, saw=.9, pluck=.8, strings=.5)),
	(28, dict(kick=.9, bass=.9, clap=.7, hat=.6, pluck=1, bell=.6, saw=.4, pad=.5)), (32, dict(piano=.95, pad=.75, strings=.45, sub=.5)), (35, dict(kick=.8, bass=.8, piano=.7, clap=.5, hat=.5, strings=.7, pad=.5, pluck=.5)),
	(38, dict(pluck=1, shak=.8, hat=.5, soft=.9, bass=.6)), (40, dict(pad=.8, strings=.7, sub=.8, piano=.5)), (42, dict(pad=.5, piano=.6, sub=.5)),
	(44, dict(kick=.9, pad=.5, piano=.4)), (45, dict(kick=.95, bass=.9, pad=.5, piano=.4)), (46, dict(kick=1, bass=.95, pluck=.8, hat=.6, pad=.5)), (47, dict(kick=1, bass=1, pluck=.9, hat=.75, clap=.8, saw=.7, strings=.5)),
	(48, dict(piano=.8, strings=.7, pad=.7, sub=.6, shak=.4)), (49.5, dict(piano=.7, strings=.8, pad=.7, kick=.8, bass=.8, pluck=.7, hat=.5)), (51, dict(strings=.8, pad=.8)),
	(HIT, dict(kick=1, bass=1, clap=.85, hat=.75, ohat=.6, saw=1, strings=.9, pluck=.8, bell=.6, pad=.7, piano=.6)), (56, dict(piano=.8, strings=.7, pad=.9, sub=.7)),
]
def g(layer, t):
	v = 0
	for a, m in PLAN:
		if t >= a - 1e-6: v = m.get(layer, 0)
	return v
# E minor, opening out to G major for the logo
CH = {'Em': (28, [52, 55, 59], [64, 67, 71]), 'C': (24, [52, 55, 60], [64, 67, 72]), 'G': (31, [50, 55, 59], [62, 67, 71]), 'D': (26, [50, 54, 57], [62, 66, 69])}
def chord(t):
	b = int(t / BAR + 1e-6)
	if t >= 56: return CH['G']
	if t >= HIT: return CH[['C', 'D'][(b - int(HIT / BAR)) % 2]]
	if 32 <= t < 38: return CH[['C', 'G', 'D'][b - 16]]
	return CH[['Em', 'C', 'G', 'D'][b % 4]]

def add(dst, x, t, gain=1.0, pan=0.0):
	i = int(round(t * SR))
	if i < 0: x = x[-i:]; i = 0
	if i >= len(dst): return
	x = x[:len(dst) - i]
	if x.ndim == 1:
		dst[i:i + len(x), 0] += x * gain * np.cos((pan + 1) * np.pi / 4) * 1.414; dst[i:i + len(x), 1] += x * gain * np.sin((pan + 1) * np.pi / 4) * 1.414
	else: dst[i:i + len(x)] += x * gain
stereo = lambda: np.zeros((N, 2))
def filt(x, f, kind, o=2): return signal.sosfilt(signal.butter(o, f, kind, fs=SR, output='sos'), x, axis=0)
noise = lambda s: rng.uniform(-1, 1, int(s * SR))
def env(n, a, r):
	e = np.ones(n); na, nr = max(1, int(a * SR)), max(1, int(r * SR)); e[:na] = np.linspace(0, 1, na); e[-nr:] *= np.linspace(1, 0, nr); return e
def saw(f, n, ph0=0.0):
	dt = f / SR; ph = (ph0 + dt * np.arange(n)) % 1.0; y = 2 * ph - 1
	m = ph < dt; x = ph[m] / dt; y[m] -= x + x - x * x - 1
	m = ph > 1 - dt; x = (ph[m] - 1) / dt; y[m] -= x * x + x + x + 1
	return y
fx = lambda x, *b: Pedalboard(list(b))(x.T.astype(np.float32), SR).T.astype(np.float64)

# ---- drums
def kick():
	t = tt(int(.5 * SR)); y = np.sin(2 * np.pi * np.cumsum(45 + 130 * np.exp(-t / .036)) / SR) * np.exp(-t / .22) + noise(.5) * np.exp(-t / .002) * .25; return np.tanh(y * 1.7) * .9
def clap():
	t = tt(int(.4 * SR)); e = np.exp(-t / .12) * .6
	for d in (0, .009, .019): i = int(d * SR); e[i:] += np.exp(-t[:len(t) - i] / .006)
	return filt(noise(.4), [950, 3200], 'band') * e
hat = lambda d: filt(noise(d * 6), 7500, 'high') * np.exp(-tt(int(d * 6 * SR)) / d) * .5
def shaker(): t = tt(int(.12 * SR)); return filt(noise(.12), [4500, 11000], 'band') * np.minimum(1, t / .006) * np.exp(-t / .035) * .5
KICK, CLAP, CHAT, OHAT, SHAK = kick(), clap(), hat(.022), hat(.15), shaker(); MUF = filt(KICK, 160, 'low')
drums, pump = stereo(), np.ones(N)
for b in range(int(END / BEAT)):
	t = b * BEAT
	if t >= 56: break
	k = max(g('kick', t), g('soft', t) * (.8 if b % 2 == 0 else 0))
	if k: add(drums, KICK, t, k)
	if g('muf', t): add(drums, MUF, t, g('muf', t) * 1.3); k = .5
	if k: i = int(t * SR); n = min(int(.3 * SR), N - i); pump[i:i + n] = np.minimum(pump[i:i + n], 1 - .6 * k * np.exp(-tt(n) / .09))
	if g('clap', t) and b % 2: add(drums, CLAP, t, g('clap', t) * .6, .05)
	h = t + BEAT / 2
	if g('hat', h): add(drums, CHAT, h, g('hat', h) * .5, .3)
	if g('ohat', h): add(drums, OHAT, h, g('ohat', h) * .3, .25)
	for s in range(4):
		q = t + s * BEAT / 4
		if g('shak', q): add(drums, SHAK, q, g('shak', q) * (.55 if s % 2 else .3), -.35)
		if g('hat', q) > .55 and s in (1, 3): add(drums, CHAT, q, .13, -.3)
# ---- bass
bass = np.zeros(N)
for e in range(int(END / BEAT * 2)):
	t = e * BEAT / 2; a = g('bass', t)
	if not a: continue
	n = int(BEAT / 2 * SR * .92); r = chord(t)[0] + 12 + (12 if e % 8 in (3, 6) else 0); x = (saw(hz(r), n) * .55 + np.sin(2 * np.pi * hz(r) * tt(n))) * env(n, .004, .03) * np.exp(-tt(n) / .5)
	i = int(t * SR); bass[i:i + n] += x[:N - i] * a * .5
for b in range(int(END / BAR)):
	t = b * BAR; a = g('sub', t)
	if a: n = min(int(BAR * SR), N - int(t * SR)); i = int(t * SR); bass[i:i + n] += np.sin(2 * np.pi * hz(chord(t)[0] + 12) * tt(n)) * env(n, .1, .3) * a * .45
bass = filt(bass, 460, 'low') * pump
# ---- plucks and synth chords
def pluckn(m, n):
	t, f, y = tt(n), hz(m), 0
	for k in range(1, 13):
		if f * k < 12000: y = y + np.sin(2 * np.pi * f * k * t + k) / k * np.exp(-t * (4 + k * k * 1.1))
	return y * np.minimum(1, t / .002)
pl, sw = stereo(), stereo(); PAT = [0, 2, 1, 3, 2, 1, 3, 2, 0, 3, 1, 2, 3, 1, 2, 3]
for s in range(int(END / BEAT * 4)):
	t = s * BEAT / 4; a = g('pluck', t)
	if a: c = chord(t)[2]; add(pl, pluckn([*c, c[0] + 12][PAT[s % 16]] + 12, int(.45 * SR)), t, a * (.32 if s % 4 == 0 else .22), -.5 if s % 2 else .5)
for b in range(int(END / BEAT / 2)):
	t = b * BEAT * 2; a = g('saw', t)
	if a:
		n = int((BEAT * 2 + .1) * SR); c = chord(t)
		for v, d in enumerate((-.14, -.07, 0, .07, .14)): add(sw, sum(saw(hz(m + d), n, rng.uniform()) for m in [*c[1], c[0] + 24, c[2][2]]) * env(n, .015, .12), t, a * .06, (v - 2) / 2.2)
pl *= pump[:, None] ** .5; sw = filt(sw, 3200, 'low') * pump[:, None]
# ---- played parts
def render(evs, prog):
	mid = mido.MidiFile(ticks_per_beat=960); tr = mido.MidiTrack(); mid.tracks.append(tr); tr += [mido.MetaMessage('set_tempo', tempo=int(BEAT * 1e6)), mido.Message('program_change', program=prog)]
	L = sorted((int(round(x / BEAT * 960)), on, m, max(1, min(127, int(v * 127)))) for t, d, m, v in evs for x, on in ((t, 1), (t + d, 0))); now = 0
	for at, on, m, v in L: tr.append(mido.Message('note_on' if on else 'note_off', note=m, velocity=v if on else 0, time=at - now)); now = at
	with tempfile.TemporaryDirectory() as d:
		mid.save(d + '/p.mid'); subprocess.run(['fluidsynth', '-ni', '-q', '-g', '.6', '-R', '0', '-C', '0', '-r', str(SR), '-F', d + '/p.wav', SF2, d + '/p.mid'], check=True, capture_output=True); x, _ = sf.read(d + '/p.wav')
	o = stereo(); n = min(len(x), N); o[:n] = x[:n]; return o
pi, st, pd, be = [], [], [], []
for h in range(int(END / BEAT / 2)):
	t = h * BEAT * 2; c = chord(t); D = BEAT * 2
	if g('piano', t):
		a = g('piano', t); pi += [(t, D * 1.1, m, a * .55) for m in [c[0] + 24, *c[1]]] if h % 2 == 0 else []
		pi += [(t + k * BEAT / 2, .7, [*c[2], c[2][0] + 12][[0, 2, 1, 3, 2, 3, 1, 2][k + 4 * (h % 2)]], a * (.62 if k == 0 else .46)) for k in range(4)]
	if g('strings', t): st += [(t, D * 1.02, m, g('strings', t) * .8) for m in [c[0] + 24, *c[1], c[2][2]]]
	if g('pad', t): pd += [(t, D * 1.05, m, g('pad', t) * .7) for m in c[1]]
	if g('bell', t): be += [(t + k * BEAT * .75, .5, c[2][k % 3] + 12, g('bell', t) * .5) for k in range(2)]
pi += [(3.0, 1.4, 64, .75), (3.0, 1.4, 76, .5), (3.5, 1, 71, .4), (24.5, .25, 64, .9), (24.75, .25, 67, .9), (25.0, .45, 71, .95), (56, 2, 79, .5)]
# ---- sound effects
sfx = stereo()
def whoosh(t1, d, gain, pan=0.0, hold=.12):
	n = int((d + .5) * SR); t = tt(n); k = np.clip(t / d, 0, 1); x = rng.uniform(-1, 1, n); y = 0
	for i, f in enumerate([300, 700, 1500, 3200, 7000]): y = y + filt(x, [f / 1.6, f * 1.6], 'band') * np.exp(-((k * 4 - i) ** 2) / .8)
	e = k ** 2.2 * np.where(t > d, np.exp(-(t - d) / hold), 1); add(sfx, np.stack([y * e * (1 - .5 * k), y * e * (.5 + .5 * k)], 1), t1 - d, gain)
def boom(t, gain, d=.55, f=38): x = tt(int(2.2 * SR)); add(sfx, np.sin(2 * np.pi * np.cumsum(f + 45 * np.exp(-x / .08)) / SR) * np.exp(-x / d), t, gain)
def pop(t, gain=.2, f=620, pan=0): x = tt(int(.09 * SR)); add(sfx, np.sin(2 * np.pi * np.cumsum(f * (1 + 1.1 * np.minimum(1, x / .035))) / SR) * np.exp(-x / .02) * np.minimum(1, x / .002), t, gain, pan)
def click(t, gain=.2, f=3000, pan=0): x = tt(int(.03 * SR)); add(sfx, (filt(noise(.03), f, 'high') * np.exp(-x / .003) + np.sin(2 * np.pi * 1900 * x) * np.exp(-x / .005) * .4), t, gain, pan)
def ding(t, m, gain=.16, pan=0):
	x = tt(int(1.4 * SR)); add(sfx, sum(np.sin(2 * np.pi * hz(m) * r * x) * a * np.exp(-x * d) for r, a, d in ((1, 1, 4), (2, .4, 7), (3.01, .22, 11), (5.4, .1, 18))), t, gain, pan)
def crash(t, gain, d=.8): x = tt(int(3 * SR)); add(sfx, np.stack([filt(noise(3), 3500, 'high') * np.exp(-x / d) for _ in '12'], 1), t, gain)
def rise(a, b, gain, lo=200, oct=2.4): n = int((b - a) * SR); x = tt(n); k = x / (b - a); add(sfx, np.sin(2 * np.pi * np.cumsum(lo * 2 ** (k * oct)) / SR) * (.55 + .45 * np.sin(2 * np.pi * (4 + 14 * k) * x)) * k ** 2, a, gain)
for i in range(5): whoosh(3 - .6 * i - .12, .3, .20)                       # the thumb's flicks and the cards ticking past
for i in range(24): click(.06 + i * .125, .10, 4200, (-1) ** i * .4)
boom(3, 1.0, .7); crash(3, .22, .4); click(3, .5)                          # the stop
for t, f in ((3.12, 700), (3.2, 820), (3.28, 940)): pop(t, .22, f)
for t, *_ in film['worlds'][1:]:
	whoosh(t + .02, .5, .36); boom(t, .38, .3)
for t, f in ((4.55, 700), (4.75, 780), (4.95, 860), (5.1, 940), (5.7, 500), (5.85, 640)): pop(t, .2, f, .2)
for i, t in enumerate((6.3, 6.85, 7.1, 7.35)): click(t, .34); pop(t, .16, 640 + 90 * i)
for i in range(27): pop(8.05 + i * .032 * 1.2, .10, 420 + (i * 137) % 500, ((i * 5) % 9 - 4) / 5)
whoosh(9.6, .22, .22)                                                      # strike-through, then everything snaps into the plan
boom(10.5, .75); crash(10.5, .14, .5)
for i in range(17): click(10.42 + i * .018 + .1, .13, 3500, ((i * 5) % 9 - 4) / 5); ding(11.12 + i * .03, [76, 79, 83, 88][i % 4], .035, ((i * 5) % 9 - 4) / 5)
rise(14.0, 15.3, .05); whoosh(15.2, 1.1, .28)
for i in range(5): pop(14.85 + i * .13, .2, 560 + 90 * i, (-1) ** i * .5)
for t in (17.95, 19.5): whoosh(t + .38, .36, .26)
for i in range(4): pop(17 + i * .1, .15, 600 + 80 * i); click(18.45 + i * .09, .16)
for i in range(9): click(19.98 + i * .05, .14, 4000)
pop(20.55, .24, 760)
rise(23.2, 24.45, .07); whoosh(24.45, .9, .25)
for t in (24.5, 24.75, 25.0): click(t, .7, 1800); boom(t, .42, .16, 52); whoosh(t, .1, .18)
crash(25.5, .32, .9); boom(25.5, .9, .6); whoosh(26.05, .5, .22); ding(25.5, 83, .1)
for i, t in enumerate((26.5, 26.7, 26.9)): pop(t, .28, 560 + 140 * i); click(t, .2)
for i in range(30): pop(30.0 + (29 - i) * .031, .11, 480 + 26 * (29 - i), ((i * 5) % 9 - 4) / 5)
whoosh(29.9, .5, .3); boom(30.2, .5, .4); whoosh(33.8, .22, .22)
boom(35, .8); crash(35, .14, .6); ding(35, 79, .1); ding(35, 83, .08)
for i in range(4): pop(34.98 + i * .11, .22, 600 + 110 * i, (-1) ** i * .5)
click(35.5, .2); click(36.4, .2); boom(37, .7); ding(37, 83, .12); ding(37.12, 86, .1); ding(37.24, 91, .09)
for i in range(12): pop(36.95 + i * .055, .10, 900 + 60 * (i % 5), ((i * 5) % 9 - 4) / 5)
for i in range(18): click(38.25 + i * .0525, .20 + .06 * (i % 3), 2600, .1)
for i in range(24): pop(38.62 + ((i * 7) % 24) * .023, .11, 380 + (i * 97) % 420, ((i * 5) % 9 - 4) / 5)
boom(40.54, .85, .7); crash(40.54, .13, .7); ding(40.55, 79, .1); ding(40.68, 86, .09)
for t, f in ((40.95, 760), (41.05, 880), (41.15, 680)): pop(t, .2, f)
for i, t in enumerate((44, 45, 46, 47)): click(t, .5); pop(t + .02, .26, 640 + 90 * i); ding(t + .03, [76, 79, 83, 88][i], .16); boom(t, .4, .2, 48)
whoosh(50.0, .5, .26); boom(50.4, .4)
rise(50.9, 51.85, .10, 220, 2.6); whoosh(51.85, .95, .5)
for i in range(32): pop(51.35 + i * .017, .11, 500 + 24 * i, ((i * 5) % 9 - 4) / 5)
boom(HIT, 1.35, 1.0, 34); crash(HIT, .42, 1.1); ding(HIT, 79, .12); ding(HIT, 86, .08)
whoosh(52.5, .35, .2); boom(54, .4); boom(56, .55, .8); ding(54.62, 86, .1); pop(55.5, .3, 700); ding(55.55, 91, .09)

# ---- music mix, by loudness
def level(x, db): m = np.abs(x).max(1) > 1e-4; return x * 10 ** ((db - 10 * np.log10(np.mean(x[m] ** 2) + 1e-12)) / 20) if m.any() else x
st2 = lambda x: np.stack([x, x], 1); big = Reverb(room_size=.88, damping=.45, wet_level=.32, dry_level=.75)
music = (level(fx(render(pi, 0), HighpassFilter(100), Reverb(room_size=.72, damping=.55, wet_level=.24, dry_level=.8)), -20) + level(fx(render(st, 48), HighpassFilter(140), big), -22.5)
	+ level(fx(render(pd, 89) * pump[:, None] ** .6, HighpassFilter(140), Chorus(rate_hz=.3, depth=.3, mix=.4), Reverb(room_size=.9, wet_level=.35, dry_level=.7)), -24.5) + level(fx(render(be, 9), big), -31)
	+ level(fx(pl, HighpassFilter(260), Delay(delay_seconds=BEAT * .75, feedback=.28, mix=.2), Reverb(room_size=.65, wet_level=.22, dry_level=.8)), -23.5) + level(fx(sw, HighpassFilter(170), Chorus(rate_hz=.5, depth=.25, mix=.3), Reverb(room_size=.75, wet_level=.24, dry_level=.8)), -21.5)
	+ level(st2(bass), -18.5) + level(fx(drums, Reverb(room_size=.35, damping=.6, wet_level=.08, dry_level=.95)), -17))
gate = np.ones(N); gate[int(2.985 * SR):int(3.0 * SR)] = np.linspace(1, 0, int(3 * SR) - int(2.985 * SR))   # the feed stops, so does the music
i0, i1 = int(3.0 * SR), int(3.06 * SR); gate[i0:i1] = np.linspace(0, 1, i1 - i0); gate[int(51.88 * SR):int(51.985 * SR)] = .05
tail = np.zeros(N); tail[int(3 * SR):] = 1
music *= gate[:, None]; fxs = level(fx(sfx, Reverb(room_size=.6, damping=.5, wet_level=.16, dry_level=.9)), -23)

# ---- voice
vo = np.zeros(N); lines = []
for k, t in AT.items():
	x, sr = sf.read(os.path.join(build, 'vo', k + '.wav')); x = signal.resample_poly(x, SR // sr, 1); x = x * env(len(x), .004, .03); x *= .1 / np.sqrt(np.mean(x[np.abs(x) > .01] ** 2)); i = int(t * SR); vo[i:i + len(x)] += x; lines.append((k, i, i + len(x)))
vo2 = fx(st2(vo), HighpassFilter(85), PeakFilter(230, -2, .9), PeakFilter(3300, 2.5, .9), PeakFilter(9500, 2, .7), Compressor(threshold_db=-24, ratio=3.2, attack_ms=4, release_ms=90), Reverb(room_size=.28, damping=.7, wet_level=.05, dry_level=1.0, width=.5))
hop = SR // 200; lv = np.sqrt(np.convolve(vo ** 2, np.ones(hop) / hop, 'same'))[::hop]; lv = np.clip(lv / np.percentile(lv[lv > 1e-3], 60), 0, 1); s = 0; sm = []
for v in lv: s += (v - s) * (.5 if v > s else .035); sm.append(s)
duck = np.interp(np.arange(N), np.arange(len(sm)) * hop, 10 ** (-np.where(np.arange(len(sm)) * hop / SR > HIT, 15, 10) * np.array(sm) / 20))[:, None]; duck2 = duck ** .75
spk = np.abs(vo) > 1e-3; P = lambda x: 10 * np.log10(np.mean(x ** 2) + 1e-12)
gap = P(vo2[spk]) - P((music * duck)[spk]); music *= 10 ** ((gap - 13) / 20); fxs *= 10 ** ((P(vo2[spk]) - 11.5 - P(fxs[np.abs(fxs).max(1) > 1e-3])) / 20)
clear = np.ones(N)
for k, a, b in lines:
	if k == 'few': r = int(.12 * SR); w = int(.55 * SR); clear[a - r:a + w] = np.concatenate([np.linspace(1, .3, r), np.full(w - r, .3), np.linspace(.3, 1, r)])   # the soft F
bed = (music * duck + fxs * duck2) * clear[:, None]; mix = bed + vo2; f = int(1.3 * SR); mix[-f:] *= np.linspace(1, 0, f)[:, None] ** 1.5
mix = fx(mix, Compressor(threshold_db=-16, ratio=1.8, attack_ms=20, release_ms=180)); mix *= .5 / np.abs(mix).max()
if os.environ.get('REPORT'):
	for k, a, b in lines: print(f'{k:9s} voice over bed {P(vo2[a:b]) - P(bed[a:b]):5.1f} dB')
raw, out = os.path.join(build, 'raw.wav'), os.path.join(build, 'mix.wav'); sf.write(raw, mix, SR, subtype='FLOAT')
def meter(f, a): e = subprocess.run(['ffmpeg', '-hide_banner', '-i', f, '-af', a, '-f', 'null', '-'], capture_output=True, text=True).stderr; return json.loads(e[e.rindex('{'):e.rindex('}') + 1])
G = -14 - float(meter(raw, 'loudnorm=print_format=json')['input_i'])
for _ in range(3):  # gain into a limiter until it reads -14
	subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', raw, '-af', f'volume={G}dB,aresample=192000,alimiter=limit=0.82:attack=3:release=60:level=0,aresample=48000', '-c:a', 'pcm_s24le', out], check=True); r = meter(out, 'loudnorm=print_format=json'); G += -14 - float(r['input_i'])
print('loudness', r['input_i'], 'LUFS, true peak', r['input_tp'], 'dBTP, length', round(len(mix) / SR, 2))
