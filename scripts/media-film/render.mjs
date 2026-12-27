// Draws every frame to .build/frames (carries on where it stopped), then encodes the film with its sound.
//   node render.mjs            WORKERS=4 by default     FROM=28 TO=32 redraws only those seconds
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync } from 'node:fs';
import { cpus } from 'node:os';
import { resolve } from 'node:path';
import { launch } from './browser.mjs';
import { serve, open, repo } from './serve.mjs';
const dir = resolve(repo, 'scripts/media-film/.build/frames'), film = JSON.parse(readFileSync(resolve(repo, 'scripts/media-film/film.json')));
const { FROM, TO, WORKER } = process.env, W = Number(process.env.WORKERS ?? Math.min(4, cpus().length)), total = Math.round(film.end * film.fps);
const name = (i) => resolve(dir, `${String(i).padStart(5, '0')}.png`);
mkdirSync(dir, { recursive: true });
if (WORKER === undefined) {
	const t0 = Date.now();
	const codes = await Promise.all(Array.from({ length: W }, (_, k) => new Promise((ok) => spawn(process.execPath, [process.argv[1]], { env: { ...process.env, WORKER: k, WORKERS: W }, stdio: 'inherit' }).on('exit', ok))));
	const missing = Array.from({ length: total }, (_, i) => i).filter((i) => !existsSync(name(i)));
	if (codes.some(Boolean) || missing.length) { console.error(`stopped: ${missing.length} frames missing`); process.exit(1); }
	console.log(`frames done in ${((Date.now() - t0) / 60000).toFixed(1)} min`);
	const out = resolve(repo, 'social/nawora-media-film.mp4'); mkdirSync(resolve(out, '..'), { recursive: true });
	execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(film.fps), '-i', `${dir}/%05d.png`, '-i', `${dir}/../mix.wav`, '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-profile:v', 'high', '-crf', '19', '-maxrate', '6500k', '-bufsize', '13M', '-g', '60', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-t', String(film.end), '-movflags', '+faststart', out], { stdio: 'inherit' });
	console.log('wrote', out);
} else {
	const s = await serve(), b = await launch(), page = await open(b, s.url), redo = FROM !== undefined;
	for (let i = Number(WORKER); i < total; i += W) {
		if (redo ? i < FROM * film.fps || i >= TO * film.fps : existsSync(name(i))) continue;
		await page.evaluate((t) => window.render(t), i / film.fps); await page.screenshot({ path: name(i) + '.tmp', type: 'png' }); renameSync(name(i) + '.tmp', name(i));
	}
	await b.close(); s.close();
}
