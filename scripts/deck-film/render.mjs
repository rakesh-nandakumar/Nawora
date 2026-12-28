// Renders the presentation films and encodes them into public/video/deck.
//   node scripts/deck-film/render.mjs <work folder> [film …]      (no names = all of them)
// Needs Blender 4.5 (BLENDER=…/blender.exe) and an ffmpeg with libx264 and libsvtav1 (FFMPEG=…),
// and an NVIDIA RTX card. About 5 minutes a film. The work folder keeps the frames, so a
// stopped run carries on where it left off; delete a film's folder there to render it again.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const here = import.meta.dirname, root = resolve(here, '../..');
const [workArg, ...names] = process.argv.slice(2);
const work = resolve(workArg);
const BLENDER = process.env.BLENDER || 'blender', FFMPEG = process.env.FFMPEG || 'ffmpeg';
const FRAMES = 180, START = 110; // each loop is cut to open on its fullest frame, which is also the still
const ALL = ['cover', 'problem', 'solution', 'erp', 'pos', 'crm', 'web', 'apps', 'ai', 'shield', 'printing', 'globe', 'steps', 'closing',
	'mcover', 'mproblem', 'mring', 'msocial', 'mads', 'msearch', 'mbrand', 'mleads', 'mglobe', 'msteps', 'mclosing'];
const outDir = join(root, 'public/video/deck'), index = join(root, 'src/data/deck-films.json');
mkdirSync(outDir, { recursive: true });

const run = (cmd, args, env = {}) => new Promise((ok, no) => {
	const p = spawn(cmd, args, { env: { ...process.env, ...env }, stdio: ['ignore', 'ignore', 'pipe'] });
	let err = '';
	p.stderr.on('data', (d) => { err = (err + d).slice(-3000); });
	p.on('error', no);
	p.on('close', (c) => (c ? no(new Error(`${cmd} ${c}\n${err}`)) : ok()));
});

const screens = join(work, 'screens');
if (!existsSync(screens)) await run(process.execPath, [join(here, 'capture.mjs'), screens]);

async function render(name) {
	const dir = join(work, 'frames', name);
	const count = () => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.png')).length : 0);
	if (count() < FRAMES) await run(BLENDER, ['-b', '--factory-startup', '-P', join(here, 'films.py'), '--', name, join(work, 'frames'), 'w=1920', 'samples=32'], { SCREENS: screens });
	if (count() < FRAMES) throw new Error(`${name}: only ${count()} frames`);
}

async function encode(name) {
	const src = join(work, 'frames', name, '%04d.png').replaceAll('\\', '/');
	const input = ['-y', '-loglevel', 'error', '-framerate', '30', '-start_number', String(START), '-i', src, '-framerate', '30', '-start_number', '1', '-t', String((START - 1) / 30), '-i', src];
	const join2 = (fmt) => ['-filter_complex', `[0][1]concat=n=2:v=1,trim=end_frame=${FRAMES},noise=alls=3:allf=t,scale=out_color_matrix=bt709:out_range=tv:sws_dither=ed,format=${fmt}`, '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'];
	const tmp = (x) => join(work, `${name}.${x}`);
	await Promise.all([
		run(FFMPEG, [...input, ...join2('yuv420p10le'), '-c:v', 'libsvtav1', '-crf', '24', '-preset', '5', '-g', '180', '-movflags', '+faststart', tmp('av1.mp4')]),
		run(FFMPEG, [...input, ...join2('yuv420p'), '-c:v', 'libx264', '-crf', '18', '-preset', 'slow', '-profile:v', 'high', '-g', '90', '-movflags', '+faststart', tmp('h264.mp4')]),
		run(FFMPEG, ['-y', '-loglevel', 'error', '-i', src.replace('%04d', String(START).padStart(4, '0')), '-c:v', 'libwebp', '-quality', '84', tmp('webp')]),
	]);
	const entry = {};
	for (const f of readdirSync(outDir)) if (f.startsWith(name + '.')) rmSync(join(outDir, f));
	for (const [key, ext] of [['av1', 'av1.mp4'], ['h264', 'h264.mp4'], ['still', 'webp']]) {
		const hash = createHash('sha256').update(readFileSync(tmp(ext))).digest('hex').slice(0, 8);
		const file = `${name}.${hash}.${ext}`;
		renameSync(tmp(ext), join(outDir, file));
		entry[key] = `/video/deck/${file}`;
	}
	const all = existsSync(index) ? JSON.parse(readFileSync(index, 'utf8')) : {};
	all[name] = entry;
	writeFileSync(index, JSON.stringify(all, null, '\t') + '\n');
	console.log(new Date().toLocaleTimeString(), name);
}

const queue = names.length ? names : [...ALL];
let encoding = Promise.resolve();
await Promise.all([0, 1].map(async () => {
	while (queue.length) {
		const n = queue.shift();
		try { await render(n); } catch (e) { console.error(n, e.message); process.exitCode = 1; continue; }
		encoding = encoding.then(() => encode(n)).catch((e) => { console.error(n, e.message); process.exitCode = 1; });
	}
}));
await encoding;
