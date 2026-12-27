// Archivo drawn from baked outlines, so weight and width can move smoothly on any frame.
let F;
export const loadType = async (url) => { F = await (await fetch(url)).json(); };
const lerp = (a, b, k) => a + (b - a) * k;
function glyph(c, wght, wdth) {
	const m = F.masters, k = Math.min(1, Math.max(0, (wght - 500) / 400)), lo = wdth < 100, d = Math.min(1, Math.max(0, lo ? (wdth - 62) / 38 : (wdth - 100) / 25)), A = lo ? 62 : 100, B = lo ? 100 : 125;
	const g = [m[`500_${A}`][c], m[`500_${B}`][c], m[`900_${A}`][c], m[`900_${B}`][c]];
	if (!g[0]) return { a: 300, p: [] };
	const mix = (a, b, e, f) => lerp(lerp(a, b, d), lerp(e, f, d), k);
	return { a: mix(g[0].a, g[1].a, g[2].a, g[3].a), p: g[0].p.map((q, i) => q.map((v, j) => (j ? mix(v, g[1].p[i][j], g[2].p[i][j], g[3].p[i][j]) : v))) };
}
export function measure(text, size, { wght = 900, wdth = 100, track = 0 } = {}) { let w = 0; for (const c of text) w += glyph(c, wght, wdth).a / 1000 * size + track * size; return w - track * size; }
/** Draws with the baseline at y. size is the em; capitals are 0.686 of it. */
export function draw(ctx, text, x, y, size, o = {}) {
	const { wght = 900, wdth = 100, track = 0, align = 0 } = o; let px = x - measure(text, size, o) * align; const s = size / 1000;
	ctx.beginPath();
	for (const c of text) { const g = glyph(c, wght, wdth); const X = (v) => px + v * s, Y = (v) => y - v * s;
		for (const q of g.p) { if (q[0] === 'M') ctx.moveTo(X(q[1]), Y(q[2])); else if (q[0] === 'L') ctx.lineTo(X(q[1]), Y(q[2])); else if (q[0] === 'Q') ctx.quadraticCurveTo(X(q[1]), Y(q[2]), X(q[3]), Y(q[4])); else if (q[0] === 'C') ctx.bezierCurveTo(X(q[1]), Y(q[2]), X(q[3]), Y(q[4]), X(q[5]), Y(q[6])); else ctx.closePath(); }
		px += g.a * s + track * size; }
	ctx.fill();
}
const cache = new Map();
/** A word as a texture for a panel. Returns { tex, aspect } cropped to cap height (plus room for descenders when asked). */
export function word(eng, text, o = {}) {
	const key = text + JSON.stringify(o); if (cache.has(key)) return cache.get(key);
	const h = o.px || 420, size = h / 0.72, halo = (o.halo || 0) * h, pad = 0.03 * h + halo, w = Math.ceil(measure(text, size, o) + pad * 2), H = Math.ceil(h * (o.desc ? 1.3 : 1.04) + pad + halo);
	const c = new OffscreenCanvas(w, H), x = c.getContext('2d'); x.fillStyle = '#fff'; draw(x, text, pad, h * 1.0 - pad * 0.2 + halo, size, o);
	if (o.line) { x.strokeStyle = '#fff'; x.lineJoin = 'round'; x.lineWidth = halo * 2; x.stroke(); } // the same letters, fattened: a backing outline
	const r = { tex: eng.image(c), aspect: w / H, w, h: H }; cache.set(key, r); return r;
}
/** Coverage (0..1) of a drawing on a w x h grid of cells: a halftone of anything. */
export function halftone(w, h, paint, ss = 8) {
	const c = new OffscreenCanvas(w * ss, h * ss), x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.strokeStyle = '#fff'; paint(x, w * ss, h * ss);
	const d = x.getImageData(0, 0, w * ss, h * ss).data, o = new Float32Array(w * h);
	for (let j = 0; j < h * ss; j++) for (let i = 0; i < w * ss; i++) o[((j / ss) | 0) * w + ((i / ss) | 0)] += d[(j * w * ss + i) * 4 + 3] / 255 / ss / ss;
	return o;
}
