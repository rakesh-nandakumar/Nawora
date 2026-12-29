// The reel, scene by scene. draw(g, t) paints the frame at t seconds.
import { W, H, C, clamp, lerp, seg, inOut, out, outX, inn, back, smooth, hash, hash2, noise, boil, canvas, once, paper, START, radiusAt, angleAt, circlePts, tracePts, chalk, scribble, wipe, mono, spaced, caption } from './kit.js';

export let T; // the timeline: when every word is spoken (timeline.json)
const art = {}; // the woodcuts, each a list of frames
const word = (line, i) => T.lines[line].words[i];
/** Caption text for a spoken line; words between * are set in the serif. rows: how many words on each row. */
function cap(line, text, rows) {
	let em = false; const ws = text.split(' ').map((raw, i) => { let w = raw; if (w.startsWith('*')) { em = true; w = w.slice(1); } const s = em; if (w.endsWith('*')) { em = false; w = w.slice(0, -1); } return [w, word(line, i), s]; });
	const r = []; let k = 0; for (const n of rows) { r.push(ws.slice(k, k + n)); k += n; } return r;
}

export async function load(base = '.') {
	T = await (await fetch(`${base}/timeline.json`)).json();
	const list = await (await fetch(`${base}/art/index.json`)).json();
	await Promise.all(Object.entries(list).map(async ([name, files]) => { art[name] = await Promise.all(files.map(async (f) => createImageBitmap(await (await fetch(`${base}/art/${f}`)).blob()))); }));
	art.logo = new Image(); art.logo.src = '/brand/nawora-stacked-on-light.svg'; await art.logo.decode();
	await Promise.all(['700 40px Archivo', '500 40px "Source Serif 4 It"', '500 40px "Plex Mono"'].map((f) => document.fonts.load(f, 'Aag0')));
}

/** Where things are on the woodcuts, 0..1 of the picture: the feet, the phone's screen, the lamps. */
const AT = {
	balance: 0.51, sit: 0.55, edge: 0.565, raise: 0.5, phone: 0.51, screen: [[0.2988, 0.1079], [0.7207, 0.1057], [0.7285, 0.7641], [0.3076, 0.7679]],
	nightFocus: [0.52, 0.64], nightLights: [[0.48, 0.67, 0.42], [0.88, 0.7, 0.5]], laptop: [0.9, 0.755], badges: [[230, 700], [540, 610], [850, 700]],
};
/** Places a woodcut: (ax, ay) is the point of the picture, 0..1, that sits at x, y. h: height on screen. */
function cut(g, name, t, x, y, h, { ax = 0.5, ay = 1, rot = 0, flip = 1, sx = 1, alpha = 1, fps = 8, frame = null } = {}) {
	const f = art[name]; if (!f) return; const im = f[(frame ?? Math.floor(t * fps)) % f.length], k = h / im.height;
	g.save(); g.globalAlpha *= alpha; g.translate(x, y); g.rotate(rot); g.scale(k * flip * sx, k); g.drawImage(im, -ax * im.width, -ay * im.height); g.restore();
}
const bg = (g, kind = 'light') => g.drawImage(paper(kind), 0, 0);
/** Hand-held life: a small drift in steps, like artwork moved under a rostrum camera. */
function drift(g, t, a = 1) { const s = Math.floor(t * 8); g.translate((hash2(s, 1) - 0.5) * 2.2 * a, (hash2(s, 2) - 0.5) * 2.2 * a); }
function zoomAt(g, x, y, k, r = 0) { g.translate(x, y); g.rotate(r); g.scale(k, k); g.translate(-x, -y); }

/** Chalk dust thrown off at a moving point. at(τ) gives the point at time τ. */
function dust(g, t, at, t0, t1, { rate = 70, col = C.red, grav = 500, spread = 130, size = 5 } = {}) {
	const life = 0.75; g.save(); g.fillStyle = col;
	for (let i = Math.floor(Math.max(t0, t - life) * rate); i < Math.min(t, t1) * rate; i++) {
		const b = i / rate, age = t - b; if (age < 0 || age > life || b < t0) continue;
		const p = at(b); if (!p) continue;
		const a = hash2(i, 71) * 6.28, v = hash2(i, 72) * spread, r = size * (0.25 + hash2(i, 73) ** 2) * (1 - age / life);
		g.globalAlpha = 0.9 * (1 - age / life); g.beginPath(); g.arc(p[0] + Math.cos(a) * v * age, p[1] + Math.sin(a) * v * age + grav * age * age * 0.5, r, 0, 7); g.fill();
	}
	g.restore();
}

/** The hand with the chalk; its tip is at (x, y). */
const TIP = { x: 236 / 1884, y: 1352 / 1644 }; // where the chalk touches, on the picture (art/hand is 1884 × 1644)
function hand(g, t, x, y, { rot = 0, h = 1640, lift = 0 } = {}) {
	const tip = T.tip ?? TIP;
	cut(g, 'hand', t, x + lift * 0.7, y - lift, h, { ax: TIP.x, ay: TIP.y, rot: rot + 0.018 * Math.sin(t * 9) });
}

/** The red circle, kept as three hand-drawn versions so it boils without being redrawn each frame. */
function redCircle(g, t, cx, cy, R, { fill = 0, close = 0, glow = false } = {}) {
	const base = 340, pad = 90, sz = (base + pad) * 2, s = boil(t);
	const key = `red-${s}-${glow ? 1 : 0}-${close ? 1 : 0}`;
	const im = once(key, sz, sz, (q) => chalk(q, circlePts(sz / 2, sz / 2, base, { close }), { w: 46, seed: s, ...(glow ? { edge: '#E9D9B4' } : {}) }));
	const k = R / base; g.drawImage(im, cx - sz / 2 * k, cy - sz / 2 * k, sz * k, sz * k);
	if (fill) { g.save(); scribble(g, circlePts(cx, cy, R, { close: 1 }), cx, cy, R, fill, s, { gap: C.crimson }); g.restore(); }
}

/** Where the hand draws its circle. */
const DISC = { x: 520, y: 780, R: 352 };

/* ================================================================== 1. a person draws a circle */
const penU = (t, a, b) => { const k = seg(t, a, b); return clamp(k + 0.028 * Math.sin(k * 20) * (1 - k) * Math.min(1, k * 6)); };
function sPerson(g, t) {
	bg(g); g.save(); drift(g, t);
	const push = lerp(1.07, 1, out(seg(t, 0, 2.8))); zoomAt(g, 540, 800, push);
	const { x: cx, y: cy, R } = DISC, a = -0.9, b = T.lines.ask.end + 0.18, pts = circlePts(cx, cy, R), at = (x) => pts[Math.round(penU(x, a, b) * (pts.length - 1))];
	chalk(g, pts, { w: 46, to: penU(t, a, b), seed: boil(t) });
	dust(g, t, at, 0, b);
	const p = at(t), off = inn(seg(t, b + 0.02, b + 0.5)), u = penU(t, a, b);
	hand(g, t, p[0] + off * 900, p[1] - off * 120, { rot: 0.10 * Math.sin(angleAt(u)) - 0.05 - off * 0.2, lift: 26 * smooth(seg(t, b, b + 0.12)) });
	g.restore();
	caption(g, t, cap('ask', 'Ask a *person* to draw a circle.', [3, 4]), 1392, { end: T.lines.now.t - 0.02 });
}

/* ================================================================== 2–4. a machine draws it, a million times */
const RINGS = (() => { const l = []; for (let j = -34; j <= 34; j++) for (let i = -20; i <= 20; i++) if (i || j) l.push([i, j, j === 0 && Math.abs(i) === 1 ? 0.1 : Math.max(Math.abs(i), Math.abs(j) * 0.74) + (j < 0 && Math.abs(i) < 2 && j > -3 ? 1.2 : 0) + hash2(i, j) * 0.3]); return l.sort((a, b) => a[2] - b[2]); })();
const rank = new Map(RINGS.map(([i, j], k) => [`${i},${j}`, k]));
[[0, 1], [1, 1], [-1, 1]].forEach(([i, j], k) => rank.set(`${i},${j}`, k - 10));
function cellAt(t) { // pixels from one circle to the next
	const a = T.lines.every.words[0], m = T.lines.another.t, e = T.lines.million.end + 0.35;
	let s = 470; s = lerp(s, 330, inOut(seg(t, a - 0.12, a + 0.5)));
	return s * Math.exp(Math.log(37 / 330) * lerp(seg(t, m, e), smooth(seg(t, m, e)), 0.45));
}
function sMachine(g, t) {
	const L = T.lines, t0 = L.now.t, tc = L.now.words[2] - 0.1, td = L.flaw.t - 0.12, wall = L.websites.t - 0.16;
	bg(g); g.save(); drift(g, t, 0.6);
	const s = cellAt(t), k0 = inOut(seg(t, t0 - 0.12, t0 + 0.5)), zoomed = seg(s, 330, 37);
	const cx = lerp(DISC.x, 540, k0), cy = lerp(lerp(DISC.y, 560, k0), 840, inOut(seg(t, L.another.t, L.million.end))), R = lerp(DISC.R, 0.44 * s, k0);
	const clearA = smooth(seg(s, 150, 80)), holes = [[250, 830, 210, 420], [150, 930, 1300, 1470]]; // room for the counter and the caption
	g.strokeStyle = C.ink; g.lineCap = 'round';
	for (const [i, j] of RINGS) {
		const x = cx + i * s, y = cy + j * s; if (x < -s || x > W + s || y < -s || y > H + s) continue;
		const r = rank.get(`${i},${j}`); let k;
		if (r === -10) k = inOut(seg(t, tc, td)); else if (r === -9) k = out(seg(t, L.every.words[0] - 0.05, L.every.words[0] + 0.4)); else if (r === -8) k = out(seg(t, L.every.words[1] - 0.05, L.every.words[1] + 0.4));
		else { const at = L.another.t + 0.05 + Math.log(r + 1.0001) / Math.log(2600) * (L.million.end - 0.1 - L.another.t - 0.05); k = out(seg(t, at, at + 0.28)); }
		if (k <= 0) continue;
		const inHole = ([a, b, c, d]) => x > a - s * 0.4 && x < b + s * 0.4 && y > c - s * 0.4 && y < d + s * 0.4;
		if (inHole(holes[0]) || (clearA > 0 && inHole(holes[1]))) { if (clearA >= 1 || inHole(holes[0])) continue; g.globalAlpha = 1 - clearA; } else g.globalAlpha = lerp(0.92, 0.62, zoomed);
		g.lineWidth = r === -10 ? lerp(5, 1.7, seg(s, 470, 60)) : lerp(1.7, 3.6, seg(s, 40, 330));
		const a0 = -Math.PI / 2 + (r < 0 ? 0 : hash(r) * 6.28); g.beginPath(); g.arc(x, y, s * 0.44, a0, a0 + k * 6.2832); g.stroke();
	}
	g.globalAlpha = 1;
	// the drafting instrument around the first one
	const ins = seg(t, tc - 0.3, tc + 0.05) * (1 - seg(t, L.every.t - 0.1, L.every.t + 0.15));
	if (ins > 0) {
		const y = cy + s, r = s * 0.44, k = inOut(seg(t, tc, td)), a = -Math.PI / 2 + k * 6.2832;
		g.save(); g.globalAlpha = ins; g.strokeStyle = 'rgba(11,11,11,.32)'; g.lineWidth = 1.5; const l = (r + 78) * out(ins);
		g.beginPath(); g.moveTo(cx - l, y); g.lineTo(cx + l, y); g.moveTo(cx, y - l); g.lineTo(cx, y + l); g.stroke();
		for (let i = 0; i < 72; i++) { const q = i / 72 * 6.2832, big = i % 6 === 0; if (i / 72 > ins) break; g.lineWidth = big ? 2.4 : 1.2; g.strokeStyle = i / 72 <= k ? C.ink : 'rgba(11,11,11,.3)'; g.beginPath(); g.moveTo(cx + Math.sin(q) * (r + 24), y - Math.cos(q) * (r + 24)); g.lineTo(cx + Math.sin(q) * (r + (big ? 46 : 36)), y - Math.cos(q) * (r + (big ? 46 : 36))); g.stroke(); }
		g.strokeStyle = C.ink; g.lineWidth = 2.5; g.beginPath(); g.moveTo(cx, y); g.lineTo(cx + Math.cos(a) * r, y + Math.sin(a) * r); g.stroke();
		g.fillStyle = C.ink; for (const [x1, y1, q] of [[cx, y, 7], [cx + Math.cos(a) * r, y + Math.sin(a) * r, 12]]) { g.beginPath(); g.arc(x1, y1, q, 0, 7); g.fill(); }
		g.fillStyle = C.paper; g.fillRect(cx - 105, y + 34, 210, 92); g.fillStyle = 'rgba(11,11,11,.66)'; g.font = mono(20); spaced(g, 'DEVIATION', cx, y + 62, 5);
		g.fillStyle = C.ink; g.font = '700 46px Archivo'; g.textAlign = 'center'; g.fillText(((1 - k) ** 2 * 0.9 * (0.6 + 0.4 * hash(Math.floor(t * 20)))).toFixed(3), cx, y + 112);
		g.restore();
	}
	// the human circle stays in the middle of it all
	if (s < 120) { const q = 0.62 * s + 8; g.fillStyle = C.paper; g.beginPath(); g.arc(cx, cy, Math.min(q, s * 0.5), 0, 7); g.fill(); }
	redCircle(g, t, cx, cy, Math.max(R, 21));
	// the counter
	const ca = seg(t, L.another.t - 0.05, L.another.t + 0.25);
	if (ca > 0) {
		const c = Math.min(1e6, Math.round(Math.exp(lerp(Math.log(3), Math.log(1e6), seg(t, L.another.t, L.million.end + 0.22)))));
		g.globalAlpha = ca; g.fillStyle = 'rgba(11,11,11,.66)'; g.font = mono(24); spaced(g, 'CIRCLES DRAWN', 540, 276, 7);
		const pop = 1 + 0.16 * (1 - outX(seg(t, L.million.end + 0.22, L.million.end + 0.7))) * (c >= 1e6 ? 1 : 0); g.save(); g.translate(540, 366); g.scale(pop, pop); g.fillStyle = C.ink; g.font = '700 92px Archivo'; g.letterSpacing = '-3px'; g.textAlign = 'center'; g.fillText(c.toLocaleString('en-US'), 0, 0); g.restore(); g.globalAlpha = 1;
	}
	g.restore();
	caption(g, t, cap('now', 'Now ask a *machine.*', [4]), 1470, { end: L.flaw.t - 0.05 });
	caption(g, t, [[...cap('flaw', 'Flawless.', [1])[0], ...cap('every', 'Every time.', [2])[0]]], 1470, { end: L.another.t - 0.04 });
	caption(g, t, [...cap('another', 'So it draws another.', [4]), ...cap('million', 'And a *million* more.', [4])], 1370, { end: wall - 0.02, halo: C.paper });
}

/* ================================================================== 5–6. the wall of websites */
const CW = 216, CH = 252;
function card() { // one website. They are all this one.
	return once('card', 400, 468, (g) => {
		g.scale(2, 2); g.fillStyle = '#FBF9F6'; g.strokeStyle = 'rgba(11,11,11,.62)'; g.lineWidth = 2; g.beginPath(); g.roundRect(2, 2, 196, 230, 9); g.fill(); g.stroke();
		g.fillStyle = 'rgba(11,11,11,.5)'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(14 + i * 9, 13, 2.4, 0, 7); g.fill(); }
		g.fillRect(140, 11.5, 14, 3); g.fillRect(158, 11.5, 14, 3); g.fillRect(176, 11.5, 14, 3); g.globalAlpha = 0.35; g.fillRect(2, 23, 196, 1.2); g.globalAlpha = 1;
		g.fillStyle = '#DAD3C8'; g.fillRect(12, 34, 176, 88); g.fillStyle = '#B7AEA1'; g.beginPath(); g.moveTo(12, 122); g.lineTo(64, 66); g.lineTo(100, 104); g.lineTo(128, 78); g.lineTo(188, 122); g.fill(); g.beginPath(); g.arc(152, 56, 9, 0, 7); g.fill();
		g.fillStyle = C.ink; g.font = '700 16.5px Archivo'; g.textAlign = 'center'; g.fillText('Welcome to', 100, 147); g.fillText('our website', 100, 166);
		g.fillStyle = 'rgba(11,11,11,.28)'; g.fillRect(40, 177, 120, 3.4); g.fillRect(54, 185, 92, 3.4);
		g.fillStyle = '#4A4643'; g.beginPath(); g.roundRect(62, 198, 76, 21, 10.5); g.fill(); g.fillStyle = '#FBF9F6'; g.font = '700 10.5px Archivo'; g.fillText('Read more', 100, 212.3);
	});
}
function sWall(g, t) {
	const L = T.lines, t0 = L.websites.t - 0.16, tw = L.websites.words[4] - 0.25, tf = L.forgot.words[2] - 0.1;
	bg(g); g.save(); drift(g, t, 0.6);
	const z = outX(seg(t, t0, t0 + 0.75)), sx = lerp(37, CW, z), sy = lerp(37, CH, z), cx = 540, cy = lerp(840, 866, z), top = 448, pan = 14 * (t - t0);
	const flash = (1 - outX(seg(t, L.flaw2.t, L.flaw2.t + 0.8))) * (t >= L.flaw2.t ? 1 : 0);
	for (let j = -12; j <= 12; j++) for (let i = -15; i <= 15; i++) {
		const x = cx + i * sx, y = cy + j * sy + (z > 0.5 ? -0 : 0); if (x < -sx || x > W + sx || y < -sy || y > H + sy) continue;
		const cut0 = smooth(seg(y - sy / 2, top - 60, top - 10)); if (z > 0.6 && cut0 <= 0) continue;
		const m = back(seg(t, tw + (i + 3) * 0.07 + (j + 3) * 0.05, tw + 0.42 + (i + 3) * 0.07 + (j + 3) * 0.05), 1.1);
		const gone = smooth(seg(t, tf + hash2(i + 40, j + 60) * 0.7, tf + 0.35 + hash2(i + 40, j + 60) * 0.7));
		g.save(); g.globalAlpha = (z > 0.6 ? cut0 : 1) * lerp(1, 0.1, gone); g.translate(x, y); if (gone) { g.translate(0, gone * 10); }
		if (m > 0.02) { // each circle becomes a page
			const w = lerp(sx * 0.84, 200, clamp(m, 0, 1.06)), h = lerp(sx * 0.84, 234, clamp(m, 0, 1.06)), r = lerp(sx * 0.42, 9, clamp(m));
			g.save(); g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, Math.max(0, r)); g.clip(); g.globalAlpha *= clamp(m * 1.6 - 0.3); g.drawImage(card(), -w / 2, -h / 2, w, h); g.restore();
			g.strokeStyle = C.ink; g.globalAlpha *= lerp(0.6, 0.75, m); g.lineWidth = 2 + flash * 5; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, Math.max(0, r)); g.stroke();
		} else { g.strokeStyle = C.ink; g.globalAlpha *= 0.62; g.lineWidth = lerp(1.7, 3, z); g.beginPath(); g.arc(0, 0, sx * lerp(0.44, 0.42, z), 0, 7); g.stroke(); }
		g.restore();
	}
	// the one red circle turns into one of them
	const lose = seg(t, t0 + 0.75, tw + 0.12); if (lose < 1) { g.globalAlpha = 1 - smooth(lose); redCircle(g, t, cx, cy, Math.max(21, sx * 0.42)); g.globalAlpha = 1; }
	// she walks along it, stops, and turns to go
	const wa = t0 + 0.25, wb = L.flaw2.t - 0.35, u = seg(t, wa, wb), v = seg(t, L.forgot.t, L.forgot.t + 1.9), walking = (u > 0 && u < 1) || v > 0;
	const x = lerp(-300, 560, 1 - (1 - u) ** 1.6) + inn(v) * 0 + v ** 1.7 * 900, step = Math.floor(t * 9) % 6, bob = walking ? 9 * (1 - Math.cos(step / 6 * 2 * Math.PI)) : 0;
	const gy = 1600; if (art.ground) cut(g, 'ground', t, 540, 1950 + (1 - outX(seg(t, t0 + 0.1, t0 + 0.9))) * 480, 470, { fps: 0 });
	if (u > 0 && v < 1) cut(g, walking ? 'walk' : 'back', t, x, gy - bob, 930, { rot: walking ? 0.012 * Math.sin(step / 6 * 2 * Math.PI) : 0, frame: walking ? step : null });
	g.restore();
	caption(g, t, cap('websites', "And that's how most business *websites* look today.", [4, 2, 2]), 262, { end: L.flaw2.t - 0.06, size: 80, lead: 1.16, halo: C.paper });
	caption(g, t, [cap('flaw2', 'Flawless.', [1])[0], cap('forgot', 'And instantly *forgotten.*', [3])[0]], 290, { end: L.but.t - 0.28, halo: C.paper });
	const w = seg(t, L.but.t - 0.86, L.but.t - 0.12); if (w > 0) wipe(g, w, C.ink, { seed: 4, n: 5 });
}

/* ================================================================== 7. but this one? */
function sDark(g, t) {
	const L = T.lines, t0 = L.but.t - 0.12, z0 = L.wob.t - 0.42;
	bg(g, 'dark'); g.save(); drift(g, t);
	const z = inn(seg(t, z0, L.wob.t - 0.02)), cx = 540, cy = 800, R = 325, a = t0 + 0.02, b = L.but.end + 0.12;
	zoomAt(g, 540, 800 - z * 150, 1 + z * 2.6 + 0.05 * seg(t, t0, z0), z * 0.35);
	const pts = circlePts(cx, cy, R), u = out(seg(t, a, b)), at = (x) => pts[Math.round(out(seg(x, a, b)) * (pts.length - 1))];
	const gl = g.createRadialGradient(cx, cy, 80, cx, cy, 700); gl.addColorStop(0, 'rgba(225,37,27,.0)'); gl.addColorStop(0.45, `rgba(225,37,27,${0.2 * u})`); gl.addColorStop(1, 'rgba(225,37,27,0)'); g.fillStyle = gl; g.fillRect(-400, -400, W + 800, H + 800);
	if (u >= 1) redCircle(g, t, cx, cy, R, { glow: true }); else chalk(g, pts, { w: 44, to: u, seed: boil(t), edge: '#E9D9B4' });
	dust(g, t, at, a, b, { rate: 190, col: '#F3D9A0', spread: 420, grav: 260, size: 7 });
	if (u > 0 && u < 1) { const p = at(t); g.save(); g.translate(p[0], p[1]); g.strokeStyle = '#FFF3D6'; g.lineCap = 'round'; for (let i = 0; i < 9; i++) { const q = hash2(i, Math.floor(t * 16)) * 6.28, l = 26 + hash2(i + 9, Math.floor(t * 16)) * 60; g.lineWidth = 2 + hash(i) * 3; g.beginPath(); g.moveTo(Math.cos(q) * 16, Math.sin(q) * 16); g.lineTo(Math.cos(q) * l, Math.sin(q) * l); g.stroke(); } g.restore(); }
	g.restore();
	caption(g, t, cap('but', 'But this *one?*', [3]), 1370, { end: L.wob.t - 0.25, col: C.paper, em: '#F2C9A0', size: 96 });
}

/* ================================================================== 8. it wobbles, it leans, it never closes */
/** The windy sky, turning slowly about the eye of its swirl. */
function sky(g, t, alpha = 1, k = 1.16, turn = 0) { const f = art.sky; if (!f) return; const im = f[Math.floor(t * 8) % f.length], h = H * k, w = h * im.width / im.height; g.save(); g.globalAlpha *= alpha; g.translate(W * 0.62, H * 0.27); g.rotate(turn); g.drawImage(im, -0.62 * w, -0.27 * h, w, h); g.restore(); }
/** A crow, s wide, flapping in steps. It faces the way it flies: dir 1 is right, -1 left. */
function crow(g, t, i, x, y, s, dir = 1, rot = 0) { const f = art.crows; if (!f) return; const im = f[i % f.length], q = Math.floor(t * 12 + i * 5) % 4, flap = [1, 0.72, 0.42, 0.72][q]; g.save(); g.translate(x, y - [0, 3, 8, 3][q]); g.rotate(rot * dir); g.scale(s / 300 * dir, s / 300 * flap); g.drawImage(im, -im.width / 2, -im.height / 2); g.restore(); }
function sWheel(g, t) {
	const L = T.lines, a = L.wob.t - 0.06, m1 = L.lean.t - 0.22, m2 = L.close.t - 0.2;
	bg(g); g.save(); drift(g, t);
	const roll = (m) => inOut(seg(t, m - 0.26, m + 0.26)), r1 = roll(m1), r2 = roll(m2), D = Math.PI / 180;
	// the circle turns under her like a wheel: first its wobble comes to the top, then its lean, then its gap
	const rot = lerp(lerp(-157, -272, r1), -371, r2) * D - (t - a) * 0.012;
	const R = lerp(lerp(1180, 1010, r1), 560, r2), cx = lerp(540, 455, r2), topY = lerp(lerp(960, 930, r1), 900, r2), cy = topY + R, w = lerp(112, 74, r2);
	sky(g, t, 0.4, 1.22, -0.05 + (t - a) * 0.014);
	const pts = circlePts(cx, cy, R, { rot, n: 420 });
	g.save(); tracePts(g, circlePts(cx, cy, R, { rot, close: 1, n: 420 })); g.closePath(); g.clip(); g.drawImage(paper(), 0, 0); g.restore();
	chalk(g, pts, { w, seed: boil(t) });
	const topOf = (x) => { let best = null; for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; if ((x0 - x) * (x1 - x) <= 0 && x0 !== x1) { const y = lerp(y0, y1, (x - x0) / (x1 - x0)); if (y < cy && (!best || y < best[0])) best = [y, Math.atan2(y1 - y0, x1 - x0)]; } } return best; };
	const px = r2 > 0.5 ? Math.min(lerp(540, 470, r2), pts[0][0] - 34) : 540, hit = topOf(px) ?? [topY, 0], prev = topOf(px - 40) ?? hit, next = topOf(px + 40) ?? hit, slope = Math.atan2(next[0] - prev[0], 80);
	const hop = (Math.sin(Math.PI * r1) + Math.sin(Math.PI * r2)) * 120, fy = hit[0] - w * 0.36 - hop, sw = Math.sin(t * 5.2) * 0.055 + Math.sin(t * 8.1) * 0.02;
	if (r1 < 0.5) cut(g, 'balance', t, px, fy + 6, 780, { ax: AT.balance, rot: sw + slope * 0.3 });
	else if (r2 < 0.5) cut(g, 'sit', t, px, fy + 34, 560, { ax: AT.sit, rot: slope * 0.85 });
	else cut(g, 'edge', t, px, fy + 6, 700, { ax: AT.edge, rot: sw * 0.45 });
	// crows leave through the gap
	const tb = L.close.words[2] - 0.12; for (let i = 0; i < 10; i++) { const q = t - tb - i * 0.09; if (q <= 0) continue; const v = 0.75 + hash2(i, 3) * 0.5; crow(g, t, i, 690 + q * 330 * (hash2(i, 5) * 1.5 - 0.35), cy - 330 + hash2(i, 7) * 90 - q * 560 * v - q * q * 260, (90 + hash2(i, 6) * 70) * Math.min(1, 0.4 + q * 2), hash2(i, 5) > 0.23 ? 1 : -1, -0.5); }
	g.restore();
	caption(g, t, cap('wob', 'It *wobbles.*', [2]), 1330, { end: m1 - 0.12, size: 100 });
	caption(g, t, cap('lean', 'It *leans* to one side.', [2, 3]), 1270, { end: m2 - 0.12, size: 96 });
	caption(g, t, cap('close', 'It never quite *closes.*', [3, 1]), 1370, { end: L.noone.t - 0.12, size: 88, x: 455 });
	const fl = 1 - seg(t, a - 0.02, a + 0.3); if (fl > 0) { g.globalAlpha = fl; g.fillStyle = C.paper; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
}

/* ================================================================== 9–10. nobody else could have drawn it */
function sHold(g, t) {
	const L = T.lines, a = L.noone.t - 0.1, f0 = L.noone.words[4] - 0.1, f1 = L.noone.end + 0.15, b = L.thats.t;
	bg(g); g.save(); drift(g, t);
	zoomAt(g, 540, 760, lerp(1.12, 1, out(seg(t, a, a + 0.8))) + 0.06 * smooth(seg(t, b - 0.1, L.so.t)));
	const s = inOut(seg(t, b - 0.55, b + 0.35));
	if (s > 0) { g.save(); g.beginPath(); const d = lerp(-300, 3400, s); g.moveTo(-200, -200); for (let i = 0; i <= 40; i++) { const q = i / 40, x = lerp(d, -200, q), y = lerp(-200, d, q), r = noise(i * 0.9, 77) * 120 * Math.min(1, s * 4); g.lineTo(x + r, y + r); } g.closePath(); g.clip(); sky(g, t, 0.86, 1.24 + 0.03 * (t - b), 0.06 - (t - b) * 0.03); g.restore(); }
	const cx = 540, cy = 790, R = 335, k = smooth(seg(t, f0, f1)), beat = 1 + 0.035 * Math.exp(-Math.max(0, t - L.thats.words[2]) * 7) * (t >= L.thats.words[2] ? 1 : 0);
	// crows: startled out to both sides at first, then back to wheel around her once the words have gone
	for (let i = 0; i < 12; i++) { const q = t - a - 0.1 - hash2(i, 8) * 0.7, d = i % 2 ? 1 : -1; if (q > 0) crow(g, t, i, cx + d * (250 + q * (330 + hash2(i, 9) * 260)), cy + 220 - hash2(i, 10) * 330 - q * 90 + Math.sin(q * 6 + i) * 10, 100 + hash2(i, 11) * 80, d, -0.25); }
	for (let i = 0; i < 9; i++) { const e = out(seg(t, b - 0.15 + i * 0.05, b + 0.75 + i * 0.05)); if (e <= 0) continue; const q = i * 0.7 + (t - b) * 0.75 + (1 - e) * -0.8, r = lerp(1250, 455 + hash2(i, 12) * 60, e); crow(g, t, i, cx + Math.cos(q) * r, cy - 40 + Math.sin(q) * r * 0.92, 95 + hash2(i, 13) * 75, Math.sin(q) > 0 ? -1 : 1, Math.cos(q) * 0.35); }
	if (art.ground) cut(g, 'ground', t, 540, 2010, 440, { fps: 0 });
	g.save(); zoomAt(g, cx, cy, beat);
	redCircle(g, t, cx, cy, R, { fill: k }); g.restore();
	cut(g, 'raise', t, 540 + (0), 1888 + (1 - back(seg(t, a, a + 0.4), 1.2)) * 60, 1030, { ax: AT.raise });
	g.restore();
	caption(g, t, cap('noone', 'And *no one else* alive could have drawn it.', [4, 5]), 262, { end: b - 0.1, size: 76, halo: C.paper });
	caption(g, t, cap('thats', "That's *your business.*", [1, 2]), 735, { end: L.so.t - 0.12, size: 92, col: C.paper, em: C.paper });
	const o = seg(t, L.so.t - 0.3, L.so.t + 0.02); if (o > 0) wipe(g, o, C.paper, { seed: 12, n: 5, ang: 2.42 });
}

/* ================================================================== 11. let the machines draw the million */
function sPhone(g, t) {
	const L = T.lines, a = L.so.t - 0.1, b = L.inv.t - 0.2;
	bg(g); g.save(); drift(g, t, 0.8);
	const rise = (1 - back(seg(t, a - 0.1, a + 0.6), 1.1)) * 900, tilt = Math.sin(t * 1.5) * 0.008, push = 1 + 0.05 * (t - a);
	zoomAt(g, 540, 1000, push, tilt); g.translate(0, rise);
	const h = 1500, im = art.phone[Math.floor(t * 8) % art.phone.length], k = h / im.height, x0 = 540 - im.width * k * (AT.phone), y0 = 530;
	g.drawImage(im, x0, y0, im.width * k, h);
	const q = AT.screen.map(([x, y]) => [x0 + x * im.width * k, y0 + y * h]); // the screen's corners
	const P = (u, v) => { const l = [lerp(q[0][0], q[3][0], v), lerp(q[0][1], q[3][1], v)], r = [lerp(q[1][0], q[2][0], v), lerp(q[1][1], q[2][1], v)]; return [lerp(l[0], r[0], u), lerp(l[1], r[1], u)]; };
	const sw = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), sh = Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]), n = 4, rows = Math.max(5, Math.floor(sh / sw * n) - 1), r = sw / n * 0.36, s0 = L.so.words[2] - 0.1, s1 = b - 0.12;
	g.lineCap = 'round'; g.lineJoin = 'round';
	for (let i = 0; i < n * rows; i++) {
		const at = lerp(s0, s1, (i / (n * rows)) ** 0.8), k1 = out(seg(t, at, at + 0.22)), k2 = out(seg(t, at + 0.16, at + 0.34)); if (k1 <= 0) continue;
		const [x, y] = P(((i % n) + 0.5) / n * 0.94 + 0.03, (Math.floor(i / n) + 0.5) / rows * 0.86 + 0.09);
		g.strokeStyle = C.ink; g.lineWidth = 4; g.beginPath(); g.arc(x, y, r, -1.57, -1.57 + 6.2832 * k1); g.stroke();
		if (k2 > 0) { g.strokeStyle = C.red; g.lineWidth = 6.5; const c = [[-0.42, 0.02], [-0.1, 0.34], [0.46, -0.34]].map(([u, v]) => [x + u * r, y + v * r]), m = clamp(k2 * 2), m2 = clamp(k2 * 2 - 1); g.beginPath(); g.moveTo(...c[0]); g.lineTo(lerp(c[0][0], c[1][0], m), lerp(c[0][1], c[1][1], m)); if (m2 > 0) g.lineTo(lerp(c[1][0], c[2][0], m2), lerp(c[1][1], c[2][1], m2)); g.stroke(); }
	}
	g.restore();
	caption(g, t, cap('so', 'So let the *machines* draw the million.', [4, 3]), 300, { end: b, halo: C.paper });
}

/* ================================================================== 12. the night shift */
function badge(g, t, at, x, y, r, icon, label, note) {
	const k = out(seg(t, at, at + 0.45)), done = back(seg(t, at + 0.42, at + 0.66), 2); if (k <= 0) return;
	g.save(); g.translate(x, y); g.fillStyle = `rgba(8,14,34,${0.97 * k})`; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
	g.strokeStyle = C.paper; g.lineWidth = 5; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.arc(0, 0, r, -1.57, -1.57 + 6.2832 * k); g.stroke();
	g.globalAlpha = clamp(k * 2 - 0.8); g.strokeStyle = '#EBC765'; g.fillStyle = '#EBC765'; g.lineWidth = 4.5; g.save(); g.translate(0, -26); icon(g); g.restore();
	g.fillStyle = C.paper; g.font = mono(23); spaced(g, label, 0, 44, 2); g.fillStyle = 'rgba(245,242,237,.72)'; g.font = mono(18); spaced(g, note, 0, 70, 2);
	g.globalAlpha = 1; if (done > 0) { g.translate(r * 0.72, -r * 0.72); g.scale(done, done); g.fillStyle = C.red; g.beginPath(); g.arc(0, 0, 27, 0, 7); g.fill(); g.strokeStyle = C.paper; g.lineWidth = 6; g.beginPath(); g.moveTo(-11, 1); g.lineTo(-3, 9); g.lineTo(12, -9); g.stroke(); }
	g.restore();
}
const icons = {
	invoice: (g) => { g.beginPath(); g.moveTo(-22, -32); g.lineTo(22, -32); g.lineTo(22, 30); g.lineTo(11, 22); g.lineTo(0, 30); g.lineTo(-11, 22); g.lineTo(-22, 30); g.closePath(); g.moveTo(-11, -16); g.lineTo(11, -16); g.moveTo(-11, -3); g.lineTo(11, -3); g.moveTo(-11, 10); g.lineTo(3, 10); g.stroke(); },
	stock: (g) => { g.beginPath(); g.moveTo(0, -34); g.lineTo(31, -18); g.lineTo(31, 16); g.lineTo(0, 32); g.lineTo(-31, 16); g.lineTo(-31, -18); g.closePath(); g.moveTo(-31, -18); g.lineTo(0, -2); g.lineTo(31, -18); g.moveTo(0, -2); g.lineTo(0, 32); g.stroke(); },
	message: (g) => { g.beginPath(); g.moveTo(-34, -28); g.lineTo(34, -28); g.lineTo(34, 16); g.lineTo(-6, 16); g.lineTo(-20, 31); g.lineTo(-20, 16); g.lineTo(-34, 16); g.closePath(); g.moveTo(-18, -12); g.lineTo(18, -12); g.moveTo(-18, 2); g.lineTo(6, 2); g.stroke(); },
};
function sNight(g, t) {
	const L = T.lines, a = L.inv.t - 0.2, b = L.and.t - 0.1, k = seg(t, a, b), im = art.night[0];
	g.fillStyle = C.navy; g.fillRect(0, 0, W, H); g.save(); drift(g, t);
	const z = lerp(1.02, 1.2, k) + 0.12 * (1 - outX(seg(t, a, a + 0.6))), [fx, fy] = AT.nightFocus; zoomAt(g, fx * W, fy * H, z);
	const hh = H * 1.005, ww = hh * im.width / im.height; g.drawImage(art.night[Math.floor(t * 8) % art.night.length], (W - ww) / 2, (H - hh) / 2, ww, hh);
	// lamplight breathes
	g.globalCompositeOperation = 'soft-light'; const fl = 0.42 + 0.12 * noise(t * 5, 3) + 0.1 * noise(t * 13, 4);
	for (const [x, y, r] of AT.nightLights) { const q = g.createRadialGradient(x * W, y * H, 0, x * W, y * H, r * W); q.addColorStop(0, `rgba(255,214,120,${fl})`); q.addColorStop(1, 'rgba(255,214,120,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); }
	g.globalCompositeOperation = 'source-over'; g.restore();
	const sh = g.createLinearGradient(0, 0, 0, 660); sh.addColorStop(0, 'rgba(5,9,26,.94)'); sh.addColorStop(0.58, 'rgba(5,9,26,.84)'); sh.addColorStop(1, 'rgba(5,9,22,0)'); g.fillStyle = sh; g.fillRect(0, 0, W, 660);
	// each job flies up out of the laptop she left on, and is done
	const lx = fx * W + ((W - ww) / 2 + AT.laptop[0] * ww - fx * W) * z, ly = fy * H + ((H - hh) / 2 + AT.laptop[1] * hh - fy * H) * z;
	[[L.inv.words[1], icons.invoice, 'INV-0482', 'SENT'], [L.stock.words[1], icons.stock, '1,284 IN', 'COUNTED'], [L.mid.words[1], icons.message, '11:47 PM', 'ANSWERED']].forEach(([w, icon, label, note], i) => {
		const [bx, by] = AT.badges[i], t0 = w - 0.42, fly = (q) => { const e = inOut(q), mx = lerp(lx, bx, 0.35), my = by - 60; return [lerp(lerp(lx, mx, e), lerp(mx, bx, e), e), lerp(lerp(ly, my, e), lerp(my, by, e), e)]; };
		const glow = Math.exp(-Math.max(0, t - t0) * 5) * (t > t0 ? 1 : 0); if (glow > 0.01) { const q = g.createRadialGradient(lx, ly, 0, lx, ly, 420); q.addColorStop(0, `rgba(255,226,150,${0.75 * glow})`); q.addColorStop(1, 'rgba(255,226,150,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); }
		g.fillStyle = '#FFE3A0'; for (let j = 0; j < 26; j++) { const q = seg(t, t0, t0 + 0.42) - j * 0.014, fade = 1 - seg(t, t0 + 0.42, t0 + 0.7); if (q <= 0 || fade <= 0) continue; const [x, y] = fly(Math.min(1, q)); g.globalAlpha = (1 - j / 26) * fade; g.beginPath(); g.arc(x, y, 13 * (1 - j / 30), 0, 7); g.fill(); } g.globalAlpha = 1;
		badge(g, t, w - 0.06, bx, by, 122, icon, label, note);
	});
	const o = { col: C.paper, em: '#EBC765', size: 92, lead: 1.22 };
	caption(g, t, cap('inv', 'The *invoices.*', [1, 1]), 262, { ...o, end: L.stock.t - 0.04 });
	caption(g, t, cap('stock', 'The *stock counts.*', [1, 2]), 262, { ...o, end: L.mid.t - 0.04 });
	caption(g, t, cap('mid', 'The *midnight messages.*', [1, 2]), 262, { ...o, end: b });
	const inA = 1 - seg(t, a - 0.02, a + 0.16); if (inA > 0) { g.globalAlpha = inA; g.fillStyle = C.ink; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
}

/* ================================================================== 13. and keep a human hand on the one */
function sClose(g, t) {
	const L = T.lines, a = L.and.t - 0.1, c0 = L.and.words[3] - 0.05, c1 = L.one.words[2] - 0.05, f0 = c1 + 0.1, f1 = L.one.end + 0.1;
	bg(g); g.save(); drift(g, t); zoomAt(g, DISC.x, DISC.y, lerp(1, 1.045, smooth(seg(t, a, f1))));
	const { x: cx, y: cy, R } = DISC, k = smooth(seg(t, c0, c1)), full = circlePts(cx, cy, R, { close: 1 }), n0 = 260, tipI = (x) => Math.round(lerp(n0, full.length - 1, smooth(seg(x, c0, c1)))), at = (x) => full[tipI(x)];
	if (k > 0) chalk(g, circlePts(cx, cy, R, { close: k }), { w: 43, seed: boil(t) }); else redCircle(g, t, cx, cy, R);
	const fk = smooth(seg(t, f0, f1)); if (fk > 0) scribble(g, full, cx, cy, R, fk, boil(t), { gap: C.crimson });
	dust(g, t, at, c0, c1, { rate: 110 });
	const p = at(t), inn1 = 1 - out(seg(t, a + 0.05, c0)), off = inn(seg(t, f1 - 0.1, f1 + 0.35));
	let hx = p[0], hy = p[1]; if (fk > 0 && t < f1 + 0.4) { const n = 17, d = fk * n, i = Math.min(n - 1, Math.floor(d)), q = clamp(d - i), dir = i % 2 ? -1 : 1, o1 = lerp(-1.14, 1.14, i / (n - 1)) * R, half = Math.sqrt(Math.max(0, R * R - o1 * o1)) * 0.95, s1 = lerp(-half, half, smooth(q)) * dir, ca = Math.cos(-0.95), sa = Math.sin(-0.95), m = smooth(seg(t, f0, f0 + 0.15)); hx = lerp(p[0], cx + ca * s1 - sa * o1, m); hy = lerp(p[1], cy + sa * s1 + ca * o1, m); }
	hand(g, t, hx + inn1 * 700 + off * 900, hy - inn1 * 160 - off * 150, { rot: -0.1 + inn1 * 0.2, lift: 40 * inn1 });
	g.restore();
	caption(g, t, [cap('and', 'And keep a *human hand*', [5])[0], ...cap('one', 'on the one people *remember.*', [4, 1])], 1392, { end: T.assemble, size: 82, lead: 1.18 });
}

/* ================================================================== 14. the million make the N, the one makes it Nawora */
const DOTS = [[1, 1, .635, 0, 0, 1, 2], [1, 1, .994, .359, 0, 1, 1], [1, 1, 1, .895, 0, 1, 1], [1, 1, .732, 1, .728, 1, 1], [1, 1, 0, .891, 1, 1, 1], [1, 1, 0, .359, .997, 1, 1], [1, 1, 0, 0, .635, 1, 1]]; // 0: a faint dot · 2: the red one
function sLogo(g, t) {
	const L = T.lines, a = T.assemble, hit = T.impact;
	bg(g); g.save();
	const sh = Math.exp(-Math.max(0, t - hit) * 9) * (t >= hit ? 1 : 0); g.translate(noise(t * 40, 1) * 16 * sh, noise(t * 40, 2) * 16 * sh); drift(g, t, 0.5 * (1 - seg(t, hit, hit + 0.4)));
	zoomAt(g, 540, 800, 1 + 0.03 * sh + 0.022 * seg(t, hit, T.duration));
	// built large; on the hit it draws back into the approved lockup, with the name under it
	const size = 540, x0 = 540 - size / 2, y0 = 470, K1 = 860 / 418.9, pull = inOut(seg(t, hit + 0.02, hit + 0.55)), z0 = lerp(1, K1 * 150 / size, pull);
	const X1 = 540 - (141.05 + 75 - 6.6) * K1, Y1 = 470;
	g.save(); g.translate(540, lerp(y0, Y1 + 0.8 * K1, pull)); g.scale(z0, z0); g.translate(-540, -y0);
	const c = size / 7, full = c * 0.475, D = [x0 + 6.5 * c, y0 + 0.5 * c], ink = C.logoInk;
	// the machines' circles fly in and fill
	DOTS.forEach((row, j) => row.forEach((q, i) => {
		if (q === 2) return; const id = j * 7 + i, x = x0 + (i + 0.5) * c, y = y0 + (j + 0.5) * c;
		const land = lerp(a + 0.42, hit, 0.15 + 0.85 * (hash(id) * 0.5 + (6 - i + j) / 12 * 0.5)), k = seg(t, land - 0.62, land), e = inOut(k); if (k <= 0) return;
		const ang = hash2(id, 4) * 6.28, far = 1250, sx = 540 + Math.cos(ang) * far, sy = 800 + Math.sin(ang) * far, sw = Math.sin(e * Math.PI) * 170 * (hash2(id, 5) > 0.5 ? 1 : -1);
		const px = lerp(sx, x, e) - Math.sin(ang) * sw, py = lerp(sy, y, e) + Math.cos(ang) * sw, f = back(seg(t, land - 0.04, land + 0.3), 2.4), r = q ? full * q : c * 0.1;
		g.strokeStyle = ink; g.lineWidth = 3.4; g.globalAlpha = 1 - clamp(f); if (g.globalAlpha > 0) { g.beginPath(); g.arc(px, py, lerp(full * 1.5, full, e), 0, 7); g.stroke(); }
		if (f > 0) { g.globalAlpha = q ? 1 : 0.14; g.fillStyle = ink; g.beginPath(); g.arc(px, py, Math.max(0, r * f), 0, 7); g.fill(); }
	})); g.globalAlpha = 1;
	// a few of the million that find no place, and streak past
	for (let i = 0; i < 46; i++) { const b = a + 0.1 + hash2(i, 91) * (hit - a - 0.35), k = seg(t, b, b + 0.75); if (k <= 0 || k >= 1) continue; const q = hash2(i, 92) * 6.28, r = lerp(1300, 60, k ** 1.4); g.strokeStyle = ink; g.globalAlpha = 0.34 * Math.sin(k * Math.PI); g.lineWidth = 2; g.beginPath(); g.arc(540 + Math.cos(q + k) * r, 670 + Math.sin(q + k) * r, lerp(46, 6, k), 0, 7); g.stroke(); } g.globalAlpha = 1;
	// the one drawn by hand: shrinks, arcs up, and lands last
	const k = inOut(seg(t, a, a + 0.55)), k2 = seg(t, hit - 0.42, hit), e2 = inn(k2);
	const hx = lerp(lerp(DISC.x, D[0] + 40, k), D[0], e2), hy = lerp(lerp(DISC.y, 270, k) - Math.sin(k * Math.PI) * 40, D[1], e2), hR = lerp(lerp(DISC.R * 1.045, full * 1.55, k), full, e2), s = boil(t), settle = seg(t, hit + 0.1, hit + 0.6);
	if (settle < 1) { const im = once(`disc-${s}`, 800, 800, (q) => { chalk(q, circlePts(400, 400, 340, { close: 1 }), { w: 46, seed: s }); scribble(q, circlePts(400, 400, 340, { close: 1 }), 400, 400, 340, 1, s, { gap: C.crimson }); }), z = hR / 340 * 400; g.globalAlpha = 1 - settle; g.drawImage(im, hx - z, hy - z, z * 2, z * 2); g.globalAlpha = 1; }
	if (settle > 0) { g.globalAlpha = settle; g.fillStyle = C.red; g.beginPath(); g.arc(D[0], D[1], full, 0, 7); g.fill(); g.globalAlpha = 1; }
	if (t >= hit) { const q = outX(seg(t, hit, hit + 0.9)); for (let i = 0; i < 3; i++) { g.strokeStyle = C.red; g.globalAlpha = (1 - q) * 0.7; g.lineWidth = 8 * (1 - q); g.beginPath(); g.arc(D[0], D[1], full + q * (170 + i * 150), 0, 7); g.stroke(); } g.globalAlpha = 1; dust(g, t, () => D, hit, hit + 0.12, { rate: 420, spread: 900, grav: 900, size: 12 }); }
	g.restore();
	// name: the approved logo artwork, unmasked from below its own baseline
	const im = art.logo, vb = [6.6, -259.6, 418.9, 299.34], K = K1, X = X1, Y = Y1, line = (y) => (y - vb[1]) * K + Y;
	for (const [y1, y2, at] of [[-74, 6, hit + 0.3], [12, 40, hit + 0.5]]) { const q = outX(seg(t, at, at + 0.7)); if (q <= 0) continue; g.save(); g.beginPath(); g.rect(0, line(y1), W, (y2 - y1) * K); g.clip(); g.drawImage(im, 0, (y1 - vb[1]) / vb[3] * im.naturalHeight, im.naturalWidth, (y2 - y1) / vb[3] * im.naturalHeight, X, line(y1) + (1 - q) * (y2 - y1) * K, vb[2] * K, (y2 - y1) * K); g.restore(); }
	g.restore();
	const S = L.slogan; caption(g, t, cap('slogan', '*Behind every better business.*', [4]), 1262, { size: 62, em: C.red });
	const u = outX(seg(t, S.end - 0.05, S.end + 0.5)); if (u > 0) { g.globalAlpha = u; g.fillStyle = C.ink; g.font = mono(36); spaced(g, 'nawora.lk', 540, 1346 + (1 - u) * 20, 3); g.globalAlpha = 1; }
}
/** The last call: a brushed pill with an invitation to pass it on. */
function pill(g, t) {
	const at = T.lines.slogan.end + 0.45, k = out(seg(t, at, at + 0.4)); if (k <= 0) return;
	const w = 700, y = 1486, line = []; for (let i = 0; i <= 20; i++) line.push([540 - w / 2 + w * i / 20, y + noise(i * 0.4, 5) * 3]);
	chalk(g, line, { w: 104, to: k, seed: boil(t), col: C.ink, dark: '#000', light: '#2A2727', gap: '#3A3634', crumbs: 0.7 });
	g.globalAlpha = seg(t, at + 0.22, at + 0.45); g.fillStyle = C.paper; g.font = '700 40px Archivo'; g.textAlign = 'center'; g.fillText('Send this to a business owner', 540, y + 14); g.globalAlpha = 1;
}

/* ================================================================== the cut */
let grainTiles;
export function draw(g, t) {
	const L = T.lines; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
	if (t < L.now.t - 0.12) sPerson(g, t);
	else if (t < L.websites.t - 0.16) sMachine(g, t);
	else if (t < L.but.t - 0.12) sWall(g, t);
	else if (t < L.wob.t - 0.06) sDark(g, t);
	else if (t < L.noone.t - 0.1) sWheel(g, t);
	else if (t < L.so.t) sHold(g, t);
	else if (t < L.inv.t - 0.2) sPhone(g, t);
	else if (t < L.and.t - 0.1) sNight(g, t);
	else if (t < T.assemble) sClose(g, t);
	else { sLogo(g, t); pill(g, t); }
	// film grain, a new pattern each 1/12 s
	grainTiles ??= [0, 1, 2, 3].map((s) => { const c = canvas(540, 960), q = c.getContext('2d'), im = q.createImageData(540, 960); for (let i = 0; i < im.data.length; i += 4) { const v = hash2(i, 900 + s); im.data[i] = im.data[i + 1] = im.data[i + 2] = v > 0.5 ? 255 : 0; im.data[i + 3] = Math.abs(v - 0.5) * 26; } q.putImageData(im, 0, 0); return c; });
	g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(grainTiles[Math.floor(t * 12) % 4], 0, 0, W, H);
}
