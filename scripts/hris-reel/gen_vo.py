# Speaks script.json line by line with a Microsoft neural Sinhala voice. Writes .build/vo/<id>.wav (48 kHz) and
# <id>.json ({len, words}: when each word of the line starts), which timing.py puts on the film's clock.
#   VOICE=si-LK-SameeraNeural python3 gen_vo.py [line ids]      then: python3 timing.py
# With AZURE_SPEECH_KEY and AZURE_SPEECH_REGION set, the same voice comes from a licensed Azure account
# (install azure-cognitiveservices-speech); otherwise from the free service behind Edge's Read Aloud (edge-tts).
import asyncio, io, json, os, subprocess, sys
import numpy as np, soundfile as sf
here = os.path.dirname(os.path.abspath(__file__)); LANG = os.environ.get('REEL_LANG', '')          # '' is Sinhala, 'en' English
OUT = os.environ.get('VO_OUT') or os.path.join(here, '.build', LANG, 'vo'); os.makedirs(OUT, exist_ok=True)
spec = json.load(open(os.path.join(here, f'script.{LANG}.json' if LANG else 'script.json'))); VOICE = os.environ.get('VOICE', spec.get('voice', 'si-LK-SameeraNeural')); SR = 48000
KEY, REGION = os.environ.get('AZURE_SPEECH_KEY'), os.environ.get('AZURE_SPEECH_REGION')
spoken = lambda l: ' '.join(spec.get('pron', {}).get(w.strip(',.?'), w.strip(',.?')) + w[len(w.rstrip(',.?')):] for w in l['say'].split())
async def edge(text, rate, pitch):
    import edge_tts
    ca = os.environ.get('SSL_CERT_FILE')
    if ca: edge_tts.communicate.SSL_CTX.load_verify_locations(ca)
    c = edge_tts.Communicate(text, VOICE, rate=rate, pitch=pitch, boundary='WordBoundary', proxy=os.environ.get('HTTPS_PROXY')); au, wb = b'', []
    async for m in c.stream():
        if m['type'] == 'audio': au += m['data']
        elif m['type'] == 'WordBoundary': wb.append((m['offset'] / 1e7, m['text']))
    return au, wb
def azure(text, rate, pitch):
    import azure.cognitiveservices.speech as A
    c = A.SpeechConfig(subscription=KEY, region=REGION); c.set_speech_synthesis_output_format(A.SpeechSynthesisOutputFormat.Riff48Khz16BitMonoPcm)
    s = A.SpeechSynthesizer(c, None); wb = []; s.synthesis_word_boundary.connect(lambda e: wb.append((e.audio_offset / 1e7, e.text)) if e.boundary_type == A.SpeechSynthesisBoundaryType.Word else None)
    r = s.speak_ssml_async(f'<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="{VOICE[:5]}"><voice name="{VOICE}"><prosody rate="{rate}" pitch="{pitch}">{text}</prosody></voice></speak>').get()
    assert r.reason == A.ResultReason.SynthesizingAudioCompleted, r.cancellation_details; return r.audio_data, wb
def words(line, text, wb, total):
    """The start of each word of the line, from the voice's own word marks (a word can come back in pieces)."""
    toks = text.split(); src = line['say'].split(); flat = lambda s: ''.join(ch for ch in s if ch not in ' ,.?-_'); res, i = [], 0
    for tk in toks:
        res.append(wb[min(i, len(wb) - 1)][0]); left = len(flat(tk))
        while left > 0 and i < len(wb): left -= len(flat(wb[i][1])); i += 1
    if len(toks) != len(src):                                   # some words are said as several: keep the first's start
        out, k = [], 0
        for w in src: p = spec.get('pron', {}).get(w.strip(',.?'), w); out.append(res[k]); k += len(p.split())
        return out
    return res
def lively(x, k):
    """Widens the melody of the voice k times about its middle (PSOLA, so the timbre stays)."""
    if k == 1: return x
    import parselmouth; from parselmouth.praat import call
    snd = parselmouth.Sound(x.astype(np.float64), SR); m = call(snd, 'To Manipulation', .01, 75, 320); t = call(m, 'Extract pitch tier'); n = call(t, 'Get number of points')
    if n < 3: return x
    pts = [(call(t, 'Get time from index', i), call(t, 'Get value at index', i)) for i in range(1, n + 1)]; mid = np.median([p for _, p in pts]); call(t, 'Remove points between', 0, len(x) / SR)
    for a, p in pts: call(t, 'Add point', a, float(np.clip(mid * (p / mid) ** k, 80, 290)))
    call([t, m], 'Replace pitch tier'); return call(m, 'Get resynthesis (overlap-add)').values[0].astype(np.float32)
async def one(l):
    text = spoken(l); rate, pitch = l.get('rate', spec.get('rate', '+0%')), l.get('pitch', spec.get('pitch', '+0Hz'))
    for a in range(7):
        try: au, wb = azure(text, rate, pitch) if KEY else await edge(text, rate, pitch); break
        except Exception as e:
            if a == 6: raise
            await asyncio.sleep(2 * (a + 1))
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', '-', '-ar', str(SR), '-ac', '1', '-f', 'f32le', '-'], input=au, capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32); nz = np.where(np.abs(x) > .006)[0]; a, b = max(0, nz[0] - int(.03 * SR)), min(len(x), nz[-1] + int(.09 * SR)); x = x[a:b].copy()
    x = lively(x, spec.get('lively', 1))
    x[-int(.03 * SR):] *= np.linspace(1, 0, int(.03 * SR)); x *= 10 ** (-20 / 20) / np.sqrt(np.mean(x[np.abs(x) > .01] ** 2)); x = np.clip(x, -.98, .98)
    w = [max(0, round(t - a / SR, 3)) for t in words(l, text, wb, len(x) / SR)]
    sf.write(os.path.join(OUT, l['id'] + '.wav'), x, SR); json.dump(dict(len=round(len(x) / SR, 3), words=w), open(os.path.join(OUT, l['id'] + '.json'), 'w')); return len(x) / SR
async def main():
    ls = [l for l in spec['lines'] if len(sys.argv) < 2 or l['id'] in sys.argv[1:]]; sem = asyncio.Semaphore(3)
    async def go(l):
        async with sem: return await one(l)
    print(VOICE, round(sum(await asyncio.gather(*map(go, ls))), 1), 's of speech in', len(ls), 'lines')
asyncio.run(main())
