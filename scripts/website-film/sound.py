"""The film's whole soundtrack: the narrator, an original score and every effect, on the picture's clock.

    python sound.py [soundfont.sf2]          writes .build/sound.wav (48 kHz stereo, -14 LUFS)

Run voice.py first. Instruments come from a General MIDI soundfont through fluidsynth
(apt install fluidsynth fluid-soundfont-gm); the effects are synthesised here.
"""
import json, os, subprocess, sys, tempfile
import numpy as np, soundfile as sf, mido, pyloudnorm
from scipy import signal
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from pedalboard import Pedalboard, Reverb, Compressor, HighpassFilter, PeakFilter
import shots_table as T

HERE = os.path.dirname(os.path.abspath(__file__)); BUILD = os.path.join(HERE, '.build')
SF2 = sys.argv[1] if len(sys.argv) > 1 else '/usr/share/sounds/sf2/FluidR3_GM.sf2'
SR = 48000; LEN = T.LENGTH; N = int(LEN * SR)
spec = json.load(open(os.path.join(HERE, 'script.json')))
rng = np.random.default_rng(11)

def buf(): return np.zeros((N, 2), np.float32)
def put(track, at, x, gain=1., pan=0.):
    """Adds a mono or stereo sound at a time. pan: -1 left, 1 right."""
    x = np.asarray(x, np.float32)
    if x.ndim == 1: a = (pan + 1) * np.pi / 4; x = np.stack([x * np.cos(a), x * np.sin(a)], 1) * 1.414
    i = int(at * SR); j = max(0, -i); i = max(0, i); n = min(len(x) - j, N - i)
    if n > 0: track[i:i + n] += x[j:j + n] * gain

# ------------------------------------------------------------------------------- building blocks
def tt(d): return np.arange(int(d * SR)) / SR
def noise(d): return rng.standard_normal(int(d * SR)).astype(np.float32)
def filt(x, lo=None, hi=None, order=2):
    if lo and hi: s = signal.butter(order, [lo, hi], 'bandpass', fs=SR, output='sos')
    elif lo: s = signal.butter(order, lo, 'highpass', fs=SR, output='sos')
    else: s = signal.butter(order, hi, 'lowpass', fs=SR, output='sos')
    return signal.sosfilt(s, x, axis=0).astype(np.float32)
def env(d, a=.003, decay=8.): t = tt(d); return (np.minimum(1, t / a) * np.exp(-t * decay)).astype(np.float32)
def fade(x, a=.01, r=.05):
    x = x.copy(); na, nr = int(a * SR), int(r * SR)
    if na: x[:na] *= np.linspace(0, 1, na)[(...,) + (None,) * (x.ndim - 1)]
    if nr: x[-nr:] *= np.linspace(1, 0, nr)[(...,) + (None,) * (x.ndim - 1)]
    return x
def sine(f, d, ph=0.):
    t = tt(d); f = np.broadcast_to(f, t.shape); return np.sin(2 * np.pi * np.cumsum(f) / SR + ph).astype(np.float32)
def sweep(f0, f1, d): t = tt(d); return sine(f0 * (f1 / f0) ** (t / d), d)
def verb(x, room=.6, wet=.25, damp=.4):
    pad = np.zeros((int(1.6 * SR), 2), np.float32); y = np.concatenate([x, pad])
    return Pedalboard([Reverb(room_size=room, wet_level=wet, dry_level=1 - wet * .5, damping=damp)])(y.T.astype(np.float32), SR).T

# ------------------------------------------------------------------------------- effects
def clack(f=2400, d=.09):  # a marble on wood
    return (sine(f, d) * .6 + sine(f * 1.51, d) * .3) * env(d, .001, 55) + filt(noise(d), 1500, 6000) * env(d, .001, 120) * .35
def pop(f=700, d=.12): return sweep(f * .6, f * 1.6, d) * env(d, .004, 30)
def plink(f, d=.7): return (sine(f, d) + .35 * sine(f * 2.76, d) * env(d, .001, 9) + .15 * sine(f * 5.4, d) * env(d, .001, 18)) * env(d, .002, 6)
def bell(f, d=1.6): return sum(a * sine(f * m, d) * env(d, .002, k) for m, a, k in ((1, 1, 3.2), (2.0, .5, 4.5), (2.98, .35, 6), (4.1, .2, 9)))
def whoosh(d=.5, lo=250, hi=5000, peak=.6):
    x = noise(d); t = tt(d); c = lo * (hi / lo) ** np.sin(np.pi * np.clip(t / d, 0, 1) * .5) ; y = np.zeros_like(x); z = 0.;
    a = 1 - np.exp(-2 * np.pi * c / SR)
    for i in range(len(x)): z += a[i] * (x[i] - z); y[i] = z
    e = np.where(t < d * peak, (t / (d * peak)) ** 2, np.clip((d - t) / (d * (1 - peak)), 0, 1) ** 1.5); return filt(y, 180) * e.astype(np.float32)
def boom(d=1.4, f=95):
    return sweep(f, 30, d) * env(d, .002, 3.2) + filt(noise(d), None, 600) * env(d, .001, 9) * .9 + filt(noise(d), 2000, 9000) * env(d, .001, 35) * .4
def thunder(d=3.0):
    t = tt(d); x = filt(noise(d), None, 180, 3) * 4 + filt(noise(d), 100, 900) * .5 * np.exp(-t * 4)
    wob = 1 + .7 * filt(noise(d), None, 9) / .02 * .03
    return fade((x * wob * np.exp(-t * 1.5) * np.minimum(1, t / .02)).astype(np.float32), 0, .5)
def shatter(d=1.1):
    y = filt(noise(d), 3000, 12000) * env(d, .001, 9) * .8
    for _ in range(46):
        f = rng.uniform(2200, 9000); k = plink(f, .25) * rng.uniform(.1, .45); i = int(rng.uniform(0, .45) ** 1.6 * SR); n = min(len(k), len(y) - i); y[i:i + n] += k[:n]
    return y
def crack():
    y = filt(noise(.5), 500, 4000) * env(.5, .001, 26) + sweep(300, 90, .5) * env(.5, .001, 14) * .8
    for off in (.03, .07): i = int(off * SR); k = filt(noise(.1), 900, 5000) * env(.1, .001, 60); y[i:i + len(k)] += k * .7
    return y
def fall(d=.9): t = tt(d); return sine(1300 * (.28 ** (t / d)) * (1 + .03 * np.sin(2 * np.pi * 11 * t)), d) * fade(np.ones_like(t, np.float32), .04, .35)
def boing(d=.5): t = tt(d); return sine(170 + 130 * np.exp(-t * 5) * np.sin(2 * np.pi * 13 * t), d) * env(d, .004, 6)
def kaching():
    y = np.zeros(int(1.5 * SR), np.float32)
    for at, f, g in ((0, 2093, .5), (.07, 2637, .8), (.07, 3136, .5)): k = bell(f, 1.3); i = int(at * SR); y[i:i + len(k)] += k * g
    y[:int(.12 * SR)] += filt(noise(.12), 3000, 9000) * env(.12, .001, 30); return y
def rainbed(d):
    out = []
    for _ in range(2):
        x = filt(noise(d), 900, 7500) * .5 + filt(noise(d), 200, 1200) * .25
        lf = filt(noise(d), None, .7, 2); x *= 1 + .35 * lf / (np.abs(lf).max() + 1e-6)
        drops = np.zeros(int(d * SR), np.float32); idx = rng.integers(0, len(drops), int(d * 55)); drops[idx] = rng.uniform(-1, 1, len(idx))
        out.append(x + filt(drops, 1800, 6000) * 5)
    return fade(np.stack(out, 1).astype(np.float32), .25, .6)

# ------------------------------------------------------------------------------- the score
TEMPO = 100
def midi(events, programs, seconds):
    """events: (time, channel, note, velocity, length), in seconds. Renders them with fluidsynth."""
    m = mido.MidiFile(ticks_per_beat=960); tr = mido.MidiTrack(); m.tracks.append(tr); tps = 960 * TEMPO / 60
    tr.append(mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(TEMPO), time=0))
    for ch, (prog, vol, pan, rev) in programs.items():
        if ch != 9: tr.append(mido.Message('program_change', channel=ch, program=prog, time=0))
        for cc, v in ((7, vol), (10, pan), (91, rev)): tr.append(mido.Message('control_change', channel=ch, control=cc, value=v, time=0))
    ev = []
    for t, ch, note, vel, ln in events:
        ev.append((int(t * tps), 1, ch, note, int(vel))); ev.append((int((t + ln) * tps), 0, ch, note, 0))
    ev.append((int(seconds * tps), 0, 0, 0, 0)); ev.sort(key=lambda e: (e[0], e[1])); last = 0
    for tick, on, ch, note, vel in ev:
        tr.append(mido.Message('note_on' if on else 'note_off', channel=ch, note=note, velocity=vel, time=tick - last)); last = tick
    with tempfile.TemporaryDirectory() as d:
        mp, wp = os.path.join(d, 's.mid'), os.path.join(d, 's.wav'); m.save(mp)
        subprocess.run(['fluidsynth', '-ni', '-g', '0.55', '-r', str(SR), '-F', wp, SF2, mp], check=True, stdout=subprocess.DEVNULL)
        a, sr = sf.read(wp, dtype='float32')
    out = buf(); n = min(N, len(a)); out[:n] = a[:n]; return out

# channels: (program, volume, pan, reverb)
PIZZ, BOX, STR, BASSN, BASS, MARI, GTR, GLOCK, DR, PAD, BRASS = 0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 11
PROGRAMS = {PIZZ: (45, 100, 52, 50), BOX: (10, 82, 78, 80), STR: (44, 70, 64, 80), BASSN: (70, 78, 44, 45), BASS: (33, 100, 64, 20),
            MARI: (12, 100, 80, 40), GTR: (24, 92, 46, 35), GLOCK: (9, 70, 82, 60), DR: (0, 105, 64, 30), PAD: (89, 62, 64, 90), BRASS: (61, 84, 60, 55)}

def score():
    E = []
    def n(t, ch, note, vel, ln=.25): E.append((max(0, t + rng.uniform(-.004, .004)), ch, note, int(np.clip(vel + rng.integers(-4, 5), 1, 127)), ln))
    b = 60 / TEMPO  # 0.6 s
    # night: tiptoeing pizzicato in D minor, a music box that sounds a little wrong, strings that lean in
    walk = [38, 45, 41, 45, 36, 43, 40, 43, 34, 41, 38, 41, 33, 40, 37, 40]
    tune = [(0, 74), (1.5, 77), (2, 76), (3, 69), (4, 72), (5.5, 76), (6, 74), (7, 67), (8, 70), (9.5, 74), (10, 72), (11, 65), (12, 69), (13.5, 73), (14, 76), (15, 81)]
    def tiptoe(t0, t1, vel=78, melody=True):
        k = 0; t = t0
        while t < t1 - .05:
            n(t, PIZZ, walk[k % 16], vel if k % 2 == 0 else vel - 16, .3);
            if k % 4 == 2: n(t, PIZZ, walk[k % 16] + 15, vel - 30, .2); n(t, PIZZ, walk[k % 16] + 19, vel - 30, .2)
            k += 1; t += b
        if melody:
            for rep in range(3):
                for beat, note in tune:
                    at = t0 + (rep * 16 + beat) * b
                    if at < t1 - .3: n(at, BOX, note, vel - 22, .5)
    tiptoe(.3, 5.2)
    for at, note in ((3.70, 50), (3.70, 56), (3.70, 62)): n(at, STR, note, 74, 1.5)        # "only one came out"
    n(5.35, STR, 38, 80, 1.5); n(5.35, STR, 45, 70, 1.5); [n(5.45 + .09 * i, BOX, m, 66, .4) for i, m in enumerate((86, 81, 77, 74, 69, 65))]
    tiptoe(6.95, 8.85, 70, False)
    [n(7.0 + b * i, BOX, m, 52, .4) for i, m in enumerate((81, 81, 81))]                      # waiting, waiting
    n(9.25, BASSN, 50, 74, .5); n(9.85, BASSN, 49, 70, .5); n(10.45, BASSN, 48, 72, .8)       # still waiting...
    tiptoe(11.2, 13.0, 84)
    for i in range(14): n(13.0 + i * .095, PIZZ, 50 + i * 2, 60 + i * 2, .12)                   # spun out
    n(13.0, STR, 50, 60, 1.3); n(13.0, STR, 51, 55, 1.3)
    tiptoe(14.4, 17.4, 72, False)
    for at, note in ((14.45, 62), (15.55, 63), (16.05, 64), (16.6, 65)): n(at, STR, note, 62, 1.0); n(at, STR, note - 12, 58, 1.0)
    for i, at in enumerate((17.55, 18.0, 18.45, 18.9, 19.3)):
        n(at, PIZZ, 50 + i, 80 + i * 6, .25); n(at + .22, PIZZ, 45 + i, 66, .2)
    for note in (38, 39, 44, 50): n(19.62, STR, note, 105, 1.3); n(19.62, BRASS, note + 12, 92, .5)
    tiptoe(20.5, 21.3, 66, False)
    # the one who made it
    for at, ch, note in ((21.98, MARI, 65), (22.1, MARI, 69), (22.22, MARI, 72), (22.34, MARI, 77)): n(at, ch, note, 80, .5)
    for bar, chord in enumerate(((53, 57, 60), (50, 53, 57), (46, 50, 53), (48, 52, 55))):
        at = 22.55 + bar * 1.2
        for k, note in enumerate(chord): n(at + k * .07, GTR, note + 12, 58, 1.0)
        n(at, BASS, chord[0] - 12, 58, 1.0)
    for beat, note in ((0, 81), (1, 84), (2, 82), (3, 77), (4, 79), (5, 77), (6, 74)): n(23.1 + beat * .6, BOX, note, 60, .7)
    # the whole tower: hold your breath
    for note in (38, 45, 50, 53): n(27.05, PAD, note, 66, 3.8); n(27.05, STR, note, 42, 3.8)
    for i in range(12): n(27.2 + i * .3, BOX, (74, 69, 77, 69)[i % 4] + (0 if i < 8 else 1), 50 + i * 2, .4)
    n(29.0, BASSN, 38, 66, .9)
    for i in range(16): n(31.05 + i * .055, PIZZ, 48 + i * 2, 48 + i * 4, .1)
    for note in (41, 48): n(31.3, STR, note, 56, .6)

    # ---- the lights: F major, ukulele, marimba, claps
    beat = .575; t0 = 33.02 - 2 * beat
    for note in (41, 53, 57, 60, 65): n(31.97, BRASS, note, 96, .8)
    n(31.97, DR, 49, 110, 1.5); n(31.97, DR, 36, 120, .3); [n(31.97 + .07 * i, GLOCK, m, 82, .6) for i, m in enumerate((77, 81, 84, 89, 93))]
    chords = [(53, 57, 60, 65), (48, 52, 55, 60), (50, 53, 57, 62), (46, 50, 53, 58)]
    mel = [(0, 77), (.75, 81), (1.5, 84), (2, 81), (3, 79), (3.5, 81), (4, 76), (4.75, 79), (5.5, 84), (6, 79), (7, 77), (7.5, 79),
           (8, 74), (8.75, 77), (9.5, 81), (10, 77), (11, 76), (11.5, 77), (12, 70), (12.75, 74), (13.5, 77), (14, 82), (15, 81), (15.5, 79)]
    k = 0; t = t0
    while t < 41.7:
        c = chords[(k // 4) % 4]
        for off, v in ((0, 74), (.5, 58)):
            for j, note in enumerate(c[1:]): n(t + off * beat + j * .012, GTR, note + 12, v, .22)
        n(t, BASS, c[0] - 12 + (7 if k % 4 == 2 else 0), 92, beat * .8)
        n(t, DR, 36, 100, .2)
        if k % 2 == 1: n(t, DR, 39, 92, .2); n(t, DR, 38, 56, .2)
        for h in (0, .5): n(t + h * beat, DR, 42, 62 if h == 0 else 80, .1)
        if t > 37.9: n(t + .5 * beat, DR, 54, 70, .2)
        k += 1; t += beat
    for rep in range(2):
        for bt, note in mel:
            at = t0 + 2 * beat + (rep * 16 + bt) * beat
            if at < 41.6: n(at, MARI, note, 84, .35); (n(at, GLOCK, note + 12, 40, .3) if at > 37.9 else None)
    for at, ch in ((33.08, (65, 69, 72)), (34.15, (67, 72, 76)), (35.32, (69, 74, 77)), (36.93, (70, 74, 77))):
        for note in ch: n(at, BRASS, note, 80, .28)
    n(37.95, DR, 49, 100, 1.2)
    for i, m in enumerate((72, 76, 79, 84, 88, 91)): n(41.25 + i * .09, MARI, m, 70 + i * 6, .3)
    for note in (41, 53, 57, 60, 65): n(41.85, BRASS, note, 70, .35)
    # ---- the end card
    for note in (41, 48, 57, 64, 67): n(42.95, PAD, note, 56, 3.0)
    for note in (53, 57, 60, 64): n(42.98, GTR, note + 12, 60, 2.0)
    n(42.98, BASS, 29, 80, 2.0)
    for i, m in enumerate((65, 69, 72, 76, 77, 81, 84, 88)): n(42.05 + i * .07, MARI, m, 52 + i * 5, .4)
    n(45.62, PIZZ, 41, 84, .3); n(45.62, PIZZ, 53, 72, .3); n(45.62, BOX, 77, 50, .4)
    return midi(E, PROGRAMS, LEN)

# ------------------------------------------------------------------------------- where the effects happen
def effects():
    fx = buf()
    rain = rainbed(32.2); gate = np.interp(tt(32.2), [0, 5.3, 5.6, 27, 28, 31.0, 31.95, 32.05], [.55, .55, .85, .6, 1, .8, .7, 0]).astype(np.float32)
    put(fx, 0, rain * gate[:, None], .060)
    for i, (at, strength) in enumerate(T.BOLTS):
        if i not in (1, 4, 8, 10): put(fx, at + .04, thunder(), .20 * strength, (-.4, .3)[i % 2])
    for i in range(22): put(fx, .12 + .235 * i + rng.uniform(-.03, .03), clack(rng.uniform(1500, 3200)), .11 * (1 - i / 40), rng.uniform(-.6, .6))
    for at in np.arange(7.0, 11.1, .2):
        if not 9.2 < at < 9.5 and (at % 1.7) < 1.35: put(fx, at, clack(3900, .04), .055, .35)
    put(fx, 9.42, boing(), .30)
    for at in (8.05, 8.55, 10.55): put(fx, at, fall(), .10, rng.uniform(-.5, .5)); put(fx, at, pop(420), .2)
    for c in (11.2, 14.35, 17.45, 21.4, 35.2, 36.4, 37.95): put(fx, c - .22, whoosh(.44), .42)
    put(fx, 5.2, whoosh(1.1, 200, 3500, .3), .5); put(fx, 6.62, whoosh(.45, 300, 6000, .75), .55)
    for i in range(46):
        u = i / 46; put(fx, 11.3 + 2.0 * u ** .75 + rng.uniform(-.02, .02), clack(rng.uniform(1700, 2800), .05), .05 + .05 * u, np.sin(u * 40))
    put(fx, 12.9, whoosh(1.0, 200, 2600, .8), .45)
    for i, at in enumerate((13.15, 13.45, 13.7, 14.0)): put(fx, at, fall(.6), .075, (-.6, .6)[i % 2])
    for at in (15.55, 16.05, 16.6): put(fx, at, crack(), .34); put(fx, at + .12, fall(), .09, .25)
    for i, at in enumerate((17.95, 18.45, 18.95, 19.4)):
        for j in range(4): put(fx, at + .06 * j, pop(380 + 70 * i + 35 * j, .09), .09, (j - 1.5) / 3)
    put(fx, 19.2, whoosh(.44, 200, 3000, .95), .7); put(fx, 19.62, boom(), .62); put(fx, 19.62, crack(), .3)
    for i in range(9): put(fx, 19.72 + .07 * i, fall(.55), .035, rng.uniform(-.9, .9))
    put(fx, 20.15, clack(900, .2), .25)
    put(fx, 20.95, whoosh(1.0, 300, 4500, .9), .3); put(fx, 21.95, clack(1100, .15), .3); put(fx, 21.98, kaching(), .20)
    put(fx, 22.55, pop(520, .16), .38); put(fx, 23.02, clack(1900), .12)
    for at in (23.15, 23.45, 23.75, 24.05): put(fx, at, boing(.25), .07, -.35)
    wind = filt(noise(4.0), 200, 900) * (1 + .6 * np.sin(2 * np.pi * .7 * tt(4.0))).astype(np.float32); put(fx, 26.95, fade(wind, .8, .8), .05)
    # the switch
    put(fx, 30.95, whoosh(.5, 200, 3000, .7), .35); put(fx, 31.28, clack(700, .15), .35)
    creak = sine(190 + 60 * filt(noise(.4), None, 25) * 8, .4) * env(.4, .05, 5); put(fx, 31.33, creak, .12)
    riser = filt(noise(.95), 600, 9000) * (tt(.95) / .95) ** 3 + sweep(200, 1600, .95) * (tt(.95) / .95) ** 2 * .35; put(fx, 31.0, fade(riser.astype(np.float32), .05, .01), .24)
    put(fx, 31.95, clack(1300, .12), .8); put(fx, 31.955, boom(1.6, 120), .38); put(fx, 31.99, shatter(), .10)
    for i in range(26): put(fx, 32.0 + rng.uniform(0, .5), pop(rng.uniform(700, 1900), .07), .06, rng.uniform(-.9, .9))
    for i in range(5): put(fx, 32.62 + .09 * i, whoosh(.3, 500, 8000, .6), .24, -.8 + .4 * i)
    for i in range(3): put(fx, 33.62 + .11 * i, whoosh(.25, 700, 9000, .6), .14, -.5 + .5 * i)
    put(fx, 34.12, pop(620, .16), .4); put(fx, 34.16, bell(1760, .9), .08)
    for k in range(5): put(fx, 35.62 + .1 * k, plink(1319 * 2 ** ((0, 2, 4, 7, 9)[k] / 12), .8), .11, -.5 + .25 * k)
    put(fx, 35.85, pop(1100), .2); put(fx, 36.48, whoosh(.45, 200, 3000, .95), .5); put(fx, 36.93, shatter(), .34); put(fx, 36.93, boom(.9, 110), .28)
    for i in range(70):
        at = 38.0 + 3.2 * (i / 70) + rng.uniform(0, .1); put(fx, at, pop(rng.uniform(380, 1000), .09), .065, rng.uniform(-.8, .8))
    for i, at in enumerate((38.0, 38.5, 39.15, 39.8, 40.4, 41.0)): put(fx, at, kaching(), .085 + .008 * i)
    put(fx, 38.0, boom(1.0, 100), .25); put(fx, 39.2, shatter(.8), .08)
    put(fx, 41.72, whoosh(.7, 200, 6000, .7), .55)
    for i in range(34): put(fx, 42.02 + .016 * i + rng.uniform(0, .05), clack(1300 + 45 * i, .06), .085, rng.uniform(-.5, .5))
    put(fx, 42.98, bell(1397, 2.4), .20, .25); put(fx, 42.98, boom(1.4, 90), .22); put(fx, 43.0, pop(640), .24)
    return fx

def interface():
    """A soft tick for each caption and each visitor lost."""
    import captions as C
    ui = buf()
    for t0, t1, y, text, style, size, tilt in C.CAPTIONS:
        if t0 > .1: put(ui, t0, pop(520 if y < 450 else 660, .1), .11)
    for at, val in C.COUNT[1:]: put(ui, at, clack(2900, .04), .07, .1)
    for u in np.linspace(0, 1, 40): put(ui, 38.1 + 3.0 * u ** (1 / 1.15), clack(2000 + 1400 * u, .035), .045)
    return ui

def limit(x, ceiling=-2.2, window=.02):
    """Holds peaks under the ceiling by turning the level down just before them (no make-up gain)."""
    w = int(window * SR); peak = maximum_filter1d(np.abs(x).max(1), 2 * w + 1); g = np.minimum(1, 10 ** (ceiling / 20) / (peak + 1e-9))
    return (x * uniform_filter1d(g, w)[:, None]).astype(np.float32)

# ------------------------------------------------------------------------------- the narrator
def voice():
    v = buf()
    chain = Pedalboard([HighpassFilter(75), PeakFilter(180, 1.5, .8), PeakFilter(3200, 2.5, .9), Compressor(threshold_db=-20, ratio=3, attack_ms=6, release_ms=140)])
    meter = pyloudnorm.Meter(SR)
    for l in spec['lines']:
        a, sr = sf.read(os.path.join(BUILD, 'vo', l['id'] + '.wav'), dtype='float32')
        a = signal.resample_poly(a, SR, sr).astype(np.float32); a = chain(a[None], SR)[0]
        a = a / (np.sqrt(np.mean(a[np.abs(a) > .02] ** 2)) + 1e-9) * .125
        wet = verb(np.stack([a, a], 1), .5 if l['id'] == 'amma' else .25, .22 if l['id'] == 'amma' else .08)
        put(v, l['at'], wet, 1.06 if l['id'] in ('fast', 'clear', 'trusted', 'brand') else 1.)
    return v

def duck(v, depth, attack=.04, release=.35):
    """Gain that dips while the narrator talks."""
    x = np.abs(v).max(1); hop = 240; e = x[:len(x) // hop * hop].reshape(-1, hop).max(1); g = np.zeros_like(e); z = 0.
    for i, s in enumerate(np.minimum(1, e / .06)):
        k = 1 - np.exp(-hop / SR / (attack if s > z else release)); z += k * (s - z); g[i] = z
    g = np.interp(np.arange(N), np.arange(len(g)) * hop + hop / 2 - attack * SR, g)
    return (10 ** (-depth * g / 20)).astype(np.float32)[:, None]

if __name__ == '__main__':
    v = voice(); m = score(); fx = effects() + interface()
    fx = verb(fx, .45, .12)[:N].astype(np.float32)
    m = m / (np.abs(m).max() + 1e-9) * .5
    bed = m * duck(v, 7.5) * .92 + fx * duck(v, 3.5) * .95
    mix = v * 1.12 + bed
    meter = pyloudnorm.Meter(SR); mix *= 10 ** ((-14 - meter.integrated_loudness(mix)) / 20)
    mix = limit(Pedalboard([HighpassFilter(30)])(mix.T.astype(np.float32), SR).T)
    mix = fade(mix[:N].astype(np.float32), .01, .12)
    os.makedirs(BUILD, exist_ok=True); sf.write(os.path.join(BUILD, 'sound.wav'), mix, SR, subtype='PCM_24')
    print('loudness', round(meter.integrated_loudness(mix), 2), 'LUFS  peak', round(20 * np.log10(np.abs(mix).max()), 2), 'dBFS')
    speaking = np.abs(v).max(1) > .03
    print('voice over bed while speaking: %.1f dB' % (10 * np.log10(np.mean(v[speaking] ** 2) * 1.25 / np.mean(bed[speaking] ** 2))))
