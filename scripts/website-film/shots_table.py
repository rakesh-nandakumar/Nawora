"""The timetable: which shot runs when, and how each is graded (fog, exposure, lightning, rain, dips to black)."""
import numpy as np
FPS = 24
LENGTH = 46.0

# name: (start, end, day). Ends are exclusive; nightfall and daybreak overlap for the light-switch wipe.
SHOTS = dict(
    enter=(0.0, 5.35, 0), tower=(5.35, 6.95, 0), load=(6.95, 11.2, 0), menu=(11.2, 14.35, 0), bridge=(14.35, 17.45, 0),
    popup=(17.45, 21.4, 0), sale=(21.4, 27.0, 0), still=(27.0, 30.95, 0), nightfall=(30.95, 32.4, 0), daybreak=(31.95, 32.95, 1),
    fast=(32.95, 34.05, 1), clear=(34.05, 35.2, 1), trusted=(35.2, 36.4, 1), nopop=(36.4, 37.95, 1), everyone=(37.95, 41.9, 1), end=(41.9, 46.0, 2))

BOLTS = [(.0, .55), (.16, .6), (5.35, 1.), (5.52, .7), (9.40, .55), (13.05, .5), (16.1, .7), (19.62, .8), (27.1, .5), (29.0, .8), (29.15, .5)]
def flash(t): return float(sum(a * np.exp(-(t - b) * 9) for b, a in BOLTS if 0 <= t - b < .8))
def dip(t, a, b, r=.12):
    """1 between a and b, easing over r seconds on either side."""
    return float(np.clip(min((t - a) / r + 1, (b - t) / r + 1), 0, 1))
def look(n, t):
    f = flash(t); day = n in ('daybreak', 'fast', 'clear', 'trusted', 'nopop', 'everyone')
    if n == 'end': return dict(day=False, fog=0., bg=False, rain_amt=0., glow=.35)
    if day: return dict(day=True, fog=.3, exposure=1.0, rain_amt=0.)
    k = dict(day=False, fog=.55, exposure=1.1 * (1 + .9 * f), flash=f, black=max(dip(t, 9.2, 9.32), dip(t, 26.98, 27.0, .08), dip(t, 30.93, 30.97, .3)))
    if n in ('tower', 'still'): k.update(exposure=1.35 * (1 + 1.1 * f), fog=.7)
    return k
