/**
 * Settings shared by the hero video's render and encode steps (see README.md).
 * The site reads the result from public/video/hero/manifest.json.
 */
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
/** Rendered frames and the lossless masters (git-ignored). */
export const BUILD = resolve(ROOT, 'scripts/hero-video/.build');
/** What the site serves. */
export const OUT = resolve(ROOT, 'public/video/hero');
export const AUDIO = resolve(ROOT, 'public/audio/nawora-pitch.mp3');
/** A full ffmpeg build (libx264, libsvtav1, aac): set FFMPEG to its path if it is not on PATH. */
export const FFMPEG = process.env.FFMPEG || 'ffmpeg';

/** Frames per second of the master and of every video. */
export const FPS = 60;
/** Seconds of the opening (the mark stitched and lit) before the film and its soundtrack start. Whole seconds keep the red dot's heartbeat on the music. */
export const OFFSET = 4;
/** Film seconds at which the video ends: the music has rung out (110.5) and the last frame has settled, between heartbeats. */
export const TAIL = 111.5;
export const DURATION = OFFSET + TAIL;
export const FRAMES = Math.round(DURATION * FPS);
/** Frames per master segment: a render can stop and pick up where it left off. */
export const SEGMENT = 600;

/**
 * The two pictures. `css` is the page size the film is laid out for (its shape decides the framing:
 * the scene frames portrait screens differently). Each is drawn at `pixelRatio` times that and
 * captured at `shot` times it: twice as many pixels drawn as kept, each way, so every kept pixel is
 * the average of four (clean edges, no shimmer). The master is the capture size, the largest video.
 * `bloomRatio` sizes the glow as on a live page.
 */
export const ORIENTS = {
	landscape: { css: [1920, 1080], pixelRatio: 8 / 3, shot: 4 / 3, bloomRatio: 1.5 }, // drawn 5120x2880, kept 2560x1440
	portrait: { css: [540, 960], pixelRatio: 4, shot: 2, bloomRatio: 2 }, // drawn 2160x3840, kept 1080x1920
};
/**
 * Grain at render size, as a dither: under one step of 8-bit colour, it keeps the dark glows from
 * banding once the frame is scaled down, and the encoder spends almost nothing on it. (Live, the
 * scene uses 0.045 as a film grain; in a video that much costs a lot of bits for nothing.)
 * HV_GRAIN overrides it and HV_TAG renders into another folder, to compare looks.
 */
export const GRAIN = Number(process.env.HV_GRAIN ?? 0.006);
export const TAG = process.env.HV_TAG ?? '';
/** The screens' canvases, at this multiple of their live size. */
export const TEX_SCALE = 2;
