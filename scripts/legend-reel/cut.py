"""The edit. Every time is written as (narration line, offset in seconds) and resolved against the
recorded lines, so a new narrator re-times the whole film: picture, words on screen, music and effects.

An offset counts from the start of the line; add '>' to the line id to count from its end.
"""
import json, os
here = os.path.dirname(os.path.abspath(__file__))
build = os.environ.get('BUILD', os.path.join(here, '.build'))
T = json.load(open(os.path.join(build, 'vo', 'timing.json')))
LINES = {l['id']: l for l in T['lines']}
FPS, W, H = 24, 1080, 1920

def at(ref, off=0.0):
    if ref == '0': return off
    l = LINES[ref.rstrip('>')]
    return l['at'] + (l['len'] if ref.endswith('>') else 0) + off

# (start, clip, options). A shot lasts until the next one starts.
#   from: seconds into the clip; speed: playback speed; zoom: extra slow zoom (from, to); look: grade; flip: mirror; back: play it backwards;
#   photo: a real photograph instead of a clip, crossed from pan[0] to pan[1] (pixels of the photo); credit: small print
#   sub: move the subtitle by so many pixels, where it would cover what matters
SHOTS = [
 (('0', 0.0),    'black', {}),
 (('0', 0.45),   'eye', dict(speed=.36, zoom=(1.0, 1.09))),
 (('1a>', 0.05), 'prowl', dict(look='night')),
 (('1b', 1.75),  'jackrun', dict(look='night', speed=1.0)),
 (('1b', 3.0),   'title', dict(speed=.8, zoom=(1.0, 1.08))),
 (('2a', -0.1),  'aerial', dict(speed=.65)),
 (('2a', 3.0),   'elephant', dict(speed=.95)),
 (('2b', 0.05),  'enter', dict(speed=.75)),
 (('3a', -0.1),  'hands', {}),
 (('3a', 1.85),  'bamboo', {}),
 (('3b', 0.15),  'hears', dict(speed=.75, zoom=(1.0, 1.06))),
 (('4a', -0.1),  'chase', dict(speed=1.0)),
 (('4a', 1.7),   'jackrun', dict(speed=1.0, **{'from': .5})),
 (('4b', 0.0),   'torock', dict(speed=.8, sub=-500)),
 (('4c', -0.1),  'turn', dict(speed=.7, zoom=(1.0, 1.12))),
 (('4d', -0.1),  'stop', dict(back=True)),
 (('4d', 1.7),   'flee', dict(speed=1.1)),
 (('4e', -0.05), 'reverse', dict(speed=.85)),
 (('5a', -0.45), 'shock', dict(speed=.32, zoom=(1.0, 1.06))),
 (('5b', -0.25), 'approach', dict(speed=.95)),
 (('5b', 1.45),  'touch', {}),
 (('5b', 3.0),   'court', dict(speed=.6)),
 (('5c', 0.35),  'idea', dict(speed=.75, zoom=(1.0, 1.08))),
 (('6a', -0.1),  'kingrock', dict(speed=1.0)),
 (('6a', 1.9),   'stop', dict(look='memory', **{'from': .35})),
 (('6a', 2.85),  'turn', dict(look='memory', **{'from': .6})),
 (('6b', -0.15), 'victory', dict(speed=.75, zoom=(1.0, 1.08))),
 (('6c', -0.1),  'build', dict(speed=.8)),
 (('6c', 2.45),  'city', dict(speed=.75)),
 (('6d', -0.15), 'overlook', dict(speed=.9, zoom=(1.0, 1.05))),
 (('6d', 2.1),   'kandy', dict(photo='kandy.jpg', pan=(300, 500), credit='Photo: Koshy Koshy · CC BY 2.0')),
 (('7a', -0.1),  'shop', dict(speed=.65, look='now', sub=85)),
 (('7b', -0.05), 'craft', dict(speed=1.0, look='now', sub=85)),
 (('7b', 1.75),  'open', dict(speed=.9, look='now', sub=85)),
 (('7c', -0.15), 'passby', dict(speed=1.0, look='now', sub=85)),
 (('7c', 1.75),  'wait', dict(speed=1.0, look='grey', sub=85, zoom=(1.0, 1.06))),
 (('8a', -0.25), 'search', {}),
 (('8b', -0.05), 'arrive', dict(speed=1.0, look='now', sub=85)),
 (('8b', 1.35),  'visit', dict(speed=1.0, look='now', sub=85)),
 (('8c', -0.3),  'logo', {}),
]
END = at('8d>', 3.4)
SHOTS = [dict(t=round(at(*s) * FPS) / FPS, clip=c, **o) for s, c, o in SHOTS]
for a, b in zip(SHOTS, SHOTS[1:] + [dict(t=round(END * FPS) / FPS)]):
    a['end'] = b['t']; assert a['end'] > a['t'], a

# Big words on screen: (start, end, text, style[, pixels to move down])
WORDS = [
 (('1b', 3.2),  ('2a', -0.1), 'THE LEGEND|OF KANDY', 'title'),
 (('2a', 0.5),  ('2a', 2.9),  'Centuries ago…', 'serif'),
 (('3b', 0.3),  ('4a', -0.15), 'An unexpected|discovery…', 'serif', 560),
 (('4c>', 0.15), ('4d', -0.12), 'WAIT…', 'hit'),
 (('4d', -0.08), ('4d', 1.65), 'WHAT JUST|HAPPENED?', 'hit', 490),
 (('4e', 0.0),  ('5a', -0.5), 'THE HARE CHASED|THE JACKAL!', 'hit'),
 (('5c', 0.5),  ('6a', -0.15), 'One observation|changed everything…', 'serif', 640),
 (('6d', 0.0),  ('6d', 2.05), 'SENKADAGALA|NUWARA', 'title', -170),
 (('7b', 0.05), ('7b>', 0.15), 'Being good|is not enough.', 'now'),
 (('7c', 0.1),  ('7c>', 0.15), 'People need|to find you.', 'now'),
]
WORDS = [dict(t=at(*a), end=at(*b), text=x.split('|'), style=s, dy=(d or [0])[0]) for a, b, x, s, *d in WORDS]

if __name__ == '__main__':
    for s in SHOTS: print(f"{s['t']:6.2f} {s['end'] - s['t']:5.2f}s x{s.get('speed', 1)} needs {round((s.get('from', 0) + (s['end'] - s['t']) * s.get('speed', 1)) * 24):3d} frames  {s['clip']}")
    print('END', END)
