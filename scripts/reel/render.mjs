/**
 * Renders the reel frame by frame in headless Chromium, on the film's own clock.
 *
 *   node scripts/reel/render.mjs                        every missing segment, then .build/picture.mkv
 *   node scripts/reel/render.mjs --frames 30,95,200     PNG stills into .build/stills
 *   node scripts/reel/render.mjs --workers 3 --force
 *
 * CHROMIUM and FFMPEG can point at other builds of those programs.
 */
import http from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const HERE = fileURLToPath(new URL('.', import.meta.url)), BUILD = resolve(HERE, '.build'), FFMPEG = process.env.FFMPEG ?? 'ffmpeg';
const FRAMES = 900, SEGMENT = 50, W = 1080, H = 1920;
const args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const FILES = { '/': 'page.html', '/stage.js': 'stage.js', '/film.js': 'film.js', '/glyphs.json': '.build/glyphs.json', '/plex.ttf': '../brand/fonts/IBMPlexMono-Medium.ttf' };
const TYPE = { html: 'text/html', js: 'text/javascript', json: 'application/json', ttf: 'font/ttf' };

/** A page with its own small server, which hands each finished frame's pixels to sink(). */
async function open() {
	const w = { sink: null };
	const server = http.createServer((req, res) => {
		if (req.method === 'POST') { const parts = []; req.on('data', (d) => parts.push(d)); req.on('end', async () => { await w.sink?.(Buffer.concat(parts)); res.end(); }); return; }
		const f = FILES[req.url]; if (!f) { res.writeHead(404).end(); return; } res.setHeader('content-type', TYPE[f.split('.').pop()]); res.end(readFileSync(resolve(HERE, f)));
	}).listen(0, '127.0.0.1');
	await once(server, 'listening');
	w.browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
	w.page = await w.browser.newPage({ viewport: { width: W, height: H } }); w.page.on('pageerror', (e) => console.error('page:', e.message)); w.page.on('console', (m) => m.type() === 'error' && console.error('page:', m.text()));
	await w.page.goto(`http://127.0.0.1:${server.address().port}/`); await w.page.waitForFunction('window.ready', null, { timeout: 60000 });
	w.close = async () => { await w.browser.close(); server.close(); };
	return w;
}
const run = async (a) => { const p = spawn(FFMPEG, ['-v', 'error', '-y', ...a], { stdio: ['ignore', 'inherit', 'inherit'] }); const [c] = await once(p, 'close'); if (c) throw new Error('ffmpeg failed'); };
mkdirSync(resolve(BUILD, 'stills'), { recursive: true });
const workers = Number(opt('--workers') ?? 3), t0 = Date.now();

if (opt('--frames')) {
	const list = opt('--frames').split(',').map(Number), next = () => list.shift();
	await Promise.all(Array.from({ length: Math.min(workers, list.length) }, async () => {
		const w = await open(); let f;
		while ((f = next()) !== undefined) { const url = await w.page.evaluate((n) => { window.frame(n); return document.getElementById('out').toDataURL('image/png'); }, f); writeFileSync(resolve(BUILD, 'stills', `${String(f).padStart(4, '0')}.png`), Buffer.from(url.split(',')[1], 'base64')); }
		await w.close();
	}));
} else {
	const seg = (s) => resolve(BUILD, `seg-${String(s).padStart(2, '0')}.mkv`), all = Array.from({ length: Math.ceil(FRAMES / SEGMENT) }, (_, s) => s);
	const pick = opt('--segments')?.split(',').map(Number), list = all.filter((s) => (pick ? pick.includes(s) : args.includes('--force') || !existsSync(seg(s))));
	await Promise.all(Array.from({ length: Math.min(workers, list.length) }, async () => {
		const w = await open(); let s;
		while ((s = list.shift()) !== undefined) {
			const tmp = seg(s).replace('.mkv', '.part.mkv');
			const ff = spawn(FFMPEG, ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', '60', '-i', '-', '-vf', 'vflip', '-c:v', 'libx264rgb', '-crf', '0', '-preset', 'ultrafast', tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
			w.sink = async (b) => { if (!ff.stdin.write(b)) await once(ff.stdin, 'drain'); };
			for (let f = s * SEGMENT; f < Math.min(FRAMES, (s + 1) * SEGMENT); f++) await w.page.evaluate((n) => window.send(n), f);
			ff.stdin.end(); const [c] = await once(ff, 'close'); if (c) throw new Error(`segment ${s} failed`); renameSync(tmp, seg(s)); console.log(`segment ${s} done, ${Math.round((Date.now() - t0) / 1000)} s`);
		}
		await w.close();
	}));
	if (all.every((s) => existsSync(seg(s)))) { writeFileSync(resolve(BUILD, 'list.txt'), all.map((s) => `file '${seg(s)}'`).join('\n')); await run(['-f', 'concat', '-safe', '0', '-i', resolve(BUILD, 'list.txt'), '-c', 'copy', resolve(BUILD, 'picture.mkv')]); }
}
console.log(`${Math.round((Date.now() - t0) / 1000)} s`);
