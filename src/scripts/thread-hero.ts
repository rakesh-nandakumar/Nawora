/**
 * Home hero conductor (see src/components/home/ThreadHero.astro).
 *
 * Reads the scroll, moves the words of each beat through depth, pins labels
 * to things in the 3D scene, and loads the WebGL film (./thread/scene.ts)
 * after the page has painted, so the 3D code never delays the first view.
 */
import { BEATS, CALLOUTS } from './thread/world';
import type { SceneApi, Cue } from './thread/scene';
import type { Score } from './thread/score';

const root = document.querySelector<HTMLElement>('[data-th]');
if (root) init(root);

function init(root: HTMLElement) {
	const stage = root.querySelector<HTMLElement>('.th-stage')!;
	const canvas = root.querySelector<HTMLCanvasElement>('.th-gl')!;
	const header = document.querySelector<HTMLElement>('.nw-header');
	const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const fine = matchMedia('(pointer: fine)').matches;

	root.classList.add('is-live');

	const beats = BEATS.map((b) => ({ ...b, el: root.querySelector<HTMLElement>(`[data-beat-id="${b.id}"]`)!, shown: false, on: false }));
	const chapters = beats.filter((b) => b.id !== 'intro');
	const callouts = CALLOUTS.map((c, i) => ({ ...c, el: root.querySelector<HTMLElement>(`[data-co="${i}"]`)!, x: 0, y: 0, o: 0, side: '', w: 0, h: 0 }));
	const jumps = [...root.querySelectorAll<HTMLAnchorElement>('[data-th-jump]')];
	const fill = root.querySelector<HTMLElement>('[data-th-fill]')!;
	const now = root.querySelector<HTMLElement>('[data-th-now]')!;

	/* the site header slides away on scroll; the hero's top row follows it */
	if (header) {
		const sync = () => root.classList.toggle('header-off', header.classList.contains('is-hidden'));
		new MutationObserver(sync).observe(header, { attributes: true, attributeFilter: ['class'] });
		sync();
	}

	/* layout -------------------------------------------------------------------- */
	let W = 0, H = 0, trackTop = 0, trackLen = 1;
	function measure() {
		root.style.setProperty('--hh', `${header ? header.offsetHeight : 0}px`);
		W = stage.clientWidth;
		H = stage.clientHeight;
		trackTop = root.getBoundingClientRect().top + window.scrollY;
		trackLen = Math.max(1, root.offsetHeight - H);
		scene?.resize(W, H);
	}

	/* scroll -------------------------------------------------------------------- */
	let target = 0, p = 0;
	const readScroll = () => {
		target = Math.min(1, Math.max(0, (window.scrollY - trackTop) / trackLen));
	};
	const scrollToP = (q: number) => window.scrollTo({ top: trackTop + q * trackLen, behavior: reduced ? 'auto' : 'smooth' });

	jumps.forEach((a) => a.addEventListener('click', (e) => {
		e.preventDefault();
		const b = beats.find((x) => x.id === a.dataset.thJump);
		if (b) scrollToP(b.start + (b.end - b.start) * 0.3);
	}));
	root.querySelector('[data-th-skip]')?.addEventListener('click', (e) => {
		e.preventDefault();
		window.scrollTo({ top: trackTop + root.offsetHeight - (header?.offsetHeight ?? 0), behavior: 'auto' });
		document.getElementById('th-after')?.focus({ preventScroll: true });
	});

	/* the words ------------------------------------------------------------------- */
	const smooth = (a: number, b: number, v: number) => {
		const k = Math.min(1, Math.max(0, (v - a) / (b - a)));
		return k * k * (3 - 2 * k);
	};
	let parX = 0, parY = 0;
	let active = 'intro';

	function updateBeats(q: number) {
		// the camera's turn pushes the words the other way, so they feel placed in space
		const turn = scene?.turn ?? { yaw: 0, pitch: 0 };
		const lim = W < 720 ? 0.25 : 1;
		const tx = Math.max(-90 * lim, Math.min(90 * lim, -turn.yaw * 70));
		const ty = Math.max(-60 * lim, Math.min(60 * lim, turn.pitch * 60));
		parX += (tx - parX) * 0.12;
		parY += (ty - parY) * 0.12;

		let current = 'intro';
		for (const b of beats) {
			if (q >= b.start) current = b.id;
			const span = b.end - b.start;
			const lp = (q - b.start) / span;
			const first = b.id === 'intro';
			const last = b.id === 'finale';
			const eIn = first ? 1 : smooth(0, 0.16, lp);
			const eOut = last ? 0 : smooth(0.8, 1, lp);
			const o = (first || lp >= 0) && lp <= 1.02 ? eIn * (1 - eOut) : 0;
			if (o < 0.003) {
				if (b.shown) { b.el.classList.remove('vis'); b.shown = false; }
				if (b.on && (lp < -0.05 || lp > 1.1)) { b.el.classList.remove('on'); b.on = false; }
				continue;
			}
			if (!b.shown) { b.el.classList.add('vis'); b.shown = true; }
			const dir = b.side === 'r' ? -1 : 1;
			// slides slowly across as the camera travels; the last beat comes to rest
			const reach = W < 720 ? 18 : 54;
			const drift = reduced ? 0 : (last ? Math.max(0, 1 - lp) * 0.6 : 0.45 - lp) * reach * dir;
			const s = b.el.style;
			s.setProperty('--o', o.toFixed(3));
			s.setProperty('--x', `${drift.toFixed(1)}px`);
			s.setProperty('--y', `${((1 - eIn) * 80 - eOut * 90).toFixed(1)}px`);
			s.setProperty('--s', (0.9 + 0.1 * eIn + eOut * 0.06).toFixed(4));
			const blur = (1 - eIn) * 14 + eOut * 14;
			s.setProperty('--b', `${blur < 0.1 ? 0 : blur.toFixed(1)}px`);
			s.setProperty('--px', `${parX.toFixed(1)}px`);
			s.setProperty('--py', `${parY.toFixed(1)}px`);
			// and tilt them a little, as if the words hung in the scene
			s.setProperty('--ry', `${(parX * 0.035).toFixed(2)}deg`);
			s.setProperty('--rx', `${(-parY * 0.04).toFixed(2)}deg`);
			s.setProperty('--lp', Math.min(1, Math.max(0, lp)).toFixed(3));
			const on = first ? lp < 0.9 : last ? lp > 0.04 : lp > 0.04 && lp < 0.93;
			if (on !== b.on) {
				b.on = on;
				b.el.classList.toggle('on', on);
				if (on && b.id === 'proof') countUp(b.el);
			}
		}

		if (current !== active) {
			active = current;
			const idx = chapters.findIndex((c) => c.id === active) + 1;
			now.textContent = String(idx).padStart(2, '0');
			jumps.forEach((a) => a.classList.toggle('on', a.dataset.thJump === active));
			root.classList.toggle('past-intro', active !== 'intro');
			sound.chapter(Math.max(0, beats.findIndex((b) => b.id === active)));
		}
		fill.style.transform = `scaleY(${q.toFixed(4)})`;
	}

	/** Counts the proof figures up from zero when they appear. */
	function countUp(el: HTMLElement) {
		const items = [...el.querySelectorAll<HTMLElement>('[data-count]')];
		const t0 = performance.now();
		const tick = (time: number) => {
			const k = Math.min(1, (time - t0) / 1600);
			const e = 1 - Math.pow(1 - k, 3);
			for (const it of items) {
				const raw = it.dataset.count!;
				const n = parseFloat(raw);
				it.textContent = Math.round(n * (reduced ? 1 : e)) + raw.replace(/^[\d.]+/, '');
			}
			if (k < 1 && !reduced) requestAnimationFrame(tick);
		};
		requestAnimationFrame(tick);
	}

	/* labels pinned to the scene -------------------------------------------------- */
	const textRange = document.createRange();
	function updateCallouts(q: number, dt: number) {
		const k = 1 - Math.exp(-dt * 10);
		// keep labels off the words: no label inside the current beat's text box
		// (measured on the words themselves: the beat's own box is wider than its text)
		const beatEl = beats.find((b) => b.id === active)?.el;
		const sr = stage.getBoundingClientRect();
		let box: { l: number; r: number; t: number; b: number } | null = null;
		for (const part of beatEl ? beatEl.querySelectorAll<HTMLElement>('.th-word, .th-intro-title, .th-line, .th-stats > div') : []) {
			textRange.selectNodeContents(part); // the ink, not the block: a title's box is wider than its words
			const r = textRange.getBoundingClientRect();
			if (!r.width) continue;
			const fit = { l: r.left - sr.left - 50, r: r.right - sr.left + 50, t: r.top - sr.top - 64, b: r.bottom - sr.top + 24 };
			box = box ? { l: Math.min(box.l, fit.l), r: Math.max(box.r, fit.r), t: Math.min(box.t, fit.t), b: Math.max(box.b, fit.b) } : fit;
		}
		// which labels could show: on screen, near enough, clear of the words
		const lead = innerWidth <= 720 ? 26 : 56;
		const placed: Array<{ l: number; r: number; t: number; b: number }> = [];
		const wanted: Array<{ c: (typeof callouts)[number]; x: number; y: number; depth: number; want: number }> = [];
		for (const c of callouts) {
			if (!scene || c.beat !== active) continue;
			const pr = scene.project(c.at);
			const far = c.beat === 'finale' ? 400 : 30;
			const blocked = box && pr.x > box.l && pr.x < box.r && pr.y > box.t && pr.y < box.b;
			if (!pr.visible || pr.depth >= far || blocked) continue;
			wanted.push({ c, x: pr.x, y: pr.y, depth: pr.depth, want: c.beat === 'finale' ? smooth(0.95, 0.99, q) : 1 - smooth(far * 0.6, far, pr.depth) });
		}
		// no two labels on top of each other: the ones already up keep their place, then the nearest
		wanted.sort((a, b) => (b.c.o > 0.3 ? 1 : 0) - (a.c.o > 0.3 ? 1 : 0) || a.depth - b.depth);
		const shown = new Map<(typeof callouts)[number], { x: number; y: number; want: number; side: string }>();
		for (const w of wanted) {
			const c = w.c;
			if (!c.w) {
				const span = c.el.querySelector<HTMLElement>('span');
				c.w = span?.offsetWidth ?? 160;
				c.h = span?.offsetHeight ?? 28;
			}
			// the side it reads best on, unless it would run off the screen there; never cut off
			const fitsR = w.x + lead + c.w + 10 < W, fitsL = w.x - lead - c.w - 10 > 0;
			const side = w.x > W * 0.58 ? (fitsL ? 'l' : fitsR ? 'r' : '') : fitsR ? 'r' : fitsL ? 'l' : '';
			if (!side || w.y < 64 || w.y > H - 40) continue;
			const l = side === 'r' ? w.x + lead : w.x - lead - c.w;
			const r2 = { l: l - 6, r: l + c.w + 6, t: w.y - c.h / 2 - 6, b: w.y + c.h / 2 + 6 };
			if (placed.some((o) => r2.l < o.r && r2.r > o.l && r2.t < o.b && r2.b > o.t)) continue;
			placed.push(r2);
			shown.set(c, { ...w, side });
		}
		for (const c of callouts) {
			let want = 0;
			const w = shown.get(c);
			if (w) {
				want = w.want;
				if (c.o < 0.02) {
					c.x = w.x;
					c.y = w.y;
					if (want > 0.3) sound.cue('pop');
				}
				c.x += (w.x - c.x) * Math.min(1, k * 2.4);
				c.y += (w.y - c.y) * Math.min(1, k * 2.4);
				const side = w.side;
				if (side !== c.side) {
					c.side = side;
					c.el.classList.toggle('l', side === 'l');
					c.el.classList.toggle('r', side === 'r');
				}
			}
			c.o += (want - c.o) * k;
			if (c.o < 0.01) {
				if (c.el.classList.contains('vis')) c.el.classList.remove('vis');
				continue;
			}
			c.el.classList.add('vis');
			c.el.style.opacity = c.o.toFixed(3);
			c.el.style.setProperty('--o', c.o.toFixed(3));
			c.el.style.transform = `translate3d(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px, 0)`;
		}
	}

	/* the 3D film ------------------------------------------------------------------ */
	let scene: SceneApi | null = null;
	const tier: 'high' | 'low' =
		fine && Math.min(innerWidth, innerHeight) > 640 && ((navigator as any).deviceMemory ?? 8) >= 4 && !(navigator as any).connection?.saveData
			? 'high'
			: 'low';

	const loader = root.classList.contains('is-loading');
	const bar = root.querySelector<HTMLElement>('[data-th-load]')!;
	const pct = root.querySelector<HTMLElement>('[data-th-loadp]')!;
	let shownLoad = 0, wantLoad = 0.06;
	/** The opening plays once the film is on screen: as the loader lifts, or as soon as it is ready. */
	let begun = false;
	const begin = () => {
		if (scene && !begun) { begun = true; scene.start(); }
	};
	const finishLoader = () => {
		if (root.classList.contains('is-loaded')) return;
		root.classList.add('is-loaded');
		setTimeout(begin, 200);
		try { sessionStorage.setItem('th-seen', '1'); } catch {}
	};
	if (loader) setTimeout(finishLoader, 7000); // never hold the page for long

	async function load() {
		try {
			const probe = document.createElement('canvas');
			if (!probe.getContext('webgl2')) throw new Error('WebGL2 unavailable');
			// the screens are painted with the site's own type, so it must be loaded first
			const fonts = document.fonts
				? Promise.all(['400 20px Geist', '600 24px Archivo', '500 15px "IBM Plex Mono"'].map((f) => document.fonts.load(f))).catch(() => {})
				: null;
			const [{ createScene }] = await Promise.all([import('./thread/scene'), fonts]);
			wantLoad = 0.3;
			scene = await createScene(canvas, {
				tier,
				reduced,
				onProgress: (k) => (wantLoad = 0.3 + k * 0.7),
				onCue: (c: Cue) => sound.cue(c),
			});
			measure();
			root.classList.add('is-ready');
			wantLoad = 1;
			if (!loader || root.classList.contains('is-loaded')) begin();
			if (import.meta.env.DEV) (window as any).__th = { scene, get p() { return p; }, get target() { return target; } };
		} catch (err) {
			root.classList.add('no-gl');
			wantLoad = 1;
			console.warn('[hero] 3D scene unavailable:', err);
		}
	}

	/* the loop ---------------------------------------------------------------------- */
	let raf = 0, last = 0, visible = true, clock = 0;
	let mx = 0, my = 0, tmx = 0, tmy = 0;

	function frame(time: number) {
		const dt = Math.min(0.1, last ? (time - last) / 1000 : 0.016);
		last = time;
		clock += dt;

		// ease toward the scroll position: the camera glides rather than jumps
		const k = reduced ? 1 : 1 - Math.exp(-dt * 3.2);
		p += (target - p) * k;
		if (Math.abs(target - p) < 0.00002) p = target;
		mx += (tmx - mx) * (1 - Math.exp(-dt * 3));
		my += (tmy - my) * (1 - Math.exp(-dt * 3));

		// with reduced motion, hold one still shot per beat instead of flying between them
		let q = p;
		if (reduced) {
			const b = [...beats].reverse().find((x) => p >= x.start) ?? beats[0];
			q = b.id === 'finale' ? 1 : b.start + (b.end - b.start) * 0.5;
		}

		if (scene) scene.beat = sound.beats(clock);
		scene?.frame(reduced ? q : p, reduced ? 2 : clock, dt, reduced ? 0 : mx, reduced ? 0 : my);
		updateBeats(reduced ? q : p);
		updateCallouts(reduced ? q : p, dt);
		sound.move(scene?.speed ?? 0);
		sound.tension(q > 0.88 && q < 0.975 ? smooth(0.885, 0.97, q) : 0);

		if (loader && shownLoad < 1) {
			shownLoad += (wantLoad - shownLoad) * Math.min(1, dt * 4);
			if (wantLoad >= 1 && shownLoad > 0.985) { shownLoad = 1; finishLoader(); }
			bar.style.transform = `scaleX(${shownLoad.toFixed(3)})`;
			pct.textContent = String(Math.round(shownLoad * 100)).padStart(2, '0');
		}
	}

	function loop(time: number) {
		frame(time);
		raf = requestAnimationFrame(loop);
	}
	const start = () => { if (!raf && visible && !document.hidden) { last = 0; raf = requestAnimationFrame(loop); } };
	const stop = () => { cancelAnimationFrame(raf); raf = 0; };
	new IntersectionObserver(([e]) => {
		visible = e.isIntersecting;
		if (visible) { start(); sound.resume(); } else { stop(); sound.duck(); }
	}).observe(root);
	document.addEventListener('visibilitychange', () => {
		if (document.hidden) { stop(); sound.duck(); }
		else { start(); if (visible) sound.resume(); }
	});
	window.addEventListener('scroll', readScroll, { passive: true });
	window.addEventListener('resize', () => { measure(); readScroll(); });

	/* custom cursor ----------------------------------------------------------------- */
	const dot = root.querySelector<HTMLElement>('.th-c-dot')!;
	const ring = root.querySelector<HTMLElement>('.th-c-ring')!;
	let rx = 0, ry = 0, cx = 0, cy = 0, cursorRaf = 0;
	const cursorLoop = () => {
		rx += (cx - rx) * 0.18;
		ry += (cy - ry) * 0.18;
		ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
		cursorRaf = Math.abs(cx - rx) + Math.abs(cy - ry) > 0.2 ? requestAnimationFrame(cursorLoop) : 0;
	};
	stage.addEventListener('pointermove', (e) => {
		const r = stage.getBoundingClientRect();
		tmx = ((e.clientX - r.left) / r.width) * 2 - 1;
		tmy = ((e.clientY - r.top) / r.height) * 2 - 1;
		if (!fine || e.pointerType !== 'mouse') return;
		root.classList.add('has-cursor');
		cx = e.clientX - r.left;
		cy = e.clientY - r.top;
		dot.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
		root.classList.toggle('is-hovering', !!(e.target as Element).closest('a, button'));
		if (!cursorRaf) cursorRaf = requestAnimationFrame(cursorLoop);
	});
	stage.addEventListener('pointerleave', () => {
		root.classList.remove('has-cursor', 'is-hovering');
		tmx = tmy = 0;
	});

	/* sound: off until asked for ----------------------------------------------------- */
	const sound = soundControl(root.querySelector<HTMLButtonElement>('[data-th-sound]')!, () => visible && !document.hidden);

	measure();
	readScroll();
	p = target;
	start();
	// start fetching the film once the first frame is on screen
	requestAnimationFrame(() => setTimeout(load, 0));
}

/**
 * The sound button and a stand-in for the score (./thread/score.ts), which is
 * only downloaded when the visitor first turns the sound on.
 */
function soundControl(btn: HTMLButtonElement, inView: () => boolean) {
	let score: Score | null = null;
	let loading: Promise<void> | null = null;
	let on = false, chapter = 0;
	const label = btn.querySelector('span')!;
	const show = () => {
		btn.setAttribute('aria-pressed', String(on));
		label.textContent = on ? 'on' : 'off';
	};
	btn.addEventListener('click', async () => {
		on = !on;
		show();
		if (on && !score && !loading) {
			// made inside the click: some browsers only allow sound that starts from a gesture
			const ac = new AudioContext();
			ac.resume().catch(() => {});
			loading = import('./thread/score')
				.then(({ createScore }) => {
					score = createScore(ac);
					score.chapter(chapter);
					if (!inView()) score.duck();
				})
				.catch((err) => {
					console.warn('[hero] sound unavailable:', err);
					on = false;
					show();
				});
		}
		if (loading) await loading;
		score?.setOn(on);
	});
	return {
		chapter(i: number) { chapter = i; score?.chapter(i); },
		move(speed: number) { score?.move(speed); },
		tension(k: number) { score?.tension(k); },
		cue(c: Cue | 'pop') { score?.cue(c); },
		/** Beats as heard while the score plays; the same tempo from the page clock otherwise. */
		beats(clock: number) { return score?.playing ? score.beats() : clock * (84 / 60); },
		duck() { score?.duck(); },
		resume() { score?.resume(); },
	};
}
