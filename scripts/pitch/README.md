# The home hero's soundtrack

The home page hero is a narrated film: the camera, the narrator and the music
share one timeline. These scripts make that timeline
(`src/scripts/thread/film.json`) and the sound file (`public/audio/nawora-pitch.mp3`).
The film is then rendered with that sound into the hero's video by
`scripts/hero-video` (see its README).

| Step | Script | Makes |
| --- | --- | --- |
| 1. Narration | `gen_vo.py` | Speaks each chapter's lines from `script.json` with the Kokoro voice model (open weights, Apache-2.0), with set pauses between sentences. |
| 2. Timeline | `timeline.py` | Works out where the camera is at each second: a smooth move to each chapter, a slow pass while it is explained, and the finale timed so the red dot lands on the music's big hit as "One team" is said. Writes `src/scripts/thread/film.json`. |
| 3. Music and mix | `compose.py` | An original score at 120 BPM, arranged chapter by chapter on the timeline (piano, strings, pad and glockenspiel from the FluidR3 General MIDI soundfont; drums, bass, plucks and synths synthesised). The music ducks under the voice; it is mastered to -16 LUFS and written as a 112 kbps mp3. |

## Running it

```sh
pip install kokoro-onnx soundfile pedalboard scipy mido pyloudnorm
sudo apt-get install fluidsynth fluid-soundfont-gm ffmpeg

mkdir -p scripts/pitch/.build/model && cd scripts/pitch/.build/model
curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
cd ..

python3 gen_vo.py      # narration
python3 timeline.py    # film.json for the site
python3 compose.py     # public/audio/nawora-pitch.mp3 (REPORT=1 prints the voice/music balance)
```

Run all three after changing the words: the timeline follows the length of what is said.
Then make the video again (`npm run video:render && npm run video:encode`).

## Changing things

- **The words**: `script.json`, `chapters[].lines`: each line is `[text, pause after it in seconds]`.
  Acronyms read letter by letter are written spaced (`S E O`); captions show them joined (`SEO`).
- **The voice**: `voice` in `script.json` (`af_heart` now). Others: `af_bella`, `am_michael`, `am_fenrir`,
  `bm_george`, `bf_emma`, … (see the Kokoro voice list). `VOICE=am_michael python3 gen_vo.py` tries one.
- **How "Nawora" is said**: `say` in `script.json` maps the model's phonemes to the house pronunciation
  (now stressed on the second syllable, "nuh-WOR-uh").
- **A recorded voice or a licensed music track**: keep the timings in `.build/film.json`
  (`lines[].t` is when each line starts) and replace `public/audio/nawora-pitch.mp3` with a mix
  of the same length, then make the video again.
