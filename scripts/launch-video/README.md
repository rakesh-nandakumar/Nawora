# The launch film: “It started with one dot”

An 82-second film for the launch of nawora.lk, in 9:16 and 16:9, 1080p at 60 frames a second. `encode.sh` writes the finished files to `launch/`, which git ignores because of their size.

It says three things, in this order: Nawora is an established group of companies, it now has a website, and
this is everything it does. The look comes from the logo, an N made of dots with one in red: nearly
everything in the film is made of dots, and the red one leads. Words that must be read are solid type.

| Time | Scene |
| --- | --- |
| 0:00 | SRI LANKA on an LED wall. IT STARTED WITH ONE DOT |
| 0:06 | The dot falls into a sea of balls; the name rises: Nawora, Group of Companies |
| 0:17 | The balls land as Sri Lanka |
| 0:21 | INTRODUCING OUR WEBSITE: the address is typed, the red dot presses Go |
| 0:27 | The site as a wall of balls, one per pixel, then the real page on a phone: everything we do, in one place |
| 0:35 | Nawora Innovations: the tunnel |
| 0:43 | Nawora Media: the red room |
| 0:49 | Nawora Printing: ink, plates and overprint |
| 0:56 | Three marks become one dot; the site's pages; nawora.lk |
| 1:05 | The mark, the name, OUR WEBSITE IS LIVE, the address, the slogan |
| 1:13 | The red dot lifts off as a rocket and bursts: HAPPY NEW YEAR 2027, to Auld Lang Syne |

The New Year wish is the `wish` scene (`YEAR` in `film.js`). The version without it, for the rest of the year, is the commit “Drop the year and the track record from the launch film”.

| File | What it does |
| --- | --- |
| `film.js` | The film: every scene, its words, camera and timing. `AT` says where each scene starts, `SLOW` sets the pace of the whole film. |
| `engine.js` | The renderer (WebGL2): ray-cast balls, solids cut from outlines (letters, the Printing mark, the phone), panels, full-screen shaders. Each frame averages 4 to 14 sub-frames for motion blur, depth of field, soft shadows and anti-aliasing. |
| `type.js` | Archivo from baked outlines, at any weight and width. |
| `score.py` | The music and sound design, all synthesised, on the same timeline. No samples, nothing to license. |
| `bake-assets.mjs`, `assets/` | Font outlines, the island (Natural Earth, public domain), captures of the site, print photos from `public/images`. |
| `render.mjs`, `encode.sh` | Frames to segments, segments and score to MP4. |

## Making it again

```sh
npm install
pip install numpy scipy soundfile pedalboard pyloudnorm
node scripts/launch-video/render.mjs stills landscape 7.6,15.2,48 0.5 4   # quick look at single moments
node scripts/launch-video/render.mjs film landscape 60 3                  # about 80 min on 4 CPU cores, no GPU; resumes
node scripts/launch-video/render.mjs film portrait 60 3                   # 3 workers need about 9 GB of memory
python3 scripts/launch-video/score.py
scripts/launch-video/encode.sh landscape && scripts/launch-video/encode.sh portrait
```

`GPU=1` uses the graphics card and is much faster. `CHROMIUM=/path/to/chrome` uses a browser other than Playwright's own.
Delete the segments in `.build/<shape>/` after changing `film.js`; finished segments are not rendered twice.
The pages in the film are captures (`assets/page-*.webp`, 1280 px wide, and `assets/mobile-*.webp`, a 390 px phone at double resolution): replace them if the site's design changes.
