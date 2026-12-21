/**
 * The story's own scroll: a virtual slider that the wheel, a finger or the
 * keys push, instead of the page's scroll position.
 *
 * It moves like a heavy, well-oiled slider: it speeds up and slows down
 * smoothly, never goes faster than a pace a person can follow, glides on a
 * little after the input stops, and runs backwards just as smoothly. At each
 * chapter it eases to a stop where the words are up and holds there for a
 * moment, so even a fast scroller gets to read them; pushing on during that
 * pause still nudges it forward a touch, so the visitor can feel they are in
 * control. Progress runs 0..1.
 */

export interface DwellSpec {
	/** Where the words are fully up: the pause is counted from here. */
	from: number;
	/** Where the slider comes to rest. */
	at: number;
	/** Seconds the pause lasts. */
	hold: number;
}

/** Fastest pace, in progress per second: about 20 seconds end to end, before the pauses. */
const V_MAX = 0.05;
/** Acceleration, progress per second squared: full pace in about a third of a second. */
const ACCEL = 0.15;
/** How far the input may run ahead of the slider: what is left glides out in under a second. */
const LEAD = 0.042;
/** During a pause, pushing on still moves it this far past the stop, slowly. */
const GIVE = 0.007;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => {
	const k = clamp((v - a) / (b - a));
	return k * k * (3 - 2 * k);
};

export function createDriver(specs: DwellSpec[]) {
	let pos = 0, vel = 0, target = 0;
	/** A jump to a chapter: quicker, with no pauses on the way. */
	let seek = -1;
	const dwells = specs.map((d) => ({ ...d, state: 0 as 0 | 1 | 2, since: 0 })).sort((a, b) => a.at - b.at);

	/** The next pause ahead that has not been released, if any. */
	function ahead() {
		for (const d of dwells) {
			if (d.state === 2) continue;
			if (pos > d.at + GIVE + 0.002) { d.state = 2; continue; } // got past it some other way
			return d;
		}
		return null;
	}

	return {
		get pos() { return pos; },
		get vel() { return vel; },
		get target() { return target; },
		/** True while the slider is resting at a pause that has not been released yet. */
		get holding() { const d = ahead(); return !!d && d.state === 1; },
		/** Input from the visitor, in progress units (positive is forward). */
		push(dp: number) {
			seek = -1;
			target = clamp(target + dp);
			target = clamp(target, pos - LEAD, pos + LEAD);
		},
		/** Moves to q quickly and without pauses (the chapter links). */
		seekTo(q: number) {
			seek = clamp(q);
			target = seek;
		},
		/** Puts the slider at q at once, the pauses before q released. */
		set(q: number) {
			pos = target = clamp(q);
			vel = 0;
			seek = -1;
			for (const d of dwells) d.state = d.at < pos - 0.001 ? 2 : 0;
		},
		/** Advances by dt seconds; t is a running clock in seconds. Returns the progress. */
		update(dt: number, t: number) {
			let goal = target;
			let vmax = V_MAX;
			if (seek >= 0) {
				goal = seek;
				vmax = 0.16;
				if (Math.abs(seek - pos) < 0.0004) seek = -1;
			} else {
				const d = ahead();
				if (d) {
					if (d.state === 0 && pos >= d.from) { d.state = 1; d.since = t; }
					if (d.state === 1 && t - d.since >= d.hold) d.state = 2;
					else goal = Math.min(goal, d.at + (d.state === 1 ? GIVE : 0));
				}
				// slower around the words, both ways, so they can be read on the move
				let near = 1;
				for (const w of dwells) near = Math.min(near, Math.abs(pos - w.at));
				vmax *= 0.42 + 0.58 * smooth(0.004, 0.03, near);
				// while paused, pushing on only creeps
				const held = ahead();
				if (held && held.state === 1) {
					if (pos > held.at - 0.002) vmax *= 0.14;
					// and only a little of that push is kept for after the pause
					target = Math.min(target, held.at + 0.022);
				}
			}
			const e = goal - pos;
			const dist = Math.abs(e);
			// the pace it wants: capped, and slow enough to stop on the mark without overshooting
			const want = Math.sign(e) * Math.min(vmax, Math.sqrt(2 * ACCEL * dist), dist * 5);
			const a = ACCEL * (Math.abs(want) < Math.abs(vel) ? 1.8 : 1) * (seek >= 0 ? 3 : 1);
			vel += clamp(want - vel, -a * dt, a * dt);
			const before = pos;
			pos = clamp(pos + vel * dt);
			// never run past where it is going
			if ((goal - before) * (goal - pos) < 0) { pos = goal; vel = 0; }
			if (pos <= 0 || pos >= 1) vel = 0;
			// the input never stays far behind or ahead
			target = clamp(target, pos - LEAD, pos + LEAD);
			return pos;
		},
	};
}

export type Driver = ReturnType<typeof createDriver>;
