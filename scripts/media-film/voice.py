# Speaks each line of script.json with the Kokoro voice model (open weights, Apache-2.0) and
# notes when every word starts, from the model's own phoneme durations.
# Writes .build/vo/<id>.wav and .build/words.json.
#
#   python3 voice.py <folder with kts.onnx and voices-v1.0.bin>     (see README.md)
import json, os, sys
import numpy as np, soundfile as sf, onnxruntime as ort
from kokoro_onnx import Kokoro
here = os.path.dirname(os.path.abspath(__file__)); build = os.path.join(here, '.build')
os.makedirs(os.path.join(build, 'vo'), exist_ok=True)
spec = json.load(open(os.path.join(here, 'script.json')))
net = ort.InferenceSession(os.path.join(sys.argv[1], 'kts.onnx'))
k = Kokoro.from_session(net, os.path.join(sys.argv[1], 'voices-v1.0.bin'))
voice = k.get_voice_style(os.environ.get('VOICE', spec['voice']))
SR = 24000
out = {}
for ln in spec['lines']:
    ph = k.tokenizer.phonemize(ln['text'], 'en-us')
    for a, b in spec['say'].items(): ph = ph.replace(a, b)
    ids = [k.vocab[c] if hasattr(k, 'vocab') else k.tokenizer.vocab[c] for c in ph if c in (k.vocab if hasattr(k, 'vocab') else k.tokenizer.vocab)]
    kept = [c for c in ph if c in (k.vocab if hasattr(k, 'vocab') else k.tokenizer.vocab)]
    x, dur = net.run(None, {'input_ids': np.array([[0, *ids, 0]], np.int64), 'style': voice[len(ids)].reshape(1, 256).astype(np.float32), 'speed': np.array([ln.get('speed', spec['speed'])], np.float32)})
    x, dur = x[0].astype(np.float32), dur[0]
    at = np.concatenate([[0], np.cumsum(dur)]) * (len(x) / dur.sum() / SR)   # when each token starts, seconds
    starts = [at[1]] + [at[i + 2] for i, c in enumerate(kept) if c == ' ']
    nz = np.where(np.abs(x) > 0.006)[0]
    a, b = max(0, nz[0] - int(.02 * SR)), nz[-1] + int(.08 * SR)
    x = x[a:b]; sf.write(os.path.join(build, 'vo', ln['id'] + '.wav'), x, SR)
    words = ln['text'].split()
    starts = [round(max(0.0, float(s) - a / SR), 3) for s in starts]
    assert len(starts) == len(words), (words, ph, starts)
    out[ln['id']] = {'len': round(len(x) / SR, 3), 'words': starts}
    print(f"{ln['id']:9s} {len(x) / SR:5.2f}s ", list(zip(words, starts)))
json.dump(out, open(os.path.join(build, 'words.json'), 'w'), indent=1)
print('spoken', round(sum(v['len'] for v in out.values()), 1), 's')
