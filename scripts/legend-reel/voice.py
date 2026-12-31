"""Speaks the guide narration and works out when every line starts.

  python3 voice.py            Microsoft Edge's Sinhala voice (guide track)
  python3 voice.py --text     only the subtitles changed
  python3 voice.py --folder recorded/   use recorded takes instead: recorded/1a.wav, 1b.wav, ...

Writes .build/vo/<id>.wav (48 kHz mono, trimmed) and .build/vo/timing.json. `gap` in narration.json is
the silence before a line. Lines with a recording in --folder use it; the rest keep the guide voice.
"""
import asyncio, json, os, subprocess, sys
import numpy as np, soundfile as sf, pyloudnorm
here = os.path.dirname(os.path.abspath(__file__))
build = os.environ.get('BUILD', os.path.join(here, '.build'))
vo = os.path.join(build, 'vo'); os.makedirs(vo, exist_ok=True)
folder = sys.argv[sys.argv.index('--folder') + 1] if '--folder' in sys.argv else None
if os.environ.get('SSL_CERT_FILE'):  # behind a proxy with its own certificate authority
    import certifi; certifi.where = lambda: os.environ['SSL_CERT_FILE']
import edge_tts
SR = 48000
spec = json.load(open(os.path.join(here, 'narration.json')))

async def speak(l):
    out = os.path.join(vo, l['id'] + '.mp3')
    com = edge_tts.Communicate(l['si'], spec['voice'], rate=l.get('rate', spec['rate']), pitch=spec['pitch'])
    await com.save(out)
    return out

def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    a = np.frombuffer(raw, np.float32).copy()
    on = np.where(np.abs(a) > 0.006)[0]
    a = a[max(0, on[0] - int(.03 * SR)): on[-1] + int(.12 * SR)]
    n = int(.01 * SR); a[:n] *= np.linspace(0, 1, n); a[-n * 4:] *= np.linspace(1, 0, n * 4)
    return a

if '--text' in sys.argv:   # only the subtitles changed: keep the voice and the timing
    p = os.path.join(vo, 'timing.json'); old = json.load(open(p)); en = {l['id']: l['en'] for l in spec['lines']}
    for l in old['lines']: l['en'] = en[l['id']]
    json.dump(old, open(p, 'w'), indent=1, ensure_ascii=False); sys.exit()

t, out = 0.0, []
for l in spec['lines']:
    rec = next((os.path.join(folder, l['id'] + e) for e in ('.wav', '.mp3', '.m4a', '.flac') if folder and os.path.exists(os.path.join(folder, l['id'] + e))), None)
    a = load(rec or asyncio.run(speak(l)))
    if len(a) > .5 * SR:
        a = a * 10 ** ((-19 - pyloudnorm.Meter(SR).integrated_loudness(a)) / 20)
    sf.write(os.path.join(vo, l['id'] + '.wav'), a, SR)
    t += l['gap']; d = len(a) / SR
    out.append({'id': l['id'], 'at': round(t, 3), 'len': round(d, 3), 'en': l['en'], 'si': l['si'], 'recorded': bool(rec)})
    t += d
    print(f"{l['id']}  {out[-1]['at']:6.2f}  {d:5.2f}s")
json.dump({'end': round(t, 3), 'lines': out}, open(os.path.join(vo, 'timing.json'), 'w'), indent=1, ensure_ascii=False)
print('ends', round(t, 2))
