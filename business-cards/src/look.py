import sys, subprocess, importlib, resvg_py
from PIL import Image; import io
import kit
def png(face, wpx=1080, mode='flat', bleed=0):
    s = kit.svg(face, mode, bleed); s = s.replace('mm"', 'px"', 2)
    return Image.open(io.BytesIO(bytes(resvg_py.svg_to_bytes(svg_string=s, zoom=1, width=wpx, height=round(wpx * (kit.H + 2 * bleed) / (kit.W + 2 * bleed)))))).convert('RGB')
if __name__ == '__main__':
    mod, out, *names = sys.argv[1:]
    m = importlib.import_module(mod); ims = []
    for nme in names:
        a, b = getattr(m, nme)(); ims.append((png(a, 900), png(b, 900))); print(nme, len(a.ops), len(b.ops), a.finishes(), b.finishes())
    w, h = ims[0][0].size; S = Image.new('RGB', (2 * w + 60, len(ims) * (h + 20) + 20), '#8a8d92')
    for i, (a, b) in enumerate(ims): S.paste(a, (20, 20 + i * (h + 20))); S.paste(b, (40 + w, 20 + i * (h + 20)))
    S.save(out)
