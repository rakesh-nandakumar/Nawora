/**
 * Renders the hero film to lossless master segments, frame by frame, on the GPU.
 *
 *   node scripts/hero-video/render.mjs landscape              every missing segment, in parallel workers
 *   node scripts/hero-video/render.mjs portrait --force       all of them again
 *   node scripts/hero-video/render.mjs landscape --workers 3  how many browsers draw at once (default 4)
 *   node scripts/hero-video/render.mjs landscape --frames 0,240,2400   stills only (PNG), to check a look
 *   node scripts/hero-video/render.mjs landscape --profile 3300,30     times 30 frames from frame 3300
 *
 * A Vite server serves capture.html, which builds the scene from src/scripts/thread; headless
 * Chromium draws each frame on the film's clock, twice as large each way as it is kept, and the
 * page is screenshotted at the kept size (see ORIENTS; on Windows the GPU is used through ANGLE/D3D11). Frames are piped to ffmpeg as PNG and
 * kept as lossless RGB in .build/<orient>/seg-NNN.mkv, with each frame's notes (labels in view,
 * camera turn) beside them in seg-NNN.json.
 *
 * The scene keeps state from frame to frame, so a worker first steps the story, without drawing
 * it, up to its first frame.
 */
import { mkdirSync, existsSync, writeFileSync, renameSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { ROOT, BUILD, FFMPEG, FPS, OFFSET, FRAMES, SEGMENT, ORIENTS, GRAIN, TEX_SCALE, TAG } from './config.mjs';

const args = process.argv.slice(2);
const orient = args.find((a) => a in ORIENTS);
if (!orient) {
	console.error(`usage: render.mjs <${Object.keys(ORIENTS).join('|')}> [--force] [--workers n] [--frames a,b] [--segments a,b] [--profile from,count]`);
	process.exit(1);
}
const opt = (name) => {
	const i = args.indexOf(name);
	return i >= 0 ? args[i + 1] : undefined;
};
const force = args.includes('--force');
const worker = args.includes('--worker');
const stills = opt('--frames')?.split(',').map(Number);
const profile = opt('--profile')?.split(',').map(Number);
const only = opt('--segments')?.split(',').map(Number);
const workers = Math.max(1, Number(opt('--workers') ?? 4));
const O = ORIENTS[orient];
const dir = resolve(BUILD, orient + TAG);
mkdirSync(dir, { recursive: true });

const segFile = (s) => resolve(dir, `seg-${String(s).padStart(3, '0')}.mkv`);
const segments = [];
for (let s = 0; s * SEGMENT < FRAMES; s++) {
	if (only && !only.includes(s)) continue;
	if (!worker && !force && existsSync(segFile(s))) continue;
	segments.push({ s, file: segFile(s), from: s * SEGMENT, to: Math.min(FRAMES, (s + 1) * SEGMENT) });
}

/* the parent: shares the missing segments out between workers ------------------------------ */
if (!stills && !profile && !worker) {
	if (!segments.length) {
		console.log(`${orient}: every segment is rendered (--force to render again)`);
		process.exit(0);
	}
	// later segments cost more to reach (the story is stepped up to them), so the groups are contiguous
	const n = Math.min(workers, segments.length);
	const groups = Array.from({ length: n }, (_, k) => segments.slice(Math.floor((k * segments.length) / n), Math.floor(((k + 1) * segments.length) / n)));
	const t0 = Date.now();
	console.log(`${orient}: ${segments.length} segments (${FRAMES} frames in all) on ${n} workers`);
	const runs = groups.map((g, k) => new Promise((done, fail) => {
		const child = spawn(process.execPath, [fileURLToPath(import.meta.url), orient, '--worker', '--segments', g.map((x) => x.s).join(',')], { stdio: ['ignore', 'pipe', 'pipe'] });
		const relay = (stream, out) => {
			let buf = '';
			stream.on('data', (d) => {
				buf += d;
				let i;
				while ((i = buf.indexOf('\n')) >= 0) { out.write(`[w${k}] ${buf.slice(0, i)}\n`); buf = buf.slice(i + 1); }
			});
		};
		relay(child.stdout, process.stdout);
		relay(child.stderr, process.stderr);
		child.on('close', (code) => (code === 0 ? done() : fail(new Error(`worker ${k} exited with ${code}`))));
	}));
	const results = await Promise.allSettled(runs);
	const failed = results.filter((r) => r.status === 'rejected');
	console.log(`${orient}: ${failed.length ? `${failed.length} worker(s) failed; run again to finish the missing segments` : 'all segments rendered'} in ${((Date.now() - t0) / 60000).toFixed(1)} min`);
	process.exit(failed.length ? 1 : 0);
}

/* a worker (or a still/profile run): one browser drawing frames ----------------------------- */
const { createServer } = await import('vite');
const { chromium } = await import('playwright');
const tag = `${process.pid}`;
const server = await createServer({
	root: ROOT,
	configFile: false,
	logLevel: 'error',
	cacheDir: resolve(BUILD, `vite-cache-${orient}-${tag}`),
	server: { port: 5190, strictPort: false, hmr: false },
	optimizeDeps: { include: ['three'] },
});
await server.listen();
const url = `${server.resolvedUrls.local[0]}scripts/hero-video/capture.html`;

const browser = await chromium.launch({
	headless: true,
	args: [
		...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []),
		'--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit',
		'--disable-background-timer-throttling', '--disable-renderer-backgrounding',
	],
});
let exitCode = 0;
try {
	const page = await browser.newPage({ viewport: { width: O.css[0], height: O.css[1] }, deviceScaleFactor: 1 });
	page.on('pageerror', (e) => console.error('[page]', e.message));
	page.on('console', (m) => { if (m.type() === 'error') console.error('[page]', m.text()); });
	await page.goto(url);
	await page.waitForFunction(() => 'hv' in window, null, { timeout: 120_000 });
	const info = await page.evaluate(
		(o) => window.hv.init(o),
		{ fps: FPS, offset: OFFSET, pixelRatio: O.pixelRatio, bloomRatio: O.bloomRatio, grain: GRAIN, texScale: TEX_SCALE },
	);
	console.log(`${orient}: ${info.W}x${info.H} css, ${info.px.join('x')} px, ${info.gpu}`);
	if (/SwiftShader/i.test(info.gpu)) console.warn('warning: software rendering (SwiftShader): this will be slow');
	const cdp = await page.context().newCDPSession(page);

	let drawn = -1;
	/** Steps the story, without drawing, so that frame n is next. */
	async function skipTo(n) {
		if (drawn >= n - 1) return;
		await page.evaluate(([a, b]) => { for (let k = a; k <= b; k++) window.hv.frame(k, false); }, [drawn + 1, n - 1]);
		drawn = n - 1;
	}
	/** Draws the next frame and returns its notes and its PNG. */
	async function shoot() {
		const t0 = performance.now();
		const note = await page.evaluate((k) => window.hv.frame(k, true), ++drawn);
		const t1 = performance.now();
		const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true, fromSurface: true, clip: { x: 0, y: 0, width: O.css[0], height: O.css[1], scale: O.shot } });
		const t2 = performance.now();
		return { png: Buffer.from(data, 'base64'), note, draw: t1 - t0, shot: t2 - t1 };
	}

	if (stills) {
		for (const n of [...new Set(stills)].sort((a, b) => a - b)) {
			await skipTo(n);
			const { png } = await shoot();
			const file = resolve(dir, `still-${String(n).padStart(5, '0')}.png`);
			writeFileSync(file, png);
			console.log(file);
		}
	} else if (profile) {
		const [from, count] = profile;
		const ts = performance.now();
		await skipTo(from);
		console.log(`stepped to ${from} in ${((performance.now() - ts) / 1000).toFixed(1)} s`);
		let draw = 0, shot = 0, bytes = 0;
		for (let k = 0; k < count; k++) {
			const r = await shoot();
			draw += r.draw; shot += r.shot; bytes += r.png.length;
		}
		console.log(`draw ${(draw / count).toFixed(0)} ms, screenshot ${(shot / count).toFixed(0)} ms, png ${(bytes / count / 1e6).toFixed(1)} MB per frame`);
	} else {
		for (const seg of segments) {
			const ts0 = performance.now();
			await skipTo(seg.from);
			if (seg.from > 0) console.log(`seg ${seg.s}: stepped to frame ${seg.from} in ${((performance.now() - ts0) / 1000).toFixed(0)} s`);
			const tmp = seg.file.replace(/\.mkv$/, '.part.mkv');
			rmSync(tmp, { force: true });
			const ff = spawn(FFMPEG, [
				'-hide_banner', '-loglevel', 'error', '-y',
				'-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
				'-c:v', 'libx264rgb', '-preset', 'veryfast', '-crf', '0', '-pix_fmt', 'rgb24',
				tmp,
			], { stdio: ['pipe', 'inherit', 'inherit'] });
			const notes = [];
			const ts = performance.now();
			for (let n = seg.from; n < seg.to; n++) {
				const { png, note } = await shoot();
				notes.push(note);
				if (!ff.stdin.write(png)) await once(ff.stdin, 'drain');
				if ((n - seg.from) % 120 === 119) console.log(`seg ${seg.s}: frame ${n + 1}  (${((performance.now() - ts) / (n - seg.from + 1)).toFixed(0)} ms/frame)`);
			}
			ff.stdin.end();
			const [code] = await once(ff, 'close');
			if (code !== 0) throw new Error(`ffmpeg exited with ${code} on segment ${seg.s}`);
			renameSync(tmp, seg.file);
			writeFileSync(seg.file.replace(/\.mkv$/, '.json'), JSON.stringify({ from: seg.from, notes }));
			console.log(`seg ${seg.s} done in ${((performance.now() - ts) / 1000).toFixed(0)} s`);
		}
	}
} catch (e) {
	console.error(e);
	exitCode = 1;
} finally {
	await browser.close();
	await server.close();
	rmSync(resolve(BUILD, `vite-cache-${orient}-${tag}`), { recursive: true, force: true });
}
process.exit(exitCode);
