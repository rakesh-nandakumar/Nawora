# The Nawora Media film

A 58-second portrait film (1080 × 1920, 30 fps) for Reels, TikTok, Shorts and Stories:
`social/nawora-media-film.mp4` (cover image beside it). Everything in it is made here: the script, the pictures,
the motion, the music and the sound effects. The voice is the Kokoro voice model.

| Step | File | Makes |
| --- | --- | --- |
| 1. Voice | `voice.py` | Speaks every line of `script.json` and notes when each word starts. |
| 2. Pictures | `posts.mjs` | The example posts, and the crops of the site's own photos. |
| 3. Sound | `sound.py` | The score, the sound effects and the mix (-14 LUFS). |
| 4. Film | `render.mjs` | Draws every frame of `film.html`, then joins picture and sound. |

- `film.json`: when each line is spoken, and when the background changes (ink, red, paper).
- `worlds.js`: the three backgrounds and the halftone wipe. `engine.js`: motion, and the words with their neon ring.
- `scenes.js`, `scenes2.js`: the eleven scenes. `parts.js`: the phone, the post cards, the icons.

## Making it again

```sh
npm ci
pip install kokoro-onnx soundfile onnxruntime scipy mido pedalboard
sudo apt-get install fluidsynth fluid-soundfont-gm ffmpeg

cd scripts/media-film
python3 voice.py <model folder>     # only after changing the words
node posts.mjs
python3 sound.py                    # after changing film.json or the words
node render.mjs                     # about 10 minutes on 4 cores; it carries on where it stopped
```

- The model folder holds `voices-v1.0.bin` and `kts.onnx`: the Kokoro v1.0 model exported with its
  phoneme durations as a second output.
- `posts.mjs` uses 4× enlargements of two photos (`pack.jpg`, `chat.jpg`, made with Real-ESRGAN) when they
  are in `.build/photos/`, and the site's own smaller files when they are not.
- To look at single moments while working: `node stills.mjs /tmp/stills 3.2 15.8 52.6`
- After changing one scene, redraw only its seconds: `FROM=28 TO=32 node render.mjs`
