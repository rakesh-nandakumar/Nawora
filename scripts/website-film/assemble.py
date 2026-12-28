"""Turns the rendered shots into the film: grade, camera whips, the light switch, captions, sound.

    python assemble.py <renders> <sound.wav|-> <out.mp4> [secs]   the whole film, or just its first seconds
    python assemble.py <renders> <folder> --stills 0.5 3.9 ...    single frames, for checking
"""
import json, os, subprocess, sys
from multiprocessing import Pool
import numpy as np, cv2
import post, captions, shots_table as T

cv2.setNumThreads(1)
W, H, FPS = 1080, 1920, T.FPS
FRAMES = round(T.LENGTH * FPS)
# where the camera falls to the next level, and where it punches out of or into the whole tower
WHIPS = [11.2, 14.35, 17.45, 21.4, 35.2, 36.4, 37.95]
ZOOMS = {5.35: (-1, 1), 6.95: (1, 1)}
FLIP, FLIP_LEN = 31.95, .45
KNOB = (1.2, -2.6, 60.4)  # the pull cord's knob at the moment it clicks
src = None

def first(name): return round(T.SHOTS[name][0] * FPS)
def last(name): return round(T.SHOTS[name][1] * FPS)
def shots_at(n): return [k for k in T.SHOTS if first(k) <= n < last(k)]
def camera(name):
    if name not in camera.c: camera.c[name] = json.load(open(f'{src}/{name}.json'))
    return camera.c[name]
camera.c = {}

def finished(name, n):
    """One shot's frame n (on the film's clock), graded, at full size."""
    path = f'{src}/{name}_{n:04d}.exr'
    if not os.path.exists(path): raise SystemExit(f'missing render: {path}')
    cam = camera(name); rgba, mist = post.read(path)
    return post.finish(rgba, mist, cam, n - cam['f0'], n / FPS, size=(W, H), seed=0, **T.look(name, n / FPS))

def zoom(o, k):
    M = np.float32([[k, 0, (1 - k) * W / 2], [0, k, (1 - k) * H / 2]])
    return cv2.warpAffine(o, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)

def move(o, n):
    """Camera moves across cuts: a vertical whip, or a punch in or out."""
    for c in WHIPS:
        cf = round(c * FPS); d = cf - n if n < cf else n - cf + 1
        if d <= 3:
            s = ((4 - d) / 3.6) ** 2; off = s * 260 * (-1 if n < cf else 1)
            o = cv2.warpAffine(o, np.float32([[1, 0, 0], [0, 1, off]]), (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
            o = cv2.blur(o, (1, max(1, int(s * 330) | 1)), borderType=cv2.BORDER_REFLECT)
    for c, (way, _) in ZOOMS.items():
        cf = round(c * FPS); d = cf - n if n < cf else n - cf + 1
        if d <= 3:
            s = ((4 - d) / 3.) ** 2 * .22
            k = 1 + (s if (way > 0) == (n < cf) else s * .8)
            o = (zoom(o, k) + zoom(o, 1 + (k - 1) * .5) + zoom(o, 1 + (k - 1) * 1.5)) / 3
    return o

def switch(night, day, n):
    """The lights come on: daylight spreads out from the pull cord, with a warm ring at its edge."""
    t = n / FPS; u = np.clip((t - FLIP) / FLIP_LEN, 0, 1); cam = camera('daybreak')
    p = post.project(cam, n - cam['f0'], KNOB, W, H); cx, cy = (p[0], p[1]) if p is not None else (W / 2, H / 2)
    Y, X = np.mgrid[0:H, 0:W].astype(np.float32); d = np.hypot(X - cx, Y - cy)
    r = (u ** 1.7) * 2300 + 30; m = np.clip((r - d) / 70 + .5, 0, 1)[..., None]
    o = night * (1 - m) + day * m
    ring = np.exp(-((d - r) / 60) ** 2) * (1 - u) ** .6; o = o + ring[..., None] * np.array([1., .9, .62], np.float32) * .95
    flash = max(0., 1 - abs(t - FLIP - .03) / .09) * .55
    return np.clip(o + flash * (1 - o), 0, 1)

def picture(n):
    """Frame n without its captions."""
    on = shots_at(n)
    if len(on) == 2: return switch(finished(on[0], n), finished(on[1], n), n)
    return move(finished(on[0], n), n)

def anchors(n):
    """Screen points that captions stick to."""
    if 'sale' not in shots_at(n): return {}
    cam = camera('sale'); p = post.project(cam, n - cam['f0'], (-1.2, -1.0, 4.5), W, H)
    return {'amma': (float(p[0]), float(p[1]))} if p is not None else {}

def frame(n):
    o = picture(n); c = np.asarray(captions.overlay(n / FPS, anchors(n)), np.float32) / 255
    a = c[..., 3:]; o = o * (1 - a) + c[..., :3] * a
    return (np.clip(o, 0, 1) * 255 + .5).astype(np.uint8)

def start(folder):
    global src
    src = folder

if __name__ == '__main__':
    start(sys.argv[1])
    if '--stills' in sys.argv:
        out = sys.argv[2]; os.makedirs(out, exist_ok=True)
        for t in sys.argv[sys.argv.index('--stills') + 1:]:
            cv2.imwrite(f'{out}/t{float(t):05.2f}.png', frame(round(float(t) * FPS))[..., ::-1])
    else:
        sound, out = sys.argv[2], sys.argv[3]; length = float(sys.argv[4]) if len(sys.argv) > 4 else T.LENGTH
        cmd = ['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-']
        if sound != '-': cmd += ['-i', sound, '-c:a', 'aac', '-b:a', '192k', '-ar', '48000']
        cmd += ['-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-profile:v', 'high', '-g', str(FPS * 2),
                '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv', '-movflags', '+faststart', '-t', str(length), out]
        enc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        with Pool(os.cpu_count(), initializer=start, initargs=(src,)) as pool:
            for i, f in enumerate(pool.imap(frame, range(round(length * FPS)), chunksize=2)):
                enc.stdin.write(f.tobytes())
                if i % 120 == 0: print(f'{i}/{round(length * FPS)}', flush=True)
        enc.stdin.close(); enc.wait(); print('wrote', out) if enc.returncode == 0 else sys.exit(enc.returncode)
