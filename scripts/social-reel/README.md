# The reel: “Ask a person to draw a circle”

A 47-second portrait film (1080 × 1920, 30 fps) for Nawora Innovations' Instagram, TikTok and Facebook.
A person draws one wobbly red circle, a machine draws a million perfect ones, and at the end they
come together: the machine's circles make the N of the logo, and the one drawn by hand is its red dot.

The finished files are in `social/` at the top of the repository.

| Step | File | Makes |
| --- | --- | --- |
| The words | `script.json` | Each line and the pause after it |
| 1. Narration | `voice.py` | Speaks the lines (Kokoro voice model, the same voice as the website film) and finds when each word is said: `timeline.json` |
| 2. Artwork | `prep.py` | Cuts out the raw woodcuts, maps them to the Nawora palette and makes their animation frames: `art/` |
| 3. Picture | `film.js`, `kit.js`, `render.mjs` | Draws every frame in headless Chromium: `.build/video.mp4` |
| 4. Sound | `sound.py` | An original score written on the cuts, the drawing sounds and the mix: `.build/mix.wav` |
| 5. Finish | `finish.sh` | Joins picture and sound, and makes the cover: `social/` |

```sh
pip install kokoro-onnx faster-whisper soundfile pedalboard scipy mido pyloudnorm pillow
sudo apt-get install fluidsynth fluid-soundfont-gm ffmpeg

python3 voice.py <kokoro folder> <faster-whisper small.en folder>   # only after changing the words
python3 prep.py <folder with the raw pictures>                      # only after changing the pictures
node render.mjs && python3 sound.py && ./finish.sh
```

- `node render.mjs --at 12,28 out` draws single frames, to check a look. Open `film.html#play` on the render server to watch it live.
- The picture and the sound both follow `timeline.json`, so after a change to the words everything lands on them again.
- The woodcuts were made with FLUX.2 [klein] 4B (open weights, Apache 2.0) from the prompts in `art/prompts.json`;
  `art/erase.json` marks the slips that were painted out. The chalk, the machine's circles, the websites, the type and all movement are drawn in code.
- The logo on the end card is the approved artwork, `public/brand/nawora-stacked-on-light.svg`.
- Invoice numbers, stock counts and times on screen are made-up examples.
