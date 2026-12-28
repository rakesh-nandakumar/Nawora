import { Field, type Theme } from './field';
import type { Marks } from './shapes';

/** Runs a presentation: moving between slides, the dots, the self-running lists and the turn-your-phone screen. */
const root = document.documentElement;
const stage = document.querySelector<HTMLElement>('[data-deck]');

if (stage) {
	const $ = <T extends HTMLElement>(s: string) => stage.querySelector<T>(s)!;
	const slides = [...stage.querySelectorAll<HTMLElement>('[data-slide]')];
	const ticks = [...stage.querySelectorAll<HTMLElement>('[data-go]')];
	const index = $<HTMLDialogElement>('[data-index]');
	const gate = document.querySelector<HTMLElement>('[data-gate]');
	const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const sideways = matchMedia('(orientation: portrait) and (pointer: coarse)');
	const marks = JSON.parse(document.getElementById('deck-marks')!.textContent!) as Marks;
	let at = -1;

	/* ---------------------------------------------------------------- "Prepared for …" (?for=Name) */
	const client = new URLSearchParams(location.search).get('for')?.trim().slice(0, 60);
	if (client) {
		for (const el of stage.querySelectorAll<HTMLElement>('[data-client]')) {
			el.textContent = client;
			el.closest<HTMLElement>('[data-client-line]')?.removeAttribute('hidden');
		}
		stage.querySelectorAll<HTMLElement>('[data-no-client]').forEach((el) => (el.hidden = true));
	}

	/* ------------------------------------------------------------------------- size and orientation */
	const fit = () => {
		(window as unknown as { deckFit: () => void }).deckFit();
		field?.resize();
	};
	let field: Field | undefined;

	/* --------------------------------------------------------------------------- lists that run on */
	let timer = 0;
	const pick = (cycle: HTMLElement, i: number) => {
		cycle.querySelectorAll<HTMLElement>('[data-pick]').forEach((el, k) => {
			el.classList.toggle('is-on', k === i);
			el.setAttribute('aria-pressed', String(k === i));
		});
		cycle.querySelectorAll<HTMLElement>('[data-pane]').forEach((el, k) => {
			// The last photo stays underneath while the next one develops over it.
			el.classList.toggle('is-past', k !== i && el.classList.contains('is-on'));
			el.classList.toggle('is-on', k === i);
			el.toggleAttribute('inert', k !== i);
		});
		cycle.dataset.at = String(i);
	};
	const cycles = [...stage.querySelectorAll<HTMLElement>('[data-cycle]')];
	const every = (cycle: HTMLElement) => Number(cycle.dataset.cycle) || 4200;
	const runCycle = (slide: HTMLElement) => {
		clearInterval(timer);
		const cycle = slide.querySelector<HTMLElement>('[data-cycle]');
		if (!cycle) return;
		pick(cycle, 0);
		cycle.classList.toggle('is-running', !calm);
		if (calm) return;
		const n = cycle.querySelectorAll('[data-pick]').length;
		timer = window.setInterval(() => pick(cycle, (Number(cycle.dataset.at) + 1) % n), every(cycle));
	};
	for (const cycle of cycles) {
		cycle.style.setProperty('--every', `${every(cycle)}ms`);
		cycle.querySelectorAll<HTMLElement>('[data-pick]').forEach((el, i) =>
			el.addEventListener('click', () => {
				// Chosen by hand: stay there.
				clearInterval(timer);
				cycle.classList.remove('is-running');
				pick(cycle, i);
			})
		);
	}

	/* ------------------------------------------------------------------------------- numbers count up */
	const count = (slide: HTMLElement) => {
		if (calm) return;
		slide.querySelectorAll<HTMLElement>('[data-count]').forEach((el) => {
			const to = Number(el.dataset.count);
			const t0 = performance.now() + 650;
			const step = (now: number) => {
				const p = Math.min(1, Math.max(0, (now - t0) / 1300));
				el.textContent = String(Math.round(to * (1 - (1 - p) ** 4)));
				if (p < 1 && slide.classList.contains('is-on')) requestAnimationFrame(step);
				else el.textContent = String(to);
			};
			requestAnimationFrame(step);
		});
	};

	/* ---------------------------------------------------------------------------------------- moving */
	const go = (to: number, quiet = false) => {
		const i = Math.min(slides.length - 1, Math.max(0, to));
		if (i === at) return;
		const was = slides[at];
		const now = slides[i]!;
		const theme = (now.dataset.theme ?? 'ink') as Theme;
		stage.dataset.dir = i > at ? 'next' : 'prev';
		if (was) {
			was.classList.remove('is-on');
			was.classList.add('is-leaving');
			was.inert = true;
			setTimeout(() => was.classList.remove('is-leaving'), 420);
		}
		now.classList.remove('is-leaving');
		now.inert = false;
		// Start from the "before" state even when this slide was left a moment ago.
		void now.offsetWidth;
		now.classList.add('is-on');
		at = i;
		stage.dataset.theme = theme;
		stage.style.setProperty('--at', String(i / Math.max(1, slides.length - 1)));
		ticks.forEach((t) => (Number(t.dataset.go) === i ? t.setAttribute('aria-current', 'step') : t.removeAttribute('aria-current')));
		$('[data-now]').textContent = String(i + 1);
		$('.bar__where [data-title]').textContent = now.dataset.title ?? '';
		$<HTMLButtonElement>('[data-prev]').disabled = i === 0;
		$<HTMLButtonElement>('[data-next]').disabled = i === slides.length - 1;
		if (!quiet) history.replaceState(null, '', `${location.pathname}${location.search}${i ? `#${now.id}` : ''}`);
		field?.go(now, theme);
		runCycle(now);
		count(now);
		// Load the next slides' photos before they are needed.
		for (const s of slides.slice(i, i + 3)) s.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach((img) => (img.loading = 'eager'));
	};
	const next = () => go(at + 1);
	const prev = () => go(at - 1);
	const fromHash = () => Math.max(0, slides.findIndex((s) => `#${s.id}` === location.hash));

	$('[data-next]').addEventListener('click', next);
	$('[data-prev]').addEventListener('click', prev);
	ticks.forEach((t) => t.addEventListener('click', () => { index.close(); go(Number(t.dataset.go)); }));
	$('[data-open-index]').addEventListener('click', () => index.showModal());
	index.addEventListener('click', (e) => { if (e.target === index) index.close(); });
	addEventListener('hashchange', () => go(fromHash(), true));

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
		const typing = e.key === ' ' || e.key === 'Enter';
		if (typing && on instanceof HTMLElement && on.matches('a, button')) return;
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
		if (now - lastMove < 850) return;
		pushed += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
		if (Math.abs(pushed) < 50) return;
		lastMove = now;
		if (pushed > 0) next(); else prev();
		pushed = 0;
	}, { passive: false });

	/* ------------------------------------------------------------------------------- touch and pointer */
	const turned = () => root.classList.contains('is-turned') && sideways.matches;
	/** Screen position to stage position; the stage may be turned by 90 degrees. */
	const local = (x: number, y: number): [number, number] => (turned() ? [y, innerWidth - x] : [x, y]);
	let down: [number, number] | null = null;
	stage.addEventListener('pointerdown', (e) => { if (e.isPrimary) down = local(e.clientX, e.clientY); });
	stage.addEventListener('pointermove', (e) => { field?.point(...local(e.clientX, e.clientY)); });
	stage.addEventListener('pointerleave', () => field?.point(-1e4, -1e4));
	const up = (e: PointerEvent) => {
		if (e.pointerType !== 'mouse') field?.point(-1e4, -1e4);
		if (!down || index.open) return;
		const [x, y] = local(e.clientX, e.clientY);
		const dx = x - down[0], dy = y - down[1];
		down = null;
		if (e.pointerType === 'mouse') return;
		const far = Math.abs(dx) > Math.abs(dy) ? dx : dy;
		if (Math.abs(far) > 44) { if (far < 0) next(); else prev(); }
	};
	stage.addEventListener('pointerup', up);
	stage.addEventListener('pointercancel', () => { down = null; });

	/* The controls step back while nobody is using them. */
	let idle = 0;
	const wake = () => {
		stage.classList.remove('is-idle');
		clearTimeout(idle);
		idle = window.setTimeout(() => stage.classList.add('is-idle'), 3200);
	};
	['pointermove', 'pointerdown', 'keydown', 'focusin'].forEach((n) => addEventListener(n, wake, { passive: true }));

	/* -------------------------------------------------------------------------- turn your phone, please */
	const gateOpen = () => sideways.matches && !root.classList.contains('is-turned');
	const orient = () => {
		const shut = gateOpen();
		if (gate) gate.hidden = !shut;
		stage.inert = shut;
		fit();
		if (shut) field?.stop(); else field?.run();
	};
	gate?.querySelector('[data-turn]')?.addEventListener('click', async () => {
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

	/* ------------------------------------------------------------------------------------------- begin */
	slides.forEach((s) => (s.inert = true));
	const begin = () => {
		fit();
		field = new Field(stage, $<HTMLCanvasElement>('[data-dots]'), $('[data-bg]'), marks, calm);
		orient();
		go(fromHash(), true);
		if (gateOpen()) field.stop();
		wake();
		stage.classList.add('is-ready');
	};
	// Big figures are drawn from the display font, so wait for it, but not for long.
	Promise.race([document.fonts.load('900 40px "Archivo Display"', '90%+'), new Promise((r) => setTimeout(r, 1800))]).then(begin, begin);
}
