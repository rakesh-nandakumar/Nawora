# Speaks the film's lines (script.json) with the Kokoro voice model (open weights, Apache-2.0).
# Writes .build/vo/<id>.wav (24 kHz) and .build/vo/len.json.
#   python3 voice.py <folder with k.onnx and <voice>.bin files>
import json, os, sys
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
here = os.path.dirname(os.path.abspath(__file__)); out = os.path.join(here, '.build', 'vo'); os.makedirs(out, exist_ok=True)
model = sys.argv[1]; spec = json.load(open(os.path.join(here, 'script.json')))
def split(a, sr, gap=.05, level=.008):
    """Cuts speech at its pauses."""
    hop = sr // 100; loud = [np.abs(a[i:i + hop]).max() > level for i in range(0, len(a), hop)]; parts, start, quiet = [], None, 0
    for i, on in enumerate(loud):
        if on: start = i if start is None else start; quiet = 0
        elif start is not None:
            quiet += 1
            if quiet >= int(gap * 100): parts.append((start, i - quiet + 1)); start = None
    if start is not None: parts.append((start, len(loud)))
    return [a[max(0, s * hop - 600): t * hop + 1400] for s, t in parts]

names = {spec['voice']} | {l['voice'] for l in spec['lines'] if 'voice' in l}
bank = os.path.join(out, 'voices.npz')
np.savez(bank, **{n: np.fromfile(os.path.join(model, n + '.bin'), np.float32).reshape(-1, 1, 256) for n in names})
k = Kokoro(os.path.join(model, 'k.onnx'), bank); lens = {}
for l in spec['lines']:
    v = l.get('voice', spec['voice'])
    # A single word tends to come out with a stray sound on the end, so such a line can be said inside
    # a longer sentence ("from") and cut out of it ("part", counting the pauses from 0).
    lang = l.get('lang', 'en-gb'); ph = k.tokenizer.phonemize(l.get('from', l['text']), lang)
    for a, b in spec['say'].items(): ph = ph.replace(a, b)
    ph = l.get('phonemes', ph)
    a, sr = k.create(ph, voice=v, speed=l.get('speed', spec['speed']), lang='en-gb', is_phonemes=True)
    a = np.asarray(a, np.float32)
    if 'from' in l: a = split(a, sr)[l['part']]
    nz = np.where(np.abs(a) > .004)[0]; a = a[max(0, nz[0] - 700): nz[-1] + 1400]
    sf.write(os.path.join(out, l['id'] + '.wav'), a, sr); lens[l['id']] = round(len(a) / sr, 3)
    print(f"{l['at']:6.2f} {l['at'] + lens[l['id']]:6.2f}  {l['text']:44} {ph}")
json.dump(lens, open(os.path.join(out, 'len.json'), 'w'), indent=1)
