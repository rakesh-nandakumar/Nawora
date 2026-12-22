# Speaks the pitch, one chapter at a time, with set pauses between sentences.
# Writes .build/vo/<id>.wav (24 kHz mono) and .build/vo/timing.json (each chapter's length, when each line starts).
#
#   python3 gen_vo.py [model folder with kokoro-v1.0.onnx and voices-v1.0.bin]
import json, os, re, sys
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
here = os.path.dirname(os.path.abspath(__file__))
build = os.path.join(here, '.build')
model = sys.argv[1] if len(sys.argv) > 1 else os.path.join(build, 'model')
spec = json.load(open(os.path.join(here, 'script.json')))
voice = os.environ.get('VOICE', spec['voice'])
k = Kokoro(os.path.join(model, 'kokoro-v1.0.onnx'), os.path.join(model, 'voices-v1.0.bin'))
os.makedirs(os.path.join(build, 'vo'), exist_ok=True)
out = {}
for ch in spec['chapters']:
    parts, lines, t = [], [], 0.0
    for text, pause in ch['lines']:
        ph = k.tokenizer.phonemize(text, 'en-us')
        for a, b in spec.get('say', {}).items(): ph = ph.replace(a, b)  # house pronunciations
        audio, sr = k.create(ph, voice=voice, speed=spec['speed'], lang='en-us', is_phonemes=True)
        audio = np.asarray(audio, dtype=np.float32)
        # trim the model's own silence at each end, keep 30 ms
        nz = np.where(np.abs(audio) > 0.004)[0]
        if len(nz): audio = audio[max(0, nz[0] - int(0.03 * sr)): nz[-1] + int(0.06 * sr)]
        shown = re.sub(r'\b([A-Z]) (?=[A-Z]\b)', r'\1', text)  # 'S E O' is spoken letter by letter, shown as SEO
        lines.append({'text': shown, 'at': round(t, 3), 'len': round(len(audio) / sr, 3)})
        parts.append(audio); parts.append(np.zeros(int(pause * sr), np.float32))
        t += len(audio) / sr + pause
    wav = np.concatenate(parts[:-1])
    sf.write(os.path.join(build, 'vo', f"{ch['id']}.wav"), wav, sr)
    out[ch['id']] = {'len': round(len(wav) / sr, 3), 'lines': lines}
    print(ch['id'], round(len(wav) / sr, 2), 's')
json.dump(out, open(os.path.join(build, 'vo', 'timing.json'), 'w'), indent=1)
print('total', round(sum(v['len'] for v in out.values()), 1))
