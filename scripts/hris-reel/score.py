# The reel's sound: an original score with its drop on the logo, sound effects on the picture's cues, and the
# narration on top with the music ducked under it. Reads timing.json, .build/film.json (render.mjs writes it)
# and .build/vo/*.wav; writes .build/mix.wav (and .build/music.wav, the bed on its own).
import json, os, subprocess, tempfile
import numpy as np, soundfile as sf, mido, pyloudnorm
from scipy import signal
from pedalboard import Pedalboard, Reverb, Compressor, HighpassFilter, PeakFilter, Limiter, Chorus, Delay
here = os.path.dirname(os.path.abspath(__file__)); LANG = os.environ.get('REEL_LANG', ''); B = os.path.join(here, '.build', LANG)
SF2 = os.environ.get('SF2', '/usr/share/sounds/sf2/FluidR3_GM.sf2')
film = json.load(open(os.path.join(B, 'film.json'))); lines = json.load(open(os.path.join(here, f'timing.{LANG}.json' if LANG else 'timing.json')))['lines']
SR = 48000; END = film['duration']; N = int(END * SR); M = film['marks']; BOOM = film['boom']; FIN = film['fin']; C = film['cues']
BEAT = 60 / 112; BAR = 4 * BEAT; T0 = BOOM - int(BOOM / BAR + 1) * BAR          # a bar line falls exactly on the drop
rng = np.random.default_rng(11); tt = lambda n: np.arange(n) / SR; hz = lambda m: 440 * 2 ** ((m - 69) / 12)
bars = [T0 + i * BAR for i in range(int((END - T0) / BAR) + 1)]
snap = lambda t: min(bars, key=lambda b: abs(b - t)); last = snap(C['k4'] - .2)
SEC = [(-9, 'night'), (BOOM, 'drop'), (snap(M['map']), 'groove'), (snap(M['shift']), 'drive'), (snap(M['self']), 'soft'), (snap(M['cta']), 'drop'), (last, 'end')]
MIX = {'night': dict(pad=.8, piano=.6, pulse=.45, tick=.5), 'drop': dict(kick=1, clap=.7, hat=.6, bass=1, pluck=.9, chords=.9, pad=.5, piano=.4),
       'groove': dict(kick=.85, clap=.45, hat=.55, bass=.8, pluck=.8, pad=.6), 'drive': dict(kick=.95, clap=.65, hat=.7, bass=.95, pluck=.85, chords=.5, pad=.5),
       'soft': dict(kick=.5, hat=.4, bass=.55, pluck=.7, pad=.9, piano=.7), 'end': dict(pad=1, piano=1, chords=.8)}
sec = lambda t: [n for s, n in SEC if t >= s - .01][-1]; g = lambda k, t: MIX[sec(t)].get(k, 0)
CH = [(45, [57, 60, 64], [69, 72, 76]), (41, [57, 60, 65], [69, 72, 77]), (48, [55, 60, 64], [67, 72, 76]), (43, [55, 59, 62], [67, 71, 74])]
def chord(i): return (48, [55, 60, 64], [67, 72, 76]) if bars[i] >= last - .01 else CH[(i - round((BOOM - T0) / BAR)) % 4]
def add(d, x, t, a=1., pan=0.):
    i = int(t * SR)
    if i < 0: x, i = x[-i:], 0
    x = x[:max(0, N - i)]
    if not len(x): return
    if x.ndim == 1: x = np.stack([x * np.cos((pan + 1) * np.pi / 4), x * np.sin((pan + 1) * np.pi / 4)], 1) * 1.41
    d[i:i + len(x)] += x * a
st = lambda: np.zeros((N, 2)); F = lambda x, lo, hi, k: signal.sosfilt(signal.butter(2, [lo, hi] if k == 'band' else (lo or hi), k, fs=SR, output='sos'), x, axis=0)
hp = lambda x, f: F(x, f, 0, 'high'); lp = lambda x, f: F(x, 0, f, 'low'); bp = lambda x, a, b: F(x, a, b, 'band'); fx = lambda x, *b: Pedalboard(list(b))(x.T.astype(np.float32), SR).T.astype(float)
def saw(f, n): return signal.sawtooth(2 * np.pi * (f * tt(n) + rng.uniform()))
noise = lambda s: rng.uniform(-1, 1, int(s * SR))
def dec(n, d): return np.exp(-tt(n) / d)
n = int(.45 * SR); kick = np.tanh(1.7 * np.sin(2 * np.pi * np.cumsum(46 + 130 * dec(n, .035)) / SR) * dec(n, .19))
x = noise(.35); clap = bp(x, 1000, 3800) * (dec(len(x), .1) * .6 + sum(np.where(tt(len(x)) > d, np.exp(-(tt(len(x)) - d) / .006), 0) for d in (0, .011, .021)))
x = noise(.1); hat = hp(x, 8000) * dec(len(x), .022); x = noise(.05); tick = bp(x, 2500, 5000) * dec(len(x), .008)
drums, bass, pl, chd, sfx = st(), st(), st(), st(), st(); pump = np.ones(N)
ev = {'piano': [], 'pad': []}
def pluck(m, d=.4):
    n = int(d * SR); return sum(np.sin(2 * np.pi * hz(m) * k * tt(n)) / k * np.exp(-tt(n) * (6 + k * k * 1.4)) for k in range(1, 9)) * np.minimum(1, tt(n) / .002)
for i, b in enumerate(bars):
    root, pad, top = chord(i); fill = i + 1 < len(bars) and sec(b) != sec(bars[i + 1])
    dur = END - b if b >= last - .01 else BAR
    if b > last + .01: break
    if g('pad', b): ev['pad'] += [(b, dur, m, g('pad', b) * .7) for m in pad + [root + 12]]
    if g('piano', b): ev['piano'] += [(b + o * BEAT, dur - o * BEAT, m, g('piano', b) * (.6 - .05 * o)) for o, m in enumerate([root + 12] + top)]
    if g('chords', b):
        n = int(min(dur, BAR * 1.5) * SR); e = np.minimum(1, tt(n) / .03) * np.minimum(1, (n / SR - tt(n)) / .12)
        for k, dt in enumerate((-.13, -.05, .05, .13)): add(chd, sum(saw(hz(m + dt), n) for m in pad + [root + 24]) * e, b, g('chords', b) * .08, (k - 1.5) / 1.7)
    if g('pulse', b):
        for q in range(8): add(bass, np.sin(2 * np.pi * hz(root) * tt(int(.2 * SR))) * dec(int(.2 * SR), .07), b + q * BEAT / 2, g('pulse', b) * .7)
    for s in range(16):
        t = b + s * BEAT / 4
        if b >= last - .01: break
        if s % 4 == 0 and g('kick', t) and not (fill and s >= 12):
            add(drums, kick, t, g('kick', t)); j = int(max(0, t) * SR); m = min(int(.3 * SR), N - j); pump[j:j + m] = np.minimum(pump[j:j + m], 1 - .5 * dec(m, .1))
        if s in (4, 12) and g('clap', t): add(drums, clap, t, g('clap', t) * .55, .08)
        if g('hat', t): add(drums, hat, t, g('hat', t) * (.42 if s % 4 == 2 else .15), .3 if s % 2 else -.25)
        if g('tick', t) and s % 4 == 0: add(drums, tick, t, .8 if s % 8 == 0 else .5)
        if g('pluck', t) and s in (0, 3, 6, 8, 10, 11, 14): add(pl, pluck((top + [top[0] + 12])[[0, 1, 2, 3][s % 4]]), t, g('pluck', t) * .3, -.5 if s % 2 else .5)
        if g('bass', t) and s in (0, 3, 6, 10, 12, 14):
            n = int(BEAT * .42 * SR); m = root - 12 + (12 if s in (6, 14) else 0); add(bass, (np.sin(2 * np.pi * hz(m) * tt(n)) + .35 * saw(hz(m), n)) * np.minimum(1, tt(n) / .004) * np.minimum(1, (n / SR - tt(n)) / .03), t, g('bass', t) * .55)
def gm(evs, prog):
    mid = mido.MidiFile(ticks_per_beat=480); tr = mido.MidiTrack(); mid.tracks.append(tr); tr += [mido.MetaMessage('set_tempo', tempo=500000), mido.Message('program_change', program=prog)]
    q = sorted([(max(0, a), 1, m, v) for a, d, m, v in evs] + [(max(0, a + d), 0, m, 0) for a, d, m, v in evs]); now = 0
    for t, on, m, v in q: k = int(t * 960); tr.append(mido.Message('note_on' if on else 'note_off', note=m, velocity=int(min(127, v * 127)), time=k - now)); now = k
    with tempfile.TemporaryDirectory() as d:
        mid.save(d + '/a.mid'); subprocess.run(['fluidsynth', '-ni', '-q', '-g', '.6', '-R', '0', '-C', '0', '-r', str(SR), '-F', d + '/a.wav', SF2, d + '/a.mid'], check=True, capture_output=True); x = sf.read(d + '/a.wav')[0]
    o = st(); o[:min(N, len(x))] = x[:N]; return o
piano, pad = gm(ev['piano'], 0), gm(ev['pad'], 89)
# sound effects
def whoosh(t1, L=.7, a=.5):
    x = noise(L + .35); k = np.clip(tt(len(x)) / L, 0, 1); y = sum(bp(x, f * .7, f * 1.5) * np.exp(-((k * 4 - i) ** 2) / .7) for i, f in enumerate((350, 800, 1700, 3400, 6500)))
    e = k ** 2.4 * np.where(k >= 1, np.exp(-(tt(len(x)) - L) / .09), 1); add(sfx, np.stack([y * e * (1 - .7 * k), y * e * (.3 + .7 * k)], 1), t1 - L, a)
def thump(t, a, d=.35): n = int(1.6 * SR); add(sfx, np.sin(2 * np.pi * np.cumsum(38 + 60 * dec(n, .05)) / SR) * dec(n, d), t, a)
def blip(t, m=84, a=.14): n = int(.25 * SR); add(sfx, (np.sin(2 * np.pi * hz(m) * tt(n)) + .4 * np.sin(4 * np.pi * hz(m) * tt(n))) * dec(n, .05) * np.minimum(1, tt(n) / .002), t, a, rng.uniform(-.4, .4))
def click(t): add(sfx, tick, t, 1.2); add(sfx, tick, t + .07, .7); blip(t + .1, 88, .2); blip(t + .19, 93, .2)
for k in ('chaos', 'map', 'finger', 'shift', 'leave', 'pay', 'stat', 'self', 'secure', 'cta'): whoosh(M[k] + .15); thump(M[k] + .15, .28, .2)
for i, t in enumerate(film['pops']): blip(t, [81, 84, 86, 88][i % 4], .1)
for k in ('ok', 'run', 'demo'): click(C[k])
blip(C['rec'], 88, .22); blip(C['rec'] + .1, 95, .22)
n = int(1.4 * SR); add(sfx, np.sin(2 * np.pi * np.cumsum(300 + 500 * np.abs(np.sin(np.pi * tt(n) / .7))) / SR) * np.sin(np.pi * tt(n) / 1.4) * .05, C['touch'] - .75)
whoosh(BOOM, 1.8, 1.1); thump(BOOM, 1.3, .75); x = noise(3); add(sfx, hp(np.stack([x, np.roll(x, 777)], 1), 2800) * dec(len(x), .7)[:, None], BOOM, .4)
whoosh(C['k4'], 1.1, .8); thump(C['k4'], 1., .6); x = noise(3); add(sfx, hp(np.stack([x, np.roll(x, 777)], 1), 3500) * dec(len(x), .8)[:, None], C['k4'], .22)
for i, m in enumerate((72, 76, 79, 84, 88)): blip(C['k4'] + .1 + i * .07, m, .16)
def lvl(x, db): m = np.abs(x).max(1) > 1e-4; return x * 10 ** ((db - 10 * np.log10(np.mean(x[m] ** 2) + 1e-12)) / 20)
R = lambda s, w: Reverb(room_size=s, wet_level=w, dry_level=.8, width=1.)
P = pump[:, None]
music = lvl(drums, -17) + lvl(lp(bass, 500) * P, -18) + lvl(fx(pl, HighpassFilter(250), Delay(BEAT * .75, .3, .25), R(.6, .25)) * P ** .5, -23) + lvl(fx(chd, HighpassFilter(180), Chorus(), R(.75, .3)) * P, -23) \
    + lvl(fx(piano, HighpassFilter(100), R(.75, .25)), -21) + lvl(fx(pad, HighpassFilter(130), R(.9, .35)) * P ** .6, -24)
music *= (1 - .75 * np.clip((np.arange(N) / SR - (BOOM - .5)) / .1, 0, 1) * (np.arange(N) / SR < BOOM))[:, None]     # a breath before the drop
fx_ = fx(sfx, R(.5, .15)) * .2
# narration, levelled, ducking the music
vo = np.zeros(N); have = 0
for l in lines:
    f = os.path.join(B, 'vo', l['id'] + '.wav')
    if not os.path.exists(f): continue
    x, sr = sf.read(f); x = x if x.ndim == 1 else x.mean(1); x = signal.resample_poly(x, SR, sr) if sr != SR else x
    i = int(l['t'] * SR); x = x[:N - i]; vo[i:i + len(x)] += x; have += 1
print('narration lines:', have, 'of', len(lines))
if have:
    v = fx(np.stack([vo, vo], 1), HighpassFilter(80), PeakFilter(250, -1.5, .9), PeakFilter(3300, 2, .8), Compressor(-22, 2.6, 4, 100), Reverb(room_size=.18, wet_level=.03, dry_level=1., width=.4))
    e = np.sqrt(signal.oaconvolve(vo ** 2, np.ones(2400) / 2400, 'same').clip(0))[::240]; e = np.clip(e / (np.percentile(e[e > 1e-3], 60) + 1e-9), 0, 1); s = 0.; o = []
    for q in e: s += (q - s) * (.4 if q > s else .035); o.append(s)
    duck = 10 ** (-8 * np.interp(np.arange(N), np.arange(len(o)) * 240, o) / 20); spk = np.abs(vo) > 2e-3
    bed = music * duck[:, None]; bed *= 10 ** ((10 * np.log10(np.mean(v[spk] ** 2) / np.mean(bed[spk] ** 2)) - 14) / 20)
    db = lambda x: 10 * np.log10(np.mean(x[spk] ** 2)); print('voice over music while speaking:', round(db(v) - db(bed), 1), 'dB; over effects:', round(db(v) - db(fx_ * np.sqrt(np.mean(v[spk] ** 2)) / .12), 1), 'dB')
    mix = bed + fx_ * np.sqrt(np.mean(v[spk] ** 2)) / .12 * (.55 + .45 * duck[:, None]) + v
else: mix = music + fx_
t = np.arange(N) / SR; mix *= np.clip((END - t) / 1.4, 0, 1)[:, None]
meter = pyloudnorm.Meter(SR); mix *= 10 ** ((-14 - meter.integrated_loudness(mix)) / 20)
mix = fx(mix, Limiter(-1.5, 120)); mix *= min(10 ** ((-14 - meter.integrated_loudness(mix)) / 20), 10 ** (-1.2 / 20) / np.abs(mix).max())
sf.write(os.path.join(B, 'mix.wav'), mix, SR, subtype='PCM_24'); sf.write(os.path.join(B, 'music.wav'), music / np.abs(music).max() * .8, SR)
print('mix', round(meter.integrated_loudness(mix), 1), 'LUFS, peak', round(20 * np.log10(np.abs(mix).max()), 1), 'dB,', round(N / SR, 1), 's')
