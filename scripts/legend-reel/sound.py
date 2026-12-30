"""Score, effects and mix. Everything is made here: instruments from the FluidR3 General MIDI soundfont
(MIT), effects synthesised, all placed on the cut in cut.py. Writes .build/mix.wav (-14 LUFS) and stems.

  VOICE=0 python3 sound.py    leaves the narration out (.build/bed.wav) for recording over
"""
import os, subprocess
import numpy as np, soundfile as sf, pyloudnorm
from scipy.signal import butter, sosfilt, fftconvolve
from cut import at, build, END, LINES, SHOTS
SR = 48000; N = int(END * SR) + SR; rng = np.random.default_rng(4)
SF2 = os.environ.get('SF2', '/usr/share/sounds/sf2/FluidR3_GM.sf2')
db = lambda x: 10 ** (x / 20)
def filt(x, kind, f, order=2): return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x, axis=0)
def noise(d): return rng.standard_normal(int(d * SR))
def env(n, a, r):
    e = np.ones(n); a = min(n, int(a * SR)); r = min(n, int(r * SR))
    e[:a] *= np.linspace(0, 1, a) ** 1.5; e[n - r:] *= np.linspace(1, 0, r) ** 1.5
    return e
class Bus:
    def __init__(s): s.x = np.zeros((N, 2))
    def add(s, sig, t, gain=0.0, pan=0.0):
        i = int(t * SR); 
        if i < 0: sig = sig[-i:]; i = 0
        if sig.ndim == 1: sig = np.stack([sig * np.sqrt((1 - pan) / 2) * 1.414, sig * np.sqrt((1 + pan) / 2) * 1.414], 1)
        m = min(len(sig), N - i)
        if m > 0: s.x[i:i + m] += sig[:m] * db(gain)
def shot(name, k=0): return [s for s in SHOTS if s['clip'] == name][k]

# Rooms: decaying noise as an impulse response
def room(d, lo=200, hi=6000):
    n = int(d * SR); ir = rng.standard_normal((n, 2)) * np.exp(-6.9 * np.arange(n) / n)[:, None]
    ir = filt(filt(ir, 'lowpass', hi), 'highpass', lo); return ir / np.sqrt((ir ** 2).sum(0))
def wet(x, ir, mix): return x * (1 - mix * .4) + np.stack([fftconvolve(x[:, c], ir[:, c])[:len(x)] for c in (0, 1)], 1) * mix
HALL, FOREST = room(3.2), room(1.3, 300, 4000)

# ---------------------------------------------------------------- music (one MIDI file per part)
import mido
PPQ = 480
def play(prog, notes, chan=0, ccs=()):
    """notes: (time s, length s, midi note, velocity). Rendered dry by fluidsynth at one beat per second."""
    mid = mido.MidiFile(ticks_per_beat=PPQ); tr = mido.MidiTrack(); mid.tracks.append(tr)
    tr.append(mido.MetaMessage('set_tempo', tempo=1000000)); ev = []
    for t, d, p, v in notes: ev += [(t, 1, 'note_on', p, int(v)), (t + d, 0, 'note_off', p, 0)]
    for t, c, v in ccs: ev.append((t, 0, 'cc', c, int(v)))
    tr.append(mido.Message('program_change', program=prog, channel=chan)); last = 0
    for t, _, k, a, b in sorted(ev, key=lambda e: (e[0], e[1])):
        tick = int(t * PPQ); dt = tick - last; last = tick
        tr.append(mido.Message('control_change', control=a, value=b, time=dt, channel=chan) if k == 'cc' else mido.Message(k, note=a, velocity=b, time=dt, channel=chan))
    p = os.path.join(build, 'part'); mid.save(p + '.mid')
    subprocess.run(['fluidsynth', '-ni', '-R', '0', '-C', '0', '-g', '0.6', '-r', str(SR), '-F', p + '.wav', SF2, p + '.mid'], check=True, capture_output=True)
    x, _ = sf.read(p + '.wav', always_2d=True); out = np.zeros((N, 2)); m = min(N, len(x)); out[:m] = x[:m]; return out

# Key moments
t_world, t_man, t_chase = at('2a', -.1), at('3a', -.1), at('4a', -.1)
t_sil, t_hit, t_rev = at('4c>', .1), at('4d', -.1), at('4e', -.05)
t_disc, t_court, t_king, t_built, t_city = at('5a', -.45), shot('court')['t'], at('6a', -.1), at('6c', -.1), at('6d', -.15)
t_now, t_lost, t_found, t_logo = at('7a', -.1), shot('wait')['t'], at('8a', -.25), at('8c', -.3)
M = Bus()
def swell(t0, t1, lo=30, hi=100, steps=24, back=.0): return [(t0 + (t1 - t0) * i / steps, 11, lo + (hi - lo) * i / steps) for i in range(steps + 1)]

# A tambura-like drone on D under the legend
def drone(t0, t1, f, g):
    n = int((t1 - t0) * SR); t = np.arange(n) / SR; x = np.zeros(n)
    for k in range(1, 14): x += np.sin(2 * np.pi * f * k * t + rng.uniform(0, 6)) * (.6 + .4 * np.sin(2 * np.pi * (.07 + .031 * k) * t + k)) / k ** 1.25
    M.add(x * env(n, 2.0, 1.2) * .1, t0, g)
drone(0.4, t_world + 1, 73.42, -6); drone(t_world, t_chase + .6, 73.42, -8); drone(t_world, t_chase, 110.0, -14)
drone(t_disc, t_city + .5, 73.42, -9); drone(t_king, t_city + .5, 110.0, -13)
# Low strings: tense second under the hook, open fifths under the world
low = [(0.5, t_world - .6, 38, 62), (2.5, t_world - 2.7, 39, 40), (t_world, t_man - t_world, 38, 58), (t_world, t_man - t_world, 45, 50),
       (t_man, t_chase - t_man, 38, 52), (t_man + 1.8, t_chase - t_man - 1.8, 46, 46), (at('3b', .2), t_chase - at('3b', .2), 51, 44)]
M.add(wet(play(48, low), HALL, .5), 0, -3)
# Flute: the forest theme (D phrygian-ish, close to Sinhala folk song), returning when the king decides
def tune(t, seq, prog, g, sp=1.0, tr=0, v=84):
    ns = []
    for p, d in seq:
        if p: ns.append((t, d * sp * 1.02, p + tr, v))
        t += d * sp
    M.add(wet(play(prog, ns), HALL, .75), 0, g)
theme = [(74, .9), (77, .45), (79, .45), (81, 1.3), (79, .3), (77, .3), (75, .8), (74, 1.4)]
tune(t_world + .3, theme, 73, -7); tune(t_man + .2, [(69, .7), (74, .5), (75, .4), (74, 1.2)], 73, -10)
# The chase: hand drums in running sixteenths, bass ostinato, rising strings
def drum(f0, f1, d, click=.3, dec=6.0):
    n = int(d * SR); t = np.arange(n) / SR; f = f1 + (f0 - f1) * np.exp(-t * 38)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * dec) + click * filt(noise(d), 'bandpass', [900, 5200]) * np.exp(-t * 95)
    return np.tanh(x * 1.6) * .8
LO, HI, SLAP, BOOM = drum(140, 78, .5, .25, 9), drum(300, 205, .3, .35, 16), drum(520, 390, .16, .9, 30), drum(95, 38, 1.8, .15, 2.6)
D = Bus()
def groove(t0, t1, bpm, g=0, dense=1.0):
    s = 60 / bpm / 4; i = 0; t = t0
    while t < t1 - .02:
        k = i % 16; up = (t - t0) / (t1 - t0)
        if k in (0, 6, 10): D.add(LO, t, g - 3 + 2 * up)
        if k in (3, 8, 12, 14): D.add(HI, t, g - 6 + 2 * up, .3)
        if k % 2 == 1 or rng.random() < .35 * dense: D.add(SLAP, t, g - 15 + 5 * up + rng.uniform(-2, 1), -.35)
        t += s; i += 1
groove(t_chase, t_sil - .05, 138, -8)
groove(t_rev - .45, t_disc - .15, 150, -9, 1.4)
q = 60 / 138 / 2; ns = []
for i in range(int((at('4c', -.1) - t_chase) / q)): ns.append((t_chase + i * q, q * .85, [38, 38, 41, 38, 39, 38, 45, 39][i % 8], 84 + i))
M.add(wet(play(45, ns), HALL, .35), 0, 0)
M.add(wet(play(44, [(t_chase, t_sil - t_chase, 62, 70), (at('4b', 0), t_sil - at('4b', 0), 63, 72), (at('4c', -.1), t_sil - at('4c', -.1), 69, 84)], ccs=swell(t_chase, t_sil, 25, 120)), HALL, .5), 0, -3)
# The turn: silence, then the hit (brass, choir, big drum), then the chase upside down
for g, t in ((2, t_hit), (-2, t_hit + .02)): D.add(BOOM, t, g)
M.add(wet(play(61, [(t_hit, 1.5, p, 112) for p in (38, 45, 50, 57)] + [(t_rev, 2.0, p, 98) for p in (41, 48, 53, 57)]), HALL, .6), 0, -6)
M.add(wet(play(52, [(t_hit, t_rev - t_hit, p, 96) for p in (62, 69, 74)] + [(t_rev, t_disc - t_rev, p, 100) for p in (65, 69, 77)]), HALL, .7), 0, -9)
q = 60 / 150 / 2; ns = [(t_rev + i * q, q * .85, [41, 41, 45, 48, 41, 53, 48, 45][i % 8], 104) for i in range(int((t_disc - t_rev) / q))]
M.add(wet(play(48, ns), HALL, .3), 0, -6); D.add(BOOM, t_rev, -6); D.add(BOOM, t_disc - .1, -4)
# Discovery, court and kingship: harp, then strings and horns growing to the city
def chords(prog, seq, g, v=70, ccs=(), mix=.6): M.add(wet(play(prog, [(t, d, p, v) for t, d, ps in seq for p in ps], ccs=ccs), HALL, mix), 0, g)
ns = [(t_disc + .5 + i * .3, 1.4, p, 58 + (i % 4) * 4) for i, p in enumerate(([50, 57, 62, 65, 69, 65, 62, 57] * 6)[:int((t_king - t_disc) / .3)])]
M.add(wet(play(46, ns), HALL, .6), 0, -4)
b1, b2 = at('6b', -.15), shot('city')['t']
seq = [(t_disc, t_court - t_disc, (50, 57, 62)), (t_court, t_king - t_court, (46, 53, 58, 62)), (t_king, b1 - t_king, (43, 50, 58, 62)), (b1, t_built - b1, (48, 55, 60, 64)),
       (t_built, b2 - t_built, (50, 57, 62, 65)), (b2, t_city - b2, (46, 53, 58, 65)), (t_city, shot('kandy')['t'] - t_city, (48, 55, 64, 67)), (shot('kandy')['t'], t_now - shot('kandy')['t'] + .4, (50, 57, 62, 66, 69))]
chords(48, seq, -2, 78, swell(t_disc, t_city, 40, 122)); chords(60, seq[3:], -5, 74); chords(52, seq[4:], -7, 70)
tune(t_court + .2, [(74, .7), (77, .7), (81, 1.4)], 73, -10); tune(t_built, [(74, .8), (77, .4), (79, .4), (81, 1.2), (82, .4), (81, .4), (79, .8), (77, .7)], 73, -6)
for t, g in ((t_king, -7), (b1, -5), (t_built, -4), (b2, -5), (t_city, -1), (shot('kandy')['t'], -4)): D.add(BOOM, t, g)
s4 = .46; t = t_built
while t < shot('kandy')['t']:
    D.add(LO, t, -11); D.add(HI, t + s4 * .5, -17, .3); D.add(HI, t + s4 * .75, -15, .3); t += s4
# Today: piano, plucked strings and light pulse; it thins out when nobody comes, and opens when they find the shop
beat = 60 / 104; prog = [(50, 57, 62, 66), (47, 54, 62, 66), (43, 50, 59, 62), (45, 52, 61, 64)]
ns, bs, pl = [], [], []; t = t_now; i = 0
while t < t_logo - .05:
    ch = prog[(i // 4) % 4] if t < t_found else prog[(i // 4 + 2) % 4]; quiet = t_lost - .1 <= t < t_found
    ns += [(t, beat * 1.9, ch[1 + i % 3] + 12, 48 if quiet else 70)] + ([] if quiet else [(t + beat / 2, beat, ch[3 - i % 2] + 12, 54)])
    if i % 4 == 0: ns.append((t, beat * 3.8, ch[0], 66 if not quiet else 44)); bs.append((t, beat * 3.6, ch[0] - 12, 78 if not quiet else 0))
    if t >= t_found: pl += [(t + beat * k / 4, beat / 4, ch[(i + k) % 4] + 12 * (1 + k % 2), 62) for k in range(4)]
    t += beat; i += 1
M.add(wet(play(0, ns), HALL, .35), 0, 1); M.add(wet(play(33, [b for b in bs if b[3]]), HALL, .1), 0, -3); M.add(wet(play(45, pl), HALL, .35), 0, -4)
chords(48, [(t_now, t_lost - t_now, (62, 66, 69)), (t_found, t_logo - t_found, (59, 62, 67, 74))], -9, 66)
def soft(d=.22): n = int(d * SR); t = np.arange(n) / SR; return np.sin(2 * np.pi * np.cumsum(45 + 90 * np.exp(-t * 45)) / SR) * np.exp(-t * 15)
def shaker(): n = int(.06 * SR); return filt(noise(.06), 'highpass', 6500)[:n] * np.exp(-np.arange(n) / SR * 70)
t = t_now + beat * 4; K = soft(); 
while t < t_logo - .05:
    if not t_lost - .1 <= t < t_found: D.add(K, t, -6); D.add(shaker(), t + beat / 2, -19, .3); D.add(shaker(), t + beat / 4, -26, -.3); D.add(shaker(), t + beat * .75, -25, -.3)
    t += beat
# Logo: the chord resolves to D major, bells on the dots
L = END - t_logo; dot = t_logo + .95
chords(48, [(t_logo, L - .3, (50, 57, 62, 66, 69, 74))], -4, 84, [(END - 2.2 + i * .1, 11, 110 - i * 5) for i in range(21)])
M.add(wet(play(0, [(t_logo, 5, p, 84) for p in (38, 50, 57, 62, 66)] + [(dot, 4, 81, 80), (dot + .02, 4, 86, 74)]), HALL, .5), 0, 0)
M.add(wet(play(9, [(t_logo + .1 + i * .11, .8, p, 58) for i, p in enumerate((74, 78, 81, 86, 90))] + [(dot, 2.5, 98, 86)]), HALL, .7), 0, -6)
D.add(BOOM, t_logo, -6)

# ---------------------------------------------------------------- effects
F = Bus()
def jungle(t0, t1, g, night=False):
    n = int((t1 - t0) * SR); d = (t1 - t0); e = env(n, .5, .6)
    wind = np.stack([filt(noise(d)[:n], 'bandpass', [180, 900]) for _ in (0, 1)], 1) * (.5 + .3 * np.sin(np.arange(n) / SR * .9))[:, None]
    F.add(wind * e[:, None] * .12, t0, g)
    tt = np.arange(n) / SR   # insects: high tones chopped into fast pulses
    for f, r, p, a in ((4300, 31, -.6, .012), (5200, 43, .5, .010), (3650, 23, .1, .007)):
        F.add(np.sin(2 * np.pi * f * tt) * (np.sin(2 * np.pi * r * tt) > .1) * (.6 + .4 * np.sin(2 * np.pi * .35 * tt + r)) * e * a * (1.6 if night else 1), t0, g, p)
    t = t0 + .3
    while t < t1 - .7:   # birds: short whistles that glide
        f = rng.uniform(1700, 3600); p = rng.uniform(-.8, .8); lv = g - rng.uniform(22, 32)
        for k in range(rng.integers(2, 5)):
            m = int(rng.uniform(.07, .16) * SR); u = np.linspace(0, 1, m)
            F.add(wet(np.repeat((np.sin(2 * np.pi * np.cumsum(f * (1 + .25 * np.sin(np.pi * u) * rng.choice([-1, 1]))) / SR) * np.sin(np.pi * u) ** 1.3)[:, None], 2, 1), FOREST[:m] if m < len(FOREST) else FOREST, .3)[:, 0], t + k * .17, lv + 12, p)
        t += rng.uniform(.5, 1.5) * (1.8 if night else 1)
def rustle(t, d, g, pan=0.0, rate=26):
    n = int(d * SR); x = np.zeros(n)
    for _ in range(int(d * rate)):
        m = int(rng.uniform(.012, .05) * SR); i = rng.integers(0, max(1, n - m)); x[i:i + m] += rng.standard_normal(m) * np.exp(-np.linspace(0, 5, m)) * rng.uniform(.2, 1)
    F.add(filt(x, 'bandpass', [1100, 7500]) * env(n, .04, .15) * .5, t, g, pan)
def step(t, g, pan=0.0):
    F.add(drum(110, 60, .12, 0, 45) * .6, t, g - 4, pan); rustle(t, .14, g + 1, pan, 70)
def run(t0, t1, rate, g, pan0=-.5, pan1=.5):
    t = t0; k = 0
    while t < t1 - .05: step(t + (0 if k % 2 else .035), g + rng.uniform(-2, 1), pan0 + (pan1 - pan0) * (t - t0) / (t1 - t0)); t += 1 / rate; k += 1
def whoosh(t, d, g, up=True, pan=0.0):
    n = int(d * SR); u = np.linspace(0, 1, n); x = noise(d)[:n]; y = np.zeros(n)
    for lo, hi, c in ((250, 700, .15), (700, 1800, .45), (1800, 5000, .8)): y += filt(x, 'bandpass', [lo, hi]) * np.exp(-((u - (c if up else 1 - c)) / .28) ** 2)
    F.add(y * np.sin(np.pi * u) * .5, t, g, pan)
def riser(t0, t1, g):
    d = t1 - t0; n = int(d * SR); u = np.linspace(0, 1, n)
    F.add((filt(noise(d)[:n], 'bandpass', [500, 5000]) * .5 + .3 * np.sin(2 * np.pi * np.cumsum(110 * 2 ** (u * 2)) / SR)) * u ** 2.6 * .5, t0, g)
def impact(t, g):
    n = int(2.4 * SR); tt = np.arange(n) / SR
    x = np.sin(2 * np.pi * np.cumsum(34 + 80 * np.exp(-tt * 14)) / SR) * np.exp(-tt * 2.1) + filt(noise(2.4)[:n], 'lowpass', 1400) * np.exp(-tt * 9) * .8
    F.add(np.tanh(x * 1.5) * .8, t, g)
def heart(t, g):
    for o, k in ((0, 0), (.2, -4)): F.add(drum(70, 42, .35, 0, 14), t + o, g + k)
def chop(t, g):
    F.add(filt(noise(.09), 'bandpass', [700, 4200]) * np.exp(-np.linspace(0, 9, int(.09 * SR))), t, g)
    for f, a in ((410, .8), (905, .4), (1480, .25)): m = int(.22 * SR); F.add(np.sin(2 * np.pi * f * np.arange(m) / SR) * np.exp(-np.arange(m) / SR * 34) * a * .5, t, g, .1)
def crackle(t0, t1, g):
    t = t0
    while t < t1: m = int(.006 * SR); F.add(rng.standard_normal(m) * np.exp(-np.linspace(0, 5, m)), t, g - rng.uniform(0, 14), rng.uniform(-.5, .5)); t += rng.exponential(.06)
def birdsup(t, g):
    for k in range(9): rustle(t + k * .07 + rng.uniform(0, .02), .05, g - k, .6 - k * .12, 160)
def tick(t, g, f=2400): m = int(.03 * SR); F.add(np.sin(2 * np.pi * f * np.arange(m) / SR) * np.exp(-np.arange(m) / SR * 210) + .3 * rng.standard_normal(m) * np.exp(-np.arange(m) / SR * 500), t, g)
def ding(t, g, notes=(1318.5, 1975.5)):
    for i, f in enumerate(notes): m = int(1.0 * SR); tt = np.arange(m) / SR; F.add((np.sin(2 * np.pi * f * tt) + .25 * np.sin(2 * np.pi * f * 2.76 * tt) * np.exp(-tt * 9)) * np.exp(-tt * 5.5) * .5, t + i * .09, g)

S = lambda n, k=0: shot(n, k)['t']; E = lambda n, k=0: shot(n, k)['end']
jungle(0.12, t_world + .2, -4, True); jungle(t_world, t_chase + .2, -3); jungle(t_chase, t_sil - .02, -9); jungle(t_hit, t_court + .1, -6); jungle(t_king, t_built + .3, -6); jungle(t_built, t_now, -11)
rustle(.12, .5, 4, -.4, 60); whoosh(.05, .45, -4); impact(S('eye'), -5); heart(S('eye') + .35, 2); heart(S('eye') + 1.15, 3)
run(S('prowl') + .2, E('prowl'), 2.6, -9, -.2, .2); whoosh(S('jackrun') - .15, .5, -3, pan=.2); run(S('jackrun'), E('jackrun'), 9, -4, .3, -.1); riser(S('eye') + .4, S('title'), -9); impact(S('title'), 1)
whoosh(t_world - .3, .7, -8); run(S('enter'), E('enter'), 1.9, -8, 0, .1)
for k in range(4): rustle(S('hands') + .1 + k * .45, .22, -9, .1, 60)
chop(S('bamboo') + .28, 1); chop(S('bamboo') + 1.0, 3); rustle(S('bamboo') + 1.05, .6, -5, 0, 40)
rustle(S('hears') + .25, .8, 3, .7, 45); heart(S('hears') + 1.2, 0); heart(S('hears') + 1.9, 2)
whoosh(t_chase - .2, .5, 0); run(t_chase, E('chase'), 10, -2, .6, -.6); rustle(t_chase, 1.7, -3, 0, 50); whoosh(S('jackrun', 1) - .15, .4, -2, pan=-.3); run(S('jackrun', 1), E('jackrun', 1), 9, 0, 0, 0)
run(S('torock'), E('torock') - .5, 8, -4, 0, .1); riser(S('torock') + .5, t_sil, -4)
heart(t_sil + .25, -1); heart(t_sil + .95, 1)                                       # the silence: only a heartbeat
impact(t_hit, 4); rustle(t_hit, .7, 3, 0, 70); whoosh(S('flee') - .2, .5, -2); run(S('flee'), E('flee'), 9.5, -2, 0, .2); birdsup(t_hit + .1, 0)
impact(t_rev, 1); run(t_rev, E('reverse'), 10, -1, -.6, .6); whoosh(t_rev - .2, .5, 0); whoosh(E('reverse') - .2, .5, -6)
run(S('approach'), E('approach'), 1.7, -8, 0, 0); crackle(t_court, t_king, -16)
whoosh(S('stop', 1) - .15, .4, -5); whoosh(S('victory') - .15, .4, -6, False)
for k in range(5): chop(S('build') + .2 + k * .47, -13 - (k % 2) * 3)
whoosh(S('kandy') - .4, .9, -4); birdsup(S('overlook') + .3, -12)
def street(t0, t1, g): n = int((t1 - t0) * SR); F.add(np.stack([filt(noise(t1 - t0)[:n], 'bandpass', [120, 1100]) for _ in (0, 1)], 1) * env(n, .3, .4)[:, None] * .16, t0, g)
street(t_now, t_logo + .3, -10); street(S('passby'), E('passby') + .2, 0); run(S('passby'), E('passby'), 3.7, -7, -.7, .7); run(S('passby') + .1, E('passby'), 3.1, -9, .7, -.7)
import search   # typing times and the moment the pin lands live with the picture of the search
for k in range(len(search.QUERY)): tick(t_found + search.TYPE0 + k * search.TYPE_DT, -14 + (k * 7 % 3), 2200 + 250 * (k * 5 % 3))
tick(t_found + search.GO, -7, 1500); ding(t_found + search.PIN, -9); whoosh(t_found + search.GO, .4, -10)
run(S('arrive'), E('arrive'), 2.2, -10, 0, 0); ding(S('visit') - .1, -13, (2093, 2637)); whoosh(t_logo - .3, .6, -5); ding(dot, -13, (1760, 2349))

# ---------------------------------------------------------------- mix
music = M.x + D.x; music[int(t_sil * SR):int((t_hit - .002) * SR)] *= np.concatenate([np.linspace(1, 0, int(.12 * SR)) ** 2, np.zeros(int((t_hit - .002) * SR) - int(t_sil * SR) - int(.12 * SR))])[:, None]
music[int(t_hit * SR) - 100:int(t_hit * SR)] = 0
voice = np.zeros(N); hot = np.zeros(N)
for l in LINES.values():
    x, _ = sf.read(os.path.join(build, 'vo', l['id'] + '.wav')); i = int(l['at'] * SR); voice[i:i + len(x)] += x[:N - i]; hot[max(0, i - int(.12 * SR)):i + len(x) + int(.1 * SR)] = 1
voice = filt(voice, 'highpass', 85); voice += .22 * filt(voice, 'bandpass', [2300, 5200]) + .12 * filt(voice, 'lowpass', 210)
v2 = wet(np.stack([voice, voice], 1), room(.35, 250, 5000), .10)
k = int(.18 * SR); duck = fftconvolve(hot, np.hanning(k) / np.hanning(k).sum(), 'same')[:, None]
norm = lambda x, l: x * db(l - pyloudnorm.Meter(SR).integrated_loudness(x))
music, fx, v2 = norm(music, -21), norm(F.x, -25), norm(v2, -16)
music *= 1 - duck * (1 - db(-7)); fx *= 1 - duck * (1 - db(-5))
# Wherever the bed still crowds a line (the chase does), lower it until the voice is 9 dB clear
for l in LINES.values():
    a, b = int(l['at'] * SR), int((l['at'] + l['len']) * SR); r = lambda x: 20 * np.log10(np.sqrt((x[a:b] ** 2).mean()) + 1e-9)
    over = 9 - (r(v2) - r(music + fx))
    if over > 0:
        w = np.zeros(N); w[a:b] = 1; g = (1 - fftconvolve(w, np.hanning(k) / np.hanning(k).sum(), 'same') * (1 - db(-over)))[:, None]; music *= g; fx *= g
fade = np.ones(N); e = int(END * SR); f = int(.9 * SR); fade[e - f:e] = np.linspace(1, 0, f) ** 1.5; fade[e:] = 0
for n, x in (('music', music), ('fx', fx), ('voice', v2)): sf.write(os.path.join(build, f'stem-{n}.wav'), (x * fade[:, None])[:e], SR)
with_voice = os.environ.get('VOICE') != '0'; mix = (music + fx + (v2 if with_voice else 0)) * fade[:, None]
import pedalboard as pb
from scipy.ndimage import minimum_filter1d, uniform_filter1d
def limit(x, ceil=db(-1.5), look=.006):
    """Look-ahead peak limiter: the gain dips before a peak and recovers smoothly."""
    g = np.minimum(1, ceil / np.maximum(np.abs(x).max(1), 1e-9)); w = int(look * SR)
    g = uniform_filter1d(minimum_filter1d(g, 2 * w + 1), w); r = minimum_filter1d(g, int(.05 * SR)); return x * np.minimum(g, uniform_filter1d(r, int(.05 * SR)))[:, None]
mix = pb.Pedalboard([pb.HighpassFilter(28), pb.Compressor(-20, 2.2, 10, 200)])(mix.T.astype(np.float32), SR).T.astype(float)
for _ in range(4): mix = limit(mix * db(-14 - pyloudnorm.Meter(SR).integrated_loudness(mix)))
out = os.path.join(build, 'mix.wav' if with_voice else 'bed.wav'); sf.write(out, np.clip(mix, -.84, .84)[:e], SR)
print(out, 'LUFS', round(pyloudnorm.Meter(SR).integrated_loudness(mix[:e]), 1), 'peak', round(20 * np.log10(np.abs(mix[:e]).max()), 1))
if os.environ.get('REPORT'):
    for l in LINES.values():
        a, b = int(l['at'] * SR), int((l['at'] + l['len']) * SR); r = lambda x: 20 * np.log10(np.sqrt((x[a:b] ** 2).mean()) + 1e-9)
        print(l['id'], 'voice over music+fx: %.1f dB' % (r(v2) - r(music + fx)))
