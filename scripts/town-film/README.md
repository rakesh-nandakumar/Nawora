# The town film ("huss, huss, huss")

An 80-second vertical film (1080×1920, 30 fps) for Nawora Media in the style of the block-character
"In this town…" story videos: a flat, sped-up narrator, one word on screen at a time, and a chant.
It starts as a ghost story and ends at our door.

> In this town, if nobody sees you for seven days… you disappear.

Nothing in it comes from the original meme. The story, the characters, the music, the chant and the
sound effects are made here, so it is safe to run as an advert.

| Step | Script | Makes |
| --- | --- | --- |
| 1. Narrator | `vo.py` | Speaks `script.json` with the Kokoro voice `am_adam` (open weights, Apache-2.0), then speeds it up ×1.34 so the pitch rises too. That is the sound of the trend. |
| 2. Chant | `husses.py` | The "huss" takes. |
| 3. Caption timing | `align.py` | When each word is said (faster-whisper). |
| 4. Timeline | `timeline.py` | One clock for everything, at 108 BPM: lines, chants on the beat, the silence before the customer, the moment the sign lights up. |
| 5. Music, effects, mix | `score.py` | An original score and effects on that clock, ducked under the voice and the chant, mastered to −14 LUFS. |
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

- **The words**: `lines` in `script.json`, each `[id, text, speed]`. The shots in `src/film.js` follow the
  words, so a reworded line keeps its picture as long as the id stays. Run `./make.sh` again.
- **The pauses and chants**: `SEQ` in `timeline.py`.
- **Another voice** (for example ElevenLabs "Adam"): save each line as `.build/vo/<id>.wav`, 24 kHz mono,
  then run the steps from `align.py` on.
- **The cover**: `node cover.mjs cover.png`, after the film is built. `AT` and `TITLE` at the top choose the frame and the words.
- **Checking a change**: `node stills.mjs out.jpg .33 shots:0-12` makes a contact sheet of the first twelve
  shots; `python3 hear.py` writes down what a listener hears in the finished mix.
