/**
 * The shapes the dots take. A slide asks for one with <div data-field="name">; the shape fills that box.
 *
 * Every shape returns how many dots it uses, and a frame() that places all of them. frame() runs on
 * every animation frame, so a shape can be still (a logo) or alive (a flow, a map with traffic on it).
 */
export type Role = 0 | 1 | 2 | 3 | 4; // 0 text colour, 1 accent red, 2 cyan, 3 magenta, 4 yellow
export interface Rect { x: number; y: number; w: number; h: number }
/** Places dot i. `jump` moves it there at once instead of letting it fly. */
export type Put = (i: number, x: number, y: number, r: number, a: number, role: Role, jump?: boolean) => void;
export interface Shape {
	count: number;
	frame(t: number, put: Put): void;
	/** Where the red dot sits, when the slide does not say. */
	hero?: (t: number) => [x: number, y: number, r: number];
}
export interface Marks {
	/** x, y, r, opacity: on a 100 × 100 grid. */
	innovations: number[][];
	media: number[][];
	printing: number[][];
	/** x, y on the 1000 × 366.67 map. */
	world: number[][];
}
export interface ShapeInput { el: HTMLElement; rect: Rect; budget: number; marks: Marks; rem: number; slots: Rect[] }

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (v: number) => { const x = clamp(v); return x * x * (3 - 2 * x); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** The same "random" number for the same dot, every time. */
const rnd = (i: number, salt = 0) => { const s = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453; return s - Math.floor(s); };

type P = [x: number, y: number, r: number, a: number, role: Role];
const still = (pts: P[], hero?: Shape['hero']): Shape => ({
	count: pts.length,
	hero,
	frame(_t, put) { for (let i = 0; i < pts.length; i++) { const p = pts[i]!; put(i, p[0], p[1], p[2], p[3], p[4]); } },
});

/** Largest square in the box, centred. */
const square = (r: Rect) => { const s = Math.min(r.w, r.h); return { s, x: r.x + (r.w - s) / 2, y: r.y + (r.h - s) / 2 }; };

/* ------------------------------------------------------------------------------------ the logos */

function innovations({ rect, marks }: ShapeInput): Shape {
	const { s, x, y } = square(rect);
	const k = s / 100;
	const pts = marks.innovations.map(([cx, cy, r, a]): P => [x + cx! * k, y + cy! * k, r! * k, a!, 0]);
	return still(pts, () => [x + 92.86 * k, y + 7.14 * k, 6.79 * k]);
}

function media({ rect, marks, budget }: ShapeInput): Shape {
	const { s, x, y } = square(rect);
	const k = s / 100;
	const top = 6.77;
	const pts = marks.media.map(([cx, cy, r]): P => [x + cx! * k, y + (cy! + top) * k, r! * k, 1, 0]);
	// The play button: a triangle packed with small red dots.
	const gap = budget > 400 ? 1.25 : 2.6;
	for (let gx = 39.6; gx < 58; gx += gap) {
		const half = 10.3 * (1 - (gx - 38.4) / 20.4);
		for (let gy = 0; gy <= half; gy += gap) {
			pts.push([x + gx * k, y + (48.77 + gy + top) * k, gap * 0.95 * k, 1, 1]);
			if (gy) pts.push([x + gx * k, y + (48.77 - gy + top) * k, gap * 0.95 * k, 1, 1]);
		}
	}
	return still(pts, () => [x + 45.5 * k, y + (48.77 + top) * k, 4 * k]);
}

function printing({ rect, marks, budget }: ShapeInput): Shape {
	const { s, x, y } = square(rect);
	const k = s / 100;
	const pts = marks.printing.map(([cx, cy, r]): P => [x + cx! * k, y + cy! * k, r! * k, 1, 0]);
	// Below the dots the ink runs solid: two stems and the diagonal, packed with overlapping dots.
	const gap = budget > 900 ? 2.35 : 3.6;
	const r = gap * 0.78;
	for (let gy = 52; gy <= 99.7 - r; gy += gap) {
		const f = (gy - 50) / 49.7;
		for (let gx = r; gx <= 100 - r; gx += gap) {
			const stem = gx <= 28.3 - r || gx >= 71.7 + r * 0.4;
			const diagonal = gx >= mix(36, 71.7, f) + r * 0.6 && gx <= mix(66, 99.7, f);
			if (stem || diagonal) pts.push([x + gx * k, y + gy * k, r * k, 1, 0]);
		}
	}
	return still(pts, () => [x + 92.86 * k, y + 7.14 * k, 6.79 * k]);
}

/* ----------------------------------------------------------------- halftones of type and drawings */

/** Draws something in black, then turns it into a halftone: dot size follows how much ink is in each cell. */
function halftone(rect: Rect, budget: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, fill = 0.62): P[] {
	let cell = Math.sqrt((rect.w * rect.h) / Math.max(200, budget / 0.5));
	for (let tries = 0; tries < 12; tries++) {
		const cols = Math.max(4, Math.floor(rect.w / cell));
		const rows = Math.max(4, Math.floor(rect.h / cell));
		const q = 6;
		const canvas = document.createElement('canvas');
		canvas.width = cols * q;
		canvas.height = rows * q;
		const c = canvas.getContext('2d', { willReadFrequently: true })!;
		draw(c, canvas.width, canvas.height);
		const px = c.getImageData(0, 0, canvas.width, canvas.height).data;
		const pts: P[] = [];
		const ox = rect.x + (rect.w - cols * cell) / 2;
		const oy = rect.y + (rect.h - rows * cell) / 2;
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				let ink = 0;
				for (let v = 0; v < q; v++) for (let u = 0; u < q; u++) ink += px[((j * q + v) * canvas.width + i * q + u) * 4 + 3]!;
				ink /= q * q * 255;
				if (ink > 0.1) pts.push([ox + (i + 0.5) * cell, oy + (j + 0.5) * cell, cell * fill * Math.sqrt(ink), 1, 0]);
			}
		}
		if (pts.length <= budget) return pts;
		cell *= Math.sqrt(pts.length / budget) * 1.02;
	}
	return [];
}

/** Big type made of dots: <div data-field="text" data-text="90%+">. */
function text({ el, rect, budget }: ShapeInput): Shape {
	const pts = halftone(rect, budget, (c, w, h) => {
		const label = el.dataset.text ?? '';
		let size = h * 1.3;
		const font = () => { c.font = `900 ${size}px "Archivo Display", Archivo, sans-serif`; };
		font();
		const m = c.measureText(label);
		size *= Math.min(w / m.width, h / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent));
		font();
		const n = c.measureText(label);
		c.fillText(label, el.dataset.align === 'left' ? 0 : (w - n.width) / 2, (h + n.actualBoundingBoxAscent - n.actualBoundingBoxDescent) / 2);
	});
	const base = still(pts);
	const { x, w } = rect;
	return {
		...base,
		// A slow light runs across the figure.
		frame(t, put) {
			for (let i = 0; i < pts.length; i++) {
				const p = pts[i]!;
				const d = Math.abs((p[0] - x) / w - ((t * 0.16) % 1.6) + 0.3);
				put(i, p[0], p[1], p[2] * (1 + 0.22 * smooth(1 - d / 0.16)), 1, 0);
			}
		},
	};
}

function shield({ rect, budget }: ShapeInput): Shape {
	const sq = square(rect);
	const box = { x: sq.x + sq.s * 0.08, y: sq.y, w: sq.s * 0.84, h: sq.s };
	const pts = halftone(box, budget, (c, w, h) => {
		const path = (k: number) => {
			const X = (v: number) => w / 2 + (v - 0.5) * w * k;
			const Y = (v: number) => h * 0.48 + (v - 0.48) * h * k;
			c.beginPath();
			c.moveTo(X(0.5), Y(0));
			c.bezierCurveTo(X(0.66), Y(0.1), X(0.84), Y(0.14), X(1), Y(0.15));
			c.bezierCurveTo(X(1), Y(0.56), X(0.86), Y(0.84), X(0.5), Y(1));
			c.bezierCurveTo(X(0.14), Y(0.84), X(0), Y(0.56), X(0), Y(0.15));
			c.bezierCurveTo(X(0.16), Y(0.14), X(0.34), Y(0.1), X(0.5), Y(0));
		};
		path(1); c.fill();
		c.globalCompositeOperation = 'destination-out';
		path(0.84); c.fill();
		c.globalCompositeOperation = 'source-over';
		c.globalAlpha = 0.34;
		path(0.78); c.fill();
		c.globalAlpha = 1;
	});
	const cx = box.x + box.w / 2;
	const cy = box.y + box.h * 0.46;
	const R = box.w * 0.3;
	// The red dot sweeps the shield; dots swell as it passes.
	const at = (t: number): [number, number] => [cx + Math.cos(t * 0.9) * R, cy + Math.sin(t * 1.8) * R * 0.62];
	return {
		count: pts.length,
		hero: (t) => [...at(t), box.w * 0.034],
		frame(t, put) {
			const [hx, hy] = at(t);
			for (let i = 0; i < pts.length; i++) {
				const p = pts[i]!;
				const near = smooth(1 - Math.hypot(p[0] - hx, p[1] - hy) / (R * 0.75));
				put(i, p[0], p[1], p[2] * (1 + near * 0.9), mix(p[3], 1, near), 0);
			}
		},
	};
}

/* -------------------------------------------------------------------- systems, apart and together */

const disc = (i: number, n: number, R: number): [number, number] => {
	const a = i * 2.39996;
	const d = Math.sqrt((i + 0.5) / n) * R;
	return [Math.cos(a) * d, Math.sin(a) * d];
};

/** Separate clusters, one per [data-slot], each drifting on its own. */
function islands({ slots, budget }: ShapeInput): Shape {
	const each = Math.min(150, Math.floor(budget / Math.max(1, slots.length)));
	return {
		count: each * slots.length,
		frame(t, put) {
			slots.forEach((s, k) => {
				const R = Math.min(s.w, s.h) / 2;
				const ox = s.x + s.w / 2 + Math.sin(t * (0.5 + k * 0.13) + k * 2) * R * 0.16;
				const oy = s.y + s.h / 2 + Math.cos(t * (0.4 + k * 0.11) + k) * R * 0.16;
				for (let i = 0; i < each; i++) {
					const [dx, dy] = disc(i, each, R);
					const turn = t * (k % 2 ? 0.22 : -0.18);
					const c = Math.cos(turn), n = Math.sin(turn);
					const pulse = 0.55 + 0.45 * Math.sin(t * 2 + i * 0.4 + k * 1.7);
					put(k * each + i, ox + dx * c - dy * n, oy + dx * n + dy * c, R * (0.03 + 0.04 * pulse), 0.92, 0);
				}
			});
		},
	};
}

/** The same clusters joined in a loop, with traffic moving between them and the red dot going round. */
function linked({ slots, budget, rem }: ShapeInput): Shape {
	const n = Math.max(1, slots.length);
	const each = Math.min(110, Math.floor((budget * 0.5) / n));
	const flow = Math.min(120, Math.floor((budget * 0.5) / n));
	const mid = slots.map((s) => [s.x + s.w / 2, s.y + s.h / 2] as const);
	const gx = mid.reduce((a, m) => a + m[0], 0) / n;
	const gy = mid.reduce((a, m) => a + m[1], 0) / n;
	const along = (k: number, p: number): [number, number] => {
		const a = mid[k % n]!, b = mid[(k + 1) % n]!;
		const cx = (a[0] + b[0]) / 2 + ((a[0] + b[0]) / 2 - gx) * 0.42;
		const cy = (a[1] + b[1]) / 2 + ((a[1] + b[1]) / 2 - gy) * 0.42;
		const q = 1 - p;
		return [q * q * a[0] + 2 * q * p * cx + p * p * b[0], q * q * a[1] + 2 * q * p * cy + p * p * b[1]];
	};
	const last = new Float32Array(n * flow);
	return {
		count: n * (each + flow),
		hero(t) {
			const v = (t * 0.42) % n;
			const k = Math.floor(v);
			return [...along(k, smooth(v - k)), rem * 1.5];
		},
		frame(t, put) {
			const v = (t * 0.42) % n;
			for (let k = 0; k < n; k++) {
				const s = slots[k]!;
				const R = Math.min(s.w, s.h) / 2;
				// A cluster swells when the red dot arrives.
				const gap = Math.min(Math.abs(v - k), n - Math.abs(v - k));
				const hit = smooth(1 - gap / 0.34);
				for (let i = 0; i < each; i++) {
					const [dx, dy] = disc(i, each, R * (0.8 + hit * 0.2));
					const c = Math.cos(t * 0.2), m = Math.sin(t * 0.2);
					put(k * each + i, mid[k]![0] + dx * c - dy * m, mid[k]![1] + dx * m + dy * c, R * (0.052 + 0.03 * hit), 1, 0);
				}
				for (let i = 0; i < flow; i++) {
					const id = k * flow + i;
					const p = (i / flow + t * 0.075) % 1;
					const [x, y] = along(k, p);
					const spread = Math.sin(p * Math.PI) * rem * 1.1;
					const wrapped = p < last[id]!;
					last[id] = p;
					put(n * each + id, x + (rnd(id) - 0.5) * spread, y + (rnd(id, 2) - 0.5) * spread, rem * (0.16 + 0.2 * rnd(id, 3)), 0.75, 0, wrapped);
				}
			}
		},
	};
}

/**
 * Work moving through steps: strands that open out between one step and the next and come together
 * again at each [data-slot]. The red dot leads; everything it has passed is lit.
 */
function path({ rect, slots, budget, rem }: ShapeInput): Shape {
	const nodes = slots.map((s) => s.x + s.w / 2);
	const y0 = rect.y + rect.h / 2;
	const to = rect.x + rect.w;
	const stops = [...nodes, to + (to - nodes[nodes.length - 1]!) * 0.4];
	const STRANDS = 9;
	const KNOT = 34;
	const flow = Math.min(1300, Math.floor(budget * 0.85) - nodes.length * KNOT);
	const last = new Float32Array(flow);
	const lap = nodes.length * 2.2;
	const lead = (t: number) => {
		const v = ((t / lap) % 1) * nodes.length;
		const k = Math.floor(v);
		return mix(nodes[k]!, stops[k + 1]!, smooth((v - k - 0.4) / 0.6));
	};
	return {
		count: flow + nodes.length * KNOT,
		hero: (t) => [lead(t), y0, rem * 1.7],
		frame(t, put) {
			const hx = lead(t);
			for (let i = 0; i < flow; i++) {
				const strand = i % STRANDS;
				const p = (Math.floor(i / STRANDS) / (flow / STRANDS) + t * 0.018 * (1 + (strand % 3) * 0.25)) % 1;
				const wrapped = p < last[i]!;
				last[i] = p;
				const x = mix(nodes[0]!, to, p);
				let k = 0;
				while (k < nodes.length - 1 && x > stops[k + 1]!) k++;
				const f = (x - stops[k]!) / (stops[k + 1]! - stops[k]!);
				const lane = (strand / (STRANDS - 1)) * 2 - 1;
				const open = Math.sin(clamp(f) * Math.PI);
				const y = y0 + lane * open * rect.h * 0.44 * (0.86 + 0.14 * Math.sin(t * 0.9 + strand + k));
				const lit = smooth((hx - x) / (rem * 6) + 0.5);
				put(i, x, y, rem * mix(0.2, 0.34, lit) * (0.8 + 0.4 * rnd(i, 3)), mix(0.34, 0.95, lit) * smooth((1 - p) / 0.06), 0, wrapped);
			}
			nodes.forEach((n, k) => {
				const lit = smooth((hx - n) / (rem * 3) + 1);
				for (let i = 0; i < KNOT; i++) {
					const [dx, dy] = disc(i, KNOT, rem * mix(1.7, 2.7, lit));
					put(flow + k * KNOT + i, n + dx, y0 + dy, rem * mix(0.2, 0.36, lit), mix(0.5, 1, lit), 0);
				}
			});
		},
	};
}

/* ----------------------------------------------------------------------------------- data and ads */

/** Noise that settles into a trend, with the part still to come drawn in red. */
function trend({ rect, budget, rem }: ShapeInput): Shape {
	const count = Math.min(760, Math.floor(budget * 0.8));
	const curve = (p: number) => rect.y + rect.h * (0.86 - 0.62 * smooth(p) - 0.09 * Math.sin(p * 11) * (1 - p * 0.5));
	const SPLIT = 0.68;
	return {
		count,
		hero: (t) => { const p = SPLIT + (1 - SPLIT) * smooth(((t - 1.6) % 5) / 3); return [rect.x + rect.w * p, curve(p), rem * 1.3]; },
		frame(t, put) {
			for (let i = 0; i < count; i++) {
				const p = (i + 0.5) / count;
				const settle = smooth((t - 0.7 - p * 1.1) / 1.2);
				const loose = (rnd(i, 4) + rnd(i, 6) - 1) * rect.h * (p > SPLIT ? 0.1 + (p - SPLIT) * 0.5 : 0.1);
				const wild = (rnd(i, 8) - 0.5) * rect.h;
				const y = mix(rect.y + rect.h / 2 + wild, curve(p) + loose, settle) + Math.sin(t * 1.4 + i) * rem * 0.12;
				const ahead = p > SPLIT;
				put(i, rect.x + rect.w * p, y, rem * (0.18 + 0.36 * rnd(i, 3)), ahead ? 0.9 : mix(0.45, 0.95, settle), ahead ? 1 : 0);
			}
		},
	};
}

/** Columns of dots over time. data-curve="ads": on at once, off when the spend stops. "seo": builds, and stays. */
function bars({ el, rect }: ShapeInput): Shape {
	const seo = el.dataset.curve === 'seo';
	const cols = 30;
	const cell = rect.w / cols;
	const rows = Math.max(3, Math.floor(rect.h / cell));
	const level = (p: number) => seo ? 0.06 + 0.9 * smooth(p * 1.12) : p < 0.72 ? 0.8 : 0.03;
	const pts: [number, number][] = [];
	for (let c = 0; c < cols; c++) for (let r = 0; r < Math.max(1, Math.round(level(c / (cols - 1)) * rows)); r++) pts.push([c, r]);
	return {
		count: pts.length,
		frame(t, put) {
			for (let i = 0; i < pts.length; i++) {
				const [c, r] = pts[i]!;
				const up = smooth((t - 0.5 - c * 0.045 - r * 0.02) / 0.5);
				const breathe = 1 + 0.12 * Math.sin(t * 2.2 - c * 0.35 + r * 0.2);
				put(i, rect.x + (c + 0.5) * cell, rect.y + rect.h - (r * up + 0.5) * cell, cell * 0.4 * up * breathe, 1, 0);
			}
		},
	};
}

/** Everything rushes past; one red dot holds still. */
function rush({ rect, budget, rem }: ShapeInput): Shape {
	const cols = Math.max(6, Math.round(rect.w / (rem * 3.4)));
	const count = Math.min(1100, Math.floor(budget * 0.95));
	const last = new Float32Array(count);
	return {
		count,
		hero: () => [rect.x + rect.w / 2, rect.y + rect.h / 2, rem * 3.2],
		frame(t, put) {
			const hx = rect.x + rect.w / 2, hy = rect.y + rect.h / 2;
			for (let i = 0; i < count; i++) {
				const c = i % cols;
				const speed = 0.1 + 0.26 * rnd(c, 1);
				const q = (rnd(i, 2) + t * speed) % 1;
				const wrapped = q < last[i]!;
				last[i] = q;
				let x = rect.x + ((c + 0.5) / cols) * rect.w;
				const y = rect.y + rect.h * (1 - q);
				// The stream parts around the dot that made people stop.
				const dy = (y - hy) / (rem * 11);
				const push = Math.exp(-dy * dy) * rem * 8.5;
				const side = x < hx ? -1 : 1;
				x += side * push * Math.exp(-Math.abs(x - hx) / (rem * 13));
				put(i, x, y, rem * (0.24 + 0.62 * rnd(i, 3) * rnd(c, 4)), (0.25 + 0.7 * rnd(i, 5)) * smooth(Math.min(q, 1 - q) / 0.12), 0, wrapped);
			}
		},
	};
}

/** Loose enquiries on the left, gathered into one line, each leaving in red. */
function funnel({ rect, budget, rem }: ShapeInput): Shape {
	const count = Math.min(900, Math.floor(budget * 0.85));
	const last = new Float32Array(count);
	const cy = rect.y + rect.h / 2;
	return {
		count,
		frame(t, put) {
			for (let i = 0; i < count; i++) {
				const q = (rnd(i, 1) + t * (0.05 + 0.05 * rnd(i, 2))) % 1;
				const wrapped = q < last[i]!;
				last[i] = q;
				const open = Math.pow(1 - smooth(q * 1.45), 1.4);
				const y = cy + (rnd(i, 3) - 0.5) * mix(rem * 2.2, rect.h, open) + Math.sin(t * 1.3 + i) * rem * open;
				const won = q > 0.74;
				put(i, rect.x + rect.w * q, y, rem * mix(0.34, 0.2 + 0.6 * rnd(i, 4), open), smooth(Math.min(q, 1 - q) / 0.06) * (won ? 1 : 0.8), won ? 1 : 0, wrapped);
			}
		},
	};
}

/* -------------------------------------------------------------------------------------- the world */

const HQ = [722.2, 191.4] as const;
const MARKETS = [[495.8, 65.3], [295.6, 84.7], [920, 305.3], [227.8, 102.8], [489.7, 98.9], [653.6, 141.1], [506.5, 70.9], [788.3, 205], [781.9, 200.6], [704.2, 198.1]] as const;

function world({ rect, budget, marks, rem }: ShapeInput): Shape {
	const k = Math.min(rect.w / 1000, rect.h / 366.67);
	const ox = rect.x + (rect.w - 1000 * k) / 2;
	const oy = rect.y + (rect.h - 366.67 * k) / 2;
	const TRAIL = 16;
	const room = budget - MARKETS.length * (TRAIL + 1);
	const step = Math.max(1, marks.world.length / Math.max(1, room));
	const land: number[][] = [];
	for (let i = 0; i < marks.world.length; i += step) land.push(marks.world[Math.floor(i)]!);
	const size = 2.5 * k * Math.min(1.5, Math.sqrt(step));
	const arcs = MARKETS.map(([x, y]) => {
		const lift = Math.max(18, Math.hypot(x - HQ[0], y - HQ[1]) * 0.34);
		return { x, y, cx: (x + HQ[0]) / 2, cy: (y + HQ[1]) / 2 - lift };
	});
	return {
		count: land.length + MARKETS.length * (TRAIL + 1),
		hero: (t) => [ox + HQ[0] * k, oy + HQ[1] * k, rem * (1.05 + 0.2 * Math.sin(t * 2.6))],
		frame(t, put) {
			const wave = ((t * 150) % 900);
			for (let i = 0; i < land.length; i++) {
				const [x, y] = land[i]!;
				const d = Math.hypot(x! - HQ[0], y! - HQ[1]);
				const lit = smooth(1 - Math.abs(d - wave) / 60) * smooth(1 - wave / 900);
				put(i, ox + x! * k, oy + y! * k, size * (1 + lit * 0.9), 0.3 + lit * 0.7, 0);
			}
			let id = land.length;
			arcs.forEach((a, m) => {
				put(id++, ox + a.x * k, oy + a.y * k, rem * 0.62, 1, 1);
				const head = (t * 0.28 + m * 0.137) % 1.35;
				for (let j = 0; j < TRAIL; j++) {
					const p = clamp(head - j * 0.018);
					const q = 1 - p;
					const x = q * q * HQ[0] + 2 * q * p * a.cx + p * p * a.x;
					const y = q * q * HQ[1] + 2 * q * p * a.cy + p * p * a.y;
					const show = p > 0 && p < 1 ? 1 - j / TRAIL : 0;
					put(id++, ox + x * k, oy + y * k, rem * 0.4 * show, show, 1, true);
				}
			});
		},
	};
}

export const SHAPES: Record<string, (input: ShapeInput) => Shape> = {
	innovations, media, printing, text, shield, islands, linked, path, trend, bars, rush, funnel, world,
};
