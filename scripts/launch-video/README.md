# The launch film: “It starts with one dot”

A 50-second film for the launch of nawora.lk, in 16:9 and 9:16, 1080p at 60 frames a second. `encode.sh` writes the finished files to `launch/`, which git ignores because of their size.

The idea comes from the logo. Every screen is made of dots, every page is printed with dots, and the
mark is an N made of dots with one in red. So everything in the film is made of dots, and the red one leads.

| Time | Scene |
| --- | --- |
| 0:00 | EVERY SCREEN (an LED wall), EVERY PAGE (real CMYK halftone), STARTS WITH ONE DOT |
| 0:05 | The dot falls into a sea of balls; the splash; it bounces along and raises the name |
| 0:13 | The balls wind up and land as Sri Lanka |
| 0:16 | Nawora Innovations: the tunnel, with real pages of the site on its walls |
| 0:21 | Nawora Media: the red room |
| 0:26 | Nawora Printing: ink, plates and overprint |
| 0:30 | The three marks become one dot |
| 0:34 | The site as a wall of balls, one per pixel, then the real pages: nawora.lk |
| 0:42 | The mark, the name, the address, the slogan |

| File | What it does |
| --- | --- |
| `film.js` | The film: every scene, its words, camera and timing. 150 beats a minute, every cut on a beat. |
| `engine.js` | The renderer (WebGL2): ray-cast balls, panels, full-screen shaders. Each frame averages 4 to 14 sub-frames for motion blur, depth of field, soft shadows and anti-aliasing. |
| `type.js` | Archivo from baked outlines, at any weight and width. |
| `score.py` | The music and sound design, all synthesised, on the same timeline. No samples, nothing to license. |
| `bake-assets.mjs`, `assets/` | Font outlines, the island (Natural Earth, public domain), captures of the site, print photos from `public/images`. |
| `render.mjs`, `encode.sh` | Frames to segments, segments and score to MP4. |

## Making it again

```sh
npm install
pip install numpy scipy soundfile pedalboard pyloudnorm
node scripts/launch-video/render.mjs stills landscape 7.6,15.2,48 0.5 4   # quick look at single moments
node scripts/launch-video/render.mjs film landscape 60 3                  # about 50 min on 4 CPU cores, no GPU; resumes
node scripts/launch-video/render.mjs film portrait 60 3                   # 3 workers need about 9 GB of memory
python3 scripts/launch-video/score.py
scripts/launch-video/encode.sh landscape && scripts/launch-video/encode.sh portrait
```

`GPU=1` uses the graphics card and is much faster. `CHROMIUM=/path/to/chrome` uses a browser other than Playwright's own.
Delete the segments in `.build/<shape>/` after changing `film.js`; finished segments are not rendered twice.
The pages in the film are captures (`assets/page-*.webp`, 1280 px wide): replace them if the site's design changes.
