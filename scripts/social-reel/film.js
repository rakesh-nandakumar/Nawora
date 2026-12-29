// The reel, scene by scene. draw(g, t) paints the frame at t seconds.
import { W, H, C, clamp, lerp, seg, inOut, out, outX, inn, back, smooth, hash, hash2, noise, canvas, once, tooth, box, gouges, steam, stream, wipe, mono, spaced, caption } from './kit.js';

export let T; // the timeline: when every word is spoken (timeline.json)
const art = {}; // the woodcuts, each a list of frames
const B = 60 / 97.93, beat = (t) => (t - 0.58) / B; // the music's beat: the machine moves on it
const word = (line, i) => T.lines[line].words[i];
/** Caption for a spoken line; words between * are the key words. rows: how many words on each row. */
function cap(line, text, rows) {
	let em = false; const ws = text.split(' ').map((raw, i) => { let w = raw; if (w.startsWith('*')) { em = true; w = w.slice(1); } const s = em; if (w.endsWith('*')) { em = false; w = w.slice(0, -1); } return [w, word(line, i), s]; });
	const r = []; let k = 0; for (const n of rows) { r.push(ws.slice(k, k + n)); k += n; } return r;
}
export async function load(base = '.') {
	T = await (await fetch(`${base}/timeline.json`)).json();
	const list = await (await fetch(`${base}/art/index.json`)).json();
	await Promise.all(Object.entries(list).map(async ([name, files]) => { art[name] = await Promise.all(files.map(async (f) => createImageBitmap(await (await fetch(`${base}/art/${f}`)).blob()))); }));
	art.logo = new Image(); art.logo.src = '/brand/nawora-stacked-on-dark.svg'; await art.logo.decode();
	await Promise.all(['800 40px Archivo', '500 40px "Plex Mono"'].map((f) => document.fonts.load(f, 'Aag0')));
}
function zoomAt(g, x, y, k, r = 0) { g.translate(x, y); g.rotate(r); g.scale(k, k); g.translate(-x, -y); }
function shake(g, t, at, a = 16) { const s = t >= at ? Math.exp(-(t - at) * 11) : 0; if (s > 0.01) g.translate(noise(t * 38, 1) * a * s, noise(t * 38, 2) * a * s); }
/** A full-frame woodcut, 1080 wide (or more), its printing plates shifting a little like hand-pulled prints. */
function plate(g, name, t, { x = 0, y = 0, fps = 6 } = {}) { const f = art[name], im = f[Math.floor(t * fps) % f.length]; g.drawImage(im, x, y, W, W * im.height / im.width); }
/** Darkens an edge of the picture so the caption stays easy to read. */
function dusk(g, y0, y1, col = '8,12,30', a = 0.8) { const q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0)); }
/** Lamp light that breathes. */
function lamp(g, t, x, y, r, a = 0.25, col = '255,196,90', seed = 0) { g.save(); g.globalCompositeOperation = 'screen'; const f = a * (1 + 0.18 * noise(t * 5, seed) + 0.1 * noise(t * 13, seed + 1)), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${col},${f})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); }
/** Points where the woodcuts meet the moving parts, in frame pixels. */
const AT = { pour: { x: 515, y0: 615, x1: 539, y1: 1662, w: 17, dy: -50 }, sugar: [490, 862, 501, 1300], roof: [235, 930], look: [541, 1467], eyes: [537, 1190], give: [549, 945], strong: [537, 1205], shop: [572, 951],
	road: [[531, 1946], [572, 1757], [596, 1638], [550, 1508], [490, 1420], [505, 1330], [582, 1231], [611, 1145], [550, 1081], [519, 1051], [572, 1010], [596, 989]], doors: [[120, 1380], [425, 1215], [985, 1480], [565, 1205]] };

/* ================================================================== 1. she pours */
function sPour(g, t) {
	const L = T.lines, u = seg(t, 0, L.machine.t), A = AT.pour;
	g.save(); zoomAt(g, 540, 420, lerp(1.0, 1.04, u)); plate(g, 'pour', t, { y: A.dy }); lamp(g, t, 930, 700, 480, 0.25);
	pourFx(g, t, A); g.restore();
	caption(g, t + 0.12, cap('same', 'She has never made the *same tea twice.*', [4, 4]), 262, { size: 95 });
}
function pourFx(g, t, A) {
	stream(g, t, A.x, A.y0, A.y1, { x1: A.x1, w: A.w ?? 20, wob: 4 });
	for (let i = 0; i < 16; i++) { const b = (t * 2.1 + hash(i)) % 1, n = Math.floor(t * 2.1 + hash(i)), a = -Math.PI / 2 + (hash2(i, n) - 0.5) * 1.7, v = 60 + hash2(i, n + 7) * 90; g.fillStyle = i % 3 ? '#C2281A' : '#F2A65A'; g.globalAlpha = 1 - b; g.beginPath(); g.arc(A.x1 + Math.cos(a) * v * b, A.y1 + Math.sin(a) * v * b + 170 * b * b, 4.5 * (1 - b) + 1, 0, 7); g.fill(); } g.globalAlpha = 1;
	steam(g, t, A.x1 + 10, A.y1 - 30, { h: 430, w: 80, n: 5, alpha: 0.6, thick: 13, seed: 3 });
}

/* ================================================================== 2. the machine */
const NAMES = ['Bakery', 'Salon', 'Garage', 'Hotel', 'Florist', 'Clinic', 'Tailor', 'Gym'];
const NAVY = '#0B1431', PALE = '#DDD8CF';
/** A small web page, printed as the cup's label. Drawn 200 × 230 at scale 1, from its top left. */
function page(g, name, flip = 1) {
	g.fillStyle = C.paper; g.fillRect(0, 0, 200, 230); g.fillStyle = NAVY; g.fillRect(0, 0, 200, 26); g.fillStyle = C.paper; for (let i = 0; i < 3; i++) g.fillRect(12 + i * 15, 9, 8, 8); g.globalAlpha *= 0.6; g.fillRect(110, 11, 20, 4); g.fillRect(136, 11, 20, 4); g.fillRect(162, 11, 26, 4); g.globalAlpha /= 0.6;
	g.fillStyle = '#C9C3B8'; g.fillRect(12, 38, 176, 66); g.fillStyle = '#B5AEA1'; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(12 + i * 32, 104); g.lineTo(28 + i * 32, 104); g.lineTo(44 + i * 32, 38); g.lineTo(28 + i * 32, 38); g.fill(); }
	g.save(); g.translate(0, 142); g.scale(1, flip); g.fillStyle = NAVY; g.font = '800 38px Archivo'; g.textAlign = 'left'; g.letterSpacing = '-1px'; g.fillText(name, 12, 0); g.letterSpacing = '0px'; g.restore();
	g.fillStyle = '#A9A296'; g.fillRect(12, 158, 160, 7); g.fillRect(12, 172, 122, 7); g.fillStyle = NAVY; g.fillRect(12, 192, 82, 24); g.fillStyle = C.paper; g.font = '700 12px Archivo'; g.fillText('Read more', 23, 208);
}
/** A straight tumbler standing at (x, y). tea: how full, 0..1. */
function tumbler(g, x, y, s, { tea = 1, name = 'Bakery', flip = 1, dirty = 0, label = true, glass = 'rgba(255,255,255,.55)', line = NAVY } = {}) {
	g.save(); g.translate(x, y); g.scale(s, s); const a = 138, b = 112, h = 400, shape = (ins, top) => { const k = top / h; g.beginPath(); g.moveTo(-b + ins, -ins * 1.4); g.lineTo(-lerp(b, a, k) + ins, -top); g.lineTo(lerp(b, a, k) - ins, -top); g.lineTo(b - ins, -ins * 1.4); g.closePath(); };
	shape(0, h); g.fillStyle = glass; g.fill();
	if (tea > 0) { const top = 12 + 318 * tea; shape(9, top); g.fillStyle = '#A3180F'; g.fill(); g.save(); g.clip(); g.fillStyle = '#6E0A15'; g.fillRect(48, -h, 100, h); g.fillStyle = '#E1451F'; g.fillRect(-120, -top, 240, 13); g.fillStyle = 'rgba(255,190,120,.55)'; g.fillRect(-112, -h, 15, h); g.restore(); }
	if (dirty > 0) { g.save(); shape(4, h - 4); g.clip(); g.globalAlpha = dirty; g.fillStyle = '#8A5A2B'; for (let i = 0; i < 9; i++) { box(g, -120 + hash2(i, 5) * 190, -h + hash2(i, 6) * 330, 30 + hash2(i, 7) * 70, 16 + hash2(i, 8) * 50, i, 8); g.fill(); } g.restore(); }
	g.strokeStyle = line; g.lineWidth = 9; g.lineJoin = 'round'; shape(0, h); g.stroke(); g.lineWidth = 15; g.beginPath(); g.moveTo(-b, -5); g.lineTo(b, -5); g.stroke();
	g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.moveTo(98, -h + 34); g.lineTo(112, -h + 34); g.lineTo(100, -120); g.lineTo(90, -120); g.fill();
	if (label) { g.save(); g.translate(-88, -286); g.scale(0.88, 0.88); page(g, name, flip); g.restore(); }
	g.restore();
}
/** How far the belt has moved, in cups: it steps once a beat and rests while the tea is poured. */
const belt = (t) => { const b = beat(t), i = Math.floor(b); return i + inOut(clamp((b - i) / 0.42)); };
const GAP = 372, PITCH = 760;
function line(g, t, y, dir, id, { halo = false } = {}) { // one production line: belt, cups, pipe, nozzle
	const m = belt(t), b = beat(t), f = b - Math.floor(b), span = Math.ceil(9);
	g.fillStyle = NAVY; g.fillRect(-4200, y, 9500, 34); g.fillStyle = '#8B0D1A'; g.fillRect(-4200, y + 34, 9500, 14); g.fillStyle = C.gold;
	const off = ((m * GAP * dir) % 93 + 93) % 93; for (let x = -4200 + off; x < 5300; x += 93) g.fillRect(x, y + 13, 30, 7);
	for (let k = -11; k <= 11; k++) {
		const i = Math.floor(m), x = 540 + dir * (k + (m - i)) * GAP, n = ((i - k) * 3 + id * 5) % 8; if (x < -4000 || x > 5000) continue;
		const tea = k > 0 ? 1 : k < 0 ? 0 : f < 0.42 ? 1 : smooth(seg(f, 0.46, 0.9)); // the glass in the middle leaves full; the next one is filled while the belt rests
		tumbler(g, x, y, 1, { tea, name: NAMES[(n + 8) % 8] });
	}
}
/** The housing: a printed navy panel that holds the caption. */
function housing(g, h, seed = 1) {
	const im = once(`housing-${h}-${seed}`, W, h + 30, (q) => { q.fillStyle = NAVY; box(q, -20, -20, W + 40, h + 20, seed, 3); q.fill(); gouges(q, 0, h - 120, W, 110, 90, { len: 130, col: '#2A3A6B', wid: 4, seed }); gouges(q, 760, 0, 320, h - 60, 70, { ang: Math.PI / 2, len: 120, col: '#22305C', wid: 4, seed: seed + 9 }); q.fillStyle = C.red; q.fillRect(0, h - 26, W, 12); });
	g.drawImage(im, 0, 0);
}
function sMachine(g, t) {
	const L = T.lines, t0 = L.machine.t - 0.12, tn = L.name.t, ts = L.sites.t, dark = L.nobody.t, hp = 700, base = 1560;
	g.fillStyle = PALE; g.fillRect(0, 0, W, H);
	const near = inOut(seg(t, tn - 0.1, tn + 0.32)), far = inOut(seg(t, ts - 0.12, ts + 1.25)), z = lerp(lerp(1, 1.86, near), 0.25, far), cy = lerp(lerp(1160, 1405, near), base - 200, far), sy = lerp(lerp(1160, 1330, near), 1270, far);
	g.save(); shake(g, t, tn + 0.3, 5); g.translate(540, sy); g.scale(z, z); g.translate(-540, -cy);
	// the belt waits, one full glass in the middle, while the names are changed; then it picks up where it left off
	const rest = Math.ceil(beat(tn - 0.1)), go = Math.ceil(beat(ts)), stopT = t < 0.58 + rest * B ? t : t < 0.58 + go * B ? 0.58 + rest * B - 0.001 : t - (go - rest) * B;
	const lift = near * (1 - far) * 500;
	if (far < 1) { g.save(); g.globalAlpha = 1 - far; g.fillStyle = NAVY; g.fillRect(-900, base + 40, 2900, 520); gouges(g, -200, base + 110, 1500, 190, 90, { len: 150, col: '#2A3A6B', wid: 4, seed: 71 }); g.fillStyle = C.gold; for (let i = -6; i < 12; i++) g.fillRect(60 + i * 186, base + 74, 16, 16); g.restore(); }
	// pipe and nozzle
	const f = beat(stopT) - Math.floor(beat(stopT)), rows = far > 0 ? [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4] : [0];
	for (const j of rows) { const y = base + j * PITCH, py = y - 640 - (j ? 0 : lift); g.fillStyle = NAVY; if (far > 0) g.fillRect(-4200, py - 40, 9500, 40); g.fillRect(480, py - 300 * (j ? 0 : 1 - far), 120, 90 + 300 * (j ? 0 : 1 - far)); g.fillRect(512, py + 88, 56, 42); g.fillStyle = C.red; g.fillRect(480, py + 60, 120, 12);
		if (f > 0.44 && f < 0.92 && !lift) { const top = py + 130, a = seg(f, 0.44, 0.5), e = seg(f, 0.88, 0.92), by = y - 40; g.fillStyle = '#A3180F'; g.fillRect(527, lerp(top, by, e), 26, (by - top) * (a - e)); g.fillStyle = '#E1451F'; g.fillRect(532, lerp(top, by, e), 6, (by - top) * (a - e)); } }
	if (far > 0) for (let j = -5; j <= 4; j++) if (j) line(g, stopT, base + j * PITCH, j % 2 ? -1 : 1, Math.abs(j));
	line(g, stopT, base, 1, 0);
	if (near > 0 && t < ts) { // the name on the front, changed again and again
		const n0 = tn + 0.25, step = 0.17, i = Math.max(0, Math.floor((t - n0) / step)), k = seg(t, n0 + i * step, n0 + i * step + 0.12), nm = NAMES[(i + 3) % 8], x = 540 - 88, y = base - 286; g.save(); g.globalAlpha = 1 - far * 2.5; g.translate(x, y); g.scale(0.88, 0.88); page(g, t < n0 ? 'Hotel' : nm, t < n0 ? 1 : Math.max(0.04, Math.abs(1 - 2 * (1 - k)) ** 0.7)); g.restore();
		const r = seg(t, word('name', 1), word('name', 1) + 0.18) * (1 - far); if (r > 0) { g.strokeStyle = C.red; g.lineWidth = 6; g.globalAlpha = r * (1 - far * 2) > 0 ? r * (1 - far * 2) : 0; g.strokeRect(x + 2, y + 96, 172, 38); g.globalAlpha = 1; }
	}
	// same cup, same level: checked against each other
	const c1 = seg(t, L.cup.t, L.cup.t + 0.14) * (1 - seg(t, L.level.t - 0.12, L.level.t)); if (c1 > 0) for (let k = -1; k <= 1; k++) { const x = 540 + k * GAP, o = 26 + (1 - out(c1)) * 60; g.strokeStyle = C.red; g.lineWidth = 11; g.globalAlpha = c1; for (const [sx, sy2] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const px = x + sx * (138 + o * 0.6), py = base - 200 + sy2 * (200 + o); g.beginPath(); g.moveTo(px - sx * 52, py); g.lineTo(px, py); g.lineTo(px, py - sy2 * 52); g.stroke(); } g.globalAlpha = 1; }
	const l1 = out(seg(t, L.level.t, L.level.t + 0.3)) * (1 - near); if (l1 > 0) { const y = base - 330; g.strokeStyle = C.red; g.lineWidth = 12; g.globalAlpha = clamp(l1 * 3) * (1 - near); g.setLineDash([46, 22]); g.beginPath(); g.moveTo(-20, y); g.lineTo(lerp(-20, 1120, l1), y); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
	g.restore();
	// the lights go out, line by line
	if (t > dark - 0.1) { const n = 9, y0 = hp - 20, rh = (H - y0) / n; for (let i = 0; i < n; i++) { const k = seg(t, dark + 0.05 + i * 0.13, dark + 0.12 + i * 0.13); if (k > 0) { g.fillStyle = `rgba(6,10,26,${0.93 * k})`; g.fillRect(0, y0 + i * rh, W, rh + 1); } } }
	const lone = smooth(seg(t, dark + 1.15, dark + 1.6)); if (lone > 0) { // one cup left out in the light, and nobody comes
		g.save(); g.fillStyle = `rgba(5,8,20,${lone})`; g.fillRect(0, hp - 20, W, H); g.globalAlpha = lone; const q = g.createLinearGradient(0, hp, 0, 1600); q.addColorStop(0, 'rgba(245,230,200,.42)'); q.addColorStop(1, 'rgba(245,230,200,.13)'); g.fillStyle = q; g.beginPath(); g.moveTo(490, hp - 20); g.lineTo(590, hp - 20); g.lineTo(890, 1600); g.lineTo(190, 1600); g.fill(); g.fillStyle = '#3A4260'; g.beginPath(); g.ellipse(540, 1600, 350, 44, 0, 0, 7); g.fill(); g.fillStyle = '#0B0F22'; g.beginPath(); g.ellipse(560, 1602, 200, 22, 0, 0, 7); g.fill(); tumbler(g, 540, 1596, 1.12, { name: 'Bakery', glass: 'rgba(235,232,225,.85)' }); g.restore(); }
	tooth(g, 0.5); housing(g, hp);
	const o = { size: 118 };
	caption(g, t, cap('machine', 'This machine has never made a *different one.*', [2, 3, 3]), 290, { size: 118, end: L.cup.t - 0.02 });
	caption(g, t, cap('cup', '*Same* cup.', [2]), 300, { ...o, end: tn - 0.02 }); caption(g, t, cap('level', '*Same* level.', [2]), 440, { ...o, end: tn - 0.02 });
	caption(g, t, cap('name', '*New name* on the front.', [2, 3]), 340, { ...o, end: ts - 0.02 });
	caption(g, t, cap('sites', 'A lot of *websites* are made like that now.', [4, 3, 2]), 272, { size: 114, end: dark - 0.02 });
	caption(g, t, cap('nobody', 'And *nobody* crosses town for one.', [2, 2, 2]), 272, { size: 118, end: L.hers.t - 0.42 });
	const f2 = seg(t, L.hers.t - 0.55, L.hers.t - 0.3); if (f2 > 0) { g.fillStyle = `rgba(5,8,20,${f2})`; g.fillRect(0, 0, W, H); }
}

/* ================================================================== 3. the whole town comes */
const along = (P, k) => { const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const d = k * S.at(-1); let i = 1; while (i < P.length - 1 && S[i] < d) i++; const f = (d - S[i - 1]) / (S[i] - S[i - 1]); return [lerp(P[i - 1][0], P[i][0], f), lerp(P[i - 1][1], P[i][1], f)]; };
function sTown(g, t) {
	const L = T.lines, a = L.hers.t - 0.3, u = seg(t, a, L.strong.t), on = seg(t, L.hers.t - 0.1, L.hers.t + 0.06), S = AT.shop;
	g.save(); zoomAt(g, S[0], S[1] + 60, lerp(1.0, 1.16, smooth(u))); plate(g, 'town', t);
	g.fillStyle = `rgba(5,8,22,${lerp(1, on ? 0.12 : 0.62, seg(t, a, a + 0.3))})`; g.fillRect(-50, -50, W + 100, H + 100);
	if (on > 0) { lamp(g, t, S[0], S[1], 620, 0.5 * on); lamp(g, t, S[0], S[1], 210, 0.6 * on); steam(g, t, S[0], S[1] - 50, { h: 330, w: 40, n: 4, col: '#FFE2A8', alpha: 0.75 * on, thick: 8, seed: 6 }); }
	for (let i = 0; i < 38; i++) { // lanterns and headlights, climbing the road
		const k = (hash(i) + (t - a) * (0.09 + hash2(i, 3) * 0.05)) % 1, p = along(AT.road, k), q = lerp(1, 0.32, k), vis = seg(t, L.hers.t + hash2(i, 4) * 0.5, L.hers.t + 0.25 + hash2(i, 4) * 0.5) * clamp((1 - k) * 12); if (vis <= 0) continue;
		const x = p[0] + (hash2(i, 5) - 0.5) * 80 * q, y = p[1] + (hash2(i, 6) - 0.5) * 26 * q + Math.sin(t * 9 + i) * 3 * q; lamp(g, t, x, y, 40 * q + 6, 0.42 * vis, '255,205,110', i); g.globalAlpha = vis; g.fillStyle = '#FFE9B8'; g.beginPath(); g.arc(x, y, 8.5 * q + 1, 0, 7); g.fill(); g.globalAlpha = 1;
	}
	g.restore(); dusk(g, 0, 760, '6,10,26', 0.75);
	caption(g, t, cap('hers', 'They cross town for *hers.*', [2, 2, 1]), 300, { size: 124 });
}

/* ================================================================== 4. too strong, too sweet, too high */
function sStrong(g, t) {
	const L = T.lines, a = L.strong.t - 0.06, hit = word('strong', 3), k = back(seg(t, hit - 0.05, hit + 0.22), 2.6);
	g.save(); shake(g, t, hit, 26); zoomAt(g, 540, 470, (t < hit - 0.05 ? lerp(1.0, 1.02, seg(t, a, hit)) : lerp(1.02, 1.26, k)) + 0.02 * seg(t, hit, L.sweet.t), (t < hit - 0.05 ? 0 : -0.028 * k)); plate(g, 'strong', t, { fps: t > hit ? 14 : 6 }); steam(g, t, AT.strong[0], AT.strong[1], { h: 330, w: 80, n: 3, alpha: 0.4, thick: 8, seed: 12 }); g.restore();
	caption(g, t, cap('strong', 'A little too *strong.*', [3, 1]), 250, { size: 120, strip: C.ink });
}
function sSweet(g, t) {
	const L = T.lines, a = L.sweet.t - 0.08, [x0, y0, x1, y1] = AT.sugar, hit = word('sweet', 3);
	g.save(); zoomAt(g, 540, 1150, lerp(1.1, 1.0, out(seg(t, a, a + 0.5)))); plate(g, 'sweet', t); lamp(g, t, x1, y1 + 180, 460, 0.2);
	for (let i = 0; i < 260; i++) { const ph = hash(i) + (t * (1.7 + hash2(i, 2) * 0.6)), k = ph % 1, n = Math.floor(ph), sp = (hash2(i, n) - 0.5), x = lerp(x0, x1, k) + sp * lerp(44, 86, k), y = y0 + (y1 - y0) * k * k; const z = 3 + hash2(i, 9) * 6; g.fillStyle = i % 5 ? '#FBF6EA' : '#E9D7AE'; g.save(); g.translate(x, y); g.rotate(ph * 9); g.fillRect(-z / 2, -z / 2, z, z); g.restore(); }
	for (let i = 0; i < 70; i++) { const ph = hash2(i, 31) + t * 1.8, k = ph % 1, n = Math.floor(ph), an = -Math.PI / 2 + (hash2(i, n + 3) - 0.5) * 2.4, v = 120 + hash2(i, n + 5) * 260, z = 3 + hash2(i, 33) * 5; g.globalAlpha = 1 - k; g.fillStyle = '#FBF6EA'; g.fillRect(x1 + Math.cos(an) * v * k, y1 + Math.sin(an) * v * k + 420 * k * k, z, z); } g.globalAlpha = 1;
	g.restore(); dusk(g, 0, 620, '6,10,26', 0.6);
	caption(g, t, cap('sweet', 'A little too *sweet.*', [3, 1]), 330, { size: 128 });
}
/** The pour that starts on the rooftops: one very tall picture, and the camera falls with the tea. */
function sHigh(g, t) {
	const L = T.lines, a = L.high.t - 0.1, p0 = word('high', 3) - 0.1, p1 = L.high.end + 0.25, k = inOut(seg(t, p0, p1)), DEPTH = 7600, cam = DEPTH * k, R = AT.roof, K = AT.look, v = Math.abs(inOut(seg(t + 0.016, p0, p1)) - inOut(seg(t - 0.016, p0, p1))) * DEPTH;
	g.fillStyle = '#0A1230'; g.fillRect(0, 0, W, H); g.save(); if (t < p0) zoomAt(g, 540, 700, lerp(1.0, 1.05, seg(t, a, p0))); g.translate(0, -cam);
	if (cam < H) { plate(g, 'roof', t); const q = g.createLinearGradient(0, 1500, 0, 1930); q.addColorStop(0, 'rgba(10,18,48,0)'); q.addColorStop(1, 'rgba(10,18,48,1)'); g.fillStyle = q; g.fillRect(0, 1500, W, 440); }
	// night air on the way down: stars, clouds, birds asleep on wires, palm heads, window lights
	for (let i = 0; i < 300; i++) { const y = 1750 + hash2(i, 51) * (DEPTH - 1700), x = hash2(i, 52) * W, z = 2 + hash2(i, 53) ** 3 * 5; if (y < cam - 60 || y > cam + H + 60) continue; g.fillStyle = i % 4 ? '#F5E6C0' : C.gold; g.globalAlpha = 0.35 + hash2(i, 54) * 0.6; g.fillRect(x, y - v * 0.3, z, z + v * 0.6); } g.globalAlpha = 1;
	const band = (y, col, n, seed) => { if (y > cam + H + 300 || y < cam - 500) return; g.fillStyle = col; for (let i = 0; i < n; i++) { const x = hash2(i, seed) * 1300 - 110, w = 260 + hash2(i, seed + 1) * 320, yy = y + hash2(i, seed + 2) * 160; g.beginPath(); g.moveTo(x, yy); g.quadraticCurveTo(x + w * 0.5, yy - 50, x + w, yy); g.quadraticCurveTo(x + w * 0.5, yy + 26, x, yy); g.fill(); } };
	band(2300, '#24356B', 6, 60); band(2900, '#8B0D1A', 4, 64); band(3600, '#1C2A58', 7, 68); band(4900, '#24356B', 5, 72); band(5700, '#8B0D1A', 4, 76); band(6500, '#1C2A58', 7, 80);
	if (cam + H > DEPTH) { plate(g, 'look', t, { y: DEPTH }); const q = g.createLinearGradient(0, DEPTH, 0, DEPTH + 330); q.addColorStop(0, 'rgba(10,18,48,1)'); q.addColorStop(1, 'rgba(10,18,48,0)'); g.fillStyle = q; g.fillRect(0, DEPTH - 6, W, 336); lamp(g, t, K[0], DEPTH + K[1] + 120, 480, 0.2); }
	const path = (y) => lerp(R[0], K[0], smooth(seg(y, 2000, DEPTH - 200)));
	const head = lerp(R[1] + 60, DEPTH + K[1], inOut(seg(t, p0 - 0.35, p1 - 0.05))), tip = Math.max(H + 60, head); // the tea keeps just ahead of the camera
	stream(g, t, R[0], Math.max(R[1], cam - 40), Math.min(tip, cam + H + 40), { path, w: 24, wob: 6, speed: 2300 });
	if (t > p1 - 0.12) { const s = t - p1 + 0.12; for (let i = 0; i < 90; i++) { const cyc = 0.55, b = hash2(i, 41) * cyc, age = ((s - b) % cyc + cyc) % cyc; if (s < b) continue; const n = Math.floor((s - b) / cyc), first = n === 0 ? 1.5 : 0.7, an = -Math.PI / 2 + (hash2(i, 42 + n) - 0.5) * 1.9, sp = (240 + hash2(i, 43 + n) * 620) * first; g.fillStyle = i % 4 ? '#B8231A' : '#F2A65A'; g.beginPath(); g.arc(K[0] + Math.cos(an) * sp * age, DEPTH + K[1] + Math.sin(an) * sp * age + 1500 * age * age, (3 + hash2(i, 44) * 8) * (1 - age / cyc), 0, 7); g.fill(); } }
	if (v > 30) { g.globalAlpha = clamp((v - 30) / 200) * 0.5; g.fillStyle = '#F5E6C0'; for (let i = 0; i < 26; i++) g.fillRect(hash2(i, Math.floor(t * 30)) * W, cam + hash2(i, Math.floor(t * 30) + 9) * H, 3, 200 + v); g.globalAlpha = 1; }
	g.restore(); dusk(g, 0, 640, '6,10,26', 0.55);
	caption(g, t, cap('high', 'And poured from *much too high.*', [2, 2, 2]), 300, { size: 124, end: p1 + 0.75 });
}

/* ================================================================== 5. eyes closed; every business has its own */
/** Two lids that close over the picture. k: 0 open, 1 closed. */
function lids(g, k) { if (k <= 0) return; const e = smooth(k), c = Math.min(1, e * 1.3), m = 1010; g.fillStyle = '#070B1C'; g.beginPath(); g.moveTo(-10, -10); g.lineTo(W + 10, -10); g.lineTo(W + 10, lerp(-300, m, c)); g.quadraticCurveTo(540, lerp(-900, m + 4, e), -10, lerp(-300, m, c)); g.fill(); g.beginPath(); g.moveTo(-10, H + 10); g.lineTo(W + 10, H + 10); g.lineTo(W + 10, lerp(H + 300, m, c)); g.quadraticCurveTo(540, lerp(H + 700, m - 4, e), -10, lerp(H + 300, m, c)); g.fill(); }
const blinkT = () => T.lines.eyes.t - 0.12;
function sEyes(g, t) {
	const L = T.lines, a = blinkT(), u = seg(t, a, L.yours.t), E = AT.eyes;
	g.save(); zoomAt(g, 540, 1150, lerp(1.12, 1.0, out(u)), Math.sin(t * 1.4) * 0.006); plate(g, 'eyes', t);
	steam(g, t, E[0], E[1], { h: 760, w: 330, n: 6, col: '#FFF3D6', alpha: 0.6, thick: 17, seed: 21, lean: 30 }); g.restore(); dusk(g, 0, 700, '70,30,6', 0.5);
	caption(g, t, cap('eyes', "You'd know it with your *eyes closed.*", [3, 2, 2]), 300, { size: 122, shade: 'rgba(50,20,0,.55)' });
}
function sStreet(g, t) {
	const L = T.lines, a = L.yours.t - 0.18, u = seg(t, a, L.wash.t);
	g.save(); zoomAt(g, 540, 1300, lerp(1.14, 1.0, out(u))); plate(g, 'street', t);
	const cols = ['#FFF6E2', '#F8DDA0', '#FFF6E2', '#F8DDA0']; AT.doors.forEach(([x, y], i) => { const k = outX(seg(t, L.yours.t + 0.35 + i * 0.16, L.yours.t + 1.5 + i * 0.16)); if (k > 0) steam(g, t, x, y, { h: 620 * k + 60 * Math.sin(t * 2 + i), w: 66, n: 4, col: cols[i % 4], alpha: 0.8, thick: 24, seed: 30 + i * 7, lean: 90, speed: 1.1 }); });
	g.restore(); dusk(g, 0, 640, '90,30,6', 0.55);
	caption(g, t, cap('yours', '*Your business* has something like that, too.', [2, 2, 3]), 290, { size: 116, shade: 'rgba(60,20,0,.6)' });
	const k = 1 - outX(seg(t, a, a + 0.55)); if (k > 0.01) { g.save(); g.globalAlpha = k; g.fillStyle = '#F3DFB0'; g.fillRect(0, 0, W, H); g.restore(); steam(g, t * 2, 540, H + 200, { h: 2300, w: 900, n: 14, col: '#FFFDF4', alpha: k, thick: 70, seed: 50 }); }
}

/* ================================================================== 6. the machines do the washing-up */
const TICKETS = [['Invoice', 'INV-0482', 'Rs 18,500', 'SENT'], ['Stock', 'Sugar 1 kg', '1,284 left', 'COUNTED'], ['Message', '11:47 pm', '“Open Sunday?”', 'REPLIED']];
function sWash(g, t) {
	const L = T.lines, a = L.wash.t - 0.12, rail = 660, base = 1600, m = belt(t);
	g.fillStyle = '#C9A227'; g.fillRect(0, 0, W, H); g.save(); { const z = lerp(1.5, 1, inOut(seg(t, L.inv.t - 0.5, L.inv.t + 0.12))) + 0.04 * seg(t, a, L.inv.t - 0.5); zoomAt(g, 540, 1500, z); }
	const floor = once('washbg', W, H, (q) => { q.fillStyle = '#C9A227'; q.fillRect(0, 0, W, H); gouges(q, 0, 640, W, 900, 260, { ang: Math.PI / 2, len: 190, col: '#DDBB4E', wid: 6, seed: 4 }); gouges(q, 0, 640, W, 900, 120, { ang: Math.PI / 2, len: 150, col: '#A9861A', wid: 4, seed: 14 }); q.fillStyle = '#8B0D1A'; q.fillRect(0, base + 40, W, 400); gouges(q, 0, base + 60, W, 280, 130, { len: 180, col: '#C2281A', wid: 5, seed: 24 }); });
	g.drawImage(floor, 0, 0);
	// the belt carries cups through the washer
	const off = 0; g.fillStyle = NAVY; g.fillRect(0, base, W, 36); g.fillStyle = C.paper; const o2 = ((m * 330) % 82 + 82) % 82; for (let x = -82 + o2; x < W + 82; x += 82) g.fillRect(x, base + 14, 28, 7);
	for (let k = -3; k <= 3; k++) { const x = 540 + (k + m - Math.floor(m)) * 330, i = Math.floor(m) - k, clean = x > 540; if (Math.abs(x - 540) > 760) continue; tumbler(g, x, base, 0.62, { tea: 0, dirty: clean ? 0 : 1, label: false, glass: clean ? 'rgba(255,255,255,.85)' : 'rgba(230,205,150,.6)' }); if (clean) for (let s = 0; s < 3; s++) { const q = (t * 1.6 + hash2(i, s)) % 1, r = 24 * Math.sin(q * Math.PI), sx = x + (hash2(i, s + 4) - 0.5) * 170, sy = base - 40 - hash2(i, s + 8) * 220; g.fillStyle = '#FFFDF6'; g.beginPath(); for (let e = 0; e < 8; e++) { const an = e * Math.PI / 4, rr = e % 2 ? r * 0.25 : r; g.lineTo(sx + Math.cos(an) * rr, sy + Math.sin(an) * rr); } g.fill(); } }
	const jig = Math.sin(t * 40) * 1.6, wx = 330, ww = 420, wy = base - 420; g.save(); g.translate(jig, 0); g.fillStyle = NAVY; box(g, wx, wy, ww, 440, 5, 3); g.fill(); g.save(); g.beginPath(); g.rect(wx + 44, wy + 92, ww - 88, 210); g.clip(); g.fillStyle = '#F5F2ED'; g.fillRect(wx, wy, ww, 440);
	for (let i = 0; i < 9; i++) { const x = wx + 60 + i * 38; g.fillStyle = i % 2 ? C.red : '#8B0D1A'; const h = 210; g.save(); g.translate(x, wy + 92); g.transform(1, 0, Math.sin(t * 13 + i * 0.7) * 0.16, 1, 0, 0); g.fillRect(-15, 0, 28, h * (0.86 + 0.1 * Math.sin(t * 17 + i))); g.restore(); } g.restore();
	g.strokeStyle = C.gold; g.lineWidth = 8; g.strokeRect(wx + 44, wy + 92, ww - 88, 210); g.fillStyle = C.gold; for (let i = 0; i < 4; i++) g.fillRect(wx + 46 + i * 34, wy + 36, 20, 20); g.fillStyle = Math.floor(beat(t) * 2) % 2 ? C.red : '#5A0A12'; g.fillRect(wx + ww - 84, wy + 34, 40, 24); g.restore();
	for (let i = 0; i < 34; i++) { const ph = hash(i) + t * (0.5 + hash2(i, 2) * 0.5), k = ph % 1, n = Math.floor(ph), x = wx + (hash2(i, n) < 0.5 ? -10 : ww + 10) + (hash2(i, n + 1) - 0.5) * 130, r = (8 + hash2(i, 4) * 24) * Math.sin(Math.PI * k) ** 0.6; g.fillStyle = 'rgba(255,253,246,.92)'; g.strokeStyle = NAVY; g.lineWidth = 3.5; g.beginPath(); g.arc(x + Math.sin(ph * 6) * 14, base - 30 - k * 300, r, 0, 7); g.fill(); g.stroke(); }
	// the ticket rail: the jobs come in, and are done
	g.fillStyle = NAVY; g.fillRect(0, rail + 24, W, 22); g.fillStyle = '#3B4B80'; g.fillRect(0, rail + 28, W, 4);
	['inv', 'stock', 'mid'].forEach((id, i) => { const at = word(id, id === 'stock' ? 1 : 1) - 0.1, k = seg(t, at - 0.16, at + 0.1); if (k <= 0) return; const x = 200 + i * 340, age = t - at, sw = Math.exp(-Math.max(0, age) * 3.4) * Math.sin(age * 13) * 0.16, st = at + 0.42, s = seg(t, st - 0.12, st); const [h1, l1, l2, done] = TICKETS[i];
		g.save(); g.translate(x, rail + 34); g.rotate(sw + (i - 1) * 0.012); g.translate(0, lerp(-900, 0, out(k))); g.fillStyle = 'rgba(60,40,0,.28)'; g.fillRect(-138, 12, 296, 396); g.fillStyle = C.paper; box(g, -148, -8, 296, 398, i + 2, 2.6); g.fill(); g.fillStyle = NAVY; g.fillRect(-34, -30, 68, 52); g.fillStyle = C.gold; g.fillRect(-20, -18, 40, 9);
		g.fillStyle = NAVY; g.textAlign = 'left'; g.font = '800 50px Archivo'; g.letterSpacing = '-1px'; g.fillText(h1, -122, 92); g.letterSpacing = '0px'; g.fillRect(-122, 112, 244, 6); g.font = mono(29); g.fillText(l1, -122, 162); g.fillText(l2, -122, 204); g.fillStyle = '#B9B2A5'; g.fillRect(-122, 232, 244, 5); 
		if (s > 0) { const e = lerp(2.3, 1, inn(s)); g.save(); g.translate(0, 304); g.rotate(-0.1); g.scale(e, e); g.globalAlpha = clamp(s * 2); const big = done.length > 6 ? 40 : 52; g.font = `800 ${big}px Archivo`; g.textAlign = 'center'; const w = g.measureText(done).width + 44; g.strokeStyle = C.red; g.lineWidth = 8; box(g, -w / 2, -40, w, 78, i, 2.4); g.stroke(); g.fillStyle = C.red; g.fillText(done, 0, big * 0.36); g.restore(); }
		g.restore(); });
	g.restore(); tooth(g, 0.45); housing(g, 600, 3);
	caption(g, t, cap('wash', 'So let *machines* do the washing-up.', [3, 2, 1]), 262, { size: 116, end: L.inv.t - 0.04 });
	const c = { size: 128, lead: 1.1 }; caption(g, t, cap('inv', 'The *invoices.*', [1, 1]), 320, { ...c, end: L.stock.t - 0.02 }); caption(g, t, cap('stock', 'The *stock counts.*', [1, 2]), 320, { ...c, end: L.mid.t - 0.02 }); caption(g, t, cap('mid', 'The messages at *midnight.*', [2, 2]), 320, { ...c });
}

/* ================================================================== 7. and she keeps pouring */
function sKeep(g, t) {
	const L = T.lines, a = L.pour.t - 0.14, cut = word('pour', 4) + 0.02, G = AT.give, A = AT.pour;
	if (t < cut) { const z = lerp(1.75, 1.62, seg(t, a, cut)); g.save(); g.translate(540, 960); g.scale(z, z); g.translate(-lerp(A.x, A.x1, 0.8), -lerp(A.y0, A.y1, 0.6)); plate(g, 'pour', t, { y: A.dy }); pourFx(g, t, A); g.restore(); }
	else { const u = seg(t, cut, T.assemble + 0.3); g.save(); zoomAt(g, G[0], G[1], lerp(1.0, 1.12, out(u))); plate(g, 'give', t); lamp(g, t, G[0], G[1], 640, 0.22); steam(g, t, G[0], G[1] - 160, { h: 620, w: 110, n: 6, col: '#FFF3D6', alpha: 0.7, thick: 13, seed: 40 }); g.restore(); }
	dusk(g, 0, 720, '14,4,12', 0.88);
	caption(g, t, cap('pour', 'And *you* keep pouring the tea.', [2, 2, 2]), 300, { size: 128 });
	const k = seg(t, T.assemble, T.assemble + 0.28); if (k > 0) wipe(g, k, '#0A1230', { ang: 1.45, seed: 3, n: 4 });
}

/* ================================================================== 8. the drops become the logo */
const DOTS = [[1, 1, .635, 0, 0, 1, 2], [1, 1, .994, .359, 0, 1, 1], [1, 1, 1, .895, 0, 1, 1], [1, 1, .732, 1, .728, 1, 1], [1, 1, 0, .891, 1, 1, 1], [1, 1, 0, .359, .997, 1, 1], [1, 1, 0, 0, .635, 1, 1]]; // 0: a faint dot · 2: the red one
/** A falling drop: round below, drawn out to a tail above. */
function drop(g, x, y, r, tail) { g.beginPath(); g.moveTo(x, y - r - tail); g.bezierCurveTo(x + r * 0.25, y - r - tail * 0.4, x + r, y - r * 0.8, x + r, y); g.arc(x, y, r, 0, Math.PI); g.bezierCurveTo(x - r, y - r * 0.8, x - r * 0.25, y - r - tail * 0.4, x, y - r - tail); g.fill(); }
function splash(g, x, y, r, age, col, n, seed, pow = 1) { if (age < 0 || age > 0.55) return; g.fillStyle = col; g.globalAlpha = 1 - age / 0.55; for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (hash2(i, seed) - 0.5) * 2.7, v = r * (5 + 13 * hash2(i, seed + 1)) * pow; g.beginPath(); g.arc(x + Math.cos(a) * v * age, y + Math.sin(a) * v * age + r * 34 * age * age, r * (0.1 + 0.2 * hash2(i, seed + 2)) * (1 - age), 0, 7); g.fill(); } g.globalAlpha = 1; }
function night(g) { g.drawImage(once('night-bg', W, H, (q) => { q.fillStyle = '#0A1230'; q.fillRect(0, 0, W, H); const r = q.createRadialGradient(540, 800, 60, 540, 800, 1150); r.addColorStop(0, 'rgba(52,72,140,.42)'); r.addColorStop(1, 'rgba(4,7,20,.7)'); q.fillStyle = r; q.fillRect(0, 0, W, H);
	for (let i = 0; i < 520; i++) { const a = hash2(i, 1) * 6.283, d = 620 + hash2(i, 2) * 800; q.save(); q.translate(540 + Math.cos(a) * d, 800 + Math.sin(a) * d); q.rotate(a); gouges(q, 0, 0, 1, 1, 1, { len: 150, wid: 4, col: i % 9 ? '#26376F' : '#8B0D1A', seed: i, alpha: clamp((d - 560) / 500) }); q.restore(); } }), 0, 0); }
function sLogo(g, t) {
	const L = T.lines, a = T.assemble + 0.2, hit = T.impact; night(g); g.save(); shake(g, t, hit, 20); zoomAt(g, 540, 800, 1 + 0.03 * seg(t, hit, T.duration));
	// built large; on the hit it draws back into the approved lockup, with the name under it
	const size = 560, x0 = 540 - size / 2, y0 = 500, K1 = 860 / 418.9, pull = inOut(seg(t, hit + 0.1, hit + 0.6)), z0 = lerp(1, K1 * 150 / size, pull), X1 = 540 - (141.05 + 75 - 6.6) * K1, Y1 = 430, white = '#FAF8F5';
	g.save(); g.translate(540, lerp(y0, Y1 + 0.8 * K1, pull)); g.scale(z0, z0); g.translate(-540, -y0); const c = size / 7, full = c * 0.475, D = [x0 + 6.5 * c, y0 + 0.5 * c];
	DOTS.forEach((row, j) => row.forEach((q, i) => {
		if (q === 2) return; const id = j * 7 + i, x = x0 + (i + 0.5) * c, y = y0 + (j + 0.5) * c, r = q ? full * q : c * 0.1, land = lerp(a + 0.05, hit - 0.12, clamp((6 - j) / 6 * 0.72 + hash(id) * 0.28)), k = seg(t, land - 0.34, land), e = k * k; // the bottom row fills first
		g.fillStyle = white; if (k > 0 && k < 1) drop(g, x, lerp(-260, y, e), r * 0.62, r * (1.2 + 3.4 * k));
		if (t >= land) { const s = t - land, f = 1 + 0.5 * Math.exp(-s * 11) * Math.cos(s * 34); g.globalAlpha = q ? 1 : 0.16; g.beginPath(); g.ellipse(x, y, r * f, r * (2 - f), 0, 0, 7); g.fill(); g.globalAlpha = 1; if (q) splash(g, x, y, r, s, white, 7, id * 5); }
	}));
	const k = seg(t, hit - 0.5, hit); g.fillStyle = C.red; if (k > 0 && k < 1) drop(g, D[0], lerp(-330, D[1], k * k), full * 0.85, full * (1.5 + 5 * k)); // the last drop is hers
	if (t >= hit) { const s = t - hit, f = 1 + 0.6 * Math.exp(-s * 8) * Math.cos(s * 26); g.beginPath(); g.ellipse(D[0], D[1], full * f, full * (2 - f), 0, 0, 7); g.fill(); splash(g, D[0], D[1], full, s, C.red, 34, 777, 1.5); const q = outX(seg(s, 0, 0.9)); for (let i = 0; i < 2; i++) { g.strokeStyle = C.red; g.globalAlpha = 0.8 * (1 - q); g.lineWidth = 9 * (1 - q) + 0.1; g.beginPath(); g.arc(D[0], D[1], full + q * (170 + i * 170), 0, 7); g.stroke(); } g.globalAlpha = 1; }
	g.restore();
	// name: the approved logo artwork, unmasked from below its own baseline
	const im = art.logo, vb = [6.6, -259.6, 418.9, 299.34], ly = (y) => (y - vb[1]) * K1 + Y1;
	for (const [y1, y2, at] of [[-74, 6, hit + 0.3], [12, 40, hit + 0.5]]) { const q = outX(seg(t, at, at + 0.7)); if (q <= 0) continue; g.save(); g.beginPath(); g.rect(0, ly(y1), W, (y2 - y1) * K1); g.clip(); g.drawImage(im, 0, (y1 - vb[1]) / vb[3] * im.naturalHeight, im.naturalWidth, (y2 - y1) / vb[3] * im.naturalHeight, X1, ly(y1) + (1 - q) * (y2 - y1) * K1, vb[2] * K1, (y2 - y1) * K1); g.restore(); }
	g.restore();
	const S = L.slogan, ws = S.text.split(' '); g.textAlign = 'left'; g.font = '700 58px Archivo'; g.letterSpacing = '-1px'; const sp = 15, wd = ws.map((w) => g.measureText(w).width); let x = 540 - (wd.reduce((p, q) => p + q, 0) + sp * 3) / 2;
	ws.forEach((w, i) => { const q = outX(seg(t, S.words[i] - 0.05, S.words[i] + 0.4)); g.globalAlpha = q; g.fillStyle = '#EBC765'; g.fillText(w, x, 1196 + (1 - q) * 26); x += wd[i] + sp; }); g.globalAlpha = 1; g.letterSpacing = '0px';
	const u = outX(seg(t, S.end, S.end + 0.5)); g.globalAlpha = u; g.fillStyle = C.paper; g.font = mono(36); spaced(g, 'nawora.lk', 540, 1274 + (1 - u) * 20, 3);
	const v = outX(seg(t, S.end + 0.5, S.end + 1)); g.globalAlpha = v; g.textAlign = 'center'; g.font = '700 50px Archivo'; g.fillStyle = C.paper; g.fillText('What do people come back to you for?', 540, 1452 + (1 - v) * 24); g.font = mono(34); g.fillStyle = '#C3CAE0'; g.fillText('Tell us in the comments', 540, 1508 + (1 - v) * 24); g.globalAlpha = 1;
}

/* ================================================================== the cut */
let grain;
export function draw(g, t) {
	const L = T.lines; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; const b0 = blinkT();
	if (t < L.machine.t - 0.12) sPour(g, t);
	else if (t < L.hers.t - 0.3) sMachine(g, t);
	else if (t < L.strong.t - 0.06) sTown(g, t);
	else if (t < L.sweet.t - 0.08) sStrong(g, t);
	else if (t < L.high.t - 0.1) sSweet(g, t);
	else if (t < b0) sHigh(g, t);
	else if (t < L.yours.t - 0.18) sEyes(g, t);
	else if (t < L.wash.t - 0.12) sStreet(g, t);
	else if (t < L.pour.t - 0.14) sWash(g, t);
	else if (t < T.assemble + 0.28) sKeep(g, t);
	else sLogo(g, t);
	lids(g, t < b0 ? inn(seg(t, b0 - 0.24, b0)) : 1 - inOut(seg(t, b0 + 0.02, b0 + 0.36)) || 0);
	grain ??= [0, 1, 2, 3].map((s) => { const c = canvas(540, 960), q = c.getContext('2d'), im = q.createImageData(540, 960); for (let i = 0; i < im.data.length; i += 4) { const v = hash2(i, 900 + s); im.data[i] = im.data[i + 1] = im.data[i + 2] = v > 0.5 ? 255 : 0; im.data[i + 3] = Math.abs(v - 0.5) * 26; } q.putImageData(im, 0, 0); return c; });
	g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(grain[Math.floor(t * 12) % 4], 0, 0, W, H);
}
