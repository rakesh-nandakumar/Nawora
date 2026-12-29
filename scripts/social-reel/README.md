# The reel: “She has never made the same tea twice”

A 46-second portrait film (1080 × 1920, 30 fps) for Nawora Innovations' Instagram, TikTok and Facebook.
A tea seller pours a tea no one else could make; a machine fills a million identical glasses, each with the same
website on the front. So let machines do the washing-up (invoices, stock counts, midnight messages) and keep your
own hand on the part people come back for. The last drops of tea fall into place as the dots of the logo.

The finished files are in `social/` at the top of the repository.

| Step | File | Makes |
| --- | --- | --- |
| The words | `script.json` | Each line and the pause after it |
| 1. Narration | `voice.py` | Speaks the lines (Kokoro voice model, the same voice as the website film) and finds when each word is said: `timeline.json` |
| 2. Artwork | `prep.py` | Trims the raw woodcuts, paints out slips, brings them to the Nawora palette and makes their animation frames: `art/` |
| 3. Picture | `film.js`, `kit.js`, `render.mjs` | Draws every frame in headless Chromium: `.build/video.mp4` |
| 4. Sound | `sound.py` | An original score written on the cuts, the effects and the mix: `.build/mix.wav` |
| 5. Finish | `finish.sh` | Joins picture and sound, and makes the cover: `social/` |

```sh
pip install kokoro-onnx faster-whisper soundfile pedalboard scipy mido pyloudnorm pillow
sudo apt-get install fluidsynth fluid-soundfont-gm ffmpeg

python3 voice.py <kokoro folder> <faster-whisper small.en folder>   # only after changing the words
python3 prep.py <folder with the raw pictures>                      # only after changing the pictures
node render.mjs && python3 sound.py && ./finish.sh
```

- `node render.mjs --at 12,28 out` draws single frames, to check a look.
- The picture and the sound both follow `timeline.json`, so after a change to the words everything lands on them again.
- The woodcuts were made with FLUX.2 [klein] 4B (open weights, Apache 2.0) from the prompts in `art/prompts.json`;
  `art/spec.json` holds each picture's trim and the slips painted out. The machines, the pouring tea, the steam, the lights, the type and all movement are drawn in code.
- The logo on the end card is the approved artwork, `public/brand/nawora-stacked-on-dark.svg`.
- The people are not real. Invoice numbers, stock counts, prices and messages on screen are made-up examples.
