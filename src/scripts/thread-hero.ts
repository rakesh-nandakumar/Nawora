/**
 * Home hero engine (see src/components/home/ThreadHero.astro).
 *
 * A single glowing thread winds through 3D space; scrolling the pinned hero
 * moves the camera along it. Drawn with the 2D canvas in additive blending,
 * so there is no WebGL or library to download.
 */

const root = document.querySelector<HTMLElement>('[data-th]');
if (root) init(root);

function init(root: HTMLElement) {
	const stage = root.querySelector<HTMLElement>('.th-stage')!;
	const canvas = root.querySelector<HTMLCanvasElement>('.th-gl')!;
	const ctx = canvas.getContext('2d', { alpha: false });
	if (!ctx) return;

	const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const header = document.querySelector<HTMLElement>('.nw-header');

	const chapters = [...root.querySelectorAll<HTMLElement>('[data-th-ch]')];
	const jumps = [...root.querySelectorAll<HTMLAnchorElement>('[data-th-jump]')];
	const railLinks = [...root.querySelectorAll<HTMLAnchorElement>('.th-rail a')];
	const fill = root.querySelector<HTMLElement>('[data-th-fill]')!;
	const now = root.querySelector<HTMLElement>('[data-th-now]')!;
	const tagsBox = root.querySelector<HTMLElement>('.th-tags')!;
	const tags = [...root.querySelectorAll<HTMLElement>('[data-th-tag]')];

	/* Where each chapter starts, as a share of the hero's scroll (0..1). */
	const STARTS = [0.13, 0.35, 0.57, 0.8];
	const TOTAL = STARTS.length;

	root.classList.add('is-live');

	// The site header slides away on scroll; let the hero's top row move up with it.
	if (header) {
		const sync = () => root.classList.toggle('header-off', header.classList.contains('is-hidden'));
		new MutationObserver(sync).observe(header, { attributes: true, attributeFilter: ['class'] });
		sync();
	}

	/* layout ------------------------------------------------------------------- */
	let W = 0, H = 0, DPR = 1;
	let trackTop = 0, trackLen = 1;

	function measure() {
		root.style.setProperty('--hh', `${header ? header.offsetHeight : 0}px`);
		DPR = Math.min(window.devicePixelRatio || 1, 2);
		W = stage.clientWidth;
		H = stage.clientHeight;
		canvas.width = Math.round(W * DPR);
		canvas.height = Math.round(H * DPR);
		const r = root.getBoundingClientRect();
		trackTop = r.top + window.scrollY;
		trackLen = Math.max(1, root.offsetHeight - H);
		railLinks.forEach((a) => {
			const n = Number(a.dataset.thJump) - 1;
			a.style.top = `${(STARTS[n] ?? 0) * 100}%`;
		});
		if (reduced) frame(performance.now());
	}

	/* scroll and chapters ------------------------------------------------------ */
	let target = 0;   // where the page is
	let prog = 0;     // eased progress the scene shows
	let active = -1;

	function readScroll() {
		target = Math.min(1, Math.max(0, (window.scrollY - trackTop) / trackLen));
	}

	function setChapter(p: number) {
		let idx = 0;
		for (let i = 0; i < TOTAL; i++) if (p >= STARTS[i]) idx = i + 1;
		root.classList.toggle('past-intro', idx > 0);
		if (idx !== active) {
			active = idx;
			chapters.forEach((el) => el.classList.toggle('on', Number(el.dataset.thCh) === idx));
			jumps.forEach((a) => a.classList.toggle('on', Number(a.dataset.thJump) === idx));
			now.textContent = String(idx).padStart(2, '0');
			tagsBox.classList.toggle('on', idx === 3);
			if (idx > 0) sound.tick();
		}
		// fill the little rule beside "Chapter" as the chapter is read
		if (idx > 0 && idx <= TOTAL) {
			const a = STARTS[idx - 1], b = STARTS[idx] ?? 1;
			const el = chapters.find((c) => Number(c.dataset.thCh) === idx);
			el?.style.setProperty('--p', Math.min(1, (p - a) / (b - a)).toFixed(3));
		}
		fill.style.transform = `scaleY(${p.toFixed(4)})`;
	}

	jumps.forEach((a) =>
		a.addEventListener('click', (e) => {
			e.preventDefault();
			const n = Number(a.dataset.thJump) - 1;
			const y = trackTop + ((STARTS[n] ?? 0) + 0.04) * trackLen;
			window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
		})
	);

	/* the thread --------------------------------------------------------------- */
	const RUN = 7000;      // world distance travelled over the whole hero
	const AHEAD = 3400;    // how far ahead the thread is drawn
	const STEP = 14;       // world units per segment
	const FOCAL = 0.9;     // focal length as a share of the screen height

	function curve(s: number, t: number, out: { x: number; y: number }) {
		out.x = 260 * Math.sin(s * 0.0019 + t * 0.12) + 120 * Math.sin(s * 0.0051 + 1.3) + 40 * Math.sin(s * 0.013 + t * 0.4);
		out.y = 170 * Math.cos(s * 0.0015 + 0.4) + 90 * Math.sin(s * 0.0043 + 0.7 + t * 0.1) + 30 * Math.cos(s * 0.011 + t * 0.3);
		return out;
	}

	// dust: points in a tube around the camera path, wrapped in depth
	const DUST = Math.round(Math.min(520, (innerWidth * innerHeight) / 3200));
	const dust = Array.from({ length: DUST }, () => ({
		x: (Math.random() - 0.5) * 2600,
		y: (Math.random() - 0.5) * 1700,
		z: Math.random() * AHEAD,
		r: Math.random() * 1.1 + 0.3,
	}));

	let mx = 0, my = 0, tmx = 0, tmy = 0; // mouse, -1..1
	const P = { x: 0, y: 0 };
	const C = { x: 0, y: 0 };
	const xs = new Float32Array(Math.ceil(AHEAD / STEP) + 2);
	const ys = new Float32Array(xs.length);
	const ws = new Float32Array(xs.length);
	const as = new Float32Array(xs.length);

	function frame(time: number) {
		const t = reduced ? 0 : time / 1000;
		prog += (target - prog) * (reduced ? 1 : 0.075);
		if (Math.abs(target - prog) < 0.00005) prog = target;
		mx += (tmx - mx) * 0.05;
		my += (tmy - my) * 0.05;
		setChapter(prog);

		const cz = prog * RUN + t * 18; // the thread drifts toward us slowly even at rest
		// the camera sits off the thread and follows it loosely
		curve(cz + 520, t, C);
		const camX = C.x * 0.82 - 150 * (W < 720 ? 0.2 : 1) + mx * 70;
		const camY = C.y * 0.82 + 70 + my * 45;
		const f = FOCAL * H;
		// on narrow screens the text fills the lower half, so the scene sits higher
		const cx = W / 2, cy = H * (W < 720 ? 0.3 : 0.46);

		ctx!.setTransform(DPR, 0, 0, DPR, 0, 0);
		ctx!.globalCompositeOperation = 'source-over';
		ctx!.fillStyle = '#000';
		ctx!.fillRect(0, 0, W, H);
		ctx!.globalCompositeOperation = 'lighter';

		// dust
		ctx!.fillStyle = '#f2eee7';
		for (const d of dust) {
			let dz = (d.z - cz) % AHEAD;
			if (dz < 0) dz += AHEAD;
			if (dz < 30) continue;
			const k = f / dz;
			const sx = cx + (d.x - mx * 40) * k;
			const sy = cy + (d.y - my * 30) * k;
			if (sx < -4 || sx > W + 4 || sy < -4 || sy > H + 4) continue;
			const a = Math.min(1, dz / 300) * (1 - dz / AHEAD) * 0.55;
			const r = Math.max(0.4, d.r * k * 2.2);
			ctx!.globalAlpha = a;
			ctx!.fillRect(sx - r / 2, sy - r / 2, r, r);
		}

		// project the thread
		let n = 0;
		for (let s = cz + 40; s < cz + AHEAD; s += STEP) {
			const dz = s - cz;
			curve(s, t, P);
			const k = f / dz;
			xs[n] = cx + (P.x - camX) * k;
			ys[n] = cy + (P.y - camY) * k;
			ws[n] = Math.min(2.6, Math.max(0.6, 7 * k));
			// fade in near the lens and out into the distance
			const near = Math.min(1, Math.max(0, (dz - 120) / 520));
			as[n] = near * near * (3 - 2 * near) * Math.pow(1 - dz / AHEAD, 1.2);
			n++;
		}

		ctx!.lineCap = 'round';
		ctx!.lineJoin = 'round';
		// three passes: wide glow, warm halo, hot core. Segments are stroked in
		// short runs so round joins don't stack up into beads under 'lighter'.
		const passes: Array<[string, number, number]> = [
			['#ff3a26', 10, 0.075],
			['#ff4a30', 3.4, 0.3],
			['#ffe4d8', 0.9, 1],
		];
		const RUN_LEN = 6;
		for (const [color, wMul, aMul] of passes) {
			ctx!.strokeStyle = color;
			for (let i = 0; i < n - 1; i += RUN_LEN) {
				const end = Math.min(n - 1, i + RUN_LEN);
				const m = (i + end) >> 1;
				const a = as[m] * aMul;
				if (a < 0.004) continue;
				ctx!.globalAlpha = a;
				ctx!.lineWidth = ws[m] * wMul;
				ctx!.beginPath();
				ctx!.moveTo(xs[i], ys[i]);
				for (let j = i + 1; j <= end; j++) ctx!.lineTo(xs[j], ys[j]);
				ctx!.stroke();
			}
		}

		// a spark that runs along the thread
		if (!reduced) {
			const sdz = 160 + ((t * 520) % (AHEAD * 0.7));
			const i = Math.min(n - 1, Math.floor((sdz - 40) / STEP));
			if (i > 0) {
				const r = Math.max(5, ws[i] * 7);
				const g = ctx!.createRadialGradient(xs[i], ys[i], 0, xs[i], ys[i], r);
				g.addColorStop(0, 'rgba(255,240,230,1)');
				g.addColorStop(0.25, 'rgba(255,90,60,0.55)');
				g.addColorStop(1, 'rgba(255,58,38,0)');
				ctx!.globalAlpha = as[i];
				ctx!.fillStyle = g;
				ctx!.fillRect(xs[i] - r, ys[i] - r, r * 2, r * 2);
			}
		}

		// vignette
		ctx!.globalCompositeOperation = 'source-over';
		ctx!.globalAlpha = 1;
		const v = ctx!.createRadialGradient(cx, H / 2, Math.min(W, H) * 0.35, cx, H / 2, Math.max(W, H) * 0.8);
		v.addColorStop(0, 'rgba(0,0,0,0)');
		v.addColorStop(1, 'rgba(0,0,0,0.65)');
		ctx!.fillStyle = v;
		ctx!.fillRect(0, 0, W, H);

		// pin the labels to points on the thread (platforms chapter)
		if (active === 3) {
			tags.forEach((el, j) => {
				const i = Math.min(n - 1, Math.floor((420 + j * 300 - 40) / STEP));
				const x = xs[i], y = ys[i];
				el.classList.toggle('r', x < W * 0.62);
				el.classList.toggle('l', x >= W * 0.62);
				el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
			});
		}
	}

	/* loop: only while the hero is on screen and the tab is visible ------------- */
	let raf = 0, visible = true;
	function loop(time: number) {
		frame(time);
		raf = requestAnimationFrame(loop);
	}
	function start() {
		if (!raf && visible && !document.hidden && !reduced) raf = requestAnimationFrame(loop);
	}
	function stop() {
		cancelAnimationFrame(raf);
		raf = 0;
	}
	new IntersectionObserver(([e]) => {
		visible = e.isIntersecting;
		if (visible) { start(); sound.resume(); } else { stop(); sound.duck(); }
	}).observe(root);
	document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));

	window.addEventListener('scroll', () => {
		readScroll();
		sound.move();
		if (reduced) frame(performance.now());
	}, { passive: true });
	window.addEventListener('resize', () => { measure(); readScroll(); });

	/* custom cursor ------------------------------------------------------------- */
	const fine = matchMedia('(pointer: fine)').matches;
	const dot = root.querySelector<HTMLElement>('.th-c-dot')!;
	const ring = root.querySelector<HTMLElement>('.th-c-ring')!;
	let rx = 0, ry = 0, px = 0, py = 0, cursorRaf = 0;
	function cursorLoop() {
		rx += (px - rx) * 0.18;
		ry += (py - ry) * 0.18;
		ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
		cursorRaf = Math.abs(px - rx) + Math.abs(py - ry) > 0.2 ? requestAnimationFrame(cursorLoop) : 0;
	}
	stage.addEventListener('pointermove', (e) => {
		const r = stage.getBoundingClientRect();
		tmx = ((e.clientX - r.left) / r.width) * 2 - 1;
		tmy = ((e.clientY - r.top) / r.height) * 2 - 1;
		if (!fine || e.pointerType !== 'mouse') return;
		root.classList.add('has-cursor');
		px = e.clientX - r.left;
		py = e.clientY - r.top;
		dot.style.transform = `translate3d(${px}px, ${py}px, 0)`;
		root.classList.toggle('is-hovering', !!(e.target as Element).closest('a, button'));
		if (!cursorRaf) cursorRaf = requestAnimationFrame(cursorLoop);
	});
	stage.addEventListener('pointerleave', () => {
		root.classList.remove('has-cursor', 'is-hovering');
		tmx = tmy = 0;
	});

	/* loader --------------------------------------------------------------------- */
	if (root.classList.contains('is-loading')) {
		const bar = root.querySelector<HTMLElement>('[data-th-load]')!;
		const pct = root.querySelector<HTMLElement>('[data-th-loadp]')!;
		const t0 = performance.now();
		const DURATION = 1100;
		const tick = (time: number) => {
			const k = Math.min(1, (time - t0) / DURATION);
			const e = 1 - Math.pow(1 - k, 3);
			bar.style.transform = `scaleX(${e})`;
			pct.textContent = String(Math.round(e * 100)).padStart(2, '0');
			if (k < 1) requestAnimationFrame(tick);
			else {
				root.classList.add('is-loaded');
				try { sessionStorage.setItem('th-seen', '1'); } catch {}
			}
		};
		requestAnimationFrame(tick);
	}

	/* sound: a quiet generated drone, off until the visitor turns it on --------- */
	const sound = createSound(root.querySelector<HTMLButtonElement>('[data-th-sound]')!);

	measure();
	readScroll();
	prog = target;
	frame(performance.now());
	start();
	document.fonts?.ready.then(measure);
}

function createSound(btn: HTMLButtonElement) {
	let ac: AudioContext | null = null;
	let master: GainNode, filter: BiquadFilterNode;
	let on = false;
	let lastY = window.scrollY;

	function build() {
		ac = new AudioContext();
		master = ac.createGain();
		master.gain.value = 0;
		filter = ac.createBiquadFilter();
		filter.type = 'lowpass';
		filter.frequency.value = 420;
		filter.Q.value = 6;
		filter.connect(master).connect(ac.destination);
		for (const [freq, gain] of [[55, 0.5], [82.6, 0.28], [110.3, 0.16]] as const) {
			const o = ac.createOscillator();
			o.type = 'sawtooth';
			o.frequency.value = freq;
			const g = ac.createGain();
			g.gain.value = gain;
			o.connect(g).connect(filter);
			o.start();
		}
	}

	function set(next: boolean) {
		on = next;
		if (on && !ac) build();
		if (!ac) return;
		if (on) ac.resume();
		master.gain.setTargetAtTime(on ? 0.05 : 0, ac.currentTime, 0.4);
		btn.setAttribute('aria-pressed', String(on));
		btn.querySelector('span')!.textContent = on ? 'on' : 'off';
	}

	btn.addEventListener('click', () => set(!on));

	return {
		/** Opens the filter briefly as the visitor scrolls. */
		move() {
			const y = window.scrollY;
			const v = Math.min(1, Math.abs(y - lastY) / 60);
			lastY = y;
			if (!on || !ac) return;
			filter.frequency.setTargetAtTime(420 + v * 1600, ac.currentTime, 0.08);
			filter.frequency.setTargetAtTime(420, ac.currentTime + 0.15, 0.5);
		},
		/** A soft chime when a chapter changes. */
		tick() {
			if (!on || !ac) return;
			const o = ac.createOscillator();
			const g = ac.createGain();
			o.type = 'sine';
			o.frequency.value = 880;
			g.gain.setValueAtTime(0.0001, ac.currentTime);
			g.gain.exponentialRampToValueAtTime(0.05, ac.currentTime + 0.02);
			g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 1.2);
			o.connect(g).connect(ac.destination);
			o.start();
			o.stop(ac.currentTime + 1.3);
		},
		/** Fades out while the hero is off screen. */
		duck() {
			if (ac && on) master.gain.setTargetAtTime(0, ac.currentTime, 0.3);
		},
		/** Fades back in when the hero returns. */
		resume() {
			if (ac && on) master.gain.setTargetAtTime(0.05, ac.currentTime, 0.4);
		},
	};
}
