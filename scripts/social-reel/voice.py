# Speaks the reel's lines (script.json) and works out when each word is said.
# Writes .build/vo.wav and timeline.json, which the picture (film.js) and the sound (sound.py) both follow.
#   python3 voice.py <folder with kokoro-v1.0.onnx and voices-v1.0.bin> <faster-whisper small.en model>
import json, os, re, sys
import numpy as np, soundfile as sf
from scipy.signal import resample_poly
from kokoro_onnx import Kokoro
from faster_whisper import WhisperModel
here = os.path.dirname(os.path.abspath(__file__)); build = os.path.join(here, '.build'); os.makedirs(build, exist_ok=True)
spec = json.load(open(os.path.join(here, 'script.json'))); SR = 24000
k = Kokoro(os.path.join(sys.argv[1], 'kokoro-v1.0.onnx'), os.path.join(sys.argv[1], 'voices-v1.0.bin'))
t = spec['start']; parts = [np.zeros(int(t * SR), np.float32)]; lines = {}
for id, text, pause in spec['lines']:
	ph = k.tokenizer.phonemize(text, 'en-us')
	for a, b in spec['say'].items(): ph = ph.replace(a, b)
	x = np.asarray(k.create(ph, voice=spec['voice'], speed=spec['speed'], lang='en-us', is_phonemes=True)[0], np.float32)
	on = np.where(np.abs(x) > .004)[0]; x = x[max(0, on[0] - 720):on[-1] + 1440]
	lines[id] = dict(text=text, t=round(t, 3), end=round(t + len(x) / SR, 3)); parts += [x, np.zeros(int(pause * SR), np.float32)]; t += len(x) / SR + pause
wav = np.concatenate(parts); sf.write(os.path.join(build, 'vo.wav'), wav, SR)
# word times: listen back to each line on its own
m = WhisperModel(sys.argv[2], compute_type='int8', cpu_threads=4)
for l in lines.values():
	x = resample_poly(wav[int(max(0, l['t'] - .2) * SR):int((l['end'] + .25) * SR)], 2, 3).astype(np.float32); base = max(0, l['t'] - .2)
	got = [w.start + base for s in m.transcribe(np.pad(x, (0, 8000)), word_timestamps=True, initial_prompt='Nawora.')[0] for w in s.words]; want = l['text'].split()
	if len(got) != len(want):  # misheard: share the time out by length
		c = np.cumsum([0] + [len(w) + 1 for w in want]); got = [l['t'] + (l['end'] - l['t']) * v / c[-1] for v in c[:-1]]; print('estimated:', l['text'])
	got[0] = l['t']; l['words'] = [round(float(min(max(g, l['t']), l['end'] - .1)), 3) for g in got]
T = dict(duration=round(t, 2), assemble=round(lines['pour']['end'] + .3, 3), impact=round(lines['brand']['t'] - .06, 3), lines=lines)
json.dump(T, open(os.path.join(here, 'timeline.json'), 'w'), indent=1); print(T['duration'], {k: (v['t'], v['words']) for k, v in lines.items()})
