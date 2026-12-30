"""Moves the opening frames: image-to-video with FastWan 2.2 TI2V 5B (Apache-2.0), 3 steps, on the CPU or a GPU.

  python3 animate.py [name ...] [--seed N] [--frames 33] [--size 576x1024]

Writes .build/clips/<name>.mp4 (24 fps, near-lossless). Without names it makes the clips still
missing. Shots with fast action get 41 frames. Below about 500 px wide the animals lose their shape.
"""
import gc, os, subprocess, sys, time, zlib, torch, numpy as np
from PIL import Image
import shots
here = os.path.dirname(os.path.abspath(__file__))
build = os.environ.get('BUILD', os.path.join(here, '.build')); model = os.environ.get('FASTWAN', 'FastVideo/FastWan2.2-TI2V-5B-FullAttn-Diffusers')
arg = lambda f, d: sys.argv[sys.argv.index(f) + 1] if f in sys.argv else d
seed = int(arg('--seed', 11)); F0 = int(arg('--frames', 33)); W, H = map(int, arg('--size', '576x1024').split('x'))
names = [a for i, a in enumerate(sys.argv[1:], 1) if not a.startswith('--') and not sys.argv[i - 1].startswith('--')]
stills, out, cache = (os.path.join(build, d) for d in ('stills', 'clips', 'prompts'))
for d in (out, cache): os.makedirs(d, exist_ok=True)
names = names or [n for n in shots.ORDER if os.path.exists(f'{stills}/{n}.png') and not os.path.exists(f'{out}/{n}.mp4')]
dev = 'cuda' if torch.cuda.is_available() else 'cpu'; BF = torch.bfloat16

# 1. Read the prompts (cached: the text encoder alone takes 11 GB).
def key(n): return f"{cache}/{n}-{zlib.crc32(shots.KEYS[n]['move'].encode()):08x}.pt"
todo = [n for n in names if not os.path.exists(key(n))]
if todo:
    from transformers import AutoTokenizer, UMT5EncoderModel
    tok = AutoTokenizer.from_pretrained(model, subfolder='tokenizer')
    enc = UMT5EncoderModel.from_pretrained(model, subfolder='text_encoder', dtype=BF).to(dev).eval()
    with torch.no_grad():
        for n in todo:
            t = tok(shots.KEYS[n]['move'], padding='max_length', max_length=512, truncation=True, return_tensors='pt').to(dev)
            e = enc(t.input_ids, t.attention_mask).last_hidden_state
            e[:, int(t.attention_mask.sum()):] = 0
            torch.save(e.cpu(), key(n))
    del enc; gc.collect()
if '--prompts' in sys.argv: sys.exit()

# 2. Encode the opening frames, then free nothing: the VAE is small.
from diffusers import AutoencoderKLWan, WanTransformer3DModel
vae = AutoencoderKLWan.from_pretrained(model, subfolder='vae', torch_dtype=BF).to(dev).eval()
mean = torch.tensor(vae.config.latents_mean).view(1, -1, 1, 1, 1); std = torch.tensor(vae.config.latents_std).view(1, -1, 1, 1, 1)
for m in vae.modules():   # more than twice as quick on a CPU
    if isinstance(m, torch.nn.Conv3d): m.weight.data = m.weight.data.contiguous(memory_format=torch.channels_last_3d)
    if isinstance(m, torch.nn.Conv2d): m.weight.data = m.weight.data.contiguous(memory_format=torch.channels_last)
net = WanTransformer3DModel.from_pretrained(model, subfolder='transformer', torch_dtype=BF).to(dev).eval()
STEPS = [1000, 757, 522]
log = lambda *a: print(time.strftime('%H:%M:%S'), *a, flush=True)
log('models loaded')

@torch.inference_mode()
def make(n):
    t0 = time.time(); F = 41 if n in shots.ACTION and '--frames' not in sys.argv else F0
    img = Image.open(f'{stills}/{n}.png').convert('RGB').resize((W, H), Image.LANCZOS)
    x = torch.from_numpy(np.array(img)).float().permute(2, 0, 1)[None, :, None] / 127.5 - 1
    cond = (vae.encode(x.to(dev, BF)).latent_dist.mode().float().cpu() - mean) / std
    log(n, 'first frame encoded')
    g = torch.Generator().manual_seed(seed + zlib.crc32(n.encode()) % 1000)
    shape = (1, vae.config.z_dim, (F - 1) // 4 + 1, H // 16, W // 16)
    mask = torch.ones(1, 1, *shape[2:]); mask[:, :, 0] = 0
    lat = torch.randn(shape, generator=g); emb = torch.load(key(n)).to(dev, BF)
    for i, t in enumerate(STEPS):
        inp = (1 - mask) * cond + mask * lat
        ts = (mask[0, 0, :, ::2, ::2] * t).flatten()[None]
        v = net(hidden_states=inp.to(dev, BF), timestep=ts.to(dev), encoder_hidden_states=emb, return_dict=False)[0].float().cpu()
        x0 = inp - t / 1000 * v; log(n, 'step', i + 1)
        if i + 1 < len(STEPS):
            s = STEPS[i + 1] / 1000
            lat = (1 - s) * x0 + s * torch.randn(shape, generator=g)
    x0 = (1 - mask) * cond + mask * x0
    t1 = time.time()
    vid = vae.decode((x0 * std + mean).to(dev, BF), return_dict=False)[0][0].float().cpu().transpose(0, 1) / 2 + .5
    fr = (vid.clamp(0, 1) * 255).round().byte().permute(0, 2, 3, 1).contiguous().numpy()
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '24', '-i', '-',
                          '-c:v', 'libx264', '-crf', '8', '-preset', 'fast', '-pix_fmt', 'yuv420p', f'{out}/{n}.mp4'], stdin=subprocess.PIPE)
    p.stdin.write(fr.tobytes()); p.stdin.close(); p.wait()
    print(n, f'{t1 - t0:.0f}s + decode {time.time() - t1:.0f}s', fr.shape, flush=True)

for n in names: make(n)
