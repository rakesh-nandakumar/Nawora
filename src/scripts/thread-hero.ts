/**
 * Home hero conductor (see src/components/home/ThreadHero.astro).
 *
 * The story is a short narrated film. It is rendered from the 3D scene
 * (./thread/scene.ts) into a video by scripts/hero-video, so the page only
 * plays a video: no 3D code and nothing heavy on the main thread. The film
 * starts by itself, muted (browsers only allow sound after a click, tap or
 * key press: the first one turns it on).
 *
 * So that nobody scrolls past before there is anything to see, the page is
 * held at the hero until the video has loaded and its N is lit. Once the story
 * is on, two scrolls are answered with what comes next and the third lets the
 * page go; from then on scrolling is the browser's own.
 *
 * Without sound the narration shows as captions. At the end the hero holds
 * the film's last frame, the N, with a button to play it again.
 *
 * Over the video it lays the words of each beat and the labels pinned to
 * things in the scene, following the video's clock: the labels' positions and
 * the camera's turn were recorded with the frames (./thread/video.json names
 * the files), so they move with the picture and stay sharp at any size.
 */
import { BEATS, CALLOUTS } from './thread/world';
import { FILM, progressAt, lineAt, chapterAt, clockText } from './thread/film';
import VIDEO from './thread/video.json';

/** localStorage: 'done' once the story has been watched to the end; from then on the hero is its last frame. */
const STORY_KEY = 'nw-story';
/** localStorage: 'off' if the visitor turned the sound off. */
const SOUND_KEY = 'nw-sound';
/** Seconds of the opening (the mark is stitched and lit) before the film's own clock starts. */
const OFFSET = VIDEO.offset;
/** Scrolls it takes to leave the story once it is on. */
const CALLS = 3;
/** Milliseconds: a video that has not started by then no longer holds the page shut (three scrolls still leave). */
const PATIENCE = 12000;

type Orient = 'landscape' | 'portrait';
interface Source { w: number; h: number; codec: string; fps: number; type: string; src: string; kbps: number }
interface Picture { aspect: number[]; track: string; end: string; poster: string; sources: Source[] }
/** Labels and camera turn, 30 times a second (see scripts/hero-video/encode.mjs). */
interface Track { hz: number; turn: number[]; runs: number[][] }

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
	const video = root.querySelector<HTMLVideoElement>('.th-video')!;
	const header = document.querySelector<HTMLElement>('.nw-header');
	const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const fine = matchMedia('(pointer: fine)').matches;
	const conn = (navigator as any).connection as { saveData?: boolean; effectiveType?: string } | undefined;

	root.classList.add('is-live');

	const beats = BEATS.map((b) => ({ ...b, el: root.querySelector<HTMLElement>(`[data-beat-id="${b.id}"]`)!, shown: false, on: false }));
	const chapters = beats.filter((b) => b.id !== 'intro');
	const callouts = CALLOUTS.map((c, i) => ({ ...c, i, el: root.querySelector<HTMLElement>(`[data-co="${i}"]`)!, x: 0, y: 0, o: 0, side: '', w: 0, h: 0 }));
	const jumps = [...root.querySelectorAll<HTMLAnchorElement>('[data-th-jump]')];
	const fill = root.querySelector<HTMLElement>('[data-th-fill]')!;
	const now = root.querySelector<HTMLElement>('[data-th-now]')!;
	const hint = root.querySelector<HTMLElement>('[data-th-hint]')!;
	const nudge = root.querySelector<HTMLElement>('[data-th-nudge]')!;
	const cc = root.querySelector<HTMLElement>('[data-th-cc]')!;
	const pauseBtn = root.querySelector<HTMLButtonElement>('[data-th-pause]');

	/* the story plays once ----------------------------------------------------------- */
	/** 'story' while the film is on; 'done' once it has been watched (or skipped): the last frame, still. */
	let mode: 'story' | 'done' = stillOnArrival() || reduced ? 'done' : 'story';
	root.classList.toggle('is-done', mode === 'done');
	/** 'waiting' to be started (the browser would not start it by itself), 'playing', or 'paused'. */
	let film: 'waiting' | 'playing' | 'paused' = 'waiting';
	/** Paused by the page (scrolled away, another tab), not by the visitor: it plays on when back. */
	let autoPaused = false;

	/* layout -------------------------------------------------------------------- */
	let W = 0, H = 0, headerH = 0, heroH = 0;
	function measure() {
		headerH = header ? header.offsetHeight : 0;
		heroH = root.offsetHeight;
		root.style.setProperty('--hh', `${headerH}px`);
		W = stage.clientWidth;
		H = stage.clientHeight;
		boxAt = -1;
	}
	/** The scene frames tall screens differently, so they get their own picture (as the live scene's threshold). */
	const orientFor = (): Orient => (W / Math.max(1, H) < 0.9 ? 'portrait' : 'landscape');

	/* the video ------------------------------------------------------------------- */
	let orient: Orient = 'landscape';
	let picture: Picture = VIDEO.landscape as Picture;
	let source: Source | null = null;
	let track: Track | null = null;
	/** Per label: its runs in the track, as [first sample, ...x, y, depth]. */
	let runsFor: number[][][] = [];
	const tracks = new Map<string, Promise<Track | null>>();

	function usePicture(o: Orient) {
		orient = o;
		picture = VIDEO[o] as Picture;
		track = null;
		const url = picture.track;
		if (!tracks.has(url)) tracks.set(url, fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null));
		tracks.get(url)!.then((t) => {
			if (!t || picture.track !== url) return;
			track = t;
			runsFor = callouts.map(() => []);
			for (const r of t.runs) runsFor[r[0]]?.push(r.slice(1));
			wake();
		});
	}

	/**
	 * The size to play: enough pixels to cover the screen sharply (the picture is cropped to fill it),
	 * less on a slow or metered connection. Then the best codec this browser plays smoothly: AV1 where
	 * it is decoded well (smallest for the picture), HEVC (Apple devices without AV1), else H.264.
	 */
	async function pickSource(p: Picture): Promise<Source> {
		const [aw, ah] = p.aspect;
		const dpr = Math.min(window.devicePixelRatio || 1, 3);
		const needW = aw * Math.max(W / aw, H / ah) * dpr;
		const widths = [...new Set(p.sources.map((s) => s.w))].sort((a, b) => a - b);
		// only an asked-for saving or a slow network lowers it: every file streams at about 2 Mbit/s or less,
		// and the browser's own speed guess (navigator.connection.downlink) is too often far too low
		const slow = conn?.saveData || /2g|3g/.test(conn?.effectiveType ?? '');
		const cap = slow ? widths[0] : widths[widths.length - 1];
		const want = Math.min(cap, widths.find((w) => w >= needW * 0.82) ?? widths[widths.length - 1]);
		const mc = (navigator as any).mediaCapabilities;
		for (const w of [...widths].reverse().filter((x) => x <= want)) {
			for (const codec of ['av1', 'hevc', 'h264']) {
				const s = p.sources.find((x) => x.w === w && x.codec === codec);
				if (!s || !video.canPlayType(s.type)) continue;
				if (codec !== 'h264' && mc?.decodingInfo) {
					try {
						const info = await mc.decodingInfo({ type: 'file', video: { contentType: s.type.replace(/,mp4a[^"]*/, ''), width: s.w, height: s.h, bitrate: s.kbps * 1000, framerate: s.fps } });
						// software decoding is fine on a computer, but on a phone or tablet it costs battery: H.264 is decoded in hardware
						if (!info.supported || !info.smooth || (!info.powerEfficient && !fine)) continue;
					} catch { continue; }
				}
				return s;
			}
		}
		return p.sources.find((s) => s.codec === 'h264' && s.w === widths[0]) ?? p.sources[p.sources.length - 1];
	}

	/** Puts the right picture in the element, keeping the time (also when a phone turns). */
	let loading: Promise<void> | null = null;
	function load() {
		const o = orientFor();
		if (source && o === orient) return Promise.resolve();
		if (loading) return loading;
		usePicture(o);
		loading = pickSource(picture).then((s) => {
			loading = null;
			if (source?.src === s.src) return;
			const at = source ? video.currentTime : 0;
			const resume = source ? !video.paused : false;
			source = s;
			video.src = s.src;
			if (at > 0) video.addEventListener('loadedmetadata', () => { video.currentTime = at; }, { once: true });
			if (resume) video.play().catch(() => {});
		});
		return loading;
	}

	/* the page is held at the hero ------------------------------------------------------ */
	/** Until the N is lit the page does not scroll at all; after that, the third scroll lets it go. */
	let opened = mode === 'done';
	/** The visitor may scroll: they asked three times, or are already further down the page. */
	let released = mode === 'done';
	/** Scrolls asked for since the story came on, and when the last one was (clock time). */
	let calls = 0, calledAt = -99;
	const holds = () => mode === 'story' && !released && window.scrollY <= 2;
	/** Open menus keep their own scrolling, and so does the cookie banner where it scrolls. */
	function elsewhere(t: EventTarget | null) {
		if (!(t instanceof Element)) return false;
		if (t.closest('.nw-nav.is-open, .nw-nav__panel.is-open')) return true;
		const banner = t.closest('#nw-consent');
		for (let el: Element | null = t; banner && el && el !== banner.parentElement; el = el.parentElement) {
			if (el.scrollHeight > el.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return true;
		}
		return false;
	}

	/** The N is lit (or the video is late, or waits for a tap): from here the visitor can leave. */
	function open() {
		if (opened) return;
		opened = true;
		calledAt = -99;
		root.classList.remove('is-opening');
		wake();
	}
	/** One scroll, swipe or key down the page. True if the page may go. */
	function call() {
		calledAt = clock;
		if (opened && ++calls >= CALLS) release();
		wake(3.2);
		return released;
	}

	// One turn of the wheel or one flick is one call, however many events it sends: a new one starts after
	// a rest, when the speed picks up again (a trackpad still coasting), or when it just keeps on turning.
	let wheelAt = -1e4, wheelFrom = -1e4, wheelSize = 0;
	function onWheel(e: WheelEvent) {
		if (!holds() || e.ctrlKey || elsewhere(e.target)) return;
		const size = Math.abs(e.deltaY), t = e.timeStamp;
		const down = e.deltaY > 0 && size > Math.abs(e.deltaX);
		const fresh = t - wheelAt > 180 || (t - wheelFrom > 400 && size > wheelSize * 1.4 + 4) || t - wheelFrom > 1500;
		wheelAt = t;
		wheelSize = size;
		if (down && fresh) {
			wheelFrom = t;
			if (call()) return; // this very scroll moves the page
		}
		if (e.cancelable) e.preventDefault();
	}

	// A swipe is one call. Whether the page may move has to be decided at its first move, so the third
	// swipe is let through from the start. Pulling down (to refresh) is always the browser's.
	let touchY = 0, swipe: 'new' | 'held' | 'called' | 'free' = 'free';
	function onTouchStart(e: TouchEvent) {
		swipe = e.touches.length === 1 && holds() && !elsewhere(e.target) ? 'new' : 'free';
		touchY = e.touches[0].clientY;
	}
	function onTouchMove(e: TouchEvent) {
		if (swipe === 'free' || e.touches.length !== 1) return;
		const dy = touchY - e.touches[0].clientY;
		if (swipe === 'new') {
			if (dy < 0) { swipe = 'free'; return; }
			if (opened && calls >= CALLS - 1) {
				if (dy > 0) { swipe = 'free'; call(); }
				return;
			}
			swipe = 'held';
		}
		if (e.cancelable) e.preventDefault();
		if (swipe === 'held' && dy > 24) { swipe = 'called'; call(); }
	}

	function onScrollKey(e: KeyboardEvent) {
		if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || !holds() || elsewhere(e.target)) return;
		const el = e.target as Element | null;
		if (!['ArrowDown', 'PageDown', 'End', ' '].includes(e.key) || (e.key === ' ' && e.shiftKey)) return;
		if (el?.closest?.('input, textarea, select, [contenteditable]') || (e.key === ' ' && el?.closest?.('a, button'))) return;
		if (!e.repeat && call()) return;
		e.preventDefault();
	}

	// the scrollbar: held shut with the rest until the N is lit; dragging it after that simply leaves
	let onBar = false;
	const onDown = (e: MouseEvent) => { onBar = e.clientX >= document.documentElement.clientWidth; };
	const onUp = () => { onBar = false; };
	function onAway() {
		if (window.scrollY <= 2 || released) return;
		if (onBar && !opened) { window.scrollTo(0, 0); calledAt = clock; wake(3.2); }
		else if (window.scrollY > heroH * 0.3) release(); // a link, a search in the page, a reload further down
	}

	let holding = false;
	/** Listens for scrolls only while the page is held, so the rest of the time scrolling costs nothing. */
	function hold() {
		if (holding) return;
		holding = true;
		window.addEventListener('wheel', onWheel, { passive: false });
		window.addEventListener('touchstart', onTouchStart, { passive: true });
		window.addEventListener('touchmove', onTouchMove, { passive: false });
		window.addEventListener('keydown', onScrollKey);
		window.addEventListener('mousedown', onDown, true);
		window.addEventListener('mouseup', onUp, true);
		window.addEventListener('scroll', onAway, { passive: true });
	}
	function release() {
		released = true;
		if (!holding) return;
		holding = false;
		window.removeEventListener('wheel', onWheel);
		window.removeEventListener('touchstart', onTouchStart);
		window.removeEventListener('touchmove', onTouchMove);
		window.removeEventListener('keydown', onScrollKey);
		window.removeEventListener('mousedown', onDown, true);
		window.removeEventListener('mouseup', onUp, true);
		window.removeEventListener('scroll', onAway);
	}

	function syncPause() {
		root.classList.toggle('is-playing', mode === 'story' && film === 'playing');
		root.classList.toggle('is-paused', mode === 'story' && film === 'paused');
		if (!pauseBtn) return;
		const paused = film !== 'playing';
		pauseBtn.setAttribute('aria-label', paused ? 'Play the story' : 'Pause the story');
		pauseBtn.classList.toggle('is-paused', paused);
	}

	/** Plays (or resumes) the film. `gesture`: called from a click, tap or key, so sound may start too. */
	async function play(gesture: boolean) {
		if (mode !== 'story') return;
		autoPaused = false;
		await load();
		video.muted = !sound.allowed(gesture);
		try {
			await video.play();
		} catch {
			if (!video.muted) {
				video.muted = true; // not allowed with sound yet: on, muted, until the first gesture
				try { await video.play(); return; } catch {}
			}
			// the browser will not start it by itself (data saver, low power mode): it waits for a tap
			if (!gesture) toWaiting();
		}
	}
	function pause(auto = false) {
		if (video.paused) return;
		autoPaused = auto;
		video.pause();
	}
	/** Shows the lit mark and waits for a click or tap to play. */
	function toWaiting() {
		film = 'waiting';
		load();
		video.poster = picture.poster;
		root.classList.add('is-waiting');
		root.classList.remove('is-loading');
		open();
		syncPause();
		wake();
	}
	/** Jumps the film to t seconds of its own clock (the chapter links, the arrow keys). */
	function seekFilm(t: number) {
		if (mode !== 'story') return;
		const to = OFFSET + Math.min(FILM.end - 0.5, Math.max(0, t));
		const go = () => { video.currentTime = to; wake(); };
		if (source && video.readyState >= 1) go();
		else load().then(() => video.addEventListener('loadedmetadata', go, { once: true }));
		if (film !== 'playing') play(true);
	}
	const filmNow = () => Math.max(0, (source ? video.currentTime : 0) - OFFSET);
	function stepChapter(dir: number) {
		const t = filmNow();
		const times = FILM.chapters.map((c) => chapterAt(c.id));
		const next = dir > 0 ? times.find((x) => x > t + 0.5) : [...times].reverse().find((x) => x < t - 2);
		if (next === undefined && dir > 0) skip();
		else seekFilm(next ?? 0);
	}

	video.addEventListener('playing', () => {
		if (!inView) { film = 'paused'; pause(true); return; }
		film = 'playing';
		root.classList.add('is-ready');
		root.classList.remove('is-waiting');
		setTimeout(() => root.classList.remove('is-loading'), 700); // the drawn N fades into the film's own
		if (startedAt < 0) startedAt = clock;
		syncPause();
		start();
	});
	video.addEventListener('pause', () => {
		if (video.ended || mode !== 'story') return;
		film = 'paused';
		syncPause();
		wake();
	});
	video.addEventListener('ended', () => finish(true));
	video.addEventListener('seeked', () => wake());
	video.addEventListener('volumechange', () => sound.show());
	video.addEventListener('error', () => {
		// no video: the words alone, at the end of the story, over its last frame
		if (!source) return;
		console.warn('[hero] video unavailable:', video.error);
		source = null;
		finish(false);
	});

	/** The film has been watched (or skipped): the hero becomes its last frame and the page scrolls on. */
	function finish(watched: boolean) {
		if (mode === 'done') return;
		mode = 'done';
		film = 'waiting';
		opened = true;
		release();
		root.classList.remove('is-loading', 'is-opening');
		root.classList.add('is-done');
		if (watched) {
			try { localStorage.setItem(STORY_KEY, 'done'); } catch {}
			exploreUntil = clock + 7;
			root.classList.add('th--watched', 'is-ended'); // the video's own last frame stays up
		} else {
			video.pause();
			root.classList.remove('is-ended'); // the still last frame covers the video
		}
		syncPause();
		wake(1.6);
	}
	/** Plays the film again from the top. */
	function replay() {
		mode = 'story';
		root.classList.remove('is-done', 'th--watched', 'is-ended');
		film = 'waiting';
		exploreUntil = -1;
		startedAt = -1;
		calls = 0;
		calledAt = -99;
		released = false;
		hold();
		if (source) video.currentTime = 0;
		play(true);
		if (window.scrollY > 2) window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
	}
	function skip() {
		finish(false);
		const after = document.getElementById('th-after');
		window.scrollTo({ top: heroH - headerH, behavior: reduced ? 'auto' : 'smooth' });
		after?.focus({ preventScroll: true });
	}

	jumps.forEach((a) => a.addEventListener('click', (e) => {
		e.preventDefault();
		if (mode === 'story') seekFilm(chapterAt(a.dataset.thJump!));
	}));
	root.querySelector('[data-th-skip]')?.addEventListener('click', (e) => { e.preventDefault(); skip(); });
	root.querySelector('[data-th-replay]')?.addEventListener('click', (e) => { e.preventDefault(); replay(); });
	pauseBtn?.addEventListener('click', () => (film === 'playing' ? pause() : play(true)));

	// a click or tap on the picture: plays it if it waits; the first one also lets the sound in; after that it pauses and plays
	let unlockedAt = -1;
	stage.addEventListener('click', (e) => {
		if ((e.target as Element).closest('a, button, input, .th-index, .th-rail')) return;
		if (mode !== 'story') return;
		if (film !== 'playing') play(true);
		else if (performance.now() - unlockedAt > 700) pause();
	});
	// the keys, while the hero has focus: space pauses and plays, left and right step through the chapters
	root.addEventListener('keydown', (e) => {
		if (mode !== 'story' || e.altKey || e.ctrlKey || e.metaKey) return;
		const el = e.target as Element | null;
		if (el?.closest?.('input, textarea, select, [contenteditable]')) return;
		const onControl = !!el?.closest?.('a, button');
		if (e.key === ' ' && !onControl) film === 'playing' ? pause() : play(true);
		else if (e.key === 'ArrowRight') stepChapter(1);
		else if (e.key === 'ArrowLeft') stepChapter(-1);
		else return;
		e.preventDefault();
	});

	/* the site header: up at the start and the end, out of the way while the story plays -- */
	let pointerTop = false;
	if (fine) window.addEventListener('pointermove', (e) => { pointerTop = e.clientY < (pointerTop ? 160 : 72); }, { passive: true });
	const menuOpen = () => !!document.querySelector('.nw-nav.is-open, .nw-nav__panel.is-open');
	const setClass = (el: Element, name: string, on: boolean) => { if (el.classList.contains(name) !== on) el.classList.toggle(name, on); };
	function syncHeader() {
		if (!header) return;
		const tuck = mode === 'story' && film === 'playing' && p > 0.012 && p < 0.985 && window.scrollY <= 2 && !pointerTop && !menuOpen();
		setClass(header, 'is-tucked', tuck);
		setClass(header, 'th-over', window.scrollY < heroH - headerH);
		setClass(root, 'header-off', tuck || header.classList.contains('is-hidden'));
	}

	/* hints: how to start it, sound, and that the page goes on after the end ---------- */
	const hintMore = hint.querySelector<HTMLElement>('[data-th-hint-sound]');
	const nudgeText = nudge.querySelector<HTMLElement>('[data-th-nudge-t]')!;
	const hintLoad = hint.querySelector<HTMLElement>('[data-th-hint-load]');
	const pips = [...nudge.querySelectorAll<HTMLElement>('.th-pips b')];
	const tap = fine ? 'click' : 'tap';
	/** The answer to a scroll while the page is held: what is coming, and how to leave. */
	function answer() {
		if (!opened) return 'The story is about to start';
		const left = CALLS - calls;
		const next = chapters.find((c) => c.start > p);
		return `${next ? `Next: ${next.short}` : 'Almost at the end'} · ${fine ? 'scroll' : 'swipe'} ${left === 1 ? 'once more' : `${left} more times`} to move on`;
	}
	let nudgeSays = '', ccSays: string | null = null;
	const consent = document.getElementById('nw-consent');
	function syncHints() {
		const waiting = mode === 'story' && film === 'waiting' && root.classList.contains('is-waiting');
		const isLoading = mode === 'story' && root.classList.contains('is-loading') && !root.classList.contains('is-ready');
		const called = mode === 'story' && !released && clock - calledAt < 3;
		setClass(hint, 'show', (waiting || isLoading) && window.scrollY <= 2);
		if (isLoading && opened && hintLoad) hintLoad.textContent = 'Still loading the story'; // past our patience
		if (mode === 'done' && window.scrollY > 40) exploreUntil = -1; // seen: they have scrolled on
		let say = '';
		const playing = mode === 'story' && film === 'playing';
		const bannerUp = !!consent && !consent.hidden;
		if (called) say = answer();
		else if (isLoading && bannerUp && window.scrollY <= 2) say = 'The story is loading';
		else if (waiting && bannerUp && window.scrollY <= 2) say = fine ? 'Click to play the story' : 'Tap to play the story'; // the cookie banner covers the hint below
		else if (playing && sound.waiting && clock - startedAt < 12) say = fine ? 'Click anywhere for sound' : 'Tap anywhere for sound';
		else if (mode === 'story' && film === 'paused' && !autoPaused) say = `Paused · ${tap} to play`;
		else if (mode === 'done' && clock < exploreUntil && window.scrollY < 40) say = `${fine ? 'Scroll' : 'Swipe up'} to explore`;
		if (say && say !== nudgeSays) nudgeText.textContent = say;
		if (say) nudgeSays = say;
		setClass(nudge, 'show', !!say);
		setClass(nudge, 'is-end', say.endsWith('explore'));
		if (say) setClass(nudge, 'is-count', called && opened);
		pips.forEach((b, i) => setClass(b, 'on', i < calls));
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

	/** The camera's turn at video time t, from the track. */
	function turnAt(t: number) {
		if (!track) return { yaw: 0, pitch: 0 };
		const n = track.turn.length / 2;
		const s = Math.min(n - 1, Math.max(0, t * track.hz));
		const a = Math.floor(s), b = Math.min(n - 1, a + 1), f = s - a;
		return {
			yaw: (track.turn[a * 2] * (1 - f) + track.turn[b * 2] * f) / 1000,
			pitch: (track.turn[a * 2 + 1] * (1 - f) + track.turn[b * 2 + 1] * f) / 1000,
		};
	}

	function updateBeats(q: number, t: number) {
		// the camera's turn pushes the words the other way, so they feel placed in space
		const turn = mode === 'story' ? turnAt(t) : { yaw: 0, pitch: 0 };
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
		if (boxFor === active && boxAt >= 0 && clock - boxAt < 0.3) return;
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

	/** Where label i is on the stage at video time t (the picture covers the stage, centred), if it is in view. */
	function project(i: number, t: number) {
		if (!track) return null;
		const s = Math.min(track.turn.length / 2 - 1, Math.max(0, t * track.hz));
		const a = Math.floor(s), f = s - a;
		for (const run of runsFor[i] ?? []) {
			const k = a - run[0];
			if (k < 0 || (k + 1) * 3 + 1 > run.length) continue;
			const has = (k + 2) * 3 + 1 <= run.length;
			const at = (j: number) => run[1 + k * 3 + j] * (1 - (has ? f : 0)) + (has ? run[1 + (k + 1) * 3 + j] * f : 0);
			const [aw, ah] = picture.aspect;
			const sc = Math.max(W / aw, H / ah);
			return { x: (W - aw * sc) / 2 + (at(0) / 10000) * aw * sc, y: (H - ah * sc) / 2 + (at(1) / 10000) * ah * sc, depth: at(2) / 10 };
		}
		return null;
	}

	function updateCallouts(q: number, t: number, dt: number) {
		const k = 1 - Math.exp(-dt * 10);
		// which labels could show: on screen, near enough, clear of the words
		const lead = innerWidth <= 720 ? 26 : 56;
		const placed: Array<{ l: number; r: number; t: number; b: number }> = [];
		const wanted: Array<{ c: (typeof callouts)[number]; x: number; y: number; depth: number; want: number }> = [];
		for (const c of callouts) {
			if (c.beat !== active) continue;
			const pr = project(c.i, t);
			if (!pr) continue;
			const far = c.beat === 'finale' ? 400 : 30;
			const blocked = box && pr.x > box.l && pr.x < box.r && pr.y > box.t && pr.y < box.b;
			if (pr.x < -0.1 * W || pr.x > 1.1 * W || pr.depth >= far || blocked) continue;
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
				if (w.side !== c.side) {
					c.side = w.side;
					c.el.classList.toggle('l', w.side === 'l');
					c.el.classList.toggle('r', w.side === 'r');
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

	/* the loop: runs while the film plays, and a moment after anything changes ------------ */
	let raf = 0, last = 0, visible = true, inView = true, clock = 0, awakeUntil = 0;
	let filmT = 0, p = mode === 'done' ? 1 : 0;
	let startedAt = -1, exploreUntil = -1;

	function frame(time: number) {
		const dt = Math.min(0.1, last ? (time - last) / 1000 : 0.016);
		last = time;
		clock += dt;
		const t = mode === 'done' ? VIDEO.duration : source ? video.currentTime : 0;
		filmT = Math.max(0, t - OFFSET);
		p = mode === 'done' ? 1 : t < OFFSET ? 0 : progressAt(filmT);
		if (!opened && t >= OFFSET) open(); // the N is lit: the story is on
		measureWords(); // layout reads first, before this frame writes any styles
		updateBeats(p, t);
		updateCallouts(p, t, dt);
		syncHeader();
		syncHints();
	}
	function loop(time: number) {
		frame(time);
		const busy = (mode === 'story' && film === 'playing') || clock < awakeUntil || (mode === 'done' && clock < exploreUntil);
		raf = busy && visible && !document.hidden ? requestAnimationFrame(loop) : 0;
	}
	function start() {
		if (!raf && visible && !document.hidden) { last = 0; raf = requestAnimationFrame(loop); }
	}
	/** Keeps the loop going a little longer: something moved (a pause, a jump, the end). */
	function wake(secs = 1.2) {
		awakeUntil = Math.max(awakeUntil, clock + secs);
		start();
	}

	// off screen or in another tab, the film pauses, and plays on when it is back
	new IntersectionObserver(([e]) => {
		visible = e.intersectionRatio > 0;
		inView = e.intersectionRatio >= 0.35;
		if (!inView && film === 'playing') pause(true);
		else if (inView && autoPaused && mode === 'story') play(false);
		if (visible) wake();
	}, { threshold: [0, 0.35] }).observe(root);
	document.addEventListener('visibilitychange', () => {
		if (document.hidden) { if (film === 'playing') pause(true); }
		else if (autoPaused && inView && mode === 'story') play(false);
	});
	let resizeT = 0;
	window.addEventListener('resize', () => {
		measure();
		wake();
		// a phone turned: the other picture, from the same moment
		clearTimeout(resizeT);
		resizeT = window.setTimeout(() => { if (source && orientFor() !== orient) load(); else if (!source) usePicture(orientFor()); }, 250);
	});
	// the header follows the page's own scroll while the loop sleeps
	window.addEventListener('scroll', () => { if (!raf) syncHeader(); }, { passive: true });

	/* sound: on by default; the button mutes and unmutes ------------------------------ */
	const sound = soundControl(root.querySelector<HTMLButtonElement>('[data-th-sound]')!, video, () => mode === 'story' && film === 'playing', () => { unlockedAt = performance.now(); });
	if (hintMore) hintMore.textContent = `· ${clockText(VIDEO.duration)}, narrated`;
	syncPause();

	measure();
	usePicture(orientFor()); // the labels' track (small), for the story or for the still last frame
	if (mode === 'story') {
		hold();
		if (conn?.saveData) toWaiting(); // nothing downloads until asked
		else play(false);
		// a slow connection never shuts anyone in: if it has started, it gets the time to light the N
		setTimeout(() => (film === 'playing' ? setTimeout(open, OFFSET * 1000 + 1000) : open()), PATIENCE);
	}
	(window as any).thFree?.(); // the page's own early hold (ThreadHero.astro) hands over
	wake(1.6);

	if (import.meta.env.DEV) {
		(window as any).__th = {
			video,
			get t() { return video.currentTime; },
			get p() { return p; },
			get mode() { return mode; },
			get film() { return film; },
			get source() { return source; },
			get opened() { return opened; },
			get released() { return released; },
			get calls() { return calls; },
			seekTime: (t: number) => seekFilm(t),
			finish,
		};
	}
}

/**
 * The film's sound is the video's own: the score and the narrator, placed after the opening.
 * Sound is on by default, but browsers only allow it after a click, tap or key press, so the film
 * starts muted and turns its sound on at the first such gesture. The button turns it off, and on
 * again; the choice is kept.
 */
function soundControl(btn: HTMLButtonElement, video: HTMLVideoElement, playing: () => boolean, onUnlock: () => void) {
	let pref = true;
	try { pref = localStorage.getItem(SOUND_KEY) !== 'off'; } catch {}
	const label = btn.querySelector('span')!;
	const activated = () => (navigator as any).userActivation?.hasBeenActive ?? false;
	// the first click, tap or key press anywhere lets the sound in
	const unlock = (e: Event) => {
		if (!pref || !playing() || !video.muted || btn.contains(e.target as Node)) return;
		video.muted = false;
		onUnlock();
	};
	for (const ev of ['pointerup', 'touchend', 'keydown', 'click']) window.addEventListener(ev, unlock, { capture: true, passive: true });
	btn.addEventListener('click', () => {
		// wanted but still waiting for a gesture: this is the gesture, so the sound comes in; otherwise it toggles
		if (pref && video.muted && playing()) video.muted = false;
		else {
			pref = !pref;
			try { localStorage.setItem(SOUND_KEY, pref ? 'on' : 'off'); } catch {}
			video.muted = !pref;
		}
		api.show();
	});
	const api = {
		/** Whether to start with sound: wanted, and the browser has had a gesture. */
		allowed: (gesture: boolean) => pref && (gesture || activated()),
		show() {
			btn.setAttribute('aria-pressed', String(pref));
			label.textContent = pref ? 'on' : 'off';
			btn.classList.toggle('is-waiting', api.waiting);
		},
		/** Sound is wanted but the browser is still waiting for a gesture. */
		get waiting() { return pref && playing() && video.muted; },
		/** The narration can be heard (otherwise it shows as captions). */
		get audible() { return pref && !video.muted && !video.paused; },
	};
	api.show();
	return api;
}
