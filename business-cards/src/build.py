"""Builds every file from contact.json.   python3 build.py
print/         one press-ready PDF per design: side A, side B, then a black plate for each foil, varnish, emboss or die
proof-A4.pdf   all 20 at real size, for an office printer (100%, both sides, flip on the long edge)
previews/      a picture of each side and overview.png
"""
import shutil
from multiprocessing import Pool
from PIL import Image
from kit import *
from cards import CARDS, slug
from look import png

OUT = HERE.parent


def proof(faces, path=OUT / 'proof-A4.pdf', what=None):
    pw, ph, gap, cols, rows = 210, 297, 6, 2, 4; x0, y0 = (pw - 2 * W - gap) / 2, (ph - 4 * H - 3 * gap) / 2
    cv = canvas.Canvas(str(path), pagesize=(pw * mm, ph * mm), pageCompression=1); cv.setTitle('Nawora business cards, A4 proof'); cv._preamble = '1 0 0 1 0 0 cm'
    for s in range(0, len(faces), 8):
        for side in (0, 1):
            cv.translate(0, ph * mm); cv.scale(mm, -mm); batch = faces[s:s + 8]
            for q, pair in enumerate(batch):
                c, r = q % 2, q // 2; c = 1 - c if side else c                    # mirrored so the backs land on their fronts
                x, y = x0 + c * (W + gap), y0 + r * (H + gap)
                cv.saveState(); cv.translate(x, y); draw(cv, pair[side], 'proof'); cv.restoreState()
            nr = (len(batch) + 1) // 2; cv.setStrokeColor(CMYKColor(0, 0, 0, 1)); cv.setLineWidth(.09); yb = y0 + nr * H + (nr - 1) * gap
            for c in range(2):
                for x in (x0 + c * (W + gap), x0 + c * (W + gap) + W): cv.line(x, y0 - 4, x, y0 - 9); cv.line(x, yb + 4, x, yb + 9)
            for r in range(nr):
                for y in (y0 + r * (H + gap), y0 + r * (H + gap) + H): cv.line(x0 - 4, y, x0 - 9, y); cv.line(pw - x0 + 4, y, pw - x0 + 9, y)
            label(cv, f'{what or f"Nawora business cards {s + 1} to {s + len(batch)}"}, {"backs" if side else "fronts"}', x0, 13, 9)
            label(cv, 'Print at 100% (actual size) on both sides, flip on the long edge, cut on the marks. Foil, varnish and emboss are only simulated here.', x0, ph - 9, 6.5)
            cv.showPage()
    cv.save(); drop_fonts(path)


def one(i):
    f = CARDS[i][0](); press_pdf(OUT / 'print' / f'{slug(i)}.pdf', i + 1, CARDS[i][1], f)
    for s, face in zip('ab', f): png(face, 1800).quantize(200, dither=0).save(OUT / 'previews' / f'{slug(i)}-{s}.png')
    return i, sorted({x for q in f for x in q.finishes()}), [png(q, 720) for q in f]


def sheet(_): proof([c[0]() for c in CARDS])


if __name__ == '__main__':
    for d in ('print', 'previews'): shutil.rmtree(OUT / d, ignore_errors=True); (OUT / d).mkdir()
    with Pool() as pool:
        p = pool.map_async(sheet, [0]); res = pool.map(one, range(len(CARDS)), chunksize=1); p.get()
    w, h, g = 720, 440, 28; S = Image.new('RGB', (4 * w + 7 * g, 10 * h + 12 * g), '#D9D7D2')
    for i, fin, ims in res:
        print(slug(i), *fin)
        for s in (0, 1): S.paste(ims[s], (g + g // 2 + (i % 2 * 2 + s) * (w + g) + (i % 2) * g, g + g // 2 + i // 2 * (h + g)))
    S.quantize(250, dither=0).save(OUT / 'previews' / 'overview.png')
