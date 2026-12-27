/**
 * The reel itself: 15 seconds at 120 beats a minute, so every cut and landing falls on a half second.
 * draw(t) is a pure function of time: it paints the vector layer and returns the numbers the stage needs.
 *
 *  0.0  We · don't · just · build            7.0  the hill: five services, one a beat
 *  2.0  websites. (the dot jumps out)        9.5  We turn · clicks (every dot is a click)
 *  3.0  the dot in the bubble               11.0  into customers.
 *  4.0  We design. (stretched by hand)      12.0  the letters become the halftone N
 *  5.0  We develop. (typed)                 12.5  Nawora · Behind every better business. · nawora.lk
 *  6.0  We print. (four plates register)    15.0  loops
 */
import { W, H } from './stage.js';

export const FPS = 60, DURATION = 15;
const INK = '#0B0809', PAPER = '#F7F3EE', RED = '#E1251B', CRIMSON = '#8B0D1A', ROSE = '#E8737D';
const TAU = Math.PI * 2, CX = W / 2, BASE = 812; // the headline's baseline: above the buttons Reels and TikTok lay over the right edge

/* --- maths ------------------------------------------------------------------------------- */
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, k) => a + (b - a) * k;
const seg = (t, a, b) => clamp((t - a) / (b - a));
const outExpo = (k) => (k >= 1 ? 1 : 1 - 2 ** (-10 * k));
const outCubic = (k) => 1 - (1 - k) ** 3, inCubic = (k) => k ** 3;
const inOut = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
const inOutSine = (k) => 0.5 - Math.cos(Math.PI * k) / 2;
/** 0 → 1 with a springy overshoot. f: swings a second, d: how fast they die. */
const spring = (t, f = 3.4, d = 11) => (t <= 0 ? 0 : 1 - Math.exp(-d * t) * Math.cos(TAU * f * t));
const rnd = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

export function createFilm(data, ctx) {
	const { words, mark } = data;

	/* --- type -------------------------------------------------------------------------------- */
	const path = (cmds) => {
		const p = new Path2D();
		for (const [op, ...a] of cmds) op === 'M' ? p.moveTo(...a) : op === 'L' ? p.lineTo(...a) : op === 'Q' ? p.quadraticCurveTo(...a) : op === 'C' ? p.bezierCurveTo(...a) : p.closePath();
		return p;
	};
	for (const w of Object.values(words)) for (const g of w.glyphs) g.path = path(g.cmds);
	const width = (key, size) => ((words[key].x2 - words[key].x1) * size) / 1000;

	/** Draws a word whose ink starts at x. each(i, n) can move, turn, scale, fade or blur one letter. */
	function word(key, x, y, size, color, { alpha = 1, blur = 0, each } = {}) {
		const w = words[key], k = size / 1000, n = w.glyphs.length;
		ctx.fillStyle = color;
		w.glyphs.forEach((g, i) => {
			if (g.ch === ' ') return;
			const e = each ? each(i, n) : null, a = alpha * (e?.alpha ?? 1), b = blur + (e?.blur ?? 0);
			if (a <= 0.003) return;
			const mx = (g.box[0] + g.box[2]) / 2, my = (g.box[1] + g.box[3]) / 2;
			ctx.save(); ctx.globalAlpha *= a; if (b > 0.3) ctx.filter = `blur(${b.toFixed(2)}px)`;
			ctx.translate(x + (g.x - w.x1 + mx) * k + (e?.dx ?? 0), y + my * k + (e?.dy ?? 0)); if (e?.rot) ctx.rotate(e.rot);
			const s = k * (e?.scale ?? 1); ctx.scale(s, s); ctx.translate(-mx, -my); ctx.fill(g.path); ctx.restore();
		});
	}
	/** A word that snaps into focus on its beat, then keeps drifting closer. */
	const focus = (t, t0, amount = 0.15) => ({ s: 1 + amount * Math.exp(-(t - t0) * 17) + 0.022 * (t - t0), blur: 20 * Math.exp(-(t - t0) * 24) });
	function about(cx, cy, s, fn) { ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s); ctx.translate(-cx, -cy); fn(); ctx.restore(); }
	/** The same zoom applied to a point, for the dot, which the stage draws. */
	const zoom = (p, cx, cy, s) => [cx + (p[0] - cx) * s, cy + (p[1] - cy) * s, p[2] * s];
	/** Lays out "word." centred: where the ink starts, and the full stop [x, y, r]. */
	const DOT = 0.088, GAP = 0.05;
	function stop(key, size, y, cx = CX) {
		const w = width(key, size), r = DOT * size, full = w + GAP * size + 2 * r, x = cx - full / 2;
		return { x, w, dot: [x + w + GAP * size + r, y - r + 0.01 * size, r], right: x + full };
	}

	/* --- the stage's numbers ------------------------------------------------------------------- */
	const fresh = (t) => ({
		t, mode: 0, pan: 0, ca: 0, shake: [0, 0], bloom: 0, vig: 0.05,
		glow: [mix(1010, 620, clamp(t / 12.5)) + 60 * Math.sin(t * 0.9), 150 + 60 * Math.sin(t * 0.7 + 1), 1.0, 560],
		ball: [0, 0, 1, 1], look: [0, 0, 0, 0], lamp: [0, 0, 0, 0], wave: [0, 0, 0, 0], bub: [0, 0, 1, 0],
		dent: new Float32Array(12), hill: [0, 0, 1, 0], press: [0, 1, 0, 0],
	});
	const dark = (s) => { s.mode = 1; s.bloom = 0.03; s.vig = 0.42; };
	const dot = (s, [x, y, r], { sx = 1, sy = 1, ang = 0, shade = 0, glow = 0, alpha = 1 } = {}) => { s.ball = [x, y, r * sx, r * sy]; s.look = [ang, shade, glow, alpha]; };
	const hit = (s, t, t0, amp) => { const k = t - t0; if (k >= 0 && k < 0.3) { const a = amp * Math.exp(-k * 18); s.shake[0] += a * Math.sin(k * 95); s.shake[1] += a * Math.cos(k * 120); } };

	/* --- 0–2: We don't just build ----------------------------------------------------------------- */
	function opening(t, s) {
		const small = (key, y, x, z, color) => word(key, x, y, z, color);
		if (t < 0.5) {
			const f = 1.0 + 0.03 * t; about(CX, 730, f, () => word('h:We', CX - width('h:We', 380) / 2, BASE + 30, 380, INK));
		} else if (t < 1) {
			dark(s); const f = focus(t, 0.5), z = 352, x = CX - width('h:don’t', z) / 2;
			small('h:We', BASE - 262, x + 128, 226, PAPER); about(CX, 700, f.s, () => word('h:don’t', x, BASE + 26, z, PAPER, { blur: f.blur }));
			s.ca = 0.7 * Math.exp(-(t - 0.5) * 14); hit(s, t, 0.5, 5);
		} else if (t < 1.5) {
			const f = focus(t, 1.0); about(CX, 730, f.s, () => word('h:just', CX - width('h:just', 330) / 2, BASE, 330, INK, { blur: f.blur })); hit(s, t, 1, 3);
		} else {
			dark(s); const f = focus(t, 1.5), z = 408, x = CX - width('h:build', z) / 2;
			small('h:just', BASE - 312, x + 262, 212, PAPER); about(CX, 690, f.s, () => word('h:build', x, BASE + 34, z, PAPER, { blur: f.blur }));
			s.ca = 0.7 * Math.exp(-(t - 1.5) * 14); hit(s, t, 1.5, 6);
		}
	}

	/* --- 2–3: websites. The dot jumps, the letters fall ---------------------------------------------- */
	const BUB = [CX, 800, 338];
	function websites(t, s) {
		const z = 200, L = stop('h:websites', z, BASE), f = focus(t, 2.0), J = 2.56, z0 = f.s;
		about(CX, 740, z0, () => word('h:websites', L.x, BASE, z, INK, {
			blur: f.blur,
			each: (i) => {
				const k = t - (J - 0.02 + 0.026 * i + 0.012 * rnd(i)); if (k <= 0) return null;
				return { dy: -330 * k + 8200 * k * k, dx: (rnd(i + 5) - 0.62) * 260 * k, rot: (rnd(i + 9) - 0.5) * 5.4 * k + (rnd(i + 2) - 0.5) * 16 * k * k };
			},
		}));
		const [x0, y0, r] = zoom(L.dot, CX, 740, z0);
		if (t < J) { // it crouches, then goes
			const c = Math.sin(Math.PI * seg(t, J - 0.13, J + 0.03)); dot(s, [x0, y0 + r * 0.38 * c, r], { sx: 1 + 0.32 * c, sy: 1 - 0.4 * c });
		} else {
			const T = 3 - J, h = 360, dy = BUB[1] - y0, g = ((Math.sqrt(2 * h) + Math.sqrt(2 * (h + dy))) / T) ** 2, k = t - J, v = -Math.sqrt(2 * g * h);
			const vy = v + g * k, vx = (CX - x0) / T, st = clamp(Math.hypot(vx, vy) / 9000, 0, 0.35);
			dot(s, [mix(x0, CX, k / T), y0 + v * k + (g * k * k) / 2, mix(r, 30, k / T)], { ang: Math.atan2(vy, vx), sx: 1 + st, sy: 1 - st * 0.6 });
		}
	}

	/* --- 3–4: the bubble ------------------------------------------------------------------------------- */
	const HITS = [[3.25, 2.76], [3.5, -0.60], [3.75, 1.47]]; // time, direction
	function bubble(t, s) {
		dark(s); s.mode = 2; const [cx, cy, R] = BUB, r = mix(30, 46, outCubic(seg(t, 3, 3.12)));
		const reach = R + 40, at = ([, a]) => [cx + Math.cos(a) * reach, cy + Math.sin(a) * reach];
		const keys = [[3.05, [cx, cy]], ...HITS.map((h) => [h[0], at(h)]), [3.88, [cx, cy]]];
		const pos = (u) => { let p = [cx, cy]; for (let i = 0; i + 1 < keys.length; i++) if (u >= keys[i][0]) { const k = inOutSine(seg(u, keys[i][0], keys[i + 1][0])); p = [mix(keys[i][1][0], keys[i + 1][1][0], k), mix(keys[i][1][1], keys[i + 1][1][1], k)]; } return p; };
		const p = pos(t), q = pos(t + 0.004), vx = (q[0] - p[0]) / 0.004, vy = (q[1] - p[1]) / 0.004, v = Math.hypot(vx, vy), st = clamp(v / 14000, 0, 0.3);
		HITS.forEach(([h, a], i) => {
			const push = Math.max(0, (p[0] - cx) * Math.cos(a) + (p[1] - cy) * Math.sin(a) + r + 13 - R), k = t - h;
			s.dent.set([a, Math.max(push, 0) + (k > 0 ? 62 * Math.exp(-k * 7) * Math.sin(k * 46) * (push > 0 ? 0.35 : 1) : 0), mix(0.36, 0.6, seg(push, 90, 0)), 0], i * 4);
		});
		const open = seg(t, 3.0, 3.16); s.bub = [cx, cy, R * (1 + 0.55 * (1 - spring(t - 3.0, 2.6, 13)) * 1), outCubic(open) * (1 - seg(t, 3.9, 3.97))];
		s.wave = [cx, cy, 2400 * (t - 3), 0.5 * Math.exp(-(t - 3) * 6)];
		HITS.forEach((h) => { const k = t - h[0]; if (k > 0 && k < 0.3) { const c = at(h); s.wave = [c[0], c[1], 1900 * k, 0.42 * Math.exp(-k * 8)]; } hit(s, t, h[0], 5); });
		const burst = seg(t, 3.875, 3.985), big = r * (1 + 0.25 * Math.sin(Math.PI * seg(t, 3.8, 3.9))) + 1700 * inCubic(burst);
		dot(s, [p[0], p[1], big], { ang: Math.atan2(vy, vx), sx: 1 + st * (1 - burst), sy: 1 - st * 0.55 * (1 - burst), shade: 0.75 * (1 - burst), glow: mix(1.15, 2.2, seg(t, 3.8, 3.92)) * (1 - seg(t, 3.96, 4)) });
	}

	/* --- 4–5: We design. --------------------------------------------------------------------------------- */
	/** "design" at any width between Archivo's condensed and expanded cuts. */
	function stretched(wdth) {
		const [a, b, k] = wdth < 100 ? [words['w62:design'], words['w100:design'], (wdth - 62) / 38] : [words['w100:design'], words['w125:design'], (wdth - 100) / 25];
		const glyphs = a.glyphs.map((g, i) => { const h = b.glyphs[i]; return { ch: g.ch, x: mix(g.x, h.x, k), box: g.box.map((v, n) => mix(v, h.box[n], k)), cmds: g.cmds.map((c, j) => c.map((v, n) => (n ? mix(v, h.cmds[j][n], k) : v))) }; });
		glyphs.forEach((g) => { g.path = path(g.cmds); });
		return { glyphs, x1: mix(a.x1, b.x1, k), x2: mix(a.x2, b.x2, k) };
	}
	function cursor(x, y, k = 1, press = 0) {
		ctx.save(); ctx.translate(x, y); ctx.scale(k * (1 - 0.14 * press), k * (1 - 0.14 * press)); ctx.beginPath();
		ctx.moveTo(0, 0); ctx.lineTo(0, 62); ctx.lineTo(14.5, 49); ctx.lineTo(25, 72); ctx.lineTo(36, 67); ctx.lineTo(26, 44.5); ctx.lineTo(45, 43); ctx.closePath();
		ctx.lineJoin = 'round'; ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 7; ctx.lineWidth = 7; ctx.strokeStyle = PAPER; ctx.stroke(); ctx.shadowColor = 'transparent'; ctx.fillStyle = INK; ctx.fill(); ctx.restore();
	}
	function design(t, s) {
		const D = 4.5, light = t < D, pull = light ? 0 : spring(t - 4.60, 2.1, 12) * (t > 4.6 ? 1 : 0);
		const wdth = clamp(mix(66, 121, pull), 62, 125), z = mix(338, 230, pull); words.live = stretched(wdth);
		const L = stop('live', z, BASE), color = light ? INK : PAPER, drift = 1 + 0.012 * (t - 4);
		if (!light) { dark(s); hit(s, t, D, 4); s.ca = 0.6 * Math.exp(-(t - D) * 14); }
		about(CX, 740, drift, () => {
			word('h:We', L.x + 66, BASE - mix(278, 196, pull) - 46 * spring(t - D, 3, 13), mix(196, 172, pull), color); // the frame nudges it up
			word('live', L.x, BASE, z, color, { each: (i) => {
				if (!light) return null; const t0 = 4.0 + 0.032 * i, k = t - t0, q = spring(k, 3.0, 12), up = i % 2 ? 1 : -1;
				return { dy: up * (1 - q) * 330, rot: up * (1 - q) * 0.34, alpha: seg(k, -0.012, 0.03) };
			} });
			if (light) return;
			// the outline, its points, the frame and the hand that pulls it
			const on = outCubic(seg(t, D, D + 0.1)), off = 1 - seg(t, 4.93, 5), w = words.live, k = z / 1000;
			ctx.save(); ctx.globalAlpha = 0.95 * on * off;
			w.glyphs.forEach((g) => {
				ctx.save(); ctx.translate(L.x + (g.x - w.x1) * k, BASE); ctx.scale(k, k); ctx.lineWidth = 2.6 / k; ctx.strokeStyle = RED; ctx.stroke(g.path); ctx.restore();
				let lx = -99, ly = -99; g.cmds.forEach((c) => {
					if (c[0] === 'Z') return; const px = L.x + (g.x - w.x1 + c.at(-2)) * k, py = BASE + c.at(-1) * k; if (Math.hypot(px - lx, py - ly) < 66) return; lx = px; ly = py;
					ctx.fillStyle = PAPER; ctx.strokeStyle = RED; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.rect(px - 4.5, py - 4.5, 9, 9); ctx.fill(); ctx.stroke();
				});
			});
			const pad = 34, x0 = L.x - pad, x1 = L.right + pad, y0 = BASE - 0.77 * z - pad, y1 = BASE + 0.235 * z + pad, ym = (y0 + y1) / 2, grow = outExpo(seg(t, D, D + 0.16)), mx = (x0 + x1) / 2;
			ctx.globalAlpha = off; ctx.strokeStyle = RED; ctx.lineWidth = 3; ctx.strokeRect(mix(mx, x0, grow), y0, (x1 - x0) * grow, y1 - y0);
			for (const hx of [x0, mx, x1]) for (const hy of [y0, ym, y1]) { if (hx === mx && hy === ym) continue; const q = 11 * spring(t - D - 0.03, 4, 14); ctx.fillStyle = PAPER; ctx.beginPath(); ctx.rect(mix(mx, hx, grow) - q, hy - q, 2 * q, 2 * q); ctx.fill(); ctx.stroke(); }
			ctx.font = '500 30px Plex'; const tag = `W ${Math.round(x1 - x0 - 2 * pad)}  H ${Math.round(z)}`, tw = ctx.measureText(tag).width; ctx.globalAlpha = off * on; ctx.fillStyle = RED; ctx.beginPath(); ctx.roundRect(mx - tw / 2 - 22, y1 + 26, tw + 44, 56, 12); ctx.fill(); ctx.fillStyle = PAPER; ctx.fillText(tag, mx - tw / 2, y1 + 64);
			const come = outCubic(seg(t, 4.44, 4.58)), go = inCubic(seg(t, 4.86, 5)); cursor(mix(1010, x1 - 4, come) + 60 * go, mix(1330, ym - 4, come) + 260 * go, 1.25, seg(t, 4.56, 4.6) - seg(t, 4.84, 4.88)); ctx.restore();
		});
		// the full stop falls into place last, and bounces once
		const k = seg(t, 4.17, 4.30), b = t - 4.30, bounce = b > 0 && b < 0.15 ? 74 * Math.sin((Math.PI * b) / 0.15) : 0, sq = b > 0 ? 0.34 * Math.exp(-b * 26) + 0.2 * Math.exp(-Math.max(0, b - 0.15) * 26) * (b > 0.15) : 0;
		const [x, y, r] = zoom(L.dot, CX, 740, drift); if (t >= 4.17) dot(s, [x, y - (1 - k * k) * 720 - bounce + r * sq, r], { sx: 1 + sq, sy: 1 - sq, glow: light ? 0 : 0.8 });
	}

	/* --- 5–6: We develop. ------------------------------------------------------------------------------------ */
	const CODE = `import { ideas } from 'you';|import { design, code, ink } from '@nawora';||export async function build(brand) {|  const site  = await design(brand);|  const store = await code(site, { pay: true });|  const erp   = await code.erp({ pos, crm, hrm });||  return launch([site, store, erp], {|    fast: true,|    secure: true,|    printed: await ink(brand),|  });|}||watch(visits, (visit) => {|  if (visit.ready) {|    greet(visit);|    sell(visit);|  }|});||git commit -m 'make it better'|git push origin live|✓ 128 checks passed|✓ deployed to production`.split('|');
	const TINT = /('[^']*'|✓.*$)|\b(import|export|from|async|function|const|await|return|if|git|true)\b|([{}()[\];,.=>]+)/g;
	function code(t) {
		ctx.font = '500 33px Plex'; const cw = ctx.measureText('m').width, typed = (t - 4.86) * 900, y0 = 172 - (t - 5) * 90; let n = 0;
		CODE.forEach((line, i) => {
			const y = y0 + i * 62, show = clamp(typed - n, 0, line.length); n += line.length * 0.55; if (show <= 0) return;
			const mid = Math.abs(y - 720), a = 0.34 * seg(mid, 285, 440) * seg(y, 60, 220) * (1 - seg(y, 1300, 1640)); if (a <= 0.01) return;
			ctx.globalAlpha = a; let c = 0;
			const put = (str, col) => { const cut = str.slice(0, Math.max(0, Math.ceil(show) - c)); ctx.fillStyle = col; ctx.fillText(cut, 92 + c * cw, y); c += str.length; };
			let last = 0; for (const m of line.matchAll(TINT)) { put(line.slice(last, m.index), PAPER); put(m[0], m[1] ? ROSE : m[2] ? '#FF4A3D' : '#B08A8A'); last = m.index + m[0].length; } put(line.slice(last), PAPER);
		});
		ctx.globalAlpha = 1;
	}
	function develop(t, s) {
		const z = 228, L = stop('h:develop', z, BASE), light = t >= 5.5, w = words['h:develop'], k = z / 1000, when = (i) => 5.0 + i * 0.0625;
		const n = clamp(Math.floor((t - 5) / 0.0625) + 1, 0, 7), edge = (i) => (i <= 0 ? L.x : L.x + (w.glyphs[i - 1].x + w.glyphs[i - 1].box[2] - w.x1) * k) + 24;
		const x = mix(edge(n - 1), edge(n), outExpo(seg(t, when(n - 1), when(n - 1) + 0.04))), top = BASE - 0.79 * z, low = BASE + 0.1 * z;
		if (!light) { dark(s); code(t); s.lamp = [x, (top + low) / 2, 0, 0.55]; } else hit(s, t, 5.5, 4);
		const color = light ? INK : PAPER, d = light ? 1 + 0.02 * (t - 5.5) : 1;
		about(CX, 740, d, () => {
			word('h:We', L.x + 100, BASE - 206, 172, color);
			word('h:develop', L.x, BASE, z, color, { each: (i) => { const q = t - when(i); return q < 0 ? { alpha: 0 } : { dy: 26 * Math.exp(-q * 45), alpha: seg(q, -0.001, 0.02) }; } });
			if (t < 5.6) { // the caret drops into the full stop
				const f = light ? outExpo(seg(t, 5.5, 5.6)) : 0, [dx, dy, r] = L.dot, hw = mix(9, r, f), cx = mix(x, dx, f);
				ctx.save(); if (!light) { ctx.shadowColor = RED; ctx.shadowBlur = 38; } ctx.fillStyle = RED; ctx.beginPath(); ctx.roundRect(cx - hw, mix(top, dy - r, f), 2 * hw, mix(low - top, 2 * r, f), Math.min(hw, 9 + f * r)); ctx.fill(); ctx.restore();
			}
		});
		if (t >= 5.6) { const q = t - 5.6, sq = 0.26 * Math.exp(-q * 17) * Math.cos(q * 42), p = zoom(L.dot, CX, 740, d); dot(s, [p[0], p[1] + p[2] * sq, p[2]], { sx: 1 + sq, sy: 1 - sq }); }
	}

	/* --- 6–7: We print. ---------------------------------------------------------------------------------------- */
	const PZ = 362, PL = stop('h:print', PZ, BASE + 14);
	function register(x, y, r, a) { ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.moveTo(x - r * 1.75, y); ctx.lineTo(x + r * 1.75, y); ctx.moveTo(x, y - r * 1.75); ctx.lineTo(x, y + r * 1.75); ctx.stroke(); ctx.restore(); }
	function print(t, s) {
		s.mode = 3; const k = seg(t, 6.0, 6.5), z = 1 + 0.02 * Math.max(0, t - 6.5);
		s.press = [mix(0.0, 1, seg(t, 6.09, 6.40)), mix(74, 9, outCubic(seg(t, 6.06, 6.5))), 74 * (1 - inOut(k)) + 9 * Math.exp(-Math.max(0, t - 6.5) * 9) * Math.cos((t - 6.5) * 60) * (t > 6.5), seg(t, 6.44, 6.5)];
		hit(s, t, 6, 7); hit(s, t, 6.5, 8);
		const a = outCubic(seg(t, 6.3, 6.45)), f = focus(t, 6.42, 0.1);
		if (t > 6.42) about(PL.x + 230, BASE - 300, f.s, () => word('h:We', PL.x + 112, BASE - 270, 214, INK, { blur: f.blur * 0.6 }));
		for (const [x, y] of [[96, 300], [984, 300], [96, 1130], [984, 1130]]) { ctx.save(); ctx.translate(x, y); ctx.rotate((1 - a) * 1.6); ctx.translate(-x, -y); register(x, y, 21, a); ctx.restore(); }
		[['C', '#00A3DA'], ['M', '#E5007E'], ['Y', '#FFDD00'], ['K', '#0B0809'], ['N', RED]].forEach(([n, c], i) => {
			const q = spring(t - 6.28 - i * 0.035, 3.6, 13), x = CX + (i - 2) * 92; if (q <= 0) return;
			ctx.save(); ctx.translate(x, 1130); ctx.scale(q, q); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, 0, 31, 0, TAU); ctx.fill(); ctx.font = '500 27px Plex'; ctx.fillStyle = n === 'Y' ? INK : PAPER; ctx.textAlign = 'center'; ctx.fillText(n, 0, 9.5); ctx.restore();
		});
		// the red dot is stamped on the beat, then drops off the page
		if (t >= 6.42) {
			const q = seg(t, 6.42, 6.5), b = t - 6.5, sq = b > 0 ? 0.3 * Math.exp(-b * 20) * Math.cos(b * 44) : 0, fall = Math.max(0, t - 6.84), [x, y, r] = PL.dot;
			const c = Math.sin(Math.PI * seg(t, 6.76, 6.86));
			dot(s, [mix(x, CX, inOutSine(seg(t, 6.84, 7))), y + r * sq - 30 * c + 24000 * fall * fall, r * mix(4.2, 1, q * q)], { sx: 1 + sq, sy: 1 - sq, alpha: seg(t, 6.42, 6.45) });
			if (b > 0 && b < 0.4) { ctx.save(); ctx.globalAlpha = 0.55 * (1 - b / 0.4) ** 2; ctx.strokeStyle = RED; ctx.lineWidth = 7 * (1 - b / 0.4); ctx.beginPath(); ctx.arc(x, y, r * (1.2 + 6 * outCubic(b / 0.4)), 0, TAU); ctx.stroke(); ctx.restore(); }
		}
	}

	/* --- 7–9.5: the hill ------------------------------------------------------------------------------------------ */
	const ICON = {
		web: () => { ctx.roundRect(-34, -27, 68, 54, 9); ctx.moveTo(-34, -9); ctx.lineTo(34, -9); ctx.moveTo(-22, -18); ctx.lineTo(-20, -18); ctx.moveTo(-12, -18); ctx.lineTo(-10, -18); },
		app: () => { ctx.roundRect(-20, -35, 40, 70, 9); ctx.moveTo(-5, 24); ctx.lineTo(5, 24); },
		erp: () => { ctx.moveTo(-32, 30); ctx.lineTo(32, 30); ctx.roundRect(-28, 2, 13, 28, 3); ctx.roundRect(-7, -14, 13, 44, 3); ctx.roundRect(14, -32, 13, 62, 3); },
		social: () => { ctx.moveTo(0, 28); ctx.bezierCurveTo(-54, -6, -30, -44, 0, -16); ctx.bezierCurveTo(30, -44, 54, -6, 0, 28); },
		print: () => { ctx.moveTo(-19, -10); ctx.lineTo(-19, -33); ctx.lineTo(19, -33); ctx.lineTo(19, -10); ctx.roundRect(-34, -10, 68, 31, 8); ctx.rect(-19, 8, 38, 26); },
	};
	const PILLS = [['Websites', 'web'], ['Mobile apps', 'app'], ['ERP & POS', 'erp'], ['Social media', 'social'], ['Print & signage', 'print']].map(([label, icon], i) => ({ label, icon, at: i ? 7 + i * 0.5 : 7.1 }));
	function pill({ label, icon }, x, y, rot, pulse) {
		const z = 77, tw = width(`p:${label}`, z), h = 150, w = tw + 236, r = h / 2;
		ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1 + pulse, 1 + pulse);
		const g = ctx.createLinearGradient(0, -r, 0, r); g.addColorStop(0, '#F4483C'); g.addColorStop(0.5, '#DB2030'); g.addColorStop(1, '#A80F22');
		ctx.save(); ctx.shadowColor = 'rgba(255,60,50,.55)'; ctx.shadowBlur = 60; ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(-w / 2, -r, w, h, r); ctx.fill(); ctx.restore();
		// glass: a lit rim, a soft sheen across the top, light pooling at the bottom
		ctx.save(); ctx.beginPath(); ctx.roundRect(-w / 2, -r, w, h, r); ctx.clip();
		const sh = ctx.createLinearGradient(0, -r, 0, 4); sh.addColorStop(0, 'rgba(255,236,230,.20)'); sh.addColorStop(1, 'rgba(255,236,230,.02)'); ctx.fillStyle = sh; ctx.beginPath(); ctx.roundRect(-w / 2 + 8, -r + 7, w - 16, h * 0.46, r * 0.8); ctx.fill();
		const pool = ctx.createRadialGradient(0, r * 1.5, 0, 0, r * 1.5, w * 0.48); pool.addColorStop(0, 'rgba(255,120,100,.6)'); pool.addColorStop(1, 'rgba(255,120,100,0)'); ctx.fillStyle = pool; ctx.fillRect(-w / 2, -r, w, h); ctx.restore();
		const rim = ctx.createLinearGradient(0, -r, 0, r); rim.addColorStop(0, 'rgba(255,240,235,.85)'); rim.addColorStop(0.45, 'rgba(255,200,190,.16)'); rim.addColorStop(1, 'rgba(255,170,155,.55)'); ctx.strokeStyle = rim; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.roundRect(-w / 2 + 1.3, -r + 1.3, w - 2.6, h - 2.6, r); ctx.stroke();
		ctx.save(); ctx.translate(-w / 2 + 88, 0); ctx.strokeStyle = PAPER; ctx.lineWidth = 6; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); ICON[icon](); ctx.stroke(); ctx.restore();
		word(`p:${label}`, -w / 2 + 156, 0.352 * z, z, PAPER); ctx.restore(); return w;
	}
	const PAN = [9.33, 9.56], pan = (t) => H * inOut(seg(t, ...PAN));
	function hills(t, s) {
		s.mode = 4; s.bloom = 0.03; s.vig = 0.05; s.pan = pan(t);
		const beat = PILLS.reduce((b, p, i) => (t >= p.at - 0.05 && i ? p.at - 0.05 : b), 7), k = t - beat;
		const rise = spring(t - 6.98, 2.3, 9.5), bob = beat > 7 ? 46 * Math.exp(-k * 9) * Math.sin(k * 27) : 0, Y = 1080, up = 262 * rise + bob, r = 106;
		s.hill = [Y, up, 214, 0]; const vel = beat > 7 ? Math.exp(-k * 9) * Math.cos(k * 27) : 0, sq = clamp(vel * 0.10, -0.12, 0.12);
		dot(s, [CX, Y - up + r + 30 + (1 - clamp(rise)) * 60, r], { sx: 1 - sq, sy: 1 + sq, shade: 1 });
		const PY = 580; let near = 9e9, wide = 200;
		ctx.save(); ctx.translate(0, -s.pan);
		PILLS.forEach((p, i) => {
			const from = i % 2 ? -1 : 1, next = PILLS[i + 1]?.at ?? 99, inK = t - (p.at - 0.085), outK = seg(t, next - 0.13, next - 0.01); if (inK < 0 || outK >= 1) return;
			const e = 1 - Math.exp(-inK * 24) * Math.cos(inK * 13), x = CX + from * 1150 * (1 - e) - from * 1250 * outK ** 2.6, lift = Math.abs(x - CX);
			const w = pill(p, x, PY + lift * 0.07 + 6 * Math.sin(t * 3), ((x - CX) / 1150) * 0.17, 0.05 * Math.exp(-Math.max(0, inK - 0.085) * 16)); if (lift < near) { near = lift; wide = w; }
		});
		ctx.restore(); s.lamp = [CX, PY, wide / 2 - 60, 0.75 * Math.exp(-near / 260)];
	}

	/* --- 9.5–11: We turn clicks ------------------------------------------------------------------------------------ */
	const HUB = [CX, 745], CLICKS = [];
	for (let i = 0, tries = 0; CLICKS.length < 150 && tries < 6000; tries++) { // spread evenly, clear of the words
		const x = 24 + 1032 * rnd(tries * 2 + 1), y = 30 + 1860 * rnd(tries * 2 + 2), r = 7 + 17 * rnd(tries + 900) ** 1.8;
		if (y > 545 && y < 905 && x > 40 && x < 1040) continue; if (CLICKS.some((c) => Math.hypot(c.x - x, c.y - y) < 46 + c.r + r)) continue;
		CLICKS.push({ x, y, r, at: 9.6 + 0.92 * rnd(i + 77) ** 0.8, go: 10.5 + 0.09 * rnd(i + 31), a: rnd(i + 8) * TAU, spin: 1.5 + 0.7 * rnd(i + 12) }); i++;
	}
	const HANDS = [[250, 380, 9.98], [850, 300, 10.11], [170, 1130, 10.23], [790, 1210, 10.36], [560, 1480, 10.05], [905, 1000, 10.30], [420, 200, 10.42]];
	function turn(t, s) {
		s.pan = 0; if (t < PAN[1]) hills(t, s); const lift = t < PAN[1] ? H - pan(t) : 0; // rides up with the page
		ctx.save(); ctx.translate(0, lift * 0.35);
		if (t < 10) {
			const z = 252, x = CX - width('h:We turn', z) / 2; word('h:We turn', x, BASE, z, INK, { each: (i) => { const k = t - (9.44 + 0.036 * i), q = spring(k, 2.5, 11); return { dy: (1 - q) * 190, rot: (1 - q) * 0.16, alpha: seg(k, 0, 0.06) }; } });
		} else if (t < 10.72) {
			const z = 312, f = focus(t, 10), out = seg(t, 10.54, 10.7); about(...HUB, f.s * (1 - 0.72 * inCubic(out)), () => word('h:clicks', CX - width('h:clicks', z) / 2, BASE + 10, z, INK, { blur: f.blur + 16 * out, alpha: 1 - out ** 1.6 })); hit(s, t, 10, 4);
		}
		ctx.restore();
		let home = 0;
		for (const c of CLICKS) {
			const k = t - c.at; if (k < 0) continue; const e = seg(t, c.go, 10.93) ** 3.1; if (e >= 1) { home++; continue; }
			const wob = 5, dx = c.x + wob * Math.sin(t * 2 + c.a) - HUB[0], dy = c.y + wob * Math.cos(t * 2 + c.a) - HUB[1], a = c.spin * e, q = 1 - e, x = HUB[0] + (dx * Math.cos(a) - dy * Math.sin(a)) * q, y = HUB[1] + (dx * Math.sin(a) + dy * Math.cos(a)) * q;
			ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(x, y, c.r * spring(k, 3.6, 13) * mix(1, 0.7, e), 0, TAU); ctx.fill();
			if (k < 0.42 && c.r > 11) { ctx.globalAlpha = 0.5 * (1 - k / 0.42) ** 2; ctx.strokeStyle = RED; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, c.r * (1 + 3.2 * outCubic(k / 0.42)), 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
		}
		for (const [x, y, at] of HANDS) { // the people behind the clicks
			const k = t - at; if (k < -0.16 || t > 10.75) continue; const come = outCubic(seg(k, -0.16, 0)), go = seg(t, 10.52, 10.72); ctx.save(); ctx.globalAlpha = come * (1 - go);
			if (k > 0 && k < 0.45) for (const m of [1, 0.55]) { const q = k / 0.45; ctx.save(); ctx.globalAlpha *= 0.9 * (1 - q) ** 1.5; ctx.strokeStyle = RED; ctx.lineWidth = 6 * (1 - q); ctx.beginPath(); ctx.arc(x, y, 12 + 96 * m * outCubic(q), 0, TAU); ctx.stroke(); ctx.restore(); }
			cursor(x + 70 * (1 - come), y + 90 * (1 - come), 1.02, Math.exp(-(((k - 0.01) / 0.045) ** 2))); ctx.restore();
		}
		if (t > 10.62) { const g = seg(t, 10.62, 10.94), wind = Math.sin(Math.PI * seg(t, 10.93, 11.02)); dot(s, [...HUB, 124 * (0.08 + 0.92 * g ** 1.7) * (1 - 0.1 * wind)], { shade: seg(t, 10.7, 10.9) }); }
	}

	/* --- 11–12: into customers. --------------------------------------------------------------------------------------- */
	const CZ = 171, CL = stop('h:customers', CZ, BASE), BIG = { x: CX, y: 745, size: 500 };
	const GRAINS = []; // the word as a grid of dots, each bound for a dot of the N
	function seed(canvas) {
		const c = canvas.getContext('2d', { willReadFrequently: true }); canvas.width = W; canvas.height = H; const keep = ctx; ctx = c; word('h:customers', CL.x, BASE, CZ, '#fff'); ctx = keep;
		const px = c.getImageData(0, 0, W, H).data, step = 9.5, goals = mark.filter((m) => m.kind === 'dot'); let row = 0;
		for (let y = BASE - 150; y < BASE + 20; y += step * 0.866, row++) for (let x = CL.x + (row % 2) * step * 0.5; x < CL.x + CL.w; x += step) if (px[(Math.round(y) * W + Math.round(x)) * 4 + 3] > 128) GRAINS.push({ x, y });
		// left letters fill the left of the mark; within a slice, high goes to high
		const g = [...GRAINS].sort((a, b) => a.x - b.x), m = [...goals].sort((a, b) => a.x - b.x || a.y - b.y), total = m.reduce((n, d) => n + d.r * d.r, 0); let i = 0, sum = 0;
		m.forEach((d, j) => { sum += d.r * d.r; const end = j === m.length - 1 ? g.length : Math.round((sum / total) * g.length); for (; i < end; i++) { g[i].to = d; g[i].n = i; } });
		c.clearRect(0, 0, W, H); ctx = c; word('h:print', PL.x, BASE + 14, PZ, '#fff'); ctx = keep; return canvas; // and the mask for the press
	}
	const place = (m, L) => [L.x + (m.x / 100 - 0.5) * L.size, L.y + (m.y / 100 - 0.5) * L.size, (m.r / 100) * L.size];
	const GO = (g) => 11.56 + 0.10 * ((g.x - CL.x) / CL.w) + 0.05 * rnd(g.n);
	function customers(t, s) {
		dark(s); const f = focus(t, 11), melt = seg(t, 11.5, 11.56); s.ca = 0.7 * Math.exp(-(t - 11) * 14); hit(s, t, 11, 6);
		const draw = outExpo(seg(t, 11.0, 11.3)), gone = seg(t, 11.5, 11.64), z = 1 + (f.s - 1) * (1 - gone);
		ctx.save(); ctx.globalAlpha = 0.6 * (1 - gone); ctx.strokeStyle = '#F03A3A'; ctx.lineWidth = 2.4; ctx.beginPath();
		const xh = BASE - 0.535 * CZ, a = CL.x - 4, b = CL.right + 4; for (const y of [xh, BASE + 2]) { ctx.moveTo(CX - CX * draw, y); ctx.lineTo(CX + CX * draw, y); } for (const x of [a, b]) { ctx.moveTo(x, BASE - 1100 * draw); ctx.lineTo(x, BASE + 1200 * draw); } ctx.stroke();
		ctx.fillStyle = PAPER; for (const x of [a, b]) for (const y of [xh, BASE + 2]) { const q = 6 * draw; ctx.fillRect(x - q, y - q, 2 * q, 2 * q); } ctx.restore();
		word('h:into', CL.x + 2, BASE - 150, 116, PAPER, { alpha: 0.72 * (1 - gone) * outCubic(seg(t, 11, 11.08)), each: () => ({ dy: -40 * gone }) });
		if (melt < 1) about(CX, 745, z, () => word('h:customers', CL.x, BASE, CZ, PAPER, { blur: f.blur, alpha: 1 - melt ** 3 }));
		// the red dot: from the gathered ball to the full stop, then up to its place in the N
		const [rx, ry, rr] = zoom(CL.dot, CX, 745, z), k = outExpo(seg(t, 11, 11.16)), red = place(mark.find((m) => m.kind === 'red'), BIG), h = inOut(seg(t, 11.62, 12));
		dot(s, [mix(mix(HUB[0], rx, k), red[0], h), mix(mix(HUB[1], ry, k), red[1], h) - 210 * Math.sin(Math.PI * h) * (1 - h * 0.4), mix(mix(124, rr, k), red[2], h)], { shade: 1 - k, glow: mix(1.7, 1.2, k) + 0.5 * h });
		if (melt > 0) assemble(t, BIG, melt);
	}
	function assemble(t, L, melt) {
		const land = new Map(); ctx.fillStyle = PAPER;
		for (const g of GRAINS) {
			const t0 = GO(g), T = 0.33, e = seg(t, t0, t0 + T), q = e < 1 ? (e < 0.5 ? 8 * e ** 4 : 1 - (-2 * e + 2) ** 4 / 2) : 1; if (e >= 1) { land.set(g.to, (land.get(g.to) ?? 0) + 1); continue; }
			const [x1, y1, r1] = place(g.to, L), bend = Math.sin(Math.PI * q), sway = (rnd(g.n + 3) - 0.5) * 420, x = mix(g.x, x1, q) + bend * sway * 0.55, y = mix(g.y, y1, q) - bend * (90 + 210 * rnd(g.n + 7));
			ctx.globalAlpha = melt; ctx.beginPath(); ctx.arc(x, y, mix(mix(6.4, 4.4, seg(t, 11.54, 11.62)), Math.min(8, r1), q), 0, TAU); ctx.fill();
		}
		ctx.globalAlpha = 1; const need = new Map(); for (const g of GRAINS) need.set(g.to, (need.get(g.to) ?? 0) + 1);
		for (const [d, n] of land) { const [x, y, r] = place(d, L); ctx.beginPath(); ctx.arc(x, y, r * Math.sqrt(n / need.get(d)), 0, TAU); ctx.fill(); }
	}

	/* --- 12–15: Nawora ---------------------------------------------------------------------------------------------------- */
	const REST = { x: CX, y: 595, size: 322 }, NZ = 186, NAME = 975;
	function logo(t, s) {
		dark(s); s.vig = 0.3; const k = t - 12, m = inOut(seg(t, 12.38, 12.6)), push = 1 + 0.011 * Math.max(0, t - 12.6), L = { x: CX, y: mix(BIG.y, REST.y, m), size: mix(BIG.size, REST.size, m) };
		const thump = 0.16 * Math.exp(-k * 9) * Math.cos(k * 24); hit(s, t, 12, 9); hit(s, t, 12.5, 6); s.ca = 0.9 * Math.exp(-k * 11) + 0.6 * Math.exp(-Math.max(0, t - 12.5) * 14) * (t >= 12.5);
		const redMark = mark.find((d) => d.kind === 'red'), rp = place(redMark, L), pulse = [13.0, 14.0].map((p) => (t > p ? t - p : 9)).reduce((a, b) => Math.min(a, b));
		s.glow = [mix(s.glow[0], rp[0], 0.35), mix(s.glow[1], 200, 0.6), 1.0 + 1.5 * Math.exp(-k * 5) + 0.25 * Math.exp(-pulse * 4), 640];
		s.wave = k < 0.9 ? [rp[0], rp[1], 1900 * k, 1.0 * Math.exp(-k * 4.2)] : [rp[0], rp[1], 1300 * pulse, 0.34 * Math.exp(-pulse * 3.4)];
		const zoomed = (p) => zoom(p, CX, 800, push);
		for (const d of mark) {
			const [x, y, r] = zoomed(place(d, L)), diag = (d.x + (100 - d.y)) / 200; // a swell that runs out from the red dot
			const swell = 0.17 * Math.exp(-(((pulse * 2.1 - (1 - diag)) / 0.13) ** 2)), q = 1 + (d.kind === 'ghost' ? 0 : thump * (0.6 + 0.8 * rnd(d.x + d.y * 3)) - swell);
			if (d.kind === 'red') { const b = 1 + 0.30 * Math.exp(-pulse * 9) + 0.5 * Math.exp(-k * 8); dot(s, [x, y, r * b], { glow: 0.5 + 2.2 * Math.exp(-k * 5) + 0.9 * Math.exp(-pulse * 5) }); continue; }
			ctx.globalAlpha = d.kind === 'ghost' ? 0.2 * seg(t, 12.05, 12.3) : 1; ctx.fillStyle = PAPER; ctx.beginPath(); ctx.arc(x, y, r * q, 0, TAU); ctx.fill();
		}
		ctx.globalAlpha = 1;
		about(CX, 800, push, () => {
			if (t >= 12.5) { const f = focus(t, 12.5, 0.18); about(CX, 915, 1 + (f.s - 1) - 0.022 * (t - 12.5), () => word('logo:Nawora', CX - width('logo:Nawora', NZ) / 2, NAME, NZ, PAPER, { blur: f.blur })); }
			const parts = ['Behind', 'every', 'better', 'business.'], z = 52, sp = 0.25 * z, tot = parts.reduce((n, p) => n + width(`t:${p}`, z) + sp, -sp); let x = CX - tot / 2;
			parts.forEach((p, i) => { const q = t - (12.94 + i * 0.075), e = outCubic(seg(q, 0, 0.3)); if (q > 0) word(`t:${p}`, x, 1084 + 26 * (1 - e), z, PAPER, { alpha: 0.86 * e, blur: 10 * (1 - e) }); x += width(`t:${p}`, z) + sp; });
			const u = t - 13.5; if (u > 0) {
				const e = outExpo(seg(u, 0, 0.4)), label = 'nawora.lk'; ctx.font = '500 44px Plex'; const n = clamp(Math.ceil(u / 0.035), 0, label.length), tw = ctx.measureText(label).width, w = (tw + 92) * mix(0.3, 1, e);
				ctx.save(); ctx.globalAlpha = e; ctx.fillStyle = RED; ctx.shadowColor = 'rgba(225,37,27,.6)'; ctx.shadowBlur = 46; ctx.beginPath(); ctx.roundRect(CX - w / 2, 1162, w, 88, 44); ctx.fill(); ctx.shadowColor = 'transparent'; ctx.fillStyle = '#FFFFFF'; ctx.fillText(label.slice(0, n), CX - tw / 2, 1220); ctx.restore();
			}
		});
	}

	/* --- how many moments make each frame: more where things move fast ------------------------------------------------------ */
	const FAST = [[0.5, 0.64, 10], [1, 1.14, 10], [1.5, 1.64, 10], [2, 2.14, 10], [2.43, 2.56, 8], [2.56, 3, 26], [3, 3.86, 12], [3.86, 4, 16], [4, 4.46, 16], [4.46, 5, 9], [5, 5.5, 4], [5.5, 5.8, 10], [6, 6.42, 6], [6.42, 6.7, 12], [6.76, 7, 18], [7, 7.15, 44], [7.15, 7.4, 12], ...PILLS.slice(1).flatMap((p) => [[p.at - 0.14, p.at + 0.06, 44], [p.at + 0.06, p.at + 0.24, 8]]), [9.33, 9.38, 28], [9.38, 9.53, 72], [9.53, 9.58, 28], [9.56, 10, 10], [10, 10.16, 12], [10.16, 10.5, 6], [10.5, 10.95, 26], [10.95, 11, 6], [11, 11.2, 14], [11.5, 11.56, 6], [11.56, 12.0, 18], [12, 12.3, 10], [12.36, 12.7, 12], [12.9, 13.3, 6], [13.48, 13.8, 6]];
	const samples = (t) => FAST.reduce((n, [a, b, k]) => (t >= a - 1e-6 && t < b ? Math.max(n, k) : n), 3);

	function draw(t) {
		ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.filter = 'none'; ctx.textAlign = 'left'; ctx.clearRect(0, 0, W, H); const s = fresh(t);
		(t < 2 ? opening : t < 3 ? websites : t < 4 ? bubble : t < 5 ? design : t < 6 ? develop : t < 7 ? print : t < 9.44 ? hills : t < 11 ? turn : t < 12 ? customers : logo)(t, s);
		return s;
	}
	return { draw, samples, seed };
}
