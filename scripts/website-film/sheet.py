"""A quick look: finishes a shot's low-resolution renders and lays them out on one sheet.   python sheet.py <dir> <out.png> <shot> ..."""
import sys, glob, json, numpy as np, cv2, os, post
import shots_table as T
d, out = sys.argv[1:3]; rows = []
for n in sys.argv[3:]:
    C = json.load(open(f'{d}/{n}.json')); r = []
    for p in sorted(glob.glob(f'{d}/{n}_????.exr')):
        f = int(p[-8:-4]); a, m = post.read(p); r.append(np.ascontiguousarray((post.finish(a, m, C, f - C['f0'], f / T.FPS, **T.look(n, f / T.FPS)) * 255).astype(np.uint8)[..., ::-1]))
        cv2.putText(r[-1], f'{f / T.FPS:.2f}', (4, 14), 0, .45, (0, 255, 255), 1)
    rows.append(np.hstack(r))
w = max(x.shape[1] for x in rows); cv2.imwrite(out, np.vstack([np.pad(x, ((0, 4), (0, w - x.shape[1]), (0, 0))) for x in rows]))
