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

/* ---------- the print look ---------- */
/** Specks where the ink did not take. Laid over the parts drawn in code, so they sit with the woodcuts. */
export function tooth(g, a = 0.5, col = '245,242,237') {
	const c = once(`tooth-${col}`, W, H, (q) => {
		for (let k = 0; k < 15000; k++) { const z = 0.6 + hash2(k, 3) ** 5 * 4; q.fillStyle = `rgba(${col},${0.12 + hash2(k, 4) ** 2 * 0.5})`; q.fillRect(hash2(k, 1) * W, hash2(k, 2) * H, z, z * (0.5 + hash2(k, 5))); }
	});
	g.save(); g.globalAlpha *= a; g.drawImage(c, 0, 0); g.restore();
}
/** A box with slightly hand-cut edges. */
export function box(g, x, y, w, h, seed = 0, rough = 2.4) {
	const st = 34, e = (i, s) => (hash2(i, seed * 9 + s) - 0.5) * 2 * rough; g.beginPath(); g.moveTo(x + e(0, 1), y + e(0, 2));
	const nx = Math.max(1, Math.round(w / st)), ny = Math.max(1, Math.round(h / st));
	for (let i = 1; i <= nx; i++) g.lineTo(x + w * i / nx, y + e(i, 1)); for (let i = 1; i <= ny; i++) g.lineTo(x + w + e(i, 2), y + h * i / ny);
	for (let i = nx - 1; i >= 0; i--) g.lineTo(x + w * i / nx, y + h + e(i, 3)); for (let i = ny - 1; i > 0; i--) g.lineTo(x + e(i, 4), y + h * i / ny); g.closePath();
}
/** Gouge marks: short tapered cuts along a direction, inside a box. */
export function gouges(g, x, y, w, h, n, { ang = 0, len = 90, col = C.paper, seed = 0, wid = 4, alpha = 1 } = {}) {
	g.save(); g.fillStyle = col; g.globalAlpha *= alpha; const ca = Math.cos(ang), sa = Math.sin(ang);
	for (let i = 0; i < n; i++) { const px = x + hash2(i, seed + 1) * w, py = y + hash2(i, seed + 2) * h, l = len * (0.3 + hash2(i, seed + 3)), b = wid * (0.4 + hash2(i, seed + 4) * 0.8);
		g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + ca * l * 0.4 - sa * b, py + sa * l * 0.4 + ca * b, px + ca * l, py + sa * l); g.quadraticCurveTo(px + ca * l * 0.4 + sa * b, py + sa * l * 0.4 - ca * b, px, py); g.fill(); }
	g.restore();
}
/** Steam: carved ribbons that climb from (x, y) and curl as they go. */
export function steam(g, t, x, y, { h = 520, w = 90, n = 5, col = C.paper, alpha = 0.8, thick = 13, seed = 0, lean = 0, speed = 1 } = {}) {
	g.save(); g.fillStyle = col;
	for (let i = 0; i < n; i++) {
		const off = (i / Math.max(1, n - 1) - 0.5) * w, hh = h * (0.65 + 0.35 * hash2(i, seed)), m = 44, L = [], R = [];
		for (let j = 0; j <= m; j++) {
			const k = j / m, amp = (12 + 95 * k) * (0.5 + hash2(i, seed + 1) * 0.6), px = x + off * (1 + k * 1.3) + lean * k * k + Math.sin(k * 5.2 - t * 1.9 * speed + i * 1.7) * amp * k, py = y - hh * k;
			const gate = clamp(0.5 + 0.9 * noise(k * 3.2 - t * 1.15 * speed, seed + 20 + i)); const b = thick * Math.sin(Math.PI * clamp(k * 0.94 + 0.05)) ** 0.8 * gate * (0.55 + hash2(i, seed + 2) * 0.6);
			L.push([px - b, py]); R.push([px + b, py + b * 0.5]);
		}
		g.globalAlpha = alpha * (0.6 + 0.4 * hash2(i, seed + 5)); g.beginPath(); L.forEach((p, j) => g[j ? 'lineTo' : 'moveTo'](p[0], p[1])); R.reverse().forEach((p) => g.lineTo(p[0], p[1])); g.closePath(); g.fill();
	}
	g.restore();
}
/** The poured tea: a rope of liquid from y0 down to y1, with light running down it. */
export function stream(g, t, x, y0, y1, { w = 20, x1 = x, path = null, wob = 5, col = '#8E120E', dark = '#48070D', light = '#D9532B', speed = 1500, seed = 0 } = {}) {
	if (y1 - y0 < 4) return; const st = 14, n = Math.ceil((y1 - y0) / st), P = [];
	for (let i = 0; i <= n; i++) { const y = Math.min(y1, y0 + i * st), k = (y - y0) / Math.max(1, y1 - y0), s = y - t * speed; P.push([(path ? path(y) : lerp(x, x1, k)) + noise(s / 260, seed) * wob * Math.min(1, (y - y0) / 200), y, w * 0.5 * (1 + 0.16 * noise(s / 90, seed + 1) + 0.1 * noise(s / 33, seed + 2))]); }
	const rope = (a, b) => { g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0] + p[2] * a, p[1])); for (let i = P.length - 1; i >= 0; i--) g.lineTo(P[i][0] + P[i][2] * b, P[i][1]); g.closePath(); g.fill(); };
	g.save(); g.fillStyle = dark; rope(-1.22, 1.22); g.fillStyle = col; rope(-0.86, 0.86);
	g.fillStyle = light; for (let i = 0; i < n; i++) { const s = (P[i][1] - t * speed) / 120; if (noise(s, seed + 5) > 0.05) { const b = P[i][2]; g.fillRect(P[i][0] - b * 0.45, P[i][1], b * 0.34, st + 1); } if (noise(s * 1.4 + 9, seed + 6) > 0.35) { g.fillStyle = '#FFD9A0'; g.fillRect(P[i][0] + P[i][2] * 0.3, P[i][1], P[i][2] * 0.2, st + 1); g.fillStyle = light; } }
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
const SANS = (s) => `800 ${s}px Archivo`;
export const mono = (s) => `500 ${s}px "Plex Mono"`;
export function spaced(g, str, x, y, track, align = 'center') { g.letterSpacing = `${track}px`; g.textAlign = align; g.fillText(str, x + (align === 'center' ? track / 2 : 0), y); g.letterSpacing = '0px'; }
/**
 * Captions, a word at a time, from the left like a shop board. lines: [[ [word, time, isKey?], … ], …]
 * Key words are printed on a strip of colour. The whole caption is laid out first, so nothing moves when the next word lands.
 */
export function caption(g, t, lines, y, { end = 1e9, size = 112, lead = 1.14, col = C.paper, strip = C.red, key = C.paper, x = 76, shade = null } = {}) {
	const gone = seg(t, end - 0.12, end); if (gone >= 1 || t < lines[0][0][1] - 0.05) return;
	g.save(); g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.font = SANS(size); g.letterSpacing = `${-size * 0.03}px`; const sp = size * 0.23, pad = size * 0.13;
	lines.forEach((words, li) => {
		const yy = y + li * size * lead; let cur = x; const runs = [];
		const place = words.map(([w, at, k], i) => { const ww = g.measureText(w).width, prev = words[i - 1]?.[2], nxt = words[i + 1]?.[2]; if (k && !prev) { cur += i ? pad * 0.6 : pad * 0.2; runs.push([cur - pad, cur + ww + pad, at, at]); } else if (k) { const r = runs.at(-1); r[1] = cur + ww + pad; r[3] = at; r.push([cur - pad, at]); } const o = { w, at, k, x: cur, ww }; cur += ww + sp + (k && !nxt ? pad * 0.8 : 0); return o; });
		for (const r of runs) { // the strip grows as each key word arrives
			const stops = [[r[0], r[2]], ...r.slice(4)]; let right = r[0]; stops.forEach(([sx, at], i) => { const to = stops[i + 1]?.[0] ?? r[1], k = out(seg(t, at - 0.06, at + 0.13)); if (k > 0) right = lerp(right, to, k); });
			if (right - r[0] > 2) { g.globalAlpha = 1 - gone; g.fillStyle = strip; box(g, r[0], yy - size * 0.84, right - r[0], size * 1.08, li + 3, 3.4); g.fill(); }
		}
		for (const o of place) {
			const k = seg(t, o.at - 0.04, o.at + 0.13); if (k <= 0) continue; const e = out(k), s = lerp(1.22, 1, e);
			g.save(); g.globalAlpha = clamp(k * 3) * (1 - gone); g.translate(o.x + o.ww / 2, yy - size * 0.35); g.scale(s, s);
			if (shade && !o.k) { g.shadowColor = shade; g.shadowBlur = 30; }
			g.fillStyle = o.k ? key : col; g.fillText(o.w, -o.ww / 2, size * 0.35); if (shade && !o.k) g.fillText(o.w, -o.ww / 2, size * 0.35); g.restore();
		}
	});
	g.restore();
}
