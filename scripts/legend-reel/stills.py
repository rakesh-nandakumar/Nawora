"""Draws the character sheets and the opening frame of every shot with FLUX.2 [klein] 4B (Apache-2.0).

  python3 stills.py [name ...] [--seed N] [--size 704x1280]
"""
import json, os, sys, time, torch, gc, zlib
from PIL import Image
from diffusers import Flux2KleinPipeline
import shots
here = os.path.dirname(os.path.abspath(__file__))
build = os.environ.get('BUILD', os.path.join(here, '.build')); model = os.environ.get('KLEIN', 'black-forest-labs/FLUX.2-klein-4B')
arg = lambda f, d: sys.argv[sys.argv.index(f) + 1] if f in sys.argv else d
seed = int(arg('--seed', 7)); W, H = map(int, arg('--size', '704x1280').split('x'))
names = [a for i, a in enumerate(sys.argv[1:], 1) if not a.startswith('--') and not sys.argv[i - 1].startswith('--')]
out = os.path.join(build, 'stills'); os.makedirs(out, exist_ok=True)
jobs = {**{k: dict(p=p, refs=[]) for k, p in shots.REFS.items()}, **shots.KEYS}
names = names or [n for n in jobs if not os.path.exists(f'{out}/{n}.png')]
torch.set_num_threads(int(os.environ.get('THREADS', 4)))
# The text encoder and the picture model do not fit in 16 GB together: read every prompt first, then let it go.
pipe = Flux2KleinPipeline.from_pretrained(model, transformer=None, vae=None, torch_dtype=torch.bfloat16)
emb = {}
with torch.no_grad():
    for n in names: emb[n] = pipe.encode_prompt(prompt=jobs[n]['p'])[0]
del pipe; gc.collect()
pipe = Flux2KleinPipeline.from_pretrained(model, text_encoder=None, tokenizer=None, torch_dtype=torch.bfloat16)
for n in names:
    t = time.time()
    refs = [Image.open(f'{out}/{r}.png').convert('RGB').resize((W * 5 // 8 // 16 * 16, H * 5 // 8 // 16 * 16)) for r in jobs[n]['refs']]
    img = pipe(prompt_embeds=emb[n], image=refs or None, width=W, height=H, num_inference_steps=4, guidance_scale=1.0,
               generator=torch.Generator().manual_seed(seed + zlib.crc32(n.encode()) % 1000)).images[0]
    img.save(f'{out}/{n}.png'); print(n, round(time.time() - t), 's', flush=True)
