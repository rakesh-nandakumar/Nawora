/**
 * Joins the picture and the sound: media/nawora-reel.mp4 (1080×1920, 60 fps, H.264 + AAC, for
 * Instagram, TikTok, Facebook, YouTube Shorts and WhatsApp) and its cover image.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('.', import.meta.url)), OUT = resolve(HERE, '../../media'), B = resolve(HERE, '.build'), FFMPEG = process.env.FFMPEG ?? 'ffmpeg';
const run = (...a) => { if (spawnSync(FFMPEG, ['-v', 'error', '-y', ...a], { stdio: 'inherit' }).status) process.exit(1); };
mkdirSync(OUT, { recursive: true });
run('-i', `${B}/picture.mkv`, '-i', `${B}/sound.wav`, '-map', '0:v', '-map', '1:a',
	'-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv',
	'-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', '17', '-maxrate', '24M', '-bufsize', '30M', '-aq-mode', '3', '-g', '60', '-threads', '4',
	'-c:a', 'aac', '-b:a', '256k', '-t', '15', '-movflags', '+faststart', '-metadata', 'title=Nawora: Behind every better business', `${OUT}/nawora-reel.mp4`);
run('-ss', '14.4', '-i', `${B}/picture.mkv`, '-frames:v', '1', '-q:v', '2', `${OUT}/nawora-reel-cover.jpg`);
