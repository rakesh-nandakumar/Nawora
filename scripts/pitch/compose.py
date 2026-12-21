# Writes the hero's soundtrack: an original score at the film's tempo, arranged chapter by
# chapter on the film's timeline (film.json), with the narration on top and the music ducked
# under it. Piano, strings, pad and glockenspiel are rendered from a General MIDI soundfont with
# fluidsynth; drums, bass, plucks and synths are synthesised here. Output: pitch.wav, then mp3.
#
#   python3 compose.py [soundfont.sf2] [out.mp3]
#   (defaults: /usr/share/sounds/sf2/FluidR3_GM.sf2, public/audio/nawora-pitch.mp3; REPORT=1 prints the balance)
import json, os, subprocess, sys, tempfile
import numpy as np, soundfile as sf, mido, pyloudnorm
from scipy import signal
from pedalboard import Pedalboard, Reverb, Compressor, HighpassFilter, LowpassFilter, PeakFilter, Limiter, Chorus

here = os.path.dirname(os.path.abspath(__file__))
build = os.path.join(here, '.build')
repo = os.path.abspath(os.path.join(here, '..', '..'))
SF2 = sys.argv[1] if len(sys.argv) > 1 else '/usr/share/sounds/sf2/FluidR3_GM.sf2'
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(repo, 'public', 'audio', 'nawora-pitch.mp3')
film = json.load(open(os.path.join(build, 'film.json')))
rng = np.random.default_rng(7)

SR = 44100
BEAT = 60 / film['bpm']
BAR = 4 * BEAT
IMPACT = film['impact']
END = film['musicEnd']
N = int((END + 3.5) * SR)
tt = lambda n: np.arange(n) / SR

# --- the arrangement ------------------------------------------------------------------------
finale_at = next(c['t'] for c in film['chapters'] if c['id'] == 'finale')
MARKS = [(0, 'intro')] + [(c['t'], c['id']) for c in film['chapters'] if c['id'] != 'finale']
MARKS += [(finale_at, 'rise'), (IMPACT, 'anthem'), (IMPACT + 4 * BAR, 'outro')]
MIX = {
	'intro':  dict(pad=.55, piano=.45, sub=.5),
	'idea':   dict(pad=.65, piano=.75, sub=.55),
	'design': dict(pad=.6, piano=.65, sub=.5, pluck=.55, kickh=.6, shaker=.45),
	'build':  dict(pad=.5, piano=.55, pluck=.65, kick=.85, bass=.75, clap=.5, hat=.5),
	'grow':   dict(pad=.5, piano=.55, pluck=.75, kick=.95, bass=.85, clap=.65, hat=.6, ohat=.45, saw=.5, strings=.45),
	'run':    dict(pad=.5, piano=.5, pluck=.75, kick=.95, bass=.85, clap=.65, hat=.65, ohat=.45, saw=.6, strings=.5, bell=.45),
	'decide': dict(pad=.7, piano=.65, pluck=.6, kickh=.75, bass=.55, hat=.45, strings=.5, shaker=.4),
	'proof':  dict(pad=.5, piano=.55, pluck=.8, kick=1, bass=.9, clap=.75, hat=.7, ohat=.55, saw=.7, strings=.65, bell=.5),
	'print':  dict(pad=.8, piano=.8, pluck=.5, strings=.45, shaker=.35, sub=.45),
	'rise':   dict(pad=.8, strings=.7, sub=.6, piano=.4),
	'anthem': dict(pad=.75, piano=.7, pluck=.8, kick=1, bass=1, clap=.8, hat=.75, ohat=.6, saw=.9, strings=.9, bell=.6),
	'outro':  dict(pad=.8, piano=.7, strings=.8, saw=.55, sub=.6),
}
def section(t):
	name = 'intro'
	for m, n in MARKS:
		if t >= m - 1e-6: name = n
	return name
def g(layer, t): return MIX[section(t)].get(layer, 0.0)

# --- harmony: i-VI-III-VII in D minor, resolving to F major at the end ----------------------
CH = {
	'Dm': dict(root=38, pad=[57, 62, 65], tones=[62, 65, 69]),
	'Bb': dict(root=34, pad=[58, 62, 65], tones=[58, 62, 65]),
	'F':  dict(root=41, pad=[57, 60, 65], tones=[60, 65, 69]),
	'C':  dict(root=36, pad=[55, 60, 64], tones=[60, 64, 67]),
}
LOOP, ANTHEM = ['Dm', 'Bb', 'F', 'C'], ['Bb', 'C', 'Dm', 'C']
IB = int(round(IMPACT / BAR))
def chord(bar):
	if bar < IB: return CH[LOOP[bar % 4]]
	k = bar - IB
	return CH[ANTHEM[k]] if k < 4 else CH['F']
NBARS = int(END / BAR) + 1
hz = lambda m: 440 * 2 ** ((m - 69) / 12)

# --- helpers ---------------------------------------------------------------------------------
def add(dst, x, t, gain=1.0, pan=0.0):
	"""Mixes mono (or stereo) x into the stereo dst at t seconds."""
	i = int(round(t * SR))
	if i >= len(dst): return
	x = x[: len(dst) - i]
	if x.ndim == 1:
		l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
		dst[i:i + len(x), 0] += x * gain * l * 1.414
		dst[i:i + len(x), 1] += x * gain * r * 1.414
	else:
		dst[i:i + len(x)] += x * gain
def stereo(): return np.zeros((N, 2))
def bp(x, lo, hi, order=2): return signal.sosfilt(signal.butter(order, [lo, hi], 'band', fs=SR, output='sos'), x)
def hp(x, f, order=2): return signal.sosfilt(signal.butter(order, f, 'high', fs=SR, output='sos'), x)
def lp(x, f, order=2): return signal.sosfilt(signal.butter(order, f, 'low', fs=SR, output='sos'), x)
def env(n, a, r):
	"""Attack a seconds, hold, release r seconds at the end."""
	e = np.ones(n)
	na, nr = max(1, int(a * SR)), max(1, int(r * SR))
	e[:na] = np.linspace(0, 1, na)
	e[-nr:] *= np.linspace(1, 0, nr)
	return e
def saw(f, n, ph0=0.0):
	dt = f / SR
	ph = (ph0 + dt * np.arange(n)) % 1.0
	y = 2 * ph - 1
	m = ph < dt; x = ph[m] / dt; y[m] -= x + x - x * x - 1
	m = ph > 1 - dt; x = (ph[m] - 1) / dt; y[m] -= x * x + x + x + 1
	return y
def fx(x, board): return board(x.T.astype(np.float32), SR).T.astype(np.float64)

# --- drums -------------------------------------------------------------------------------------
def kick_s():
	n = int(0.5 * SR); t = tt(n)
	f = 44 + 120 * np.exp(-t / 0.04)
	y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.24)
	y += rng.uniform(-1, 1, n) * np.exp(-t / 0.002) * 0.25
	return np.tanh(y * 1.6) * 0.9
def clap_s():
	n = int(0.4 * SR); t = tt(n)
	e = np.zeros(n)
	for d in (0, 0.009, 0.018):
		i = int(d * SR); e[i:] += np.exp(-(t[: n - i]) / 0.006)
	e += np.exp(-t / 0.13) * 0.6
	return bp(rng.uniform(-1, 1, n), 900, 2600) * e * 0.9
def hat_s(decay):
	n = int((decay * 6) * SR); t = tt(n)
	return hp(rng.uniform(-1, 1, n), 7000) * np.exp(-t / decay) * 0.5
def shaker_s():
	n = int(0.12 * SR); t = tt(n)
	e = np.minimum(1, t / 0.006) * np.exp(-t / 0.035)
	return bp(rng.uniform(-1, 1, n), 4500, 11000) * e * 0.5
def snare_s():
	n = int(0.35 * SR); t = tt(n)
	body = np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.05) * 0.5
	return (bp(rng.uniform(-1, 1, n), 1200, 7000) * np.exp(-t / 0.11) + body) * 0.7
KICK, CLAP, CHAT, OHAT, SHAK, SNARE = kick_s(), clap_s(), hat_s(0.022), hat_s(0.16), shaker_s(), snare_s()

drums = stereo()
pump = np.ones(N)  # sidechain: the bass, synths and pad duck under each kick
kick_times = []
nbeats = int(END / BEAT) + 1
for b in range(nbeats):
	t = b * BEAT
	if t >= END - 0.01: break
	k4, kh = g('kick', t), g('kickh', t)
	if k4 > 0 or (kh > 0 and b % 2 == 0):
		add(drums, KICK, t, max(k4, kh)); kick_times.append((t, max(k4, kh)))
	if g('clap', t) > 0 and b % 2 == 1: add(drums, CLAP, t, g('clap', t) * 0.55, 0.05)
	for s in (0, 1):
		ts = t + s * BEAT / 2
		if g('hat', ts) > 0 and s == 1: add(drums, CHAT, ts, g('hat', ts) * 0.5, 0.3)
		if g('ohat', ts) > 0 and s == 1 and b % 4 == 3: add(drums, OHAT, ts, g('ohat', ts) * 0.35, 0.3)
	for s in range(4):
		ts = t + s * BEAT / 4
		if g('shaker', ts) > 0: add(drums, SHAK, ts, g('shaker', ts) * (0.55 if s % 2 else 0.3), -0.35)
		if g('hat', ts) > 0.6 and s in (1, 3): add(drums, CHAT, ts, 0.13, -0.3)
for t, a in kick_times:
	i = int(t * SR); n = min(int(0.3 * SR), N - i)
	pump[i:i + n] = np.minimum(pump[i:i + n], 1 - 0.55 * a * np.exp(-tt(n) / 0.09))

# --- bass and sub --------------------------------------------------------------------------------
bass = np.zeros(N)
for b in range(NBARS):
	for e8 in range(8):
		t = b * BAR + e8 * BEAT / 2
		a = g('bass', t)
		if a <= 0 or t >= END: continue
		r = chord(b)['root'] + (12 if e8 in (3, 7) else 0)
		n = int(BEAT / 2 * SR * 0.92)
		x = (saw(hz(r), n) * 0.5 + np.sin(2 * np.pi * hz(r) * tt(n))) * env(n, 0.004, 0.03) * np.exp(-tt(n) / 0.5)
		i = int(t * SR); bass[i:i + n] += x[: N - i] * a * 0.5
	a = g('sub', b * BAR)
	if a > 0 and b * BAR < END:
		n = int(BAR * SR)
		f = hz(chord(b)['root'])
		x = np.sin(2 * np.pi * f * tt(n)) * env(n, 0.25, 0.4) * a * 0.45
		i = int(b * BAR * SR); bass[i:i + n] += x[: N - i]
bass = lp(bass, 420) * pump

# --- plucks: additive, bright attack that darkens fast ---------------------------------------------
def pluck_s(m, n):
	t = tt(n); f = hz(m); y = np.zeros(n)
	for k in range(1, 13):
		if f * k > 12000: break
		y += np.sin(2 * np.pi * f * k * t + k) / k * np.exp(-t * (4 + k * k * 1.2))
	return y * np.minimum(1, t / 0.002)
pl = stereo()
PAT = [0, 2, 1, 2, 3, 2, 1, 2, 0, 2, 1, 2, 3, 1, 2, 1]
for b in range(NBARS):
	tones = chord(b)['tones'] + [chord(b)['tones'][0] + 12]
	for s in range(16):
		t = b * BAR + s * BEAT / 4
		a = g('pluck', t)
		if a <= 0 or t >= END: continue
		m = tones[PAT[s]] + 12
		add(pl, pluck_s(m, int(0.45 * SR)), t, a * (0.32 if s % 4 == 0 else 0.22), -0.45 if s % 2 else 0.45)
pl *= pump[:, None] ** 0.5

# --- supersaw chords ---------------------------------------------------------------------------------
sw = stereo()
for b in range(NBARS):
	t = b * BAR
	a = g('saw', t)
	if a <= 0 or t >= END: continue
	last = section(t) == 'outro'
	n = int((BAR * (2.2 if last else 1.0) + 0.15) * SR)
	notes = chord(b)['pad'] + [chord(b)['root'] + 24]
	for v, det in enumerate((-0.14, -0.07, 0, 0.07, 0.14)):
		x = sum(saw(hz(m + det), n, rng.uniform()) for m in notes)
		add(sw, x * env(n, 0.03, 0.9 if last else 0.12), t, a * 0.07, (v - 2) / 2.2)
sw[:, 0] = lp(sw[:, 0], 2600); sw[:, 1] = lp(sw[:, 1], 2600)
sw *= pump[:, None]

# --- soundfont parts: piano, strings, pad, glockenspiel ---------------------------------------------
def render(events, program, gain_db=0):
	"""events: (t, dur, midi, vel 0..1). Renders them with fluidsynth; returns stereo at SR."""
	mid = mido.MidiFile(ticks_per_beat=960)
	tr = mido.MidiTrack(); mid.tracks.append(tr)
	tr.append(mido.MetaMessage('set_tempo', tempo=int(BEAT * 1e6)))
	tr.append(mido.Message('program_change', program=program, channel=0))
	tick = lambda s: int(round(s / BEAT * 960))
	evs = []
	for t, d, m, v in events:
		if v <= 0: continue
		evs.append((tick(t), 1, m, max(1, min(127, int(v * 127)))))
		evs.append((tick(t + d), 0, m, 0))
	evs.sort(key=lambda e: (e[0], e[1]))
	now = 0
	for at, on, m, v in evs:
		tr.append(mido.Message('note_on' if on else 'note_off', note=m, velocity=v, time=at - now, channel=0)); now = at
	with tempfile.TemporaryDirectory() as d:
		mp, wp = os.path.join(d, 'p.mid'), os.path.join(d, 'p.wav')
		mid.save(mp)
		subprocess.run(['fluidsynth', '-ni', '-q', '-g', '0.6', '-R', '0', '-C', '0', '-r', str(SR), '-F', wp, SF2, mp], check=True, capture_output=True)
		x, sr = sf.read(wp)
	out = stereo(); n = min(len(x), N); out[:n] = x[:n]
	return out * 10 ** (gain_db / 20)

piano_ev, str_ev, pad_ev, bell_ev = [], [], [], []
ARP = [0, 1, 2, 1, 3, 1, 2, 1]
for b in range(NBARS):
	t0 = b * BAR
	if t0 >= END: break
	c = chord(b); sec = section(t0)
	tones = [m + 12 for m in c['tones']] + [c['tones'][0] + 24]
	if sec in ('intro',):
		if b == 0: piano_ev += [(0.0, 3.0, c['tones'][0], 0.55), (BEAT * 2, 2.0, c['tones'][2], 0.4)]
		else: piano_ev += [(t0, BAR, m, g('piano', t0) * 0.6) for m in c['pad']]
	elif sec in ('print', 'outro', 'rise'):
		piano_ev += [(t0, BAR * (2 if sec == 'outro' else 1), m, g('piano', t0) * 0.62) for m in c['pad'] + [c['root'] + 12]]
		if sec == 'print': piano_ev += [(t0 + BEAT * 2, BEAT * 2, tones[2], g('piano', t0) * 0.5)]
	else:
		for e8 in range(8):
			t = t0 + e8 * BEAT / 2
			piano_ev.append((t, BEAT * 0.9, tones[ARP[e8]], g('piano', t) * (0.62 if e8 % 4 == 0 else 0.45)))
	if g('strings', t0) > 0: str_ev += [(t0, BAR * (2.2 if sec == 'outro' else 1.0), m, g('strings', t0) * 0.75) for m in c['pad'] + [c['root'] + 12]]
	if g('pad', t0) > 0: pad_ev += [(t0, BAR * (2.2 if sec == 'outro' else 1.02), m, g('pad', t0) * 0.7) for m in c['pad']]
	if g('bell', t0) > 0:
		bell_ev += [(t0, 0.6, tones[2] + 12, g('bell', t0) * 0.6), (t0 + BEAT * 1.5, 0.6, tones[1] + 12, g('bell', t0) * 0.45), (t0 + BEAT * 3, 0.6, tones[0] + 12, g('bell', t0) * 0.4)]
# the impact chord: everyone at once
ic = chord(IB)
piano_ev += [(IMPACT, BAR, m, 0.8) for m in [ic['root'], ic['root'] + 12] + ic['pad']]
piano = render(piano_ev, 0, -2)
strings = render(str_ev, 48, -3)
pad = render(pad_ev, 89, -4) * pump[:, None] ** 0.6
bells = render(bell_ev, 9, -9)

# --- transitions: whooshes into each chapter, the build, the drop and the impact -----------------
sfx = stereo()
def whoosh(t0, t1, gain, up=True):
	n = int((t1 - t0 + 0.5) * SR); t = tt(n); k = np.clip(t / (t1 - t0), 0, 1)
	noise = rng.uniform(-1, 1, n)
	bands = [300, 650, 1300, 2600, 5200, 9000]
	pos = (k if up else 1 - k) * (len(bands) - 1)
	y = np.zeros(n)
	for i, f in enumerate(bands):
		w = np.exp(-((pos - i) ** 2) / 0.8)
		y += bp(noise, f / 1.6, min(f * 1.6, SR / 2 - 100)) * w
	e = (k ** 2.2) * np.where(t > t1 - t0, np.exp(-(t - (t1 - t0)) / 0.12), 1)
	x = np.stack([y * e * (1 - 0.6 * k), y * e * (0.4 + 0.6 * k)], 1)
	add(sfx, x, t0, gain)
def thump(t, gain):
	n = int(1.2 * SR); x = tt(n)
	add(sfx, np.sin(2 * np.pi * np.cumsum(40 + 30 * np.exp(-x / 0.08)) / SR) * np.exp(-x / 0.45), t, gain)
# the scroll that starts it: a low hit
thump(0.0, 0.55)
add(sfx, hp(rng.uniform(-1, 1, int(2.5 * SR)), 2500) * np.exp(-tt(int(2.5 * SR)) / 0.6) * 0.12, 0.0)
keys = film['keys']
for c in film['chapters']:
	if c['id'] == 'finale': continue
	prev = max(k[0] for k in keys if k[0] < c['t'] - 0.01)
	whoosh(max(0.3, prev + 0.2), c['t'], 0.16)
	thump(c['t'], 0.22)
# the build: a riser and a snare roll into the impact, a falling zap as the red dot drops
whoosh(finale_at + 0.4, IMPACT - 0.05, 0.3)
n = int((IMPACT - finale_at) * SR); x = tt(n); k = x / (IMPACT - finale_at)
rise = np.sin(2 * np.pi * np.cumsum(180 * 2 ** (k * 2.6)) / SR) * (0.5 + 0.5 * np.sin(2 * np.pi * (4 + 12 * k) * x)) * k ** 2 * 0.1
add(sfx, rise, finale_at)
t = IMPACT - 2 * BAR
while t < IMPACT - BEAT / 8:
	k = (t - (IMPACT - 2 * BAR)) / (2 * BAR)
	add(sfx, SNARE, t, 0.12 + 0.5 * k ** 1.5, 0.1)
	t += BEAT / 2 if k < 0.5 else BEAT / 4 if k < 0.8 else BEAT / 8
n = int(0.42 * SR); x = tt(n)
add(sfx, np.sin(2 * np.pi * np.cumsum(1400 * np.exp(-x / 0.12) + 70) / SR) * np.minimum(1, x / 0.05) * 0.16, IMPACT - 0.42)
n = int(3 * SR); x = tt(n)
boom = np.sin(2 * np.pi * np.cumsum(28 + 30 * np.exp(-x / 0.15)) / SR) * np.exp(-x / 0.9)
crash = hp(rng.uniform(-1, 1, n), 3000) * np.exp(-x / 0.9) * 0.35
add(sfx, boom, IMPACT, 0.9); add(sfx, np.stack([crash, hp(rng.uniform(-1, 1, n), 3000) * np.exp(-x / 0.9) * 0.35], 1), IMPACT, 0.5)
add(drums, KICK, IMPACT, 1.0)

# --- mix the music ------------------------------------------------------------------------------------
big = Pedalboard([Reverb(room_size=0.88, damping=0.45, wet_level=0.32, dry_level=0.75, width=1.0)])
mid = Pedalboard([Reverb(room_size=0.6, damping=0.5, wet_level=0.18, dry_level=0.85, width=0.9)])
def level(x, target_db):
	"""Sets a part to a loudness (RMS where it plays, in dB) so the balance is by design, not by accident."""
	m = np.abs(x).max(axis=1) > 1e-4 if x.ndim == 2 else np.abs(x) > 1e-4
	r = 10 * np.log10(np.mean(x[m] ** 2) + 1e-12)
	return x * 10 ** ((target_db - r) / 20)
parts = {
	'piano': (fx(piano, Pedalboard([HighpassFilter(90), Reverb(room_size=0.7, damping=0.6, wet_level=0.22, dry_level=0.8)])), -19),
	'strings': (fx(strings, big), -22),
	'pad': (fx(pad, Pedalboard([HighpassFilter(120), Chorus(rate_hz=0.3, depth=0.3, mix=0.4), Reverb(room_size=0.9, wet_level=0.35, dry_level=0.7)])), -24),
	'bells': (fx(bells, big), -30),
	'pluck': (fx(pl, Pedalboard([HighpassFilter(250), Reverb(room_size=0.65, wet_level=0.25, dry_level=0.8)])), -23),
	'saw': (fx(sw, Pedalboard([HighpassFilter(160), Chorus(rate_hz=0.5, depth=0.25, mix=0.3), Reverb(room_size=0.75, wet_level=0.25, dry_level=0.8)])), -23),
	'bass': (np.stack([bass, bass], 1), -18),
	'drums': (fx(drums, mid), -17),
	'sfx': (fx(sfx, big), -24),
}
music = sum(level(x, d) for x, d in parts.values())

# --- the narration ----------------------------------------------------------------------------------------
vo = np.zeros(N)
wavs = {}
for ln in film['lines']:
	if ln['ch'] not in wavs:
		x, sr = sf.read(os.path.join(build, 'vo', f"{ln['ch']}.wav"))
		wavs[ln['ch']] = signal.resample_poly(x, 147, 80) if sr == 24000 else x
	x = wavs[ln['ch']]
	a, b = int(ln['src'] * SR), min(len(x), int((ln['src'] + ln['len']) * SR))
	seg = x[a:b] * env(b - a, 0.005, 0.03)
	i = int(ln['t'] * SR); vo[i:i + len(seg)] += seg[: N - i]
voice = Pedalboard([
	HighpassFilter(85), PeakFilter(220, -2.0, 0.9), PeakFilter(3200, 2.5, 0.9), PeakFilter(9000, 1.5, 0.7),
	Compressor(threshold_db=-24, ratio=3.2, attack_ms=4, release_ms=90),
	Reverb(room_size=0.25, damping=0.7, wet_level=0.045, dry_level=1.0, width=0.4),
])
vo2 = fx(np.stack([vo, vo], 1), voice)

# duck the music under the voice: about 7 dB, quick down, slow back up
hop = SR // 200
lvl = np.sqrt(np.convolve(vo ** 2, np.ones(hop) / hop, 'same'))[::hop]
lvl = np.clip(lvl / (np.percentile(lvl[lvl > 1e-4], 70) + 1e-9), 0, 1)
smo = np.zeros_like(lvl); s = 0.0
for i, v in enumerate(lvl):
	s += (v - s) * (0.5 if v > s else 0.03)
	smo[i] = s
tsec = np.arange(len(smo)) * hop / SR
depth = np.where(tsec < finale_at, 7.0, np.where(tsec < IMPACT, 9.0, 14.0))  # the finale's music is bigger, so it gives way more
duck = 10 ** (-depth * smo / 20)
duck = np.interp(np.arange(N), np.arange(len(duck)) * hop, duck)

# --- master ---------------------------------------------------------------------------------------------
m_lvl = np.sqrt(np.mean(music ** 2)) + 1e-9
v_lvl = np.sqrt(np.mean(vo2[vo2 != 0] ** 2)) + 1e-9
# the voice sits about 13.5 dB over the (ducked) music while it speaks
spk = np.abs(vo) > 1e-3
gap = 10 * np.log10(np.mean(vo2[spk] ** 2) / np.mean((music * duck[:, None])[spk] ** 2))
music *= 10 ** ((gap - 13.5) / 20)
mix = music * duck[:, None] + vo2
fade = np.ones(N); fs = int(END * SR); fe = min(N, fs + int(3.4 * SR))
fade[fs:fe] = np.linspace(1, 0, fe - fs) ** 2; fade[fe:] = 0
mix *= fade[:, None]
mix = fx(mix, Pedalboard([Compressor(threshold_db=-18, ratio=1.8, attack_ms=20, release_ms=200)]))
if os.environ.get('REPORT'):
	ducked = music * duck[:, None]
	db = lambda x: 10 * np.log10(np.mean(x ** 2) + 1e-12)
	for c in film['chapters'] + [{'id': 'intro', 't': 0}]:
		ls = [l for l in film['lines'] if l['ch'] == c['id']]
		a, b = int(ls[0]['t'] * SR), int((ls[-1]['t'] + ls[-1]['len']) * SR)
		if c['id'] == 'finale':
			for l in ls:
				a2, b2 = int(l['t'] * SR), int((l['t'] + l['len']) * SR)
				print(f"     {l['text'][:28]:28s} gap {db(vo2[a2:b2]) - db(ducked[a2:b2]):5.1f} dB · music {db(ducked[a2:b2]):6.1f}")
		print(f"  {c['id']:7s} voice {db(vo2[a:b]):6.1f} dB · music under it {db(ducked[a:b]):6.1f} dB · gap {db(vo2[a:b]) - db(ducked[a:b]):5.1f} dB")
meter = pyloudnorm.Meter(SR)
mix = mix[: fe]
mix *= 0.5 / np.max(np.abs(mix))
sf.write(os.path.join(build, 'pitch.wav'), mix.astype(np.float32), SR)
music_only = music * fade[:, None]
sf.write(os.path.join(build, 'music.wav'), (music_only[: fe] / (np.max(np.abs(music_only)) + 1e-9) * 0.8).astype(np.float32), SR)
# loudness for the web (-16 LUFS) with true-peak limiting, two passes, then mp3
probe = subprocess.run(['ffmpeg', '-hide_banner', '-i', os.path.join(build, 'pitch.wav'), '-af', 'loudnorm=I=-16:TP=-2:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
st = json.loads(probe[probe.rindex('{'):probe.rindex('}') + 1])
ln = f"loudnorm=I=-16:TP=-2:LRA=11:measured_I={st['input_i']}:measured_TP={st['input_tp']}:measured_LRA={st['input_lra']}:measured_thresh={st['input_thresh']}:offset={st['target_offset']}:linear=true"
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', os.path.join(build, 'pitch.wav'), '-af', ln, '-ar', '44100', '-codec:a', 'libmp3lame', '-b:a', '112k', OUT], check=True)
chk = subprocess.run(['ffmpeg', '-hide_banner', '-i', OUT, '-af', 'loudnorm=print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
c = json.loads(chk[chk.rindex('{'):chk.rindex('}') + 1])
print('mp3 loudness', c['input_i'], 'LUFS · true peak', c['input_tp'], 'dBTP · length', round(len(mix) / SR, 1), 's')
print('wrote', OUT, os.path.getsize(OUT) // 1024, 'KB')
