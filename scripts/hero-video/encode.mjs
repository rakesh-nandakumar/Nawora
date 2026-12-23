/**
 * Turns the rendered masters (render.mjs) into what the site serves, in public/video/hero:
 *
 *   - the videos, with the soundtrack placed after the opening: AV1 (the smallest for the picture,
 *     for browsers that decode it well), HEVC (Apple devices without AV1), and a small H.264 that
 *     plays everywhere, at 1080p and 720p;
 *   - stills: the last frame (the hero once the story has been watched) and the lit mark
 *     (shown when a browser will not start the video by itself);
 *   - the label track: where each label pinned to the scene is on the picture, and how the
 *     camera turns, 30 times a second, so the page lays its words and labels over the video;
 *   - src/scripts/thread/video.json, which tells the page all of the above.
 *
 *   node scripts/hero-video/encode.mjs            everything that is missing or older than its master
 *   node scripts/hero-video/encode.mjs --force    everything again
 *   node scripts/hero-video/encode.mjs --test 3   encodes master segment 3 at each setting and prints sizes
 *
 * File names carry a hash of their contents, so they can be cached for good (see vercel.json).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync, statSync, renameSync } from 'node:fs';
import { resolve, basename } from 'node:path';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { ROOT, BUILD, OUT, AUDIO, FFMPEG, FPS, OFFSET, DURATION, FRAMES, SEGMENT, ORIENTS, TAG } from './config.mjs';

const args = process.argv.slice(2);
const force = args.includes('--force');
const testSeg = args.includes('--test') ? Number(args[args.indexOf('--test') + 1]) : null;

/**
 * What is made for each shape, largest first. The page picks the size from the screen and the
 * connection, then the first codec the browser plays smoothly (AV1, HEVC, H.264). The H.264 is the
 * small one that plays anywhere (and on slow connections): 720p at 30 frames a second.
 * `crf` is the quality (lower is better and bigger), set so each file stays under ~45 MB.
 */
const LADDER = {
	landscape: [
		{ w: 2560, h: 1440, codec: 'av1', fps: FPS, crf: 34 },
		{ w: 1920, h: 1080, codec: 'av1', fps: FPS, crf: 34 },
		{ w: 1920, h: 1080, codec: 'hevc', fps: FPS, crf: 25 },
		{ w: 1920, h: 1080, codec: 'h264', fps: FPS, crf: 23 },
		{ w: 1280, h: 720, codec: 'h264', fps: 30, crf: 23 },
	],
	portrait: [
		{ w: 1080, h: 1920, codec: 'av1', fps: FPS, crf: 34 },
		{ w: 1080, h: 1920, codec: 'hevc', fps: FPS, crf: 25 },
		{ w: 1080, h: 1920, codec: 'h264', fps: FPS, crf: 23 },
		{ w: 720, h: 1280, codec: 'h264', fps: 30, crf: 23 },
	],
};
/** Seconds between keyframes: the chapter links jump straight to them. */
const GOP_SECS = 2;

function run(cmd, argv, { quiet = false } = {}) {
	return new Promise((done, fail) => {
		const p = spawn(cmd, argv, { stdio: ['ignore', 'pipe', 'pipe'] });
		let out = '', err = '';
		p.stdout.on('data', (d) => (out += d));
		p.stderr.on('data', (d) => { err += d; if (!quiet && /frame=|error/i.test(String(d))) process.stdout.write(`\r${String(d).trim().slice(0, 110)}`); });
		p.on('close', (code) => (code === 0 ? done({ out, err }) : fail(new Error(`${basename(cmd)} exited with ${code}\n${err.slice(-2000)}`))));
	});
}
const ff = (argv, o) => run(FFMPEG, ['-hide_banner', '-y', ...argv], o);
const ffprobe = FFMPEG.replace(/ffmpeg(\.exe)?$/i, (m, ext) => `ffprobe${ext ?? ''}`);
const probe = async (file) => JSON.parse((await run(ffprobe, ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file], { quiet: true })).out);
const hash8 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 8);
const mb = (bytes) => `${(bytes / 1e6).toFixed(1)} MB`;

/** RGB master to video: scaled with lanczos, converted to BT.709 limited range, and tagged so. */
const scale = (w, h, fmt, fps = FPS) => `${fps !== FPS ? `fps=${fps},` : ''}scale=${w}:${h}:flags=lanczos+accurate_rnd+full_chroma_int:out_color_matrix=bt709:out_range=tv,format=${fmt}`;
const COLOR = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'];
function videoArgs(r) {
	const gop = String(r.fps * GOP_SECS);
	if (r.codec === 'av1') {
		return ['-c:v', 'libsvtav1', '-preset', '4', '-crf', String(r.crf), '-g', gop,
			'-svtav1-params', 'tune=0:enable-qm=1:qm-min=0:scd=1', '-pix_fmt', 'yuv420p10le'];
	}
	if (r.codec === 'hevc') {
		return ['-c:v', 'libx265', '-preset', 'slow', '-crf', String(r.crf), '-pix_fmt', 'yuv420p10le', '-tag:v', 'hvc1',
			'-x265-params', `keyint=${gop}:min-keyint=${gop}:aq-mode=3:log-level=error`];
	}
	return ['-c:v', 'libx264', '-preset', 'veryslow', '-crf', String(r.crf), '-profile:v', 'high', '-pix_fmt', 'yuv420p',
		'-g', gop, '-keyint_min', gop, '-x264-params', 'aq-mode=3:aq-strength=0.9'];
}
const pixFmt = (codec) => (codec === 'h264' ? 'yuv420p' : 'yuv420p10le');

/** The MIME type with its codec string, from what was actually encoded. */
function mime(codec, stream) {
	if (codec === 'av1') {
		// av01.<profile>.<level><tier>.<bit depth>: Main profile, the stream's level, 10-bit
		const level = Number.isFinite(stream.level) && stream.level >= 0 ? stream.level : 8;
		return `video/mp4; codecs="av01.0.${String(level).padStart(2, '0')}M.10,mp4a.40.2"`;
	}
	if (codec === 'hevc') {
		// hvc1.<profile>.<compatibility>.<tier><level>.<constraints>: Main 10, main tier
		return `video/mp4; codecs="hvc1.2.4.L${stream.level}.B0,mp4a.40.2"`;
	}
	const lvl = Number(stream.level).toString(16).padStart(2, '0');
	return `video/mp4; codecs="avc1.6400${lvl},mp4a.40.2"`;
}

function segmentsOf(orient) {
	const dir = resolve(BUILD, orient + TAG);
	const n = Math.ceil(FRAMES / SEGMENT);
	const files = Array.from({ length: n }, (_, s) => resolve(dir, `seg-${String(s).padStart(3, '0')}.mkv`));
	const missing = files.filter((f) => !existsSync(f));
	if (missing.length) throw new Error(`${orient}: ${missing.length} master segment(s) missing; run render.mjs ${orient} first`);
	const list = resolve(dir, 'concat.txt');
	writeFileSync(list, files.map((f) => `file '${f.replace(/\\/g, '/')}'`).join('\n'));
	return { dir, files, list, newest: Math.max(...files.map((f) => statSync(f).mtimeMs)) };
}

/* a quick test: one segment at each setting, with sizes and a quality score ------------------ */
if (testSeg !== null) {
	mkdirSync(resolve(BUILD, 'test'), { recursive: true });
	for (const orient of Object.keys(LADDER)) {
		const seg = resolve(BUILD, orient + TAG, `seg-${String(testSeg).padStart(3, '0')}.mkv`);
		if (!existsSync(seg)) continue;
		for (const r of LADDER[orient]) {
			const out = resolve(BUILD, 'test', `${orient}-${r.w}x${r.h}.${r.codec}.mp4`);
			const t0 = Date.now();
			await ff(['-i', seg, '-vf', scale(r.w, r.h, pixFmt(r.codec), r.fps), ...videoArgs(r), ...COLOR, '-an', out], { quiet: true });
			const secs = (Date.now() - t0) / 1000;
			const bytes = statSync(out).size;
			const kbps = (bytes * 8) / 1000 / (SEGMENT / FPS);
			// VMAF against the master scaled the same way (both in RGB, then compared as YUV)
			let vmaf = '?';
			try {
				const { err } = await ff(['-i', out, '-i', seg, '-lavfi',
					`[0:v]scale=${r.w}:${r.h}:in_color_matrix=bt709,format=yuv420p[a];[1:v]${scale(r.w, r.h, 'yuv420p', r.fps)}[b];[a][b]libvmaf=n_threads=16`, '-f', 'null', '-'], { quiet: true });
				vmaf = err.match(/VMAF score: ([\d.]+)/)?.[1] ?? '?';
			} catch { /* no libvmaf */ }
			console.log(`${orient} ${r.w}x${r.h} ${r.codec}@${r.fps}: ${kbps.toFixed(0)} kbps (~${mb(((kbps + 128) * 1000 * DURATION) / 8)} for the film with sound), VMAF ${vmaf}, ${secs.toFixed(0)} s`);
		}
	}
	process.exit(0);
}

/* the real thing ------------------------------------------------------------------------- */
mkdirSync(OUT, { recursive: true });
const manifestFile = resolve(ROOT, 'src/scripts/thread/video.json');
const old = existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, 'utf8')) : null;
const keep = new Set();
/** Moves a finished file into public/video/hero under a name with its hash; returns its URL. */
function publish(tmp, stem, ext) {
	const name = `${stem}.${hash8(tmp)}.${ext}`;
	renameSync(tmp, resolve(OUT, name));
	keep.add(name);
	return `/video/hero/${name}`;
}
/** An earlier output still good for this master, if there is one. */
function reuse(url, newest) {
	if (force || !url) return null;
	const file = resolve(OUT, basename(url));
	if (!existsSync(file) || statSync(file).mtimeMs < newest) return null;
	keep.add(basename(url));
	return url;
}

// the soundtrack, once: silence through the opening, then the score and the narrator, padded to the end
const audio = resolve(BUILD, 'audio.m4a');
if (force || !existsSync(audio) || statSync(audio).mtimeMs < statSync(AUDIO).mtimeMs) {
	console.log('audio');
	await ff(['-i', AUDIO, '-af', `adelay=${OFFSET * 1000}:all=1,apad`, '-t', String(DURATION), '-c:a', 'aac', '-b:a', '128k', audio], { quiet: true });
}

const manifest = { offset: OFFSET, duration: DURATION, fps: FPS };
for (const orient of Object.keys(LADDER)) {
	const { dir, list, newest } = segmentsOf(orient);
	const prev = old?.[orient];
	const [cw, ch] = ORIENTS[orient].css;
	const entry = { aspect: [cw, ch], sources: [] };

	// the label track
	const notes = [];
	for (const f of readdirSync(dir).filter((n) => /^seg-\d+\.json$/.test(n)).sort()) notes.push(...JSON.parse(readFileSync(resolve(dir, f), 'utf8')).notes);
	if (notes.length !== FRAMES) throw new Error(`${orient}: ${notes.length} frame notes for ${FRAMES} frames`);
	const step = FPS / 30;
	const turn = [], open = new Map(), runs = [];
	for (let k = 0, s = 0; k < FRAMES; k += step, s++) {
		const n = notes[k];
		turn.push(Math.round(n.yaw * 1000), Math.round(n.pitch * 1000));
		const seen = new Set();
		for (const [i, x, y, d] of n.co) {
			seen.add(i);
			let r = open.get(i);
			if (!r) { r = [i, s]; open.set(i, r); runs.push(r); }
			r.push(Math.round(x * 10000), Math.round(y * 10000), Math.round(d * 10));
		}
		for (const i of [...open.keys()]) if (!seen.has(i)) open.delete(i);
	}
	const trackTmp = resolve(BUILD, `track-${orient}.json`);
	writeFileSync(trackTmp, JSON.stringify({ hz: 30, turn, runs }));
	entry.track = publish(trackTmp, `track-${orient}`, 'json');

	// stills: the last frame, and the mark once it is lit (just after the red dot ignites)
	const big = LADDER[orient][0];
	for (const [key, at] of [['end', DURATION - 0.5 / FPS], ['poster', 3.7]]) {
		const png = resolve(BUILD, `${key}-${orient}.png`);
		const frame = Math.min(FRAMES - 1, Math.round(at * FPS));
		const seg = Math.floor(frame / SEGMENT);
		await ff(['-i', resolve(dir, `seg-${String(seg).padStart(3, '0')}.mkv`), '-vf', `select=eq(n\\,${frame - seg * SEGMENT}),scale=${big.w}:${big.h}:flags=lanczos`, '-frames:v', '1', png], { quiet: true });
		const webp = resolve(BUILD, `${key}-${orient}.webp`);
		await sharp(png).webp({ quality: 86, effort: 6, smartSubsample: true }).toFile(webp);
		entry[key] = publish(webp, `${key}-${orient}`, 'webp');
	}

	// the videos
	for (const r of LADDER[orient]) {
		const stem = `${orient}-${r.w}x${r.h}.${r.codec}`;
		const was = prev?.sources?.find((s) => basename(s.src).startsWith(`${stem}.`));
		const kept = reuse(was?.src, newest);
		if (kept) { entry.sources.push(was); console.log(`${stem}: up to date`); continue; }
		const tmp = resolve(BUILD, `${stem}.mp4`);
		const t0 = Date.now();
		console.log(`${stem}: encoding`);
		await ff(['-f', 'concat', '-safe', '0', '-i', list, '-i', audio,
			'-map', '0:v', '-map', '1:a', '-vf', scale(r.w, r.h, pixFmt(r.codec), r.fps), ...videoArgs(r), ...COLOR,
			'-c:a', 'copy', '-t', String(DURATION), '-movflags', '+faststart', tmp]);
		const info = await probe(tmp);
		const v = info.streams.find((s) => s.codec_type === 'video');
		const bytes = statSync(tmp).size;
		const kbps = Math.round((bytes * 8) / 1000 / Number(info.format.duration));
		const src = publish(tmp, stem, 'mp4');
		entry.sources.push({ w: r.w, h: r.h, codec: r.codec, fps: r.fps, type: mime(r.codec, v), src, kbps, bytes });
		console.log(`\r${stem}: ${mb(bytes)}, ${kbps} kbps, ${((Date.now() - t0) / 60000).toFixed(1)} min`.padEnd(116));
	}
	manifest[orient] = entry;
}

// what the page reads, and nothing left over from earlier runs
writeFileSync(manifestFile, `${JSON.stringify(manifest, null, '\t')}\n`);
for (const name of readdirSync(OUT)) if (!keep.has(name)) rmSync(resolve(OUT, name));
console.log(`\nwrote ${manifestFile}`);
for (const o of Object.keys(LADDER)) for (const s of manifest[o].sources) console.log(`  ${basename(s.src).padEnd(44)} ${mb(s.bytes).padStart(9)}  ${s.kbps} kbps`);
