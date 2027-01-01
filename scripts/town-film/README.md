# The town film ("huss, huss, huss")

A 75-second vertical film (1080×1920, 30 fps) for Nawora Media in the style of the block-character
"In this town…" story videos: a flat, sped-up narrator, one word on screen at a time, and a chant.
It is a mystery for the first 51 seconds. Nothing on screen or in the sound hints at a company until
somebody in the dark says "We can see you" and the lights come on in our studio.

> In this town, there is only one rule. Never open the red door.

Nothing in it comes from the original meme. The story, the characters, the music, the chant and the
sound effects are made here, so it is safe to run as an advert.

| Step | Script | Makes |
| --- | --- | --- |
| 1. Narrator | `vo.py` | Speaks `script.json` with the Kokoro voice `am_adam` (open weights, Apache-2.0), a whole paragraph at a time, then speeds it up ×1.34 so the pitch rises too. That is the sound of the trend. Also notes when each word is said (faster-whisper). |
| 2. Chant | `husses.py` | The "huss" takes. |
| 3. Crowd | `crowd.py` | A dozen voices chatting, heard from across the street. |
| 4. Timeline | `timeline.py` | One clock for everything, at 108 BPM: lines, chants on the beat, the silence, the moment the lights come on. |
| 5. Music, effects, mix | `score.py` | An original score and effects on that clock, kept well under the voice, mastered to −14 LUFS. |
| 6. Picture | `src/`, `render.mjs` | The town in three.js, drawn frame by frame in headless Chromium. The sign's bulbs are read from `public/brand/nawora-media-symbol-on-dark.svg`. |

## Running it

```sh
cd scripts/town-film
npm install
pip install kokoro-onnx faster-whisper soundfile pedalboard scipy mido pyloudnorm librosa
sudo apt-get install fluidsynth fluid-soundfont-gm ffmpeg

mkdir -p .build/model/whisper && cd .build/model
curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
for f in config.json model.bin tokenizer.json vocabulary.txt; do
  curl -L -o whisper/$f https://huggingface.co/Systran/faster-whisper-base.en/resolve/main/$f; done
cd ../..

./make.sh          # everything; or ./make.sh sound, ./make.sh picture
```

The film comes out at `.build/nawora-town.mp4`. The sound takes a few minutes. The picture takes
about 20 minutes on 4 cores (`PARTS=3` slices at once; use more on a bigger machine).

## Changing things

- **The words**: `paragraphs` in `script.json`, each a list of `[id, text]`. Lines in one paragraph are spoken
  in one breath, and a very short line sounds strained on its own, so keep it with its neighbours. The shots in
  `src/film.js` follow the words, so a reworded line keeps its picture as long as the id stays. Run `./make.sh` again.
- **The pauses and chants**: `SEQ` in `timeline.py`. `hit` (the lights), `day` and `card` should land on a bar.
- **Keeping the secret**: before `hit`, the door has no play mark, the sign above it is hidden and the studio is dark.
  Anything added before that point should stay as quiet about us.
- **The cover**: `node cover.mjs cover.png`, after the film is built. `AT` and `TITLE` at the top choose the frame and the words.
- **Checking a change**: `node stills.mjs out.jpg .33 shots:0-12` makes a contact sheet of the first twelve
  shots; `python3 hear.py` writes down what a listener hears in the finished mix; `score.py mix` prints how far the
  music and effects sit below the voice, line by line. Keep effects at least 7 dB below any word they touch.
