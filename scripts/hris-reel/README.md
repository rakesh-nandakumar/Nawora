# The Nawora HRIS reel

A vertical film (1080×1920, 60 fps) with a spoken Sinhala narration, captions, an original score and sound
effects. Everything follows the narration: change the words or the voice, run the steps again, and the
picture, the captions and the music are timed to it.

| Step | Script | Makes |
| --- | --- | --- |
| 1. Words | `script.json` | Each line: `say` (what is spoken), `show` (the caption, word for word with `say`; `*word*` is lit red), the pause after it, and its `rate` and `pitch`. `pron` spells English words and acronyms the way they are said. |
| 2. Voice | `gen_vo.py` | `.build/vo/<id>.wav`, and when each word starts. |
| 3. Timing | `timing.py` | `timing.json`, which the picture reads. |
| 4. Picture | `film.html`, `film.js`, `film.css` | The film as a page: `window.seek(t)` draws any moment. |
| 5. Sound | `score.py` | `.build/mix.wav`: music (its drop falls on the logo), effects and voice, at -14 LUFS. |
| 6. Render | `render.mjs` | `.build/nawora-hris-reel.mp4`. |

```sh
pip install edge-tts praat-parselmouth numpy scipy soundfile pedalboard pyloudnorm mido
sudo apt-get install ffmpeg fluidsynth fluid-soundfont-gm

python3 gen_vo.py && python3 timing.py
node render.mjs --frames 1        # also writes .build/film.json, the cues score.py needs
python3 score.py
node render.mjs                   # --frames 8,20.5 draws stills at those seconds instead
```

## English

Set `REEL_LANG=en` on every step above. It reads `script.en.json` (voice `en-US-AndrewMultilingualNeural`),
writes `timing.en.json`, and keeps its build files and `nawora-hris-reel-en.mp4` in `.build/en`.
The picture is keyed to the Sinhala word order, so each English line that drives an animation carries
`cues`: `{"Sinhala word index": English word index}`. Check them when you reword a line.
`pron` has "Navora" because that is what makes this voice say the name right.

## The voice

- `gen_vo.py` uses Microsoft's neural Sinhala voices (`si-LK-SameeraNeural`, or `si-LK-ThiliniNeural` with
  `VOICE=`). By default they come through `edge-tts`, the unofficial route to Edge's Read Aloud. **For paid
  advertising, use the licensed route**: set `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION`
  (this path is written but has not been run yet).
- **A recorded narrator**: save each line as `.build/vo/<id>.wav`, delete that line's `.json`, and start again
  from `timing.py`. Words are then spread evenly over each recording.

## What it claims

Only what the HRM page on the site says. Names and figures on the screens are samples. The film gives
`nawora.lk` and no phone number: the one in `src/config/site.ts` is a digit short.

## Credits

Map of Sri Lanka: [svg-maps](https://github.com/VictorCazanave/svg-maps), CC BY 4.0 (made into dots).
Noto Sans Sinhala: SIL Open Font License 1.1. GSAP: its standard licence.
