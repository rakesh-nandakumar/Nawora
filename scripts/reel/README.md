# The Nawora reel

A 15-second vertical film (1080×1920, 60 fps) for Reels, TikTok, Shorts and Stories. Everything in it
is made by the code here: the type is the brand's Archivo, the mark comes from `scripts/brand`, and the
music and effects are original. The result is `media/nawora-reel.mp4`; `media/` is not part of the website.

It runs at 120 beats a minute, so every cut and landing falls on a half second. The red dot of the logo
is the main character: it is the full stop of each sentence, a ball in a bubble, a printer's stamp, a
click, and at last the red dot of the halftone N.

| Step | Command | Makes |
| --- | --- | --- |
| 1 | `node scripts/reel/bake.mjs` | The words as vector outlines |
| 2 | `python3 scripts/reel/sound.py` | The soundtrack (`REPORT=1` prints the balance) |
| 3 | `node scripts/reel/render.mjs` | 900 frames, about 10 minutes on 4 cores, no GPU needed. `--force` redoes them, `--frames 30,95` makes stills |
| 4 | `node scripts/reel/encode.mjs` | `media/nawora-reel.mp4` and its cover image |

Needs ffmpeg, and for the sound `pip install numpy scipy soundfile pedalboard pyloudnorm`.
Set `CHROMIUM` or `FFMPEG` to use other builds of those programs.

- **Change the words**: the lists in `bake.mjs` and the scene of the same name in `film.js`, then steps 1, 3 and 4.
- **Change the services on the hill**: `PILLS` in `film.js` and the `p` list in `bake.mjs`.
- **Change timing**: `film.js` for the picture; `sound.py` places each effect at the same second.
- **Look and light**: the shader in `stage.js`.
- Words stay above the buttons that Reels and TikTok lay over the lower right of the picture.
