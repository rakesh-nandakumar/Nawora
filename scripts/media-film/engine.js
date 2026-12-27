// Small helpers: easing, transforms, directional blur, and the spoken line with its neon pill.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const E = {
	out: (x) => 1 - (1 - x) ** 3, outX: (x) => (x >= 1 ? 1 : 1 - 2 ** (-10 * x)), in: (x) => x ** 3, io: (x) => (x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2),
	back: (x) => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2, lin: (x) => x, sine: (x) => .5 - .5 * Math.cos(Math.PI * x),
	spring: (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.exp(-6.2 * x) * Math.cos(9.5 * x) * (1 - x ** 6)),
};
/** 0..1 between a and a+d, eased. */
export const p = (t, a, d, e = E.out) => e(clamp((t - a) / d));
/** In at a, out at b. */
export const io = (t, a, b, din = .5, dout = .3) => p(t, a, din) * (1 - p(t, b, dout, E.in));
export const rnd = (seed) => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
export const el = (html, parent) => { const d = document.createElement('div'); d.innerHTML = html.trim(); const n = d.firstElementChild; parent?.append(n); return n; };
const f = (n) => Math.round(n * 1000) / 1000;
/** Position by centre: x, y, z in px; rx, ry, rz in degrees; s scale; o opacity; b blur px; bx, by directional blur px. */
export function set(n, v) {
	const o = v.o ?? 1;
	if (o <= .004) { if (n._v !== 0) { n.style.display = 'none'; n._v = 0; } return; }
	if (n._v !== 1) { n.style.display = ''; n._v = 1; }
	n.style.opacity = o >= .996 ? '' : f(o);
	n.style.transform = `translate3d(${f(v.x ?? 0)}px,${f(v.y ?? 0)}px,${f(v.z ?? 0)}px)` + (v.pre ?? '') + (v.rx ? `rotateX(${f(v.rx)}deg)` : '') + (v.ry ? `rotateY(${f(v.ry)}deg)` : '') + (v.rz ? `rotateZ(${f(v.rz)}deg)` : '') + ((v.s ?? 1) !== 1 || v.sx ? `scale(${f(v.sx ?? v.s)},${f(v.sy ?? v.s ?? 1)})` : '');
	let fl = '';
	if (v.b > .4) fl += `blur(${f(v.b)}px)`;
	if (v.bx > 1) fl += `url(#bx${Math.min(20, Math.ceil(v.bx / 4))})`;
	if (v.by > 1) fl += `url(#by${Math.min(20, Math.ceil(v.by / 4))})`;
	if (n._f !== fl) { n.style.filter = fl; n._f = fl; }
}
export const filters = () => '<svg width="0" height="0" style="position:absolute">' + Array.from({ length: 20 }, (_, i) => [`<filter id="bx${i + 1}" x="-40%" y="-5%" width="180%" height="110%"><feGaussianBlur stdDeviation="${(i + 1) * 4} 0"/></filter>`, `<filter id="by${i + 1}" x="-5%" y="-30%" width="110%" height="160%"><feGaussianBlur stdDeviation="0 ${(i + 1) * 4}"/></filter>`]).flat().join('') + '</svg>';

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], k))).join(',')})`; };
export const TONE = {
	ink: { from: '#FF6F86', to: '#FFFFFF', pill: ['#FF2F55', '#FF8A6B', '#FFD0C4'], glow: '#FF2448', word: '#FFFFFF', head: '#FFFFFF' },
	red: { from: '#FFB3BD', to: '#FFFFFF', pill: ['#FFFFFF', '#FFE3E0', '#FFFFFF'], glow: '#FFC2C2', word: '#FFFFFF', head: '#FFFFFF' },
	paper: { from: '#F0A3AF', to: '#0A1424', pill: ['#D81836', '#FF5C70', '#D81836'], glow: '#FF5169', word: '#D81836', head: '#FF8E9B' },
};
let uid = 0;
/**
 * A spoken line. rows: arrays of words; times: when each word is spoken (film seconds).
 * pill: [first word, last word] to ring, pillAt: when; strike: same for a strike-through; dim: when it steps back; out: when it leaves.
 */
export function say(parent, { rows, times, x = 540, y, size = 112, lh = 1.06, align = 'center', tone, pill, pillAt, pillOut, strike, strikeAt, dim = 1e9, dimTo = .34, out = 1e9, weight = 640 }) {
	const T = TONE[tone], id = `p${uid++}`; let k = 0;
	const box = el(`<div class="say" style="font-size:${size}px;line-height:${lh};font-weight:${weight};text-align:${align}">${rows.map((r) => `<div class="row">${r.map((w, j) => `<span class="w" style="${pill && (k === pill[0] || k === pill[1] + 1) && j ? 'margin-left:.13em' : ''}" data-i="${k++}">${w}</span>`).join('<i> </i>')}</div>`).join('')}</div>`, parent);
	const words = [...box.querySelectorAll('.w')], W = box.offsetWidth, H = box.offsetHeight;
	const ox = align === 'center' ? x - W / 2 : x;
	const span = ([a, b]) => { const A = words[a], B = words[b]; return { l: A.offsetLeft, t: A.offsetTop, r: B.offsetLeft + B.offsetWidth, b: A.offsetTop + A.offsetHeight }; };
	let ring, line;
	if (pill) {
		const s = span(pill), px = size * .25, py = size * .015, w = s.r - s.l + px * 2, h = s.b - s.t + py * 2, m = 90, r = h / 2;
		const d = `M${m + r} ${m + h}H${m + w - r}A${r} ${r} 0 0 0 ${m + w - r} ${m}H${m + r}A${r} ${r} 0 0 0 ${m + r} ${m + h}Z`;
		ring = el(`<svg class="ring" width="${w + m * 2}" height="${h + m * 2}" style="left:${s.l - px - m}px;top:${s.t - py - m}px"><defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse">${T.pill.map((c, i) => `<stop offset="${i / 2}" stop-color="${c}"/>`).join('')}</linearGradient></defs>
			<path class="f" d="${d}" fill="${T.glow}" opacity="0"/><path class="g2" d="${d}" pathLength="1" stroke="${T.glow}" stroke-width="30" style="filter:blur(24px)"/><path class="g" d="${d}" pathLength="1" stroke="${T.glow}" stroke-width="12" style="filter:blur(6px)"/>
			<path class="c" d="${d}" pathLength="1" stroke="url(#${id})" stroke-width="${tone === 'paper' ? 5 : 6}"/><path class="h" d="${d}" pathLength="1" stroke="${T.head}" stroke-width="13" style="filter:blur(4px)"/></svg>`, box);
		ring._p = Object.fromEntries(['f', 'g', 'g2', 'c', 'h'].map((c) => [c, ring.querySelector(`.${c}`)])); ring._g = ring.querySelector('linearGradient'); ring._w = w + m * 2; ring._h = h + m * 2;
	}
	if (strike) { const s = span(strike); line = el(`<div class="strike" style="left:${s.l - 14}px;top:${s.t + (s.b - s.t) * .55}px;width:${s.r - s.l + 28}px;height:${size * .06}px;background:${T.to}"></div>`, box); }
	const inP = pill ? new Set(Array.from({ length: pill[1] - pill[0] + 1 }, (_, i) => pill[0] + i)) : new Set();
	return (t, m = {}) => {
		const go = p(t, out, .28, E.in), dm = p(t, dim, .4, E.io), live = t > times[0] - .2 && go < 1;
		set(box, { x: ox + (m.x ?? 0), y: y - H / 2 + (m.y ?? 0) - go * 70, o: live ? (1 - go) * lerp(1, dimTo, dm) : 0, by: go * 30, s: m.s ?? 1 });
		if (!live) return;
		words.forEach((w, i) => {
			const a = p(t, times[i] - .10, .5, E.outX), c = clamp((t - times[i] - .06) / .38);
			w.style.color = mix(T.from, inP.has(i) && t > pillAt ? mix2(T.to, T.word, p(t, pillAt, .3)) : T.to, c);
			set(w, { x: (1 - a) * 90, y: (1 - a) * 10, o: clamp((t - times[i] + .10) / .16), bx: (1 - a) * 34 });
		});
		if (ring) {
			const k = p(t, pillAt, .55, E.io), off = p(t, pillOut ?? 1e9, .25);
			const vis = k > 0 ? 1 - off : 0; ring.style.opacity = vis; ring.style.visibility = vis > .01 ? 'visible' : 'hidden';
			if (vis > .01) {
				const pulse = .78 + .22 * Math.sin((t - pillAt) * 5);
				for (const q of ['c', 'g', 'g2']) ring._p[q].setAttribute('stroke-dasharray', `${k} 2`);
				ring._p.g.style.opacity = .85 * pulse; ring._p.g2.style.opacity = (tone === 'paper' ? .55 : .75) * pulse; ring._p.f.setAttribute('opacity', (tone === 'paper' ? .07 : .10) * k);
				const hk = (k + p(t, pillAt + .55, 2.4, E.io)) % 1; ring._p.h.setAttribute('stroke-dasharray', `.07 .93`); ring._p.h.setAttribute('stroke-dashoffset', -(hk - .07)); ring._p.h.style.opacity = k < 1 ? 1 : .55 * (1 - p(t, pillAt + 2.4, .4));
				const an = t * 1.4, cx = ring._w / 2, cy = ring._h / 2; ring._g.setAttribute('x1', cx - Math.cos(an) * cx); ring._g.setAttribute('y1', cy - Math.sin(an) * cy); ring._g.setAttribute('x2', cx + Math.cos(an) * cx); ring._g.setAttribute('y2', cy + Math.sin(an) * cy);
			}
		}
		if (line) { const k = p(t, strikeAt, .35, E.io); line.style.transform = `scaleX(${k})`; line.style.visibility = k > 0 ? 'visible' : 'hidden'; }
	};
}
function mix2(a, b, k) { return '#' + hex(a).map((v, i) => Math.round(lerp(v, hex(b)[i], k)).toString(16).padStart(2, '0')).join(''); }
