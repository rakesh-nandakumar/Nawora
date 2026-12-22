/**
 * Home hero conductor (see src/components/home/ThreadHero.astro).
 *
 * The story is a short film with a narrator and a score. The opening (the
 * dotted N) plays on its own; then one scroll, swipe, tap or key press plays
 * the rest like a video, at its own pace: the camera travels between the
 * chapters and slows down while each one is explained. The film's clock is
 * the soundtrack's, so picture, voice and music stay together (./thread/film.ts).
 * Without sound (muted, or not yet allowed by the browser) the narration shows
 * as captions. While it plays the hero holds the screen; at the end the page
 * scrolls on as usual, and from then on the hero is the film's last frame,
 * the N, with a button to play it again.
 *
 * It also moves the words of each beat through depth, pins labels to things
 * in the 3D scene, and loads the WebGL film (./thread/scene.ts) after the
 * page has painted, so the 3D code never delays the first view.
 */
import { BEATS, CALLOUTS } from './thread/world';
import type { SceneApi } from './thread/scene';
import { FILM, AUDIO_SRC, progressAt, lineAt, chapterAt, clockText } from './thread/film';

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
	const cc = root.querySelector<HTMLElement>('[data-th-cc]')!;
	const pauseBtn = root.querySelector<HTMLButtonElement>('[data-th-pause]');

	/* the story plays once ----------------------------------------------------------- */
	/** 'story' while it plays and holds the screen; 'done' once it has been watched (or skipped): the last frame, still. */
	let mode: 'story' | 'done' = stillOnArrival() || reduced ? 'done' : 'story';
	root.classList.toggle('is-done', mode === 'done');

	/** Scroll attempts while the film holds the screen: the third lets the visitor scroll past. */
	let scrollCalls = 0;
	/** Once true, the page is no longer locked to the hero and the visitor can scroll down. */
	let scrollReleased = false;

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

	/* the film: one scroll plays it, like a video ------------------------------------ */
	/** Seconds into the film. */
	let filmT = 0;
	/** 'waiting' for the one scroll that plays it, 'playing', or 'paused' by the visitor. */
	let film: 'waiting' | 'playing' | 'paused' = 'waiting';
	/** Progress shown, 0..1. */
	let p = mode === 'done' ? 1 : 0;
	/** For captures in development: progress pinned here instead of following the film. */
	let pinned = -1;
	/** The last frame is up and nothing moves any more: the film stops rendering and stays as an image. */
	let frozen = false, stillSince = -1;
	/** Clock times: the opening began, the film started, the visitor last scrolled while it played. */
	let beganAt = -1, startedAt = -1, scrolledAt = -99;
	/** In 'done' after a visit's own ending: when to stop showing the "scroll on" nudge. */
	let exploreUntil = -1;
	/** The film was just watched to its end on this visit (rather than arrived at already over). */
	let watchedNow = false;
	/** Asked to play before the film was ready: it plays as soon as it is. */
	let wantPlay = false;
	/** Time for the music's pulse: the film's while it plays, the page's otherwise. */
	let beatT = 0;

	/** True while the story holds the screen: the page sits at the top and the input belongs to the film. */
	const holdsScreen = () => mode === 'story' && window.scrollY <= 2 && !scrollReleased;
	/** Open menus keep their own scrolling, and so does the consent banner where it scrolls; a swipe on the rest of it plays the film. */
	const elsewhere = (t: EventTarget | null) => {
		if (!(t instanceof Element)) return false;
		if (t.closest('.nw-nav.is-open, .nw-nav__panel.is-open')) return true;
		const banner = t.closest('.nw-consent');
		for (let el: Element | null = t; banner && el && el !== banner.parentElement; el = el.parentElement) {
			if (el.scrollHeight > el.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return true;
		}
		return false;
	};
	const menuOpen = () => !!document.querySelector('.nw-nav.is-open, .nw-nav__panel.is-open');

	function syncPause() {
		root.classList.toggle('is-playing', mode === 'story' && film === 'playing');
		root.classList.toggle('is-paused', mode === 'story' && film === 'paused');
		if (!pauseBtn) return;
		const paused = film !== 'playing';
		pauseBtn.setAttribute('aria-label', paused ? 'Play the story' : 'Pause the story');
		pauseBtn.classList.toggle('is-paused', paused);
	}
	/** Plays (or resumes) the film. `gesture`: called from a click, tap or key, so sound may start too. */
	function play(gesture: boolean) {
		if (mode !== 'story' || film === 'playing') return;
		if (!begun) { wantPlay = true; return; }
		if (film === 'waiting') { filmT = 0; startedAt = clock; scrolledAt = -99; }
		film = 'playing';
		sound.play(gesture);
		syncPause();
	}
	function pause() {
		if (film !== 'playing') return;
		film = 'paused';
		sound.pause();
		syncPause();
	}
	/** Jumps the film to t seconds (the chapter links, the arrow keys). */
	function seekFilm(t: number, gesture: boolean) {
		if (mode !== 'story' || !begun) return;
		filmT = Math.min(FILM.end - 0.5, Math.max(0, t));
		sound.seek(filmT);
		if (film !== 'playing') play(gesture);
	}
	function stepChapter(dir: number) {
		const times = FILM.chapters.map((c) => chapterAt(c.id));
		const next = dir > 0 ? times.find((t) => t > filmT + 0.5) : [...times].reverse().find((t) => t < filmT - 2);
		seekFilm(next ?? (dir > 0 ? FILM.end : 0), true);
	}

	// a scroll or a swipe plays it; while it plays the page stays put and the film keeps its own pace
	const intent = (dir: number) => {
		if (film !== 'playing') { if (dir > 0) play(false); }
		else if (clock - startedAt > 1.5) scrolledAt = clock; // (not the tail of the scroll that started it)
	};
	window.addEventListener('wheel', (e) => {
		if (!holdsScreen() || elsewhere(e.target) || e.ctrlKey) return;
		scrollCalls++;
		if (scrollCalls >= 3) {
			scrollReleased = true;
			return; // the third call lets the visitor scroll past the video
		}
		e.preventDefault();
		if (Math.abs(e.deltaY) >= 2) intent(Math.sign(e.deltaY));
	}, { passive: false });
	let ty = 0, touching = false;
	window.addEventListener('touchstart', (e) => {
		touching = e.touches.length === 1;
		if (touching) ty = e.touches[0].clientY;
	}, { passive: true });
	window.addEventListener('touchmove', (e) => {
		if (!touching || e.touches.length !== 1 || !holdsScreen() || elsewhere(e.target)) return;
		scrollCalls++;
		if (scrollCalls >= 3) {
			scrollReleased = true;
			return; // the third call lets the visitor scroll past the video
		}
		e.preventDefault();
		const dy = ty - e.touches[0].clientY;
		if (Math.abs(dy) > 28) { intent(Math.sign(dy)); ty = e.touches[0].clientY; }
	}, { passive: false });
	window.addEventListener('touchend', () => { touching = false; }, { passive: true });
	// a click or tap on the picture plays it too
	stage.addEventListener('click', (e) => {
		if ((e.target as Element).closest('a, button, input, .th-index, .th-rail')) return;
		if (holdsScreen() && film !== 'playing') play(true);
	});

	// the keys: down, space or enter to play; space pauses; left and right step through the chapters
	window.addEventListener('keydown', (e) => {
		if (!holdsScreen() || e.altKey || e.ctrlKey || e.metaKey || menuOpen()) return;
		const el = e.target as Element | null;
		if (el?.closest?.('input, textarea, select, [contenteditable]')) return;
		const onControl = !!el?.closest?.('a, button');
		const k = e.key;
		if (k === ' ' && !onControl) film === 'playing' ? pause() : play(true);
		else if ((k === 'ArrowDown' || k === 'PageDown' || (k === 'Enter' && !onControl)) && film !== 'playing') play(true);
		else if (k === 'ArrowRight') stepChapter(1);
		else if (k === 'ArrowLeft') stepChapter(-1);
		else if (k === 'Home') seekFilm(0, true);
		else if (k === 'End') seekFilm(chapterAt('finale'), true);
		else if (!['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp'].includes(k)) return;
		e.preventDefault(); // the page itself stays put while the film holds the screen
	});

	/** The film has been watched (or skipped): the hero becomes its last frame and the page scrolls on. */
	function finish(watched: boolean) {
		if (mode === 'done') return;
		mode = 'done';
		film = 'waiting';
		pinned = -1;
		root.classList.add('is-done');
		p = 1;
		filmT = FILM.end;
		watchedNow = watched;
		if (watched) {
			// the music rings out under the last frame
			try { localStorage.setItem(STORY_KEY, 'done'); } catch {}
			exploreUntil = clock + 7;
			root.classList.add('th--watched'); // the video ended: small animation
		} else {
			scene?.land();
			sound.stop();
		}
		syncPause();
	}
	/** Plays the film again from the top. */
	function replay() {
		mode = 'story';
		root.classList.remove('is-done', 'th--watched');
		film = 'waiting';
		filmT = 0;
		p = 0;
		pinned = -1;
		scrollCalls = 0;
		scrollReleased = false;
		exploreUntil = -1;
		beganAt = clock;
		scene?.restart();
		frozen = false;
		stillSince = -1;
		start();
		sound.seek(0);
		play(true);
		if (window.scrollY > 2) window.scrollTo({ top: 0, behavior: 'smooth' });
	}

	jumps.forEach((a) => a.addEventListener('click', (e) => {
		e.preventDefault();
		if (mode === 'story') seekFilm(chapterAt(a.dataset.thJump!), true);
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
	pauseBtn?.addEventListener('click', () => (film === 'playing' ? pause() : play(true)));

	/* the site header: up at the start and the end, out of the way while the story plays -- */
	let pointerTop = false;
	if (fine) window.addEventListener('pointermove', (e) => { pointerTop = e.clientY < (pointerTop ? 160 : 72); }, { passive: true });
	const setClass = (el: Element, name: string, on: boolean) => { if (el.classList.contains(name) !== on) el.classList.toggle(name, on); };
	function syncHeader() {
		if (!header) return;
		const tuck = mode === 'story' && film !== 'waiting' && p > 0.012 && p < 0.985 && window.scrollY <= 2 && !pointerTop && !menuOpen();
		setClass(header, 'is-tucked', tuck);
		setClass(header, 'th-over', window.scrollY < heroH - headerH);
		setClass(root, 'header-off', tuck || header.classList.contains('is-hidden'));
		setClass(document.documentElement, 'th-lock', holdsScreen());
	}

	/* hints: how to start it, sound, and that the page goes on after the end ---------- */
	const hintMore = hint.querySelector<HTMLElement>('[data-th-hint-sound]');
	const nudgeText = nudge.querySelector<HTMLElement>('[data-th-nudge-t]')!;
	const verb = fine ? 'Scroll' : 'Swipe up';
	let nudgeSays = '', ccSays: string | null = null;
	const consent = document.getElementById('nw-consent');
	function syncHints() {
		const opened = beganAt >= 0 && clock - beganAt > 2.4;
		setClass(hint, 'show', mode === 'story' && film === 'waiting' && opened && window.scrollY <= 2);
		if (mode === 'done' && window.scrollY > 40) exploreUntil = -1; // seen: they have scrolled on
		let say = '';
		const playing = mode === 'story' && film === 'playing';
		const bannerUp = !!consent && !consent.hidden;
		if (mode === 'story' && film === 'waiting' && opened && bannerUp && window.scrollY <= 2) say = fine ? 'Scroll or click to play the story' : 'Swipe up or tap to play the story'; // the cookie banner covers the hint below
		else if (playing && sound.waiting && clock - startedAt < 10) say = fine ? 'Click anywhere for sound' : 'Tap anywhere for sound';
		else if (playing && clock - scrolledAt < 2.6) say = 'It plays by itself · skip any time';
		else if (mode === 'story' && film === 'paused') say = `Paused · ${verb.toLowerCase()} to play`;
		else if (mode === 'done' && clock < exploreUntil && window.scrollY < 40) say = `${verb} to explore`;
		if (say && say !== nudgeSays) nudgeText.textContent = say;
		if (say) nudgeSays = say;
		setClass(nudge, 'show', !!say);
		setClass(nudge, 'is-end', say.endsWith('explore'));
		// the narration as captions whenever it is not heard
		const line = mode === 'story' && film !== 'waiting' && !sound.audible ? lineAt(filmT) : null;
		const text = line ? line.text : null;
		if (text !== ccSays) {
			ccSays = text;
			if (text) cc.textContent = text;
			setClass(cc, 'show', !!text);
		}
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
			// the idea's camera runs on to the very end of its beat while it is told (see scripts/pitch/timeline.py),
			// so its words stay up until the camera leaves
			const eOut = last ? 0 : b.id === 'idea' ? smooth(0.93, 1.02, lp) : smooth(0.8, 1, lp);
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
		if (mode !== 'story') scene.land(); // arriving at the still last frame: the mark has already landed
		else play(false); // the video starts right away in the hero
		sound.prepare();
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
			});
			measure();
			root.classList.add('is-ready');
			wantLoad = 1;
			if (!loader || root.classList.contains('is-loaded')) begin();
			if (import.meta.env.DEV) {
				(window as any).__th = {
					scene,
					get p() { return p; },
					get t() { return filmT; },
					get mode() { return mode; },
					get film() { return film; },
					get frozen() { return frozen; },
					get sound() { return sound.state(); },
					/** Pins the story at progress q (for captures). */
					seek(q: number) { if (mode !== 'story') { replay(); pause(); } pinned = q; p = q; },
					seekTime: (t: number) => seekFilm(t, false),
					play: () => play(false),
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
		const realDt = Math.min(0.5, last ? (time - last) / 1000 : 0.016); // the film keeps real time, even through slow frames
		const dt = Math.min(0.1, realDt);
		last = time;
		clock += dt;

		if (mode === 'story') {
			if (film === 'playing') {
				filmT = sound.follow(filmT, realDt); // the soundtrack's clock while it plays, the page's otherwise
				if (filmT >= FILM.end) finish(true);
			}
			if (mode === 'story') p = pinned >= 0 ? pinned : begun ? progressAt(filmT) : 0;
		}
		beatT = mode === 'story' && film === 'playing' ? filmT : beatT + dt;
		mx += (tmx - mx) * (1 - Math.exp(-dt * 3));
		my += (tmy - my) * (1 - Math.exp(-dt * 3));

		measureWords(); // layout reads first, before this frame writes any styles
		if (scene) scene.beat = beatT * (FILM.bpm / 60);
		scene?.frame(p, reduced ? 2 : clock, dt, reduced ? 0 : mx, reduced ? 0 : my);
		updateBeats(p);
		updateCallouts(p, dt);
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
		if (visible) { start(); if (film === 'playing') sound.play(false); } else { stop(); sound.pause(); }
	}).observe(root);
	document.addEventListener('visibilitychange', () => {
		if (document.hidden) { stop(); sound.pause(); }
		else { start(); if (visible && film === 'playing') sound.play(false); }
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

	/* sound: on by default; the button mutes and unmutes ------------------------------ */
	const sound = soundControl(root.querySelector<HTMLButtonElement>('[data-th-sound]')!, () => filmT, () => mode === 'story' && film === 'playing');
	if (hintMore) hintMore.textContent = `· ${clockText(FILM.end)}, narrated`;
	syncPause();

	measure();
	start();
	// fetch the film's code at once, in parallel with the page; build it once the first frame is on screen
	const sceneModule = import('./thread/scene');
	requestAnimationFrame(() => setTimeout(load, 0));
}

/**
 * The soundtrack: the score and the narrator in one file, played by an audio
 * element whose clock the film follows. Sound is on by default, but browsers
 * only allow it after a click, tap or key press, so a film started by the
 * wheel plays muted (which is allowed) and turns its sound on at the first
 * such gesture. The button turns it off, and on again; the choice is kept.
 */
function soundControl(btn: HTMLButtonElement, now: () => number, playing: () => boolean) {
	let pref = true;
	try { pref = localStorage.getItem(SOUND_KEY) !== 'off'; } catch {}
	let audio: HTMLAudioElement | null = null;
	let fading = 0;
	const label = btn.querySelector('span')!;
	const activated = () => (navigator as any).userActivation?.hasBeenActive ?? false;
	const show = () => {
		btn.setAttribute('aria-pressed', String(pref));
		label.textContent = pref ? 'on' : 'off';
		btn.classList.toggle('is-waiting', api.waiting);
	};
	function el() {
		if (!audio) {
			audio = new Audio();
			audio.preload = 'auto';
			audio.src = AUDIO_SRC;
			for (const ev of ['playing', 'pause', 'volumechange']) audio.addEventListener(ev, show);
		}
		return audio;
	}
	/** Starts the element at the film's time; with sound if allowed, muted if not (and unmuted later). */
	function run(withSound: boolean) {
		const a = el();
		clearInterval(fading);
		fading = 0;
		a.volume = 1;
		if (Math.abs(a.currentTime - now()) > 0.3) a.currentTime = now();
		a.muted = !(pref && withSound);
		a.play().catch(() => {
			if (a.muted || !playing()) return;
			a.muted = true; // not allowed with sound yet: on, muted, until the first gesture
			a.play().catch(() => {});
		});
		show();
	}
	// the first click, tap or key press anywhere lets the sound in
	const unlock = () => {
		if (!audio || !pref || !playing()) return;
		if (audio.muted || audio.paused) run(true);
	};
	for (const ev of ['pointerup', 'touchend', 'keydown', 'click']) window.addEventListener(ev, unlock, { capture: true, passive: true });
	btn.addEventListener('click', () => {
		pref = !pref;
		try { localStorage.setItem(SOUND_KEY, pref ? 'on' : 'off'); } catch {}
		if (audio) {
			if (pref && playing()) run(true);
			else audio.muted = !pref;
		}
		show();
	});
	const api = {
		/** Starts loading the soundtrack (once the film is ready, so it never slows the page). */
		prepare() { el(); },
		play(gesture: boolean) { run(gesture || activated()); },
		pause() { audio?.pause(); },
		seek(t: number) { if (audio) audio.currentTime = t; },
		/** The film is over or skipped: the sound fades out. */
		stop() {
			const a = audio;
			if (!a || a.paused || fading) return;
			let ticks = 0;
			fading = window.setInterval(() => {
				a.volume = Math.max(0, a.volume - 0.08); // (iOS keeps the volume where it is: it simply stops)
				if (a.volume <= 0.01 || ++ticks > 14) { a.pause(); clearInterval(fading); fading = 0; }
			}, 40);
		},
		/**
		 * The film's next time: it runs on the page's clock, gently pulled to the soundtrack's while that
		 * plays (never backwards). If the two drift apart, the one behind jumps to the other.
		 */
		follow(t: number, dt: number) {
			const a = audio;
			if (!a || a.paused || a.seeking || a.readyState < 3) return t + dt;
			const d = a.currentTime - t;
			if (d > 0.5) return a.currentTime; // the picture fell behind (a slow frame): it catches up with the sound
			if (d < -0.8) { a.currentTime = t + dt; return t + dt; } // the sound stalled and fell behind: it jumps to the picture
			return t + dt * Math.min(2, Math.max(0.4, 1 + d * 3));
		},
		/** Sound is wanted but the browser is still waiting for a gesture. */
		get waiting() { return pref && playing() && !!audio && (audio.muted || audio.paused); },
		/** The narration can be heard (otherwise it shows as captions). */
		get audible() { return pref && !!audio && !audio.muted && !audio.paused && audio.readyState >= 3; },
		state() { return audio ? { t: +audio.currentTime.toFixed(2), paused: audio.paused, muted: audio.muted, ready: audio.readyState, pref } : null; },
	};
	return api;
}
