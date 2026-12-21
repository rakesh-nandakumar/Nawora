/**
 * Home hero conductor (see src/components/home/ThreadHero.astro).
 *
 * The story plays once. While it plays, the hero holds the screen and the
 * wheel, a finger or the keys drive a smooth, speed-capped slider
 * (./thread/driver.ts) that pauses at each chapter's words. At the end the
 * page scrolls on as usual, and from then on (this visit and later ones) the
 * hero is the story's last frame, the N, with a button to play it again.
 *
 * It also moves the words of each beat through depth, pins labels to things
 * in the 3D scene, and loads the WebGL film (./thread/scene.ts) after the
 * page has painted, so the 3D code never delays the first view.
 */
import { BEATS, CALLOUTS } from './thread/world';
import type { SceneApi, Cue } from './thread/scene';
import type { Score } from './thread/score';
import { createDriver } from './thread/driver';

/** localStorage: 'done' once the story has been watched to the end; from then on the hero is its last frame. */
const STORY_KEY = 'nw-story';
/** localStorage: 'off' if the visitor turned the sound off. */
const SOUND_KEY = 'nw-sound';

/**
 * Once the story has been watched, coming back to the home page from another page of the site (a link,
 * or back and forward) shows its last frame, still. Opening the home page directly (a typed or saved
 * link, a new tab, a reload) plays it again. The same rule runs before first paint in ThreadHero.astro.
 */
function stillOnArrival() {
	try {
		if (localStorage.getItem(STORY_KEY) !== 'done') return false;
		const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
		if (nav?.type === 'back_forward') return true;
		if (nav && nav.type !== 'navigate') return false;
		return !!document.referrer && new URL(document.referrer).origin === location.origin;
	} catch {
		return false;
	}
}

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
	const hint = root.querySelector<HTMLElement>('[data-th-hint]')!;
	const nudge = root.querySelector<HTMLElement>('[data-th-nudge]')!;

	/* the story plays once ----------------------------------------------------------- */
	/** 'story' while it plays and holds the screen; 'done' once it has been watched (or skipped): the last frame, still. */
	let mode: 'story' | 'done' = stillOnArrival() || reduced ? 'done' : 'story';
	root.classList.toggle('is-done', mode === 'done');

	/* layout -------------------------------------------------------------------- */
	let W = 0, H = 0, headerH = 0, heroH = 0;
	function measure() {
		headerH = header ? header.offsetHeight : 0;
		heroH = root.offsetHeight;
		root.style.setProperty('--hh', `${headerH}px`);
		W = stage.clientWidth;
		H = stage.clientHeight;
		scene?.resize(W, H);
	}

	/* the slider: each chapter pauses where its words are up, longer for more words --- */
	const span = (b: (typeof beats)[number]) => b.end - b.start;
	const driver = createDriver(chapters.map((b) => {
		if (b.id === 'finale') return { from: 0.972, at: 1, hold: 2.6 }; // the red dot lands, the beam stands
		const text = `${b.el.querySelector('.th-sr')?.textContent ?? ''} ${b.el.querySelector('.th-line')?.textContent ?? ''}`;
		const words = text.trim().split(/\s+/).length + (b.el.querySelector('.th-stats') ? 8 : 0);
		return { from: b.start + span(b) * 0.16, at: b.start + span(b) * 0.34, hold: Math.min(2.1, Math.max(1.1, 0.5 + words * 0.05)) };
	}));
	/** Progress shown, 0..1. */
	let p = mode === 'done' ? 1 : 0;
	/** The last frame is up and nothing moves any more: the film stops rendering and stays as an image. */
	let frozen = false, stillSince = -1;
	/** Clock time of the last input, and of the moment the story reached its end. */
	let lastInput = -99, endSince = -1, beganAt = -1;
	/** In 'done' after a visit's own ending: when to stop showing the "scroll on" nudge. */
	let exploreUntil = -1;
	/** The story was just watched to its end on this visit (rather than arrived at already over). */
	let watchedNow = false;

	/** True while the story holds the screen: the page sits at the top and the input drives the slider. */
	const holdsScreen = () => mode === 'story' && window.scrollY <= 2;
	/** Menus, the drawer and the consent banner keep their own scrolling. */
	const elsewhere = (t: EventTarget | null) => t instanceof Element && !!t.closest('.nw-consent, .nw-nav.is-open, .nw-nav__panel.is-open');
	const menuOpen = () => !!document.querySelector('.nw-nav.is-open, .nw-nav__panel.is-open');

	function push(dp: number) {
		lastInput = clock;
		if (!begun || !dp) return;
		driver.push(dp);
	}

	// the wheel and the trackpad: about eleven screens of scrolling, end to end, before the pace cap
	window.addEventListener('wheel', (e) => {
		if (!holdsScreen() || elsewhere(e.target) || e.ctrlKey) return;
		e.preventDefault();
		let dy = e.deltaY;
		if (e.deltaMode === 1) dy *= 16;
		else if (e.deltaMode === 2) dy *= H;
		push(Math.max(-240, Math.min(240, dy)) / (11 * Math.max(480, H)));
	}, { passive: false });

	// a finger: the story moves with the drag, and a flick sends it gliding on
	let ty = 0, tAt = 0, tVel = 0, touching = false;
	const touchScale = () => 1 / (9 * Math.max(480, H)); // progress per pixel dragged
	window.addEventListener('touchstart', (e) => {
		touching = e.touches.length === 1;
		if (!touching) return;
		ty = e.touches[0].clientY;
		tAt = performance.now();
		tVel = 0;
	}, { passive: true });
	window.addEventListener('touchmove', (e) => {
		if (!touching || e.touches.length !== 1 || !holdsScreen() || elsewhere(e.target)) return;
		e.preventDefault();
		const y = e.touches[0].clientY, t = performance.now();
		const dy = ty - y;
		tVel = tVel * 0.35 + ((dy / Math.max(8, t - tAt)) * 1000) * 0.65; // pixels per second, smoothed
		ty = y;
		tAt = t;
		lastInput = clock;
		if (begun) driver.follow(tVel * touchScale());
	}, { passive: false });
	const release = () => {
		if (!touching) return;
		touching = false;
		// a finger that stopped before lifting leaves the story at rest; a flick leaves it gliding
		if (performance.now() - tAt > 90) driver.follow(0);
		driver.follow(null);
	};
	window.addEventListener('touchend', release, { passive: true });
	window.addEventListener('touchcancel', release, { passive: true });

	// the keys
	window.addEventListener('keydown', (e) => {
		if (!holdsScreen() || e.altKey || e.ctrlKey || e.metaKey || menuOpen()) return;
		const el = e.target as Element | null;
		if (el?.closest?.('input, textarea, select, [contenteditable]')) return;
		let dp = 0;
		if (e.key === 'ArrowDown') dp = 0.014;
		else if (e.key === 'ArrowUp') dp = -0.014;
		else if (e.key === 'PageDown') dp = 0.05;
		else if (e.key === 'PageUp') dp = -0.05;
		else if (e.key === ' ' && !el?.closest?.('a, button')) dp = e.shiftKey ? -0.05 : 0.05;
		else if (e.key === 'Home' || e.key === 'End') {
			e.preventDefault();
			lastInput = clock;
			if (begun) driver.seekTo(e.key === 'Home' ? 0 : 1);
			return;
		} else return;
		e.preventDefault();
		push(dp);
	});

	/** The story has been watched (or skipped): the hero becomes its last frame and the page scrolls on. */
	function finish(watched: boolean) {
		if (mode === 'done') return;
		mode = 'done';
		root.classList.add('is-done');
		driver.set(1);
		p = 1;
		watchedNow = watched;
		if (watched) {
			try { localStorage.setItem(STORY_KEY, 'done'); } catch {}
			exploreUntil = clock + 7;
		} else scene?.land();
	}
	/** Plays the story again from the top. */
	function replay() {
		mode = 'story';
		root.classList.remove('is-done');
		driver.set(0);
		p = 0;
		endSince = -1;
		exploreUntil = -1;
		lastInput = clock;
		beganAt = clock;
		scene?.restart();
		frozen = false;
		stillSince = -1;
		start();
		sound.start();
		if (window.scrollY > 2) window.scrollTo({ top: 0, behavior: 'smooth' });
	}

	jumps.forEach((a) => a.addEventListener('click', (e) => {
		e.preventDefault();
		const b = beats.find((x) => x.id === a.dataset.thJump);
		if (!b || mode !== 'story' || !begun) return;
		lastInput = clock;
		driver.seekTo(b.id === 'finale' ? 1 : b.start + span(b) * 0.34);
	}));
	root.querySelector('[data-th-skip]')?.addEventListener('click', (e) => {
		e.preventDefault();
		finish(false);
		const after = document.getElementById('th-after');
		window.scrollTo({ top: heroH - headerH, behavior: reduced ? 'auto' : 'smooth' });
		after?.focus({ preventScroll: true });
	});
	root.querySelector('[data-th-replay]')?.addEventListener('click', (e) => {
		e.preventDefault();
		replay();
	});

	/* the site header: up at the start and the end, out of the way while the story plays -- */
	let pointerTop = false;
	if (fine) window.addEventListener('pointermove', (e) => { pointerTop = e.clientY < (pointerTop ? 160 : 72); }, { passive: true });
	const setClass = (el: Element, name: string, on: boolean) => { if (el.classList.contains(name) !== on) el.classList.toggle(name, on); };
	function syncHeader() {
		if (!header) return;
		const tuck = mode === 'story' && begun && p > 0.012 && p < 0.985 && window.scrollY <= 2 && !pointerTop && !menuOpen();
		setClass(header, 'is-tucked', tuck);
		setClass(header, 'th-over', window.scrollY < heroH - headerH);
		setClass(root, 'header-off', tuck || header.classList.contains('is-hidden'));
		setClass(document.documentElement, 'th-lock', holdsScreen());
	}

	/* hints: how to begin, how to go on, and that the page goes on after the end ------- */
	const hintText = hint.querySelector<HTMLElement>('[data-th-hint-sound]');
	const nudgeText = nudge.querySelector<HTMLElement>('[data-th-nudge-t]')!;
	const verb = fine ? 'Scroll' : 'Swipe up';
	let nudgeSays = '';
	function syncHints() {
		const opened = beganAt >= 0 && clock - beganAt > 2.8;
		setClass(hint, 'show', mode === 'story' && opened && p < 0.004 && window.scrollY <= 2);
		if (hintText) setClass(hintText, 'show', fine && sound.waiting);
		if (mode === 'done' && window.scrollY > 40) exploreUntil = -1; // seen: they have scrolled on
		let say = '';
		if (mode === 'story' && begun && p > 0.03 && p < 0.99 && clock - lastInput > 6 && Math.abs(driver.vel) < 0.0005 && !driver.holding) say = `${verb} to continue`;
		else if (mode === 'done' && clock < exploreUntil && window.scrollY < 40) say = `${verb} to explore`;
		if (say && say !== nudgeSays) nudgeText.textContent = say;
		if (say) nudgeSays = say;
		setClass(nudge, 'show', !!say);
		setClass(nudge, 'is-end', say.endsWith('explore'));
	}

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
	/** The current words' box on the stage, measured a few times a second and before anything moves in the frame, so it never forces a layout. */
	let box: { l: number; r: number; t: number; b: number } | null = null;
	let boxAt = -1, boxFor = '';
	function measureWords() {
		if (boxFor === active && clock - boxAt < 0.3) return;
		boxFor = active;
		boxAt = clock;
		// keep labels off the words: measured on the ink, not the block (a title's box is wider than its words)
		const beatEl = beats.find((b) => b.id === active)?.el;
		const sr = stage.getBoundingClientRect();
		box = null;
		for (const part of beatEl ? beatEl.querySelectorAll<HTMLElement>('.th-word, .th-intro-title, .th-line, .th-stats > div') : []) {
			textRange.selectNodeContents(part);
			const r = textRange.getBoundingClientRect();
			if (!r.width) continue;
			const fit = { l: r.left - sr.left - 50, r: r.right - sr.left + 50, t: r.top - sr.top - 64, b: r.bottom - sr.top + 24 };
			box = box ? { l: Math.min(box.l, fit.l), r: Math.max(box.r, fit.r), t: Math.min(box.t, fit.t), b: Math.max(box.b, fit.b) } : fit;
		}
	}
	function updateCallouts(q: number, dt: number) {
		const k = 1 - Math.exp(-dt * 10);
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
		if (!scene || begun) return;
		begun = true;
		beganAt = clock;
		scene.start();
		if (mode === 'story') sound.start();
		else scene.land(); // arriving at the still last frame: the mark has already landed
	};
	const finishLoader = () => {
		if (root.classList.contains('is-loaded')) return;
		root.classList.add('is-loaded');
		setTimeout(begin, 60);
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
			const [{ createScene }] = await Promise.all([sceneModule, fonts]);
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
			if (import.meta.env.DEV) {
				(window as any).__th = {
					scene, driver,
					get p() { return p; },
					get mode() { return mode; },
					get frozen() { return frozen; },
					/** Jumps the story to q, as if it had been watched up to there (for captures). */
					seek(q: number) { if (mode !== 'story') replay(); driver.set(q); p = q; },
					finish,
				};
			}
		} catch (err) {
			// no 3D: the words alone, at the end of the story, and the page scrolls as usual
			root.classList.add('no-gl');
			wantLoad = 1;
			finish(false);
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

		if (mode === 'story') {
			// a finger held still on the screen holds the story still
			if (touching && performance.now() - tAt > 70) driver.follow(0);
			p = begun ? driver.update(dt) : 0;
			// at the end: the mark lands, a moment to take it in, and once the input is quiet the page is let go
			if (begun && p >= 0.999) {
				if (endSince < 0) endSince = clock;
				if (clock - endSince > 1.4 && (clock - lastInput > 0.35 || clock - endSince > 3)) finish(true);
			} else endSince = -1;
		}
		mx += (tmx - mx) * (1 - Math.exp(-dt * 3));
		my += (tmy - my) * (1 - Math.exp(-dt * 3));

		measureWords(); // layout reads first, before this frame writes any styles
		if (scene) scene.beat = sound.beats(clock);
		scene?.frame(p, reduced ? 2 : clock, dt, reduced ? 0 : mx, reduced ? 0 : my);
		updateBeats(p);
		updateCallouts(p, dt);
		sound.move(scene?.speed ?? 0);
		sound.tension(p > 0.88 && p < 0.975 ? smooth(0.885, 0.97, p) : 0);
		// once the story is over and the visitor has moved on down the page, its music ends
		if (mode === 'done' && window.scrollY > H * 0.35) sound.stop();
		syncHeader();
		syncHints();
		// once the ending has landed and settled, stop: the hero holds its last frame like a picture
		if (mode === 'done' && begun && p >= 1) {
			if (stillSince < 0) stillSince = clock;
			if (!frozen && clock - stillSince > (watchedNow ? 7 : 1.2)) {
				frozen = true;
				stop();
				setClass(nudge, 'show', false);
			}
		} else stillSince = -1;

		if (loader && shownLoad < 1) {
			// the bar keeps up with the real progress, and once all is ready it does not linger
			shownLoad += (wantLoad - shownLoad) * Math.min(1, dt * (wantLoad >= 1 ? 14 : 9));
			if (wantLoad >= 1 && shownLoad > 0.95) { shownLoad = 1; finishLoader(); }
			bar.style.transform = `scaleX(${shownLoad.toFixed(3)})`;
			pct.textContent = String(Math.round(shownLoad * 100)).padStart(2, '0');
		}
	}

	function loop(time: number) {
		frame(time);
		raf = requestAnimationFrame(loop);
	}
	const start = () => { if (!raf && !frozen && visible && !document.hidden) { last = 0; raf = requestAnimationFrame(loop); } };
	const stop = () => { cancelAnimationFrame(raf); raf = 0; };
	new IntersectionObserver(([e]) => {
		visible = e.isIntersecting;
		if (visible) { start(); sound.resume(); } else { stop(); sound.duck(); }
	}).observe(root);
	document.addEventListener('visibilitychange', () => {
		if (document.hidden) { stop(); sound.duck(); }
		else { start(); if (visible) sound.resume(); }
	});
	window.addEventListener('resize', () => {
		measure();
		// a still image is drawn again at the new size
		if (frozen) requestAnimationFrame((t) => frame(t));
	});
	// the header and the page lock follow the page's own scroll even while the film is paused
	window.addEventListener('scroll', () => { if (!raf) syncHeader(); }, { passive: true });

	/* the mouse turns the camera a little (the cursor itself is the system's, styled in CSS, so it never lags) */
	stage.addEventListener('pointermove', (e) => {
		if (e.pointerType !== 'mouse') return;
		const r = stage.getBoundingClientRect();
		tmx = ((e.clientX - r.left) / r.width) * 2 - 1;
		tmy = ((e.clientY - r.top) / r.height) * 2 - 1;
	}, { passive: true });
	stage.addEventListener('pointerleave', () => { tmx = tmy = 0; });

	/* sound: on from the start (once the browser allows it), the button mutes and unmutes - */
	const sound = soundControl(root.querySelector<HTMLButtonElement>('[data-th-sound]')!, () => visible && !document.hidden);

	measure();
	start();
	// fetch the film's code at once, in parallel with the page; build it once the first frame is on screen
	const sceneModule = import('./thread/scene');
	requestAnimationFrame(() => setTimeout(load, 0));
}

/**
 * The sound: on by default, so the score (./thread/score.ts) starts with the
 * story. Browsers only let sound start after the visitor's first tap, click
 * or key press, so until then it waits, and starts on that first gesture.
 * The button turns it off, and on again; the choice is remembered.
 */
function soundControl(btn: HTMLButtonElement, inView: () => boolean) {
	let score: Score | null = null;
	let ac: AudioContext | null = null;
	let loading: Promise<void> | null = null;
	let pref = true;
	try { pref = localStorage.getItem(SOUND_KEY) !== 'off'; } catch {}
	/** The story is playing and wants its music. */
	let active = false;
	let chapter = 0;
	const label = btn.querySelector('span')!;
	const running = () => !!ac && ac.state === 'running';
	const show = () => {
		btn.setAttribute('aria-pressed', String(pref));
		label.textContent = pref ? 'on' : 'off';
		btn.classList.toggle('is-waiting', pref && active && !running());
	};
	const apply = () => { score?.setOn(pref && active); show(); };
	function ensure() {
		if (!ac) {
			try { ac = new AudioContext(); } catch { return; }
			ac.addEventListener('statechange', show);
		}
		if (!score && !loading) {
			const ctx = ac;
			loading = import('./thread/score')
				.then(({ createScore }) => {
					score = createScore(ctx);
					score.chapter(chapter);
					if (!inView()) score.duck();
					apply();
				})
				.catch((err) => console.warn('[hero] sound unavailable:', err));
		}
		if (ac.state !== 'running') ac.resume().catch(() => {});
	}
	// the first gesture anywhere lets the browser start it
	const unlock = () => { if (pref && active && ac && ac.state !== 'running') ac.resume().catch(() => {}); };
	for (const ev of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click']) window.addEventListener(ev, unlock, { capture: true, passive: true });
	btn.addEventListener('click', () => {
		pref = !pref;
		try { localStorage.setItem(SOUND_KEY, pref ? 'on' : 'off'); } catch {}
		if (pref && active) ensure();
		apply();
	});
	show();
	return {
		/** The story starts: its music starts too, if it is wanted. */
		start() { active = true; if (pref) ensure(); apply(); },
		/** The story is over. */
		stop() { if (!active) return; active = false; apply(); },
		/** Sound is wanted but the browser is still waiting for a first gesture. */
		get waiting() { return pref && active && !running(); },
		chapter(i: number) { chapter = i; score?.chapter(i); },
		move(speed: number) { score?.move(speed); },
		tension(k: number) { score?.tension(k); },
		cue(c: Cue | 'pop') { score?.cue(c); },
		/** Beats as heard while the score plays; the same tempo from the page clock otherwise. */
		beats(clock: number) { return score && score.playing && running() ? score.beats() : clock * (84 / 60); },
		duck() { score?.duck(); },
		resume() { score?.resume(); },
	};
}
