/**
 * Home hero conductor (see src/components/home/ThreadHero.astro).
 *
 * Reads the scroll, moves the words of each beat through depth, pins labels
 * to things in the 3D scene, and loads the WebGL film (./thread/scene.ts)
 * after the page has painted, so the 3D code never delays the first view.
 */
import { BEATS, CALLOUTS } from './thread/world';
import type { SceneApi } from './thread/scene';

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
	const callouts = CALLOUTS.map((c, i) => ({ ...c, el: root.querySelector<HTMLElement>(`[data-co="${i}"]`)!, x: 0, y: 0, o: 0, side: '' }));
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
		for (const c of callouts) {
			let want = 0;
			if (scene && c.beat === active) {
				const pr = scene.project(c.at);
				const far = c.beat === 'finale' ? 400 : 30;
				const blocked = box && pr.x > box.l && pr.x < box.r && pr.y > box.t && pr.y < box.b;
				if (pr.visible && pr.depth < far && !blocked) {
					want = c.beat === 'finale' ? smooth(0.95, 0.99, q) : 1 - smooth(far * 0.6, far, pr.depth);
					if (c.o < 0.02) { c.x = pr.x; c.y = pr.y; }
					c.x += (pr.x - c.x) * Math.min(1, k * 2.4);
					c.y += (pr.y - c.y) * Math.min(1, k * 2.4);
					const side = c.x > W * 0.58 ? 'l' : 'r';
					if (side !== c.side) {
						c.side = side;
						c.el.classList.toggle('l', side === 'l');
						c.el.classList.toggle('r', side === 'r');
					}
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
	const finishLoader = () => {
		root.classList.add('is-loaded');
		try { sessionStorage.setItem('th-seen', '1'); } catch {}
	};
	if (loader) setTimeout(finishLoader, 7000); // never hold the page for long

	async function load() {
		try {
			const probe = document.createElement('canvas');
			if (!probe.getContext('webgl2')) throw new Error('WebGL2 unavailable');
			const [{ createScene }] = await Promise.all([
				import('./thread/scene'),
				document.fonts?.load('400 20px Geist').catch(() => {}),
			]);
			wantLoad = 0.3;
			scene = await createScene(canvas, {
				tier,
				reduced,
				onProgress: (k) => (wantLoad = 0.3 + k * 0.7),
			});
			measure();
			root.classList.add('is-ready');
			wantLoad = 1;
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

		scene?.frame(reduced ? q : p, reduced ? 2 : clock, dt, reduced ? 0 : mx, reduced ? 0 : my);
		updateBeats(reduced ? q : p);
		updateCallouts(reduced ? q : p, dt);
		sound.move(scene?.speed ?? 0);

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
	document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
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
	const sound = createScore(root.querySelector<HTMLButtonElement>('[data-th-sound]')!);

	measure();
	readScroll();
	p = target;
	start();
	// start fetching the film once the first frame is on screen
	requestAnimationFrame(() => setTimeout(load, 0));
}

/**
 * A generated score: a warm pad that changes chord with each chapter and
 * resolves to a major chord at the end, a whoosh on every cut, and a filter
 * that opens as the camera speeds up. Nothing plays until the visitor asks.
 */
function createScore(btn: HTMLButtonElement) {
	// one chord per beat (Hz): Am · Am · F · C · G · Em · F · C · A
	const CHORDS = [
		[110, 164.81, 261.63], [110, 164.81, 261.63], [87.31, 130.81, 220], [130.81, 196, 329.63],
		[98, 146.83, 246.94], [82.41, 164.81, 246.94], [87.31, 130.81, 220], [130.81, 196, 329.63],
		[110, 164.81, 277.18],
	];
	let ac: AudioContext | null = null;
	let master: GainNode, filter: BiquadFilterNode, verb: ConvolverNode;
	const voices: OscillatorNode[][] = [];
	let on = false, chord = 0;

	function impulse(ctx: AudioContext, seconds: number) {
		const len = ctx.sampleRate * seconds;
		const buf = ctx.createBuffer(2, len, ctx.sampleRate);
		for (let ch = 0; ch < 2; ch++) {
			const d = buf.getChannelData(ch);
			for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
		}
		return buf;
	}

	function build() {
		ac = new AudioContext();
		master = ac.createGain();
		master.gain.value = 0;
		filter = ac.createBiquadFilter();
		filter.type = 'lowpass';
		filter.frequency.value = 700;
		filter.Q.value = 2;
		verb = ac.createConvolver();
		verb.buffer = impulse(ac, 3.2);
		const wet = ac.createGain();
		wet.gain.value = 0.55;
		filter.connect(master);
		filter.connect(verb).connect(wet).connect(master);
		master.connect(ac.destination);
		CHORDS[chord].forEach((f, i) => {
			const pair = [-7, 7].map((cents) => {
				const o = ac!.createOscillator();
				o.type = i === 0 ? 'triangle' : 'sawtooth';
				o.frequency.value = f;
				o.detune.value = cents;
				const g = ac!.createGain();
				g.gain.value = i === 0 ? 0.32 : 0.11;
				o.connect(g).connect(filter);
				o.start();
				return o;
			});
			voices.push(pair);
		});
	}

	function set(next: boolean) {
		on = next;
		if (on && !ac) build();
		btn.setAttribute('aria-pressed', String(on));
		btn.querySelector('span')!.textContent = on ? 'on' : 'off';
		if (!ac) return;
		if (on) ac.resume();
		master.gain.setTargetAtTime(on ? 0.09 : 0, ac.currentTime, 0.6);
	}
	btn.addEventListener('click', () => set(!on));

	function whoosh() {
		if (!ac || !on) return;
		const len = ac.sampleRate * 1.2;
		const buf = ac.createBuffer(1, len, ac.sampleRate);
		const d = buf.getChannelData(0);
		for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
		const src = ac.createBufferSource();
		src.buffer = buf;
		const bp = ac.createBiquadFilter();
		bp.type = 'bandpass';
		bp.Q.value = 1.2;
		bp.frequency.setValueAtTime(240, ac.currentTime);
		bp.frequency.exponentialRampToValueAtTime(2600, ac.currentTime + 0.5);
		bp.frequency.exponentialRampToValueAtTime(400, ac.currentTime + 1.2);
		const g = ac.createGain();
		g.gain.setValueAtTime(0.0001, ac.currentTime);
		g.gain.exponentialRampToValueAtTime(0.22, ac.currentTime + 0.35);
		g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 1.2);
		src.connect(bp).connect(g).connect(verb ?? master);
		src.start();
	}

	return {
		chapter(i: number) {
			chord = Math.min(CHORDS.length - 1, i);
			if (!ac || !on) return;
			CHORDS[chord].forEach((f, v) => voices[v]?.forEach((o) => o.frequency.setTargetAtTime(f, ac!.currentTime, 0.5)));
			whoosh();
		},
		move(speed: number) {
			if (!ac || !on) return;
			filter.frequency.setTargetAtTime(600 + Math.min(1, speed / 25) * 2400, ac.currentTime, 0.25);
		},
		duck() { if (ac && on) master.gain.setTargetAtTime(0, ac.currentTime, 0.3); },
		resume() { if (ac && on) master.gain.setTargetAtTime(0.09, ac.currentTime, 0.6); },
	};
}
