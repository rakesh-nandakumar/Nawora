# The Legend of Senkadagala: a vertical reel

An 88-second film (1080 × 1920, 24 fps) for Reels, TikTok, Shorts and Facebook: a Sri Lankan folk
legend first, Nawora only in the last seconds. Sinhala narration, English subtitles.

The story follows *A Legend of Kandy*, no. 76 in H. Parker, *Village Folk-Tales of Ceylon*, vol. II
(1914). It is folklore, and the film says so on its title card.

| Step | Script | Makes |
| --- | --- | --- |
| 1. Narration | `voice.py` | Speaks `narration.json` with a Sinhala computer voice (a guide only) and records when each line starts. |
| 2. Pictures | `stills.py` | Character sheets, then the opening frame of every shot in `shots.py`, matched to the sheets (FLUX.2 [klein] 4B, Apache-2.0). |
| 3. Motion | `animate.py` | Moves each frame for 1.4 to 1.7 seconds (FastWan 2.2 5B, Apache-2.0). A shot without a clip uses its still with a slow camera move. |
| 4. Sound | `sound.py` | Score, effects and mix at -14 LUFS, plus separate voice, music and effects files. |
| 5. Film | `film.py` | Cut, grade, words on screen, subtitles, the search and the logo. |

`cut.py` holds the edit. Every time in it is tied to a narration line, so a new narrator re-times the
picture, words, music and effects. Everything generated goes to `.build/`, which is not committed.

## Using a human narrator

Record one file per line, named after its id in `narration.json` (`1a.wav`, `1b.wav`, … `8d.wav`;
mp3, m4a and flac work too), then:

```sh
python3 voice.py --folder recorded/ && python3 sound.py && python3 film.py
```

Lines without a recording keep the guide voice, so a partial set can be tried.

## Running it

```sh
pip install edge-tts torch diffusers transformers accelerate safetensors sentencepiece ftfy soundfile pyloudnorm pedalboard scipy mido pillow numpy
sudo apt-get install ffmpeg fluidsynth fluid-soundfont-gm

python3 voice.py && python3 stills.py && python3 animate.py && python3 sound.py && python3 film.py
```

About 16 GB of memory is enough. On a 4-core server a still takes about 2 minutes and a clip about 9;
a graphics card is far quicker. `python3 film.py --still 30.5 out.png` shows one moment.

## Changing things

- **Words**: `narration.json` (`*stars*` mark highlighted words). After changing only the English, run
  `voice.py --text` and `film.py`.
- **One shot**: edit it in `shots.py`, then `stills.py NAME --seed 5` and `animate.py NAME`.
- **Another language**: `film.py --clean` leaves out the subtitles and big words; `VOICE=0 python3
  sound.py` writes the sound without the narrator.

## Before publishing

- Replace the guide voice with a person.
- Switch on the "AI-generated" label when posting: TikTok, Meta and YouTube ask for it on realistic AI scenes.

## Photo credit

The Temple of the Tooth shot is a real photograph under CC BY 2.0. Put this in every caption or pinned comment:
`Kandy photo: Koshy Koshy, CC BY 2.0` (details in `photos/CREDITS.md`).
