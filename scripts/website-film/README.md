# "Who's stuck in yours?" (the website film)

A 46 second portrait film (1080 x 1920, 24 fps) for Nawora Innovations' social media. A hundred
marble people click on a hopper stall's ad; a slow, confusing website loses all but one of them.
Nawora turns the lights on and everyone gets through. The marbles end up as the logo.

Everything is made by these scripts: the 3D set and characters (Blender), the motion, the
captions, the narrator, the music and the effects. Nothing is stock footage.

| Step | Script | Makes |
| --- | --- | --- |
| Fonts | `fonts.py` | The three Archivo weights, cut from `scripts/brand/fonts`. |
| Logo lettering | `wordmark.cjs` | "Nawora INNOVATIONS" for the end card, from `public/brand`. |
| Narration | `voice.py` | Speaks `script.json` with the Kokoro voice model (open weights, Apache-2.0). |
| Sound | `sound.py` | Original score (FluidR3 soundfont), synthesised effects, the mix at -14 LUFS. |
| Picture | `render.sh` | Runs `shots.py` for every shot: 720 x 1280 linear renders, about 2.5 hours on 4 CPU cores. |
| Film | `assemble.py` | Grade, scale to 1080 x 1920, camera whips, the light switch, captions, encode. |

## Running it

Python 3.11 or newer, Node with Playwright, `ffmpeg`, `fluidsynth` and `fluid-soundfont-gm`.

```sh
cd scripts/website-film
pip install bpy==5.1.2 numpy opencv-python-headless openexr pillow fonttools \
            kokoro-onnx soundfile scipy pedalboard mido pyloudnorm

# the voice model, from huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX
mkdir -p .build/model && cd .build/model
base=https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main
curl -L -o k.onnx $base/onnx/model.onnx
curl -LO $base/voices/bm_george.bin && curl -LO $base/voices/bf_emma.bin
cd ../..

python fonts.py && node wordmark.cjs
python voice.py .build/model && python sound.py
./render.sh .build/frames                      # can be stopped and run again
mkdir -p out && python assemble.py .build/frames .build/sound.wav out/nawora-website-film.mp4
```

`.build/` and `out/` are not committed.

## Changing things

- **The words**: `script.json` (what is said, and when) and `CAPTIONS` in `captions.py` (what is
  written). After changing either, run `voice.py`, `sound.py` and `assemble.py`; no new render.
- **A single word that sounds odd**: give the line a `from` sentence and a `part` number, and it is
  cut out of the longer sentence (see "Fast.").
- **A shot**: each is one function in `shots.py`, timed in `shots_table.py`. Delete that shot's
  `.exr` files and run `render.sh` again.
- **Checking before a long render**: `python still.py <folder> 360 640 8 sale:23.6` renders one
  finished frame; `python shots.py <shot> 270 480 3 12 <folder>` then
  `python sheet.py <folder> sheet.png <shot>` gives a contact sheet.

The hopper stall, its prices, the "5% off" pop-up and the loading signs are made up. The film
names no real business and makes no measured claim about speed or sales.
