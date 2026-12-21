/**
 * The story's own scroll: a heavy flywheel that the wheel, a finger or the
 * keys spin, instead of the page's scroll position.
 *
 * Input adds momentum. A fast scroll builds it up and the story keeps
 * sliding on after the hand stops, slowing gradually like a heavy slider
 * on good bearings; it never stops dead. It never runs faster than a pace
 * a person can follow, and it runs backwards just as smoothly. Where a
 * chapter's words are up it brakes softly to a slow drift, so even a fast
 * scroller gets time to read them, then picks up again. Progress runs 0..1.
 */

export interface DwellSpec {
	/** Where the words start being readable. */
	from: number;
	/** Where they are best read: the middle of the slow stretch. */
	at: number;
	/** Seconds the slow stretch should take at the very least. */
	hold: number;
}

/** Fastest pace, in progress per second: about 20 seconds end to end, plus the slow stretches. */
const V_MAX = 0.05;
/** How long the momentum lasts: the speed halves about every 0.7 seconds once input stops. */
const GLIDE = 1;
/** How input turns into speed: progress per second gained per unit of progress scrolled. */
const GAIN = 3.2;
/** How quickly the speed eases down to a lower limit (per second): a brake, never a wall. */
const BRAKE = 3.5;
/** Share of a hard scroll's speed beyond the limit that is kept as distance still to cruise. */
const KEEP = 0.6;
/** Most distance a hard scroll can bank: a few seconds of cruising at full pace. */
const BANK_MAX = 0.14;
/** How long banked distance lasts if it is not used (seconds). */
const BANK_LIFE = 3;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => {
	const k = clamp((v - a) / (b - a));
	return k * k * (3 - 2 * k);
};

export function createDriver(specs: DwellSpec[]) {
	let pos = 0, vel = 0;
	/** A jump to a chapter: a spring to a point, quicker, with no slow stretches. */
	let seek = -1;
	/** While a finger is down: the speed it is dragging at. */
	let drag: number | null = null;
	/**
	 * Distance a hard scroll asked for beyond the speed limit (signed). Rather than
	 * being thrown away, it keeps the story cruising at full pace once the hand
	 * stops, so a fast scroll slides on and on instead of fading straight away.
	 */
	let bank = 0;
	const addBank = (d: number) => {
		if (d === 0) return;
		if (bank !== 0 && Math.sign(d) !== Math.sign(bank)) bank = 0;
		bank = clamp(bank + d, -BANK_MAX, BANK_MAX);
	};
	const dwells = specs.map((d) => {
		// the slow stretch around each place: as wide as `hold` seconds at the crawl speed
		const crawl = 0.011;
		const half = Math.max(0.008, (d.hold * crawl) / 2);
		return { ...d, a: d.at - half, b: d.at + half, crawl };
	});

	/** The speed limit here: full pace in the open, a gentle crawl where words are being read. */
	function limit(q: number) {
		let k = 1;
		for (const d of dwells) {
			// eases into the crawl over a short run-up, holds it through the stretch, eases out
			const inK = smooth(d.a - 0.022, d.a, q) * (1 - smooth(d.b, d.b + 0.016, q));
			k = Math.min(k, 1 - inK * (1 - d.crawl / V_MAX));
		}
		return V_MAX * k;
	}

	return {
		get pos() { return pos; },
		get vel() { return vel; },
		/** True while moving slowly through a chapter's words. */
		get holding() { return dwells.some((d) => pos > d.a && pos < d.b) && Math.abs(vel) > 0.001; },
		/** Input from the visitor, in progress units (positive is forward): adds momentum. */
		push(dp: number) {
			seek = -1;
			if (bank !== 0 && Math.sign(dp) !== Math.sign(bank)) bank = 0; // scrolling back stops the cruise
			const before = Math.abs(vel);
			vel += dp * GAIN;
			const over = Math.abs(vel) - Math.max(limit(pos), before);
			if (over > 0) addBank(Math.sign(vel) * over * GLIDE * KEEP);
		},
		/** A finger on the screen: the story follows its speed (progress per second) while it is down. */
		follow(v: number | null) {
			seek = -1;
			if (v !== null && (v === 0 || (bank !== 0 && Math.sign(v) !== Math.sign(bank)))) bank = 0; // a finger held still stops it
			drag = v;
		},
		/** Glides to q (the chapter links). */
		seekTo(q: number) {
			seek = clamp(q);
			bank = 0;
		},
		/** Puts the story at q at once, at rest. */
		set(q: number) {
			pos = clamp(q);
			vel = 0;
			seek = -1;
			drag = null;
			bank = 0;
		},
		/** Advances by dt seconds. Returns the progress. */
		update(dt: number) {
			if (seek >= 0) {
				// a critically damped spring to the chapter, at most a brisk pace
				const e = seek - pos;
				vel += (e * 30 - vel * 11) * dt;
				vel = clamp(vel, -0.16, 0.16);
				if (Math.abs(e) < 0.0003 && Math.abs(vel) < 0.002) { pos = seek; vel = 0; seek = -1; }
			} else {
				const cap = limit(pos);
				if (drag !== null) {
					vel += (drag - vel) * (1 - Math.exp(-dt * 12)); // the finger leads
					const extra = Math.abs(drag) - cap;
					if (extra > 0) addBank(Math.sign(drag) * extra * dt * KEEP);
				} else if (bank !== 0 && (vel === 0 || Math.sign(vel) === Math.sign(bank))) {
					// banked distance: hold the pace up (easing to the limit) instead of fading
					vel += (Math.sign(bank) * cap - vel) * (1 - Math.exp(-dt * 1.6));
					const used = Math.abs(vel) * dt;
					bank = Math.abs(bank) <= used ? 0 : bank - Math.sign(bank) * used;
					bank *= Math.exp(-dt / BANK_LIFE);
					if (Math.abs(bank) < 0.0005) bank = 0;
				} else {
					bank = 0;
					vel *= Math.exp(-dt / GLIDE); // momentum, fading slowly
				}
				// over the limit: brake smoothly towards it
				const over = Math.abs(vel) - cap;
				if (over > 0) vel -= Math.sign(vel) * over * (1 - Math.exp(-dt * BRAKE * (over > cap ? 2 : 1)));
				if (Math.abs(vel) < 0.00015 && drag === null) vel = 0;
			}
			pos += vel * dt;
			if (pos <= 0) { pos = 0; vel = Math.max(0, vel); if (bank < 0) bank = 0; }
			if (pos >= 1) { pos = 1; vel = Math.min(0, vel); if (bank > 0) bank = 0; }
			return pos;
		},
	};
}

export type Driver = ReturnType<typeof createDriver>;
