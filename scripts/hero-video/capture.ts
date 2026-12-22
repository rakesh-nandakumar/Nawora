/**
 * The capture page for the hero video (see render.mjs). It builds the 3D film
 * (src/scripts/thread/scene.ts) and draws it one frame at a time on command,
 * on the film's own clock rather than the wall clock, so every frame is exact
 * however long it takes to draw.
 *
 * The video runs: the opening (the mark stitched and lit) for `offset`
 * seconds, then the film on the soundtrack's timeline (film.json), then the
 * last frame settling while the music rings out.
 *
 * Each frame also reports where the labels pinned to the scene are on the
 * picture, and how the camera turns, so the page can lay its words and labels
 * over the video as the live scene did.
 */
import { createScene, type SceneApi } from '../../src/scripts/thread/scene';
import { BEATS, CALLOUTS } from '../../src/scripts/thread/world';
import { FILM, progressAt } from '../../src/scripts/thread/film';

export interface CaptureInit {
	fps: number;
	offset: number;
	pixelRatio: number;
	bloomRatio: number;
	grain: number;
	texScale: number;
}

/** One frame's notes: progress, camera turn, and the labels in view as [index, x 0..1, y 0..1, depth]. */
export interface FrameNote { p: number; yaw: number; pitch: number; co: [number, number, number, number][] }

let scene: SceneApi;
let cfg: CaptureInit;
let W = 0, H = 0;

/** The beat on screen at progress p (as thread-hero.ts works it out). */
function beatAt(p: number) {
	let id = 'intro';
	for (const b of BEATS) if (p >= b.start) id = b.id;
	return id;
}

async function init(o: CaptureInit) {
	cfg = o;
	await Promise.all(['400 20px Geist', '600 24px Archivo', '500 15px "IBM Plex Mono"'].map((f) => document.fonts.load(f)));
	const canvas = document.querySelector('canvas')!;
	scene = await createScene(canvas, {
		tier: 'high',
		reduced: false,
		capture: { pixelRatio: o.pixelRatio, bloomRatio: o.bloomRatio, grain: o.grain, texScale: o.texScale },
	});
	W = innerWidth;
	H = innerHeight;
	scene.resize(W, H);
	scene.start();
	const gl = canvas.getContext('webgl2')!;
	const info = gl.getExtension('WEBGL_debug_renderer_info');
	return { W, H, px: [canvas.width, canvas.height], gpu: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '?' };
}

/** Draws frame n; with draw false the story only moves on (fast, nothing drawn). */
function frame(n: number, draw = true): FrameNote {
	const t = n / cfg.fps;
	const filmT = Math.max(0, t - cfg.offset);
	const p = t < cfg.offset ? 0 : progressAt(filmT);
	// the red dot's heartbeat follows the music; the offset is whole seconds, so it keeps its phase
	scene.beat = t * (FILM.bpm / 60);
	scene.dry = !draw;
	scene.frame(p, t, 1 / cfg.fps, 0, 0);

	const active = beatAt(p);
	const co: FrameNote['co'] = [];
	CALLOUTS.forEach((c, i) => {
		if (c.beat !== active) return;
		const pr = scene.project(c.at);
		if (!pr.visible || pr.depth >= 400) return;
		co.push([i, pr.x / W, pr.y / H, pr.depth]);
	});
	return { p, yaw: scene.turn.yaw, pitch: scene.turn.pitch, co };
}

(window as unknown as { hv: unknown }).hv = { init, frame };
