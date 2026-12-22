# Lays the film out in time from the narration: where the camera is (story progress p) at each
# moment, when each line is spoken, and the musical grid the soundtrack is written on.
# Writes .build/film.json (for compose.py, the soundtrack) and src/scripts/thread/film.json (the site's copy).
#
#   python3 timeline.py
import json, math, os, re, sys
here = os.path.dirname(os.path.abspath(__file__))
build = os.path.join(here, '.build')
repo = os.path.abspath(os.path.join(here, '..', '..'))
world = open(os.path.join(repo, 'src', 'scripts', 'thread', 'world.ts')).read()  # the chapters' places in the story
beats = {m[0]: (float(m[1]), float(m[2])) for m in re.findall(r"id: '(\w+)', short: '[^']*', start: ([\d.]+), end: ([\d.]+)", world)}
vo = json.load(open(os.path.join(build, 'vo', 'timing.json')))

BPM = 120
BEAT = 60 / BPM
BAR = 4 * BEAT
up = lambda t, q: math.ceil(t / q - 1e-9) * q

keys = [(0.0, 0.0)]
lines = []
chapters = []
LEAD = 0.25  # each chapter's narration starts just before the camera settles, as its words come in

def say(ch, t0, which=None, at=None):
    for i, ln in enumerate(vo[ch]['lines']):
        if which is not None and i != which: continue
        lines.append({'t': round((at if at is not None else t0 + ln['at']), 3), 'len': ln['len'], 'text': ln['text'], 'ch': ch, 'src': ln['at']})

# the opening: one scroll, the name, and the dots reel into the red dot
say('intro', 0.35)
order = ['idea', 'design', 'build', 'grow', 'run', 'decide', 'proof', 'print']
t = 2 * BAR  # first arrival
for n, ch in enumerate(order):
    s, e = beats[ch]
    span = e - s
    p_in, p_out = s + 0.2 * span, s + 0.62 * span
    # the idea's beat is short, so at the usual share its camera crawls (slow motion) through the opening
    # narration; run it on to the end of the beat instead, at about Design's pace (thread-hero.ts keeps its words up)
    if ch == 'idea': p_out = s + 0.92 * span
    keys.append((t, p_in))
    chapters.append({'id': ch, 't': round(t, 3)})
    say(ch, t - LEAD)
    hold = up(vo[ch]['len'] - LEAD + 0.5, BEAT)
    if ch == 'proof': hold = max(hold, 8 * BEAT)  # time for the figures to count up
    keys.append((t + hold, p_out))
    nxt = order[n + 1] if n + 1 < len(order) else 'finale'
    s2, e2 = beats[nxt]
    p_next = s2 + 0.2 * (e2 - s2)
    travel = 4 * BEAT if p_next - p_out <= 0.06 else 6 * BEAT
    t = t + hold + travel

# the finale: the thread folds into the mark, the red dot drops and lands on a downbeat as
# "One team" is said, then the camera settles on the logo
A = t
chapters.append({'id': 'finale', 't': round(A, 3)})
keys.append((A, 0.9))
say('finale', 0, which=0, at=A + 0.2)
impact = up(A + 3.9, BAR)
DROP = 0.42  # scene.ts: seconds the red dot takes to fall once the mark has formed
keys.append((impact - DROP, 0.9705))
say('finale', 0, which=1, at=impact + 0.55)
keys.append((impact + 6.0, 1.0))
say('finale', 0, which=2, at=impact + 2.75)
say('finale', 0, which=3, at=impact + 7.5)
end = impact + 10.5
music_end = impact + 4 * BAR + 4.5

film = {
    'bpm': BPM, 'end': round(end, 3), 'impact': round(impact, 3), 'musicEnd': round(music_end, 3),
    'keys': [[round(a, 3), round(b, 4)] for a, b in keys],
    'chapters': chapters,
    'lines': sorted(lines, key=lambda l: l['t']),
}
json.dump(film, open(os.path.join(build, 'film.json'), 'w'), indent=1)
site = {k: film[k] for k in ('bpm', 'end', 'impact', 'musicEnd', 'keys', 'chapters')}
site['lines'] = [{'t': l['t'], 'len': l['len'], 'text': l['text']} for l in film['lines']]
json.dump(site, open(os.path.join(repo, 'src', 'scripts', 'thread', 'film.json'), 'w'), separators=(',', ':'))
print('end', round(end, 1), 's · impact', impact, '· music', round(music_end, 1))
for c in chapters: print(f"  {c['id']:7s} {c['t']:6.1f}")
