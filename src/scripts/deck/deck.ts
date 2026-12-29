/**
 * Runs a presentation: moving between slides, playing the open slide's film, and the
 * turn-your-phone screen. Everything that moves is a video or a CSS transform, so the
 * page itself does no work between slides. Nothing reacts to the mouse.
 */
const root = document.documentElement;
const stage = document.querySelector<HTMLElement>('[data-deck]');

if (stage) {
	const $ = <T extends HTMLElement>(s: string) => stage.querySelector<T>(s)!;
	const slides = [...stage.querySelectorAll<HTMLElement>('[data-slide]')];
	const index = $<HTMLDialogElement>('[data-index]');
	const gate = document.querySelector<HTMLElement>('[data-gate]')!;
	const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const sideways = matchMedia('(orientation: portrait) and (pointer: coarse)');
	let at = -1;

	/* ---------------------------------------------------------------- "Proposal for …" (?for=Name) */
	const client = new URLSearchParams(location.search).get('for')?.trim().slice(0, 60);
	if (client) {
		stage.querySelectorAll<HTMLElement>('[data-client]').forEach((el) => (el.textContent = client));
		stage.querySelectorAll<HTMLElement>('[data-client-line]').forEach((el) => (el.hidden = false));
		stage.querySelectorAll<HTMLElement>('[data-no-client]').forEach((el) => (el.hidden = true));
	}

	/* ----------------------------------------------------------------------------------------- films */
	const filmOf = (s?: HTMLElement) => s?.querySelector<HTMLVideoElement>('[data-film]');
	const load = (s?: HTMLElement) => {
		if (!s) return;
		s.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach((i) => (i.loading = 'eager'));
		const v = filmOf(s);
		if (!v || calm || v.dataset.ready) return;
		v.dataset.ready = '1';
		v.querySelectorAll('source').forEach((q) => (q.src = q.dataset.src!));
		v.preload = 'auto';
		v.load();
	};
	/** Frees the decoder of a film that is far from the open slide. */
	const unload = (s: HTMLElement) => {
		const v = filmOf(s);
		if (!v?.dataset.ready) return;
		delete v.dataset.ready;
		v.classList.remove('is-playing');
		v.pause();
		v.querySelectorAll('source').forEach((q) => q.removeAttribute('src'));
		v.load();
	};
	/** Loads a neighbour, then draws it behind the open slide, so nothing is left to draw when it slides in. */
	const prepare = async (s: HTMLElement) => {
		load(s);
		// Only once its pictures are here: drawn too early, it would all be drawn again as it opens.
		await Promise.all([...s.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
		if (Math.abs(slides.indexOf(s) - at) === 1) s.classList.add('is-near');
	};
	slides.forEach((s) => filmOf(s)?.addEventListener('playing', (e) => (e.target as HTMLElement).classList.add('is-playing')));
	const play = (s?: HTMLElement) => {
		const v = filmOf(s);
		// Where a phone refuses to play (low power mode), the still stays.
		if (v && !calm && !document.hidden && !gateOpen()) v.play().catch(() => {});
	};

	/* ---------------------------------------------------------------------------------------- moving */
	const EASE = 'cubic-bezier(.77,0,.18,1)', LONG = 900;
	let leaving: HTMLElement | null = null, running: Animation[] = [];
	const settle = () => {
		running.forEach((a) => a.cancel());
		running = [];
		if (leaving) {
			leaving.classList.remove('is-leaving');
			filmOf(leaving)?.pause();
			leaving = null;
		}
	};
	const go = (to: number, quiet = false) => {
		const i = Math.min(slides.length - 1, Math.max(0, to));
		if (i === at) return;
		settle();
		const was = slides[at], now = slides[i]!, d = i > at ? 1 : -1;
		load(now);
		if (was) {
			was.classList.remove('is-on');
			was.classList.add('is-leaving');
			was.inert = true;
			leaving = was;
			// The next slide is drawn over the last one like a curtain, its picture travelling a little slower.
			const move = (el: Element, from: string, end: string) => el.animate([{ transform: from }, { transform: end }], { duration: LONG, easing: EASE, fill: 'both' });
			running = calm
				? [now.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250 })]
				: [
					move(now, `translate3d(${d * 100}%,0,0)`, 'translate3d(0,0,0)'),
					move(now.firstElementChild!, `translate3d(${d * -72}%,0,0)`, 'translate3d(0,0,0)'),
					move(was.firstElementChild!, 'translate3d(0,0,0)', `translate3d(${d * -28}%,0,0)`),
				];
			running[0]!.onfinish = settle;
		}
		now.inert = false;
		now.classList.add('is-on');
		at = i;
		stage.dataset.tone = now.dataset.tone;
		stage.style.setProperty('--at', String((i + 1) / slides.length));
		stage.querySelectorAll<HTMLElement>('[data-go]').forEach((t) => (Number(t.dataset.go) === i ? t.setAttribute('aria-current', 'step') : t.removeAttribute('aria-current')));
		$('[data-now]').textContent = String(i + 1);
		$('[data-where]').textContent = now.dataset.title ?? '';
		$<HTMLButtonElement>('[data-prev]').disabled = i === 0;
		$<HTMLButtonElement>('[data-next]').disabled = i === slides.length - 1;
		if (!quiet) history.replaceState(null, '', `${location.pathname}${location.search}${i ? `#${now.id}` : ''}`);
		play(now);
		// Have the neighbours ready, so their films open without waiting.
		setTimeout(() => {
			if (at !== i) return;
			slides.forEach((s, k) => {
				const away = Math.abs(k - i);
				if (away === 1) prepare(s);
				else s.classList.remove('is-near');
				if (away > 2) unload(s);
			});
		}, LONG + 100);
	};
	const next = () => go(at + 1);
	const prev = () => go(at - 1);
	const fromHash = () => Math.max(0, slides.findIndex((s) => `#${s.id}` === location.hash));

	$('[data-next]').addEventListener('click', next);
	$('[data-prev]').addEventListener('click', prev);
	stage.querySelectorAll<HTMLElement>('[data-go]').forEach((t) => t.addEventListener('click', () => { index.close(); go(Number(t.dataset.go)); }));
	$('[data-open-index]').addEventListener('click', () => index.showModal());
	index.addEventListener('click', (e) => { if (e.target === index) index.close(); });
	addEventListener('hashchange', () => go(fromHash(), true));
	document.addEventListener('visibilitychange', () => { if (document.hidden) filmOf(slides[at])?.pause(); else play(slides[at]); });

	/* ------------------------------------------------------------------------------------ full screen */
	const full = $<HTMLButtonElement>('[data-full]');
	const toggleFull = async () => {
		try { await (document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen()); } catch { /* not allowed here */ }
	};
	if (!root.requestFullscreen) full.hidden = true;
	full.addEventListener('click', toggleFull);
	document.addEventListener('fullscreenchange', () => full.setAttribute('aria-pressed', String(!!document.fullscreenElement)));

	/* --------------------------------------------------------------------------- keyboard and clicker */
	addEventListener('keydown', (e) => {
		if (e.ctrlKey || e.metaKey || e.altKey || index.open || gateOpen()) return;
		const on = document.activeElement;
		if ((e.key === ' ' || e.key === 'Enter') && on instanceof HTMLElement && on.matches('a, button')) return;
		const act: Record<string, () => void> = {
			ArrowRight: next, ArrowDown: next, PageDown: next, ' ': e.shiftKey ? prev : next, Enter: next,
			ArrowLeft: prev, ArrowUp: prev, PageUp: prev, Backspace: prev,
			Home: () => go(0), End: () => go(slides.length - 1),
			f: toggleFull, F: toggleFull, i: () => index.showModal(), I: () => index.showModal(),
		};
		const run = act[e.key];
		if (run) { e.preventDefault(); run(); }
	});

	/* ------------------------------------------------------------------------------ wheel and trackpad */
	let pushed = 0, lastWheel = 0, lastMove = 0;
	stage.addEventListener('wheel', (e) => {
		if (e.ctrlKey || index.open) return;
		e.preventDefault();
		const now = performance.now();
		if (now - lastWheel > 160) pushed = 0;
		lastWheel = now;
		// One push of a trackpad keeps sending events for a while: they all count as the same push.
		if (now - lastMove < LONG) return;
		pushed += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
		if (Math.abs(pushed) < 50) return;
		lastMove = now;
		if (pushed > 0) next(); else prev();
		pushed = 0;
	}, { passive: false });

	/* ------------------------------------------------------------------------------------------- swipe */
	const turned = () => root.classList.contains('is-turned') && sideways.matches;
	/** Screen position to stage position; the stage may be turned by 90 degrees. */
	const local = (e: PointerEvent): [number, number] => (turned() ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY]);
	let down: [number, number] | null = null;
	stage.addEventListener('pointerdown', (e) => { if (e.isPrimary && e.pointerType !== 'mouse') down = local(e); });
	stage.addEventListener('pointercancel', () => { down = null; });
	stage.addEventListener('pointerup', (e) => {
		if (!down || index.open) return;
		const [x, y] = local(e), dx = x - down[0], dy = y - down[1];
		down = null;
		const far = Math.abs(dx) > Math.abs(dy) ? dx : dy;
		if (Math.abs(far) > 44) { if (far < 0) next(); else prev(); }
	});

	/* The controls step back while nobody is using them. */
	let idle = 0, woke = 0;
	const wake = () => {
		const now = performance.now();
		if (now - woke < 400) return;
		woke = now;
		stage.classList.remove('is-idle');
		clearTimeout(idle);
		idle = window.setTimeout(() => stage.classList.add('is-idle'), 3000);
	};
	['pointermove', 'pointerdown', 'keydown', 'focusin'].forEach((n) => addEventListener(n, wake, { passive: true }));

	/* -------------------------------------------------------------------------- turn your phone, please */
	const fit = () => (window as unknown as { deckFit: () => void }).deckFit();
	const gateOpen = () => sideways.matches && !root.classList.contains('is-turned');
	const orient = () => {
		const shut = gateOpen();
		gate.hidden = !shut;
		stage.inert = shut;
		fit();
		if (shut) filmOf(slides[at])?.pause(); else play(slides[at]);
	};
	gate.querySelector('[data-turn]')!.addEventListener('click', async () => {
		// Android can lock the screen sideways. Where that is not allowed (iPhone), the deck turns itself.
		try {
			await root.requestFullscreen();
			await (screen.orientation as ScreenOrientation & { lock(o: string): Promise<void> }).lock('landscape');
		} catch {
			root.classList.add('is-turned');
		}
		orient();
	});
	sideways.addEventListener('change', orient);
	let sizing = 0;
	new ResizeObserver(() => { cancelAnimationFrame(sizing); sizing = requestAnimationFrame(fit); }).observe(root);
	visualViewport?.addEventListener('resize', fit);
	addEventListener('beforeprint', () => stage.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach((i) => (i.loading = 'eager')));

	/* ------------------------------------------------------------------------------------------- begin */
	slides.forEach((s) => (s.inert = true));
	go(fromHash(), true);
	orient();
	wake();
}
