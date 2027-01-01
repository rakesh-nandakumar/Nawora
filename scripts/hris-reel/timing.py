# Puts the narration on a clock: when each line and each word is spoken. Reads script.json and .build/vo:
# <id>.json ({len, words:[start,...]}) as gen_vo.py makes it; or just <id>.wav, a recorded line, whose words are
# spread over its length (delete the .json when you put a recording in place); with neither, it estimates.
import json, os
here = os.path.dirname(os.path.abspath(__file__)); LANG = os.environ.get('REEL_LANG', ''); dot = f'.{LANG}' if LANG else ''
vo = os.path.join(here, '.build', LANG, 'vo')
spec = json.load(open(os.path.join(here, f'script{dot}.json')))
t, lines = spec['lead'], []
for ln in spec['lines']:
    toks = ln['say'].split(); f = os.path.join(vo, ln['id'] + '.json')
    if os.path.exists(f):
        v = json.load(open(f)); n, words = v['len'], v['words']
        assert len(words) == len(toks), ln['id']
    else:
        w = [0.16 + 0.055 * len(x) + (0.15 if x[-1] in ',.?' else 0) for x in toks]
        n = sum(w); wav = os.path.join(vo, ln['id'] + '.wav')
        if os.path.exists(wav):
            import soundfile as sf
            real = sf.info(wav).duration; w = [x * real / n for x in w]; n = real
        words = [sum(w[:i]) for i in range(len(w))]
    lines.append({**ln, 't': round(t, 3), 'len': round(n, 3), 'words': [round(t + x, 3) for x in words]})
    t += n + ln['pause']
film = {'duration': round(t + spec['tail'], 2), 'lines': lines}
json.dump(film, open(os.path.join(here, f'timing{dot}.json'), 'w'), ensure_ascii=False, indent=1)
print('film', film['duration'], 's'); 
