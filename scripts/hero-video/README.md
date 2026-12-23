# The home hero's video

The home page hero is a narrated film. It used to be drawn live in the browser
with WebGL. That was heavy: it slowed the page, made scrolling sluggish and
dropped resolution on most machines. The same film is now rendered offline,
frame by frame, into a video, and the page just plays the video.

| Part | Where |
| --- | --- |
| The film (3D scene, camera, stations) | `src/scripts/thread/scene.ts`, `world.ts`, `screens.ts`, `logo.ts` |
| Its timeline and soundtrack | `src/scripts/thread/film.json`, `public/audio/nawora-pitch.mp3` (made by `scripts/pitch`) |
| The words and labels laid over the video | `src/components/home/ThreadHero.astro`, `src/scripts/thread-hero.ts` |
| What the page plays | `public/video/hero/` and `src/scripts/thread/video.json`, made here |

## Making the video

You need a full ffmpeg build with libsvtav1, libx265 and libx264, for example the "gpl" build from
https://github.com/BtbN/FFmpeg-Builds/releases. Put it on PATH or set `FFMPEG` to its path. The
render uses the Playwright Chromium that is already installed for the project, and the GPU.

```sh
npm run video:render    # ~30 min: lossless masters in scripts/hero-video/.build (about 20 GB, git-ignored)
npm run video:encode    # ~30 min: public/video/hero/* and src/scripts/thread/video.json
```

Both steps pick up where they left off. `render.mjs` only renders missing segments, and `encode.mjs`
only re-encodes what is older than its master. Pass `--force` to either one to redo everything.
Delete `scripts/hero-video/.build` when you are done to free the disk space.

Run both steps again whenever the film changes: the scene, the timeline or the soundtrack.

## How it works

- **render.mjs** serves `capture.html` with Vite and opens it in headless Chromium. `capture.ts`
  builds the scene and draws one frame at a time on the film's own clock, not the wall clock, so
  every frame is exact however long it takes. Each frame is drawn at twice the size it is kept, each
  way (5120×2880 for a 2560×1440 landscape master, 2160×3840 for a 1080×1920 portrait master), so
  every kept pixel is the average of four: clean edges, no shimmer. Several browsers render in
  parallel. Each one first steps the story forward without drawing until it reaches its share.
- **The video's timeline**: 4 s of opening (the mark is stitched and its red dot ignites), then the
  film and its soundtrack from `film.json`, then the last frame settling while the music rings out:
  115.5 s at 60 frames a second.
- **encode.mjs** makes, for each shape (landscape, and portrait for phones):
  AV1 (2560×1440 and 1920×1080, or 1080×1920), HEVC (Apple devices without AV1), and H.264 that
  plays anywhere, at 1080p60 and a small 720p30 for slow connections. It also exports the last frame as a still, for the hero once
  the story has been watched, and the lit mark as a poster for when a browser won't autoplay.
  File names carry a content hash, so `vercel.json` caches `/video/` for a year.
- **The label track**: while rendering, each frame records where the labels pinned to the scene are
  on the picture, and how the camera turns. The page reads this (30 samples a second) to place its
  HTML labels and to move the words with the camera. Text stays sharp at any size and is still real
  text for search engines and screen readers.
- **The page** (`thread-hero.ts`) picks the shape from the screen (portrait below 0.9 width/height),
  the size from the screen's pixels and the connection, and the codec from what the browser decodes
  smoothly. It starts the film muted (browsers require that); the first click, tap or key press
  turns the sound on. It pauses when the hero is scrolled out of view or the tab is hidden.

`node scripts/hero-video/render.mjs landscape --frames 0,1500` renders single PNG stills into `.build/<shape>/`, to check a look without rendering everything.
`node scripts/hero-video/encode.mjs --test 5` encodes master segment 5 at every setting and prints sizes
and VMAF scores.
