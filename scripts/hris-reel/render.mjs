/**
 * Draws the reel frame by frame (film.html) and encodes it.
 *   node scripts/hris-reel/render.mjs --frames 2,8.5,20   stills (seconds) into .build/stills
 *   node scripts/hris-reel/render.mjs [--fps 60] [--workers 4]   the whole film, with .build/mix.wav if it is there
 */
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, extname, sep } from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
const { chromium } = createRequire(import.meta.url)('playwright');
const HERE = import.meta.dirname, ROOT = resolve(HERE, '../..'), LANG = process.env.REEL_LANG || '', BUILD = resolve(HERE, '.build', LANG);          // '' is Sinhala, 'en' English
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const FPS = +arg('--fps', 60), WORKERS = +arg('--workers', 4), FFMPEG = process.env.FFMPEG || 'ffmpeg';
mkdirSync(resolve(BUILD, 'stills'), { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const srv = createServer((q, r) => {
	const f = resolve(ROOT, '.' + decodeURIComponent(new URL(q.url, 'http://x').pathname));
	if (!f.startsWith(ROOT + sep) || !existsSync(f)) return r.writeHead(404).end();
	r.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' }).end(readFileSync(f));
}).listen(0, '127.0.0.1');
await once(srv, 'listening');
const url = `http://127.0.0.1:${srv.address().port}/scripts/hris-reel/film.html?lang=${LANG}`;
async function open() {
	const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
	p.on('pageerror', (e) => console.error('[page]', e.message)); p.on('console', (m) => m.type() === 'error' && console.error('[page]', m.text()));
	await p.goto(url); await p.waitForFunction(() => window.ready, null, { timeout: 60000 });
	const cdp = await p.context().newCDPSession(p);
	const shot = async (t, format = 'jpeg') => { await p.evaluate((x) => window.seek(x), t); return Buffer.from((await cdp.send('Page.captureScreenshot', { format, ...(format === 'jpeg' ? { quality: 97 } : {}), optimizeForSpeed: true })).data, 'base64'); };
	return { b, p, shot };
}
const run = (a) => new Promise((ok, no) => spawn(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', ...a], { stdio: 'inherit' }).on('close', (c) => (c ? no(new Error('ffmpeg ' + c)) : ok())));
const first = await open(), film = await first.p.evaluate(() => window.film);
writeFileSync(resolve(BUILD, 'film.json'), JSON.stringify(film));
const stills = arg('--frames');
if (stills) {
	for (const t of stills.split(',')) writeFileSync(resolve(BUILD, 'stills', `${(+t).toFixed(2).padStart(6, '0')}.jpg`), await first.shot(+t));
	await first.b.close();
} else {
	const total = Math.round(film.duration * FPS), t0 = Date.now(); let done = 0;
	await Promise.all(Array.from({ length: WORKERS }, async (_, k) => {
		const a = Math.floor((k * total) / WORKERS), z = Math.floor(((k + 1) * total) / WORKERS), o = k ? await open() : first;
		const ff = spawn(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', `${FPS}`, '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '8', '-pix_fmt', 'yuv420p', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', resolve(BUILD, `part${k}.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] });
		for (let n = a; n < z; n++) { if (!ff.stdin.write(await o.shot(n / FPS))) await once(ff.stdin, 'drain'); if (++done % 600 === 0) console.log(`${done}/${total}  ${((Date.now() - t0) / done).toFixed(0)} ms/frame`); }
		ff.stdin.end(); await once(ff, 'close'); await o.b.close();
	}));
	writeFileSync(resolve(BUILD, 'parts.txt'), Array.from({ length: WORKERS }, (_, k) => `file part${k}.mp4`).join('\n'));
	const mix = resolve(BUILD, 'mix.wav'), au = existsSync(mix);
	await run(['-f', 'concat', '-i', resolve(BUILD, 'parts.txt'), ...(au ? ['-i', mix, '-c:a', 'aac', '-b:a', '256k'] : []), '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', '-t', `${film.duration}`, resolve(BUILD, `nawora-hris-reel${LANG && '-' + LANG}.mp4`)]);
	console.log('done in', ((Date.now() - t0) / 60000).toFixed(1), 'min');
}
srv.close();
