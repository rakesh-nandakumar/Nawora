// Renders the launch film in headless Chromium, frame by frame, on the film's own clock.
//   node scripts/launch-video/render.mjs stills landscape 0.8,2.6,7 [scale] [samples]   single PNGs, to check a look
//   node scripts/launch-video/render.mjs film landscape|portrait [fps] [workers]        lossless-ish segments (resumes)
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..'), build = path.join(here, '.build');
const { chromium } = createRequire(import.meta.url)('playwright');
const [mode, shape, a3, a4, a5] = process.argv.slice(2);
const [W, H] = shape === 'portrait' ? [1080, 1920] : [1920, 1080];
const MIME = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const sinks = new Map();
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => process.exit(130)); // or the retry below would take its closed browsers for a crash and start again
const server = http.createServer((req, res) => {
	const u = new URL(req.url, 'http://x');
	// A frame streams straight into its encoder: gathering it first let node hold gigabytes of old frames.
	if (req.method === 'POST') { const ff = sinks.get(u.searchParams.get('id')); if (!ff) { res.statusCode = 500; return res.end(); } req.on('end', () => res.end('ok')); req.pipe(ff.stdin, { end: false }); return; }
	const f = u.pathname.startsWith('/brand/') ? path.join(root, 'public', u.pathname) : path.join(here, u.pathname === '/' ? 'index.html' : u.pathname);
	fs.readFile(f, (e, d) => { if (e) { res.statusCode = 404; return res.end(); } res.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream'); res.end(d); });
}).listen(0);
const port = server.address().port;
const open = async (scale = 1) => {
	const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: process.env.GPU ? ['--use-angle=default', '--ignore-gpu-blocklist'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
	const p = await b.newPage({ viewport: { width: 400, height: 300 } }); p.setDefaultTimeout(0);
	p.on('console', (m) => { if (m.type() !== 'debug' && !/404|GPU stall/.test(m.text())) console.log('  page:', m.text()); }); p.on('pageerror', (e) => console.log('  error:', e.message));
	await p.goto(`http://localhost:${port}/?w=${W * scale}&h=${H * scale}`); await p.waitForFunction(() => window.ready, null, { timeout: 120000 });
	return { b, p };
};
if (mode === 'stills') {
	const out = '/tmp/claude-0/s/115352946549/scratchpad/qWMlY'; fs.mkdirSync(out, { recursive: true });
	const { b, p } = await open(+(a4 || 1));
	for (const t of a3.split(',').map(Number)) { const t0 = Date.now(); const d = await p.evaluate(([t, s]) => { drawAt(t, 60, s); return document.getElementById('c').toDataURL('image/png'); }, [t, +(a5 || 0)]); fs.writeFileSync(path.join(out, t.toFixed(3).padStart(6, '0') + '.png'), Buffer.from(d.split(',')[1], 'base64')); console.log(t, Date.now() - t0, 'ms'); }
	await b.close();
} else {
	const fps = +(a3 || 60), workers = +(a4 || 3), out = path.join(build, shape); fs.mkdirSync(out, { recursive: true });
	const probe = await open(.1), end = await probe.p.evaluate(() => END); await probe.b.close();
	const total = Math.round(end * fps), SEG = Math.round(fps * .8), jobs = []; // two beats a segment
	for (let s = 0; s * SEG < total; s++) { const f = path.join(out, `seg-${String(s).padStart(3, '0')}.mkv`); if (!fs.existsSync(f)) jobs.push([s, f]); }
	const t0 = Date.now(); let done = 0; const n = jobs.length;
	await Promise.all(Array.from({ length: workers }, async () => { let w = await open();
		for (let j; (j = jobs.shift());) { const [s, f, tries = 0] = j, id = String(s), a = s * SEG, z = Math.min(total, a + SEG);
			const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(fps), '-i', '-', '-vf', 'vflip,scale=out_color_matrix=bt709:out_range=tv,format=yuv444p', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '6', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', f + '.part.mkv'], { stdio: ['pipe', 'inherit', 'inherit'] }); sinks.set(id, ff);
			ff.stdin.on('error', () => {}); const closed = new Promise((ok) => ff.on('close', ok));
			try {
				await w.p.evaluate(([a, z, fps, id]) => render(a, z, fps, id), [a, z, fps, id]);
				ff.stdin.end(); const code = await closed; if (code !== 0) throw new Error('ffmpeg exit ' + code);
				fs.renameSync(f + '.part.mkv', f); done++;
				console.log(`${done}/${n} segment ${s}  ${((Date.now() - t0) / 60000).toFixed(1)} min, about ${((Date.now() - t0) / 60000 / done * (n - done)).toFixed(0)} left`);
			} catch (e) { // a browser that runs out of memory takes its tab with it: start a fresh one and redo the segment
				ff.kill('SIGKILL'); await closed; console.log(`segment ${s} failed: ${e.message.split('\n')[0]}`);
				if (tries >= 2) throw e;
				jobs.unshift([s, f, tries + 1]); await w.b.close().catch(() => {}); w = await open();
			} finally { sinks.delete(id); } }
		await w.b.close(); }));
}
server.close();
