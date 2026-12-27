"""Renders and finishes single full-quality frames.   python still.py <outdir> <w> <h> <spp> <shot>:<seconds> ..."""
import sys, runpy, json, os, subprocess, post, shots_table as T
out, w, h, spp = sys.argv[1], *sys.argv[2:5]
for q in sys.argv[5:]:
    n, t = q.split(':'); f = round(float(t) * T.FPS); subprocess.run([sys.executable, 'shots.py', n, w, h, spp, '1', out, f'only{f}'], stdout=subprocess.DEVNULL, check=True)
    C = json.load(open(f'{out}/{n}.json')); a, m = post.read(f'{out}/{n}_{f:04d}.exr'); post.save(f'{out}/{n}_{f:04d}.png', post.finish(a, m, C, f - C['f0'], f / T.FPS, size=(1080, 1920), **T.look(n, f / T.FPS)))
