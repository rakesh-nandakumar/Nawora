// Drawing kit for the reel: seeded noise, easing, paper, chalk strokes, captions.
// Everything is a pure function of time, so any frame can be drawn on its own, in any order.
export const W = 1080, H = 1920;
export const C = {
	paper: '#F5F2ED', tint: '#ECE7DF', sand: '#DDD3C2', ink: '#0B0B0B', navy: '#0B1431', logoInk: '#0A1424',
	red: '#E1251B', crimson: '#8B0D1A', deep: '#6E0A15', rose: '#E8737D', gold: '#C9A227',
};

/* ---------- maths ---------- */
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const inOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
export const out = (k) => 1 - (1 - k) ** 3;
export const outX = (k) => (k >= 1 ? 1 : 1 - 2 ** (-10 * k));
export const inn = (k) => k * k * k;
export const back = (k, s = 1.9) => 1 + (s + 1) * (k - 1) ** 3 + s * (k - 1) ** 2;
export const smooth = (k) => k * k * (3 - 2 * k);
export const hash = (n) => { let x = (n | 0) ^ 0x9e3779b9; x ^= x >>> 16; x = Math.imul(x, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
export const hash2 = (a, b) => hash(Math.imul(hash(a) * 4294967296 | 0, 73856093) + Math.imul(b | 0, 19349663));
/** Smooth 1-D noise, -1..1. */
export const noise = (x, s = 0) => { const i = Math.floor(x), f = x - i; return lerp(hash2(i, s), hash2(i + 1, s), smooth(f)) * 2 - 1; };
/** The drawing "boils" like hand-made animation: a new hand-drawn version every 1/8 s. */
export const boil = (t, n = 3) => Math.floor(t * 8) % n;

/* ---------- canvases ---------- */
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
const cache = new Map();
/** Draws once, keeps the result. */
export function once(key, w, h, draw) {
	if (!cache.has(key)) { const c = canvas(w, h); draw(c.getContext('2d'), c.width, c.height); cache.set(key, c); }
	return cache.get(key);
}

/* ---------- paper ---------- */
export function paper(kind = 'light') {
	return once(`paper-${kind}`, W, H, (g) => {
		const dark = kind === 'dark';
		g.fillStyle = dark ? '#0C0B0C' : C.paper; g.fillRect(0, 0, W, H);
		const im = g.getImageData(0, 0, W, H), d = im.data;
		for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
			const i = (y * W + x) * 4;
			const low = noise(x / 190 + noise(y / 160, 5) * 1.4, 1 + Math.floor(y / 1e9)) * 0.5 + noise(y / 210 + noise(x / 170, 6) * 1.4, 2) * 0.5;
			const fibre = noise(x / 2.2 + y / 37, 3 + (y >> 2)) * 0.8 + (hash2(x, y) - 0.5) * 1.6;
			const v = dark ? low * 3 + fibre * 2.4 : low * 3.4 + fibre * 2.1;
			const dx = (x - W / 2) / W, dy = (y - H / 2) / H, vig = (dx * dx + dy * dy) * (dark ? 6 : 30);
			d[i] += v - vig * 0.85; d[i + 1] += v - vig * 0.95; d[i + 2] += v - vig * 1.2;
		}
		g.putImageData(im, 0, 0);
		g.lineCap = 'round';
		for (let k = 0; k < (dark ? 420 : 150); k++) { // scratches in the board, or fibres in the paper
			const x = hash2(k, 11) * W, y = hash2(k, 12) * H, a = dark ? -0.9 + (hash2(k, 13) - 0.5) * 0.5 : hash2(k, 13) * 6.28, l = dark ? 12 + hash2(k, 14) ** 3 * 90 : 5 + hash2(k, 14) * 16;
			g.strokeStyle = dark ? `rgba(245,242,237,${0.03 + hash2(k, 15) ** 4 * 0.3})` : `rgba(90,70,50,${0.05 + hash2(k, 15) * 0.09})`;
			g.lineWidth = dark ? 0.8 + hash2(k, 16) * 1.4 : 0.8;
			g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l / 2 + 2, y + Math.sin(a) * l / 2 - 3, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
		}
	});
}

/* ---------- the hand-drawn circle ---------- */
// One person's circle: flat on its left, wobbly at the lower right, leaning, and open at the top right.
export const START = -74, SWEEP = 322;
const N = 260;
/** Radius of the hand-drawn circle (1 = its nominal radius) at u, 0..1 along the stroke. */
export function radiusAt(u) {
	const a = (START - u * SWEEP) * Math.PI / 180;
	let r = 1 + 0.022 * Math.sin(2 * a + 0.6) + 0.014 * Math.sin(3 * a + 1.2);
	const flat = Math.exp(-(((u - 0.335) / 0.1) ** 2)); r -= 0.062 * flat; // flat on the left
	const wob = smooth(seg(u, 0.56, 0.64)) * (1 - smooth(seg(u, 0.84, 0.93))); r += wob * (0.034 * Math.sin(u * 78) + 0.016 * Math.sin(u * 141 + 1));
	r += 0.055 * smooth(seg(u, 0.86, 1)) - 0.03 * (1 - smooth(seg(u, 0, 0.12)));
	return r;
}
export const angleAt = (u) => (START - u * SWEEP) * Math.PI / 180;
/** Points of the circle. close: 0..1 adds the last piece, which joins the ends. */
export function circlePts(cx, cy, R, { rot = 0, close = 0, n = N } = {}) {
	const p = [];
	for (let i = 0; i <= n; i++) { const u = i / n, a = angleAt(u) + rot, r = R * radiusAt(u); p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
	if (close > 0) {
		const m = 34, a0 = angleAt(1), a1 = angleAt(0) - 2 * Math.PI - 0.07, r0 = radiusAt(1), r1 = radiusAt(0);
		for (let i = 1; i <= m * close; i++) { const k = i / m, a = lerp(a0, a1, k) + rot, r = R * (lerp(r0, r1, smooth(k)) + 0.012 * Math.sin(k * 9)); p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
	}
	return p;
}
export function tracePts(g, pts) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); }

/**
 * A chalk stroke along pts: a rough-edged body, then grain that follows the stroke, then crumbs at the edge.
 * w: width · from/to: the part drawn, 0..1 · seed: which hand-drawn version · edge: colour of a rough outline (on black)
 */
export function chalk(g, pts, { w = 40, from = 0, to = 1, seed = 0, col = C.red, dark = C.crimson, light = '#F0564A', gap = C.paper, edge = null, grain = 1, crumbs = 1 } = {}) {
	const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
	const L = S[S.length - 1], a = L * from, b = L * to; if (b - a < 1) return null;
	const step = Math.max(3, w * 0.09), q = []; let j = 1;
	for (let s = a; ; s += step) {
		if (s > b) s = b;
		while (j < S.length - 1 && S[j] < s) j++;
		const k = (s - S[j - 1]) / Math.max(1e-6, S[j] - S[j - 1]), p = pts[j - 1], n = pts[j];
		q.push([lerp(p[0], n[0], k), lerp(p[1], n[1], k), s]);
		if (s >= b) break;
	}
	const m = q.length; if (m < 2) return null;
	const nx = [], ny = [];
	for (let i = 0; i < m; i++) { const p = q[Math.max(0, i - 2)], n = q[Math.min(m - 1, i + 2)], d = Math.hypot(n[0] - p[0], n[1] - p[1]) || 1; nx.push(-(n[1] - p[1]) / d); ny.push((n[0] - p[0]) / d); }
	const f = 1 / w, cap = w * 0.42;
	const half = (i, side) => {
		const s = q[i][2]; let h = w * 0.5 * (0.9 + 0.13 * noise(s * f * 0.7, seed * 7 + side) + 0.09 * noise(s * f * 3.1, seed * 7 + 2 + side) + 0.06 * noise(s * f * 9, seed * 7 + 4 + side));
		const e = Math.min(s - a, b - s); if (e < cap) h *= Math.sqrt(clamp(1 - (1 - e / cap) ** 2, 0.05, 1));
		return h;
	};
	const body = (grow) => {
		g.beginPath();
		for (let i = 0; i < m; i++) { const h = half(i, 0) + grow; g[i ? 'lineTo' : 'moveTo'](q[i][0] + nx[i] * h, q[i][1] + ny[i] * h); }
		for (let i = m - 1; i >= 0; i--) { const h = half(i, 1) + grow; g.lineTo(q[i][0] - nx[i] * h, q[i][1] - ny[i] * h); }
		g.closePath();
	};
	g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
	if (edge) { body(w * 0.1); g.fillStyle = edge; g.fill(); body(w * 0.02); g.fillStyle = C.ink; g.fill(); body(-w * 0.03); g.fillStyle = col; g.fill(); } else { body(0); g.fillStyle = col; g.fill(); }
	const bristles = Math.round(clamp(w * 0.62, 7, 46) * grain);
	for (let k = 0; k < bristles; k++) {
		const lane = (hash2(k, 21 + seed) * 2 - 1) * 0.9, kind = hash2(k, 31 + seed);
		g.strokeStyle = kind < 0.5 ? dark : kind < 0.8 ? light : gap;
		g.globalAlpha = kind < 0.5 ? 0.5 : kind < 0.8 ? 0.5 : 0.62;
		g.lineWidth = Math.max(0.8, w * (kind < 0.8 ? 0.034 : 0.022) * (0.5 + hash2(k, 41)));
		const cut = kind < 0.5 ? 0.02 : kind < 0.8 ? 0.2 : 0.48;
		let pen = false; g.beginPath();
		for (let i = 1; i < m - 1; i++) {
			const s = q[i][2], on = noise(s * f * 1.1 + k * 9.7, 50 + k + seed * 100) > cut;
			if (!on) { pen = false; continue; }
			const h = half(i, lane > 0 ? 0 : 1) * (lane + 0.07 * noise(s * f * 1.6, 90 + k)), x = q[i][0] + nx[i] * h, y = q[i][1] + ny[i] * h;
			if (pen) g.lineTo(x, y); else { g.moveTo(x, y); pen = true; }
		}
		g.stroke();
	}
	// the tooth of the paper shows through as pits, more towards the edges
	g.globalAlpha = 0.8; g.fillStyle = gap; const pits = Math.min(2600, (m * step * w) / 70 * grain);
	for (let k = 0; k < pits; k++) { const i = Math.floor(hash2(k, 81 + seed) * m), v = hash2(k, 82 + seed) * 2 - 1, lane = Math.sign(v) * Math.abs(v) ** 0.6 * 0.94, h = half(i, lane > 0 ? 0 : 1) * lane, z = (0.5 + hash2(k, 83) ** 3 * 2.6) * clamp(w / 44, 0.5, 1.9); const j = (hash2(k, 85 + seed) - 0.5) * step * 2.4; g.fillRect(q[i][0] + nx[i] * h + ny[i] * j, q[i][1] + ny[i] * h - nx[i] * j, z, z * (0.6 + hash2(k, 84) * 0.8)); }
	g.globalAlpha = 1; g.fillStyle = col;
	if (crumbs) for (let i = 0; i < m; i += 2) if (hash2(i, 61 + seed) < 0.3 * crumbs) {
		const side = hash2(i, 62 + seed) < 0.5 ? 1 : -1, h = side * (half(i, side > 0 ? 0 : 1) + w * 0.16 * hash2(i, 63 + seed)), r = w * 0.03 * (0.4 + hash2(i, 64 + seed));
		g.beginPath(); g.arc(q[i][0] + nx[i] * h, q[i][1] + ny[i] * h, r, 0, 7); g.fill();
	}
	g.restore();
	return q[m - 1];
}

/** Scribbles a shape full with broad diagonal chalk strokes. k: 0..1 done. */
export function scribble(g, pts, cx, cy, R, k, seed, { ang = -0.95, ...o } = {}) {
	if (k <= 0) return;
	g.save(); tracePts(g, pts); g.closePath(); g.clip();
	const n = 17, w = R * 0.2, ca = Math.cos(ang), sa = Math.sin(ang), done = k * n;
	for (let i = 0; i < n; i++) {
		const p = clamp(done - i); if (p <= 0) break;
		const off = lerp(-1.14, 1.14, i / (n - 1)) * R, half = R * 1.2, flip = i % 2 ? -1 : 1, line = [];
		for (let j = 0; j <= 14; j++) { const s = lerp(-half, half, j / 14) * flip, d = off + noise(j * 0.5, i + seed * 31) * R * 0.022; line.push([cx + ca * s - sa * d, cy + sa * s + ca * d]); }
		chalk(g, line, { w: w * (1 + 0.1 * noise(i, 9)), to: smooth(p), seed: seed + i * 5, grain: 0.8, crumbs: 0.6, ...o });
	}
	g.restore();
}

/** Broad dry-brush sweeps that cover the whole frame. k: 0..1 */
export function wipe(g, k, col, { ang = -0.72, seed = 0, n = 5 } = {}) {
	if (k <= 0) return;
	const w = 2500 / n, half = 1450, rows = 84;
	if (k >= 1) { g.fillStyle = col; g.fillRect(0, 0, W, H); return; }
	g.save(); g.translate(W / 2, H / 2); g.rotate(ang); g.fillStyle = col;
	const span = 1 / (1 + (n - 1) * 0.5);
	for (let i = 0; i < n; i++) {
		const p = inOut(clamp(k / span - i * 0.5)); if (p <= 0) continue;
		const flip = i % 2 ? -1 : 1, bh = w * 1.42, y0 = -1250 + i * w - w * 0.21;
		for (let r = 0; r < rows; r++) {
			const v = (r + 0.5) / rows, side = Math.abs(v - 0.5) * 2, dry = clamp((side - 0.62) / 0.38); // bristles run dry towards both sides of the brush
			const rag = noise(r * 0.35, seed + i * 13) * 150 + (hash2(r, seed + i) - 0.5) * 260 - side ** 3 * 260, x1 = -half + p * (2 * half + 520) + rag;
			const y = y0 + v * bh + noise(r * 0.8, seed + 40 + i) * 3, th = (bh / rows) * (dry > 0 ? lerp(1.25, 0.45, dry) * (0.6 + hash2(r, seed + 7 + i) * 0.7) : 1.35);
			let from = null; const st = 34;
			for (let x = -half; x < x1 + st; x += st) { const on = x < x1 && (dry <= 0 || noise(x / 260 + r * 3.1, seed + r + i * 91) > dry * 1.25 - 0.95); if (on && from === null) from = x; if (!on && from !== null) { const e = Math.min(x, x1); g.fillRect(flip > 0 ? from : -e, y, e - from, th); from = null; } }
		}
	}
	g.restore();
	const last = clamp((k - 0.86) / 0.14); if (last > 0) { g.save(); g.globalAlpha = last; g.fillStyle = col; g.fillRect(0, 0, W, H); g.restore(); }
}

/* ---------- type ---------- */
const SANS = (s) => `700 ${s}px Archivo`, SERIF = (s) => `500 ${s}px "Source Serif 4 It"`;
export const mono = (s) => `500 ${s}px "Plex Mono"`;
export function spaced(g, str, x, y, track, align = 'center') { g.letterSpacing = `${track}px`; g.textAlign = align; g.fillText(str, x + (align === 'center' ? track / 2 : 0), y); g.letterSpacing = '0px'; }
/**
 * Captions, a word at a time. lines: [[ [word, time, isSerif?], … ], …]
 * The whole caption is laid out first, so nothing moves when the next word lands.
 */
export function caption(g, t, lines, y, { end = 1e9, size = 86, lead = 1.2, col = C.ink, em = C.red, x = W / 2, halo = null } = {}) {
	const gone = seg(t, end - 0.16, end); if (gone >= 1 || t < lines[0][0][1] - 0.05) return;
	g.save(); g.textBaseline = 'alphabetic'; g.textAlign = 'left';
	lines.forEach((words, li) => {
		let cur = 0; const place = words.map(([w, at, s]) => {
			g.font = s ? SERIF(size * 1.2) : SANS(size); g.letterSpacing = s ? '-1px' : `${-size * 0.022}px`;
			const ww = g.measureText(w).width, o = { w, at, s, x: cur, ww }; cur += ww + size * 0.24; return o;
		});
		const x0 = x - (cur - size * 0.24) / 2, yy = y + li * size * lead;
		for (const o of place) {
			const k = seg(t, o.at - 0.04, o.at + 0.2); if (k <= 0) continue;
			const e = back(k, 1.5);
			g.save(); g.globalAlpha = clamp(k * 2.4) * (1 - gone);
			g.translate(x0 + o.x + o.ww / 2, yy + (1 - e) * 30 - gone * 14); g.scale(lerp(0.86, 1, e), lerp(0.86, 1, e)); if (o.s) g.rotate((1 - e) * -0.05);
			g.font = o.s ? SERIF(size * 1.2) : SANS(size); g.letterSpacing = o.s ? '-1px' : `${-size * 0.022}px`;
			if (halo) { g.shadowColor = halo; g.shadowBlur = 34; }
			g.fillStyle = o.s ? em : col; g.fillText(o.w, -o.ww / 2, 0); if (halo) g.fillText(o.w, -o.ww / 2, 0);
			g.restore();
		}
	});
	g.restore();
}
