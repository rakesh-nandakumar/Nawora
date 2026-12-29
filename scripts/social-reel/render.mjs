// Draws the reel frame by frame in headless Chromium and encodes it.
//   node render.mjs                      the whole film, silent, to .build/video.mp4
//   node render.mjs --at 1.2,8,20 out    single frames as JPEGs, to check a look
//   node render.mjs --from 8 --to 12     only that part (.build/part.mp4)
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { cpus } from 'node:os';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = import.meta.dirname, root = resolve(here, '../..'), build = join(here, '.build'), FPS = 30;
const arg = (n) => { const i = process.argv.indexOf(n); return i < 0 ? null : process.argv[i + 1]; };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const server = createServer((q, r) => {
	const p = decodeURIComponent(new URL(q.url, 'http://x').pathname), dir = p.startsWith('/reel/') ? here : join(root, 'public'), f = resolve(dir, '.' + (p.startsWith('/reel/') ? p.slice(5) : p));
	try { if (!f.startsWith(dir)) throw 0; const b = readFileSync(f); r.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const browser = await chromium.launch(), url = `http://127.0.0.1:${server.address().port}/reel/film.html`;
async function open() { const p = await browser.newPage({ viewport: { width: 540, height: 960 } }); p.on('pageerror', (e) => console.error('page:', e.message)); await p.goto(url); return [p, await p.evaluate(() => window.ready)]; }
mkdirSync(build, { recursive: true });
if (arg('--at')) {
	const [p] = await open(), out = process.argv.at(-1); mkdirSync(out, { recursive: true });
	for (const t of arg('--at').split(',')) { const s = Date.now(); writeFileSync(join(out, `${(+t).toFixed(2).padStart(5, '0')}.jpg`), Buffer.from(await p.evaluate((x) => window.frame(x, 0.9), +t), 'base64')); console.log(t, Date.now() - s, 'ms'); }
} else {
	const n = Number(process.env.WORKERS || cpus().length), pages = await Promise.all(Array.from({ length: n }, open)), D = pages[0][1];
	const a = Math.round((arg('--from') ?? 0) * FPS), b = Math.round((arg('--to') ?? D) * FPS), out = join(build, arg('--from') || arg('--to') ? 'part.mp4' : 'video.mp4');
	const ff = spawn(process.env.FFMPEG || 'ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-vf', 'scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', out], { stdio: ['pipe', 'inherit', 'inherit'] });
	const done = new Map(); let next = a, write = a, wake = () => {};
	const flush = async () => { while (done.has(write)) { const f = done.get(write); done.delete(write++); if (!ff.stdin.write(f)) await new Promise((r) => ff.stdin.once('drain', r)); if (write % 150 === 0) console.log(`${write}/${b}`); } };
	let chain = Promise.resolve();
	await Promise.all(pages.map(async ([p]) => { while (next < b) { const i = next++; done.set(i, Buffer.from(await p.evaluate((t) => window.frame(t), i / FPS), 'base64')); chain = chain.then(flush); while (done.size > 60) await new Promise((r) => setTimeout(r, 50)); } }));
	await chain; await flush(); ff.stdin.end(); await new Promise((r) => ff.on('close', r)); console.log(out);
}
await browser.close(); server.close();
