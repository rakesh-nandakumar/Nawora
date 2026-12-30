// The launch film: an established group of companies opens its website. Scenes are written on a clock
// of 0.4 s a beat and 1.6 s a bar; SLOW stretches that clock, motion and all, into the finished film.
import { lin, model, add, mul, sub, norm, cross, len } from './engine.js';
import { word, halftone, draw, measure, letters } from './type.js';
export const SLOW = 7 / 6, BEAT = 0.4, BAR = 1.6;
// where each scene starts, in bars
const AT = { screen: 0, dot: 1, fall: 3, splash: 4, name: 6, island: 9, launch: 11, wall: 14, phone: 16, tunnel: 19, media: 23, ink: 26, plates: 27, jobs: 28, trio: 30, gallery: 32, finale: 35, wish: 40, end: 44 };
const END0 = AT.end * BAR; export const END = END0 * SLOW;
const B = (bar, beat = 0) => bar * BAR + beat * BEAT;

const RED = lin('#E1251B'), PAPER = lin('#F5F2ED'), WHITE = [0.86, 0.85, 0.83], INK = [0.011, 0.011, 0.013], DEEP = lin('#8B0D1A');
const CY = lin('#00A6E0'), MG = lin('#E4127C'), YE = lin('#FFD500'), K0 = [0.02, 0.02, 0.022], GOLD = lin('#FF9A2E');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, mixv = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
const seg = (t, a, b) => clamp((t - a) / (b - a)), sm = (t, a = 0, b = 1) => { const k = seg(t, a, b); return k * k * (3 - 2 * k); };
const outExpo = (k) => (k >= 1 ? 1 : 1 - 2 ** (-10 * k)), inExpo = (k) => (k <= 0 ? 0 : 2 ** (10 * k - 10)), outCubic = (k) => 1 - (1 - k) ** 3, inCubic = (k) => k ** 3, io = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
const outBack = (k, s = 1.9) => 1 + (s + 1) * (k - 1) ** 3 + s * (k - 1) ** 2;
const spring = (t, f = 3, d = 6) => (t <= 0 ? 0 : 1 - Math.exp(-d * t) * Math.cos(f * 6.283 * t));
const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const beatPulse = (t, k = 7) => Math.exp(-k * ((t / BEAT + 1e-6) % 1));
const shakeAt = (t, t0, amp = 0.02, d = 6) => { const k = t - t0; if (k < 0 || k > 1.2) return [0, 0]; const a = amp * Math.exp(-d * k); return [a * Math.sin(k * 91), a * Math.cos(k * 77 + 1)]; };
const LOGO = [1, 1, .635, 0, 0, 1, 1, 1, 1, .994, .359, 0, 1, 1, 1, 1, 1, .895, 0, 1, 1, 1, 1, .732, 1, .728, 1, 1, 1, 1, 0, .891, 1, 1, 1, 1, 1, 0, .359, .997, 1, 1, 1, 1, 0, 0, .635, 1, 1];

let A, P, D = {}, ENG; // aspect, portrait?, prepared data
const V = (land, port) => (P ? port : land);

export async function prepare(eng) {
	ENG = eng; A = eng.W / eng.H; P = A < 1;
	const img = async (n) => createImageBitmap(await (await fetch('assets/' + n)).blob());
	// real pages of nawora.lk
	D.pages = {};
	await Promise.all(['home', 'solutions', 'services-web-development', 'solutions-nawora-erp', 'solutions-pos-inventory', 'services-digital-marketing', 'services-branding', 'services-printing', 'about', 'cybersecurity-solutions', 'careers', 'contacts', 'services', 'industries'].map(async (n) => { const b = await img(`page-${n}.webp`); D.pages[n] = { tex: eng.image(b), w: b.width, h: b.height, bmp: b }; }));
	D.mobile = {}; // and as a phone shows them
	await Promise.all(['home', 'web', 'marketing', 'printing'].map(async (n) => { const b = await img(`mobile-${n}.webp`); D.mobile[n] = { tex: eng.image(b), w: b.width, h: b.height, bmp: b }; }));
	const rr = (w, h, q) => [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].flatMap(([x, y, k]) => Array.from({ length: 13 }, (_, i) => { const a = (k + i / 12) * Math.PI / 2; return [x * (w / 2 - q) + Math.cos(a) * q, y * (h / 2 - q) + Math.sin(a) * q]; }));
	D.pill = eng.solid([rr(9.6, 2, .985)], .45, .22); D.phone = eng.solid([rr(PH.w + .5, PH.h + .5, 1.25)], .42, .2);
	D.bar = (() => { const c = new OffscreenCanvas(1000, 130), x = c.getContext('2d'); x.fillStyle = '#17171A'; x.fillRect(0, 0, 1000, 130); x.fillStyle = '#2B2B30'; x.beginPath(); x.roundRect(60, 22, 880, 86, 43); x.fill(); x.fillStyle = '#E1251B'; x.beginPath(); x.arc(392, 65, 13, 0, 7); x.fill(); x.fillStyle = '#F5F2ED'; draw(x, 'nawora.lk', 420, 80, 46, { wght: 700, wdth: 104 }); return eng.image(c); })();
	D.solid = (text, cap, o, depth = .16, r = .018) => { const k = text + cap + JSON.stringify(o); return (D.solids ||= {})[k] ||= letters(text, cap, o).map((l) => ({ ...l, s: l.shapes.length ? eng.solid(l.shapes, cap * depth, cap * r, true) : null })); };
	D.art = {}; for (const n of ['press', 'cards', 'signage', 'packaging', 'weddings']) D.art[n] = await img(n + '.webp');

	// LED wall: the words are lit pixels
	D.ledW = V(150, 72); D.ledH = V(84, 128);
	D.led = halftone(D.ledW, D.ledH, (x, w, h) => { const o = { wdth: V(100, 84), align: .5, track: .02 }; if (P) { const s = w * .92 / measure('LANKA', 1, o); ['SRI', 'LANKA'].forEach((l, i) => draw(x, l, w / 2, h / 2 + (i - .5) * s * .92 + s * .343, s, o)); } else { const s = w * .84 / measure('SRI LANKA', 1, o); draw(x, 'SRI LANKA', w / 2, h / 2 + s * .343, s, o); } });

	// the sea, and the name standing up out of it
	D.sx = V(250, 170); D.sz = V(190, 230); D.sp = 0.5;
	D.word = halftone(D.sx, D.sz, (x, w, h) => { const o = { wdth: V(118, 62) }; const px = w / D.sx; const W = V(90, 40) * px; const s = W / measure('Nawora', 1, o); draw(x, 'Nawora', w / 2, h / 2 + s * .34, s, { ...o, align: .5 }); }, 6);
	// Sri Lanka: x east, z south, 1 degree = 9 units
	const polys = await (await fetch('assets/sri-lanka.json')).json(); const S = 9.2, cx = 80.75, cy = 7.85;
	const inside = (x, y, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
	D.map = []; const g = 0.27; // hexagonal packing
	for (let r = 0; r * g * .866 < 38; r++) for (let q = 0; q * g < 24; q++) { const x = -12 + q * g + (r % 2) * g / 2, z = -19 + r * g * .866, lo = cx + x / S / .99, la = cy - z / S; if (!polys.some((p) => inside(lo, la, p))) continue;
		const hill = 2.6 * Math.exp(-(((lo - 80.72) / .28) ** 2 + ((la - 6.98) / .3) ** 2)) + .55 * Math.exp(-(((lo - 80.8) / .75) ** 2 + ((la - 7.1) / .8) ** 2)) + .5 * Math.exp(-(((lo - 80.45) / .16) ** 2 + ((la - 6.4) / .16) ** 2));
		D.map.push([x, hill + hash(q * 31 + r * 7) * .1, z]); }
	D.pin = [(79.9 - cx) * S * .99, 0, (cy - 7.05) * S];

	// icons for Media: points inside a drawing, all with the same count
	const N = D.icoN = 1500;
	const icon = (paint) => { const n = 200, m = halftone(n, n, (x, w) => { x.scale(w / 100, w / 100); paint(x); }, 2); const pts = []; let step = 1; // choose a hex pitch that gives about N/3 points per layer
		const at = (x, y) => m[clamp(Math.round(y * 2), 0, n - 1) * n + clamp(Math.round(x * 2), 0, n - 1)]; let pick = [];
		for (let g = 1.2; g < 7; g += .04) { pick = []; for (let r = 0; r * g * .866 < 100; r++) for (let q = 0; q * g < 100; q++) { const x = q * g + (r % 2) * g / 2, y = r * g * .866; if (at(x, y) > .5) pick.push([x, y]); } step = g; if (pick.length <= N / 3) break; }
		for (let i = 0; i < N; i++) { const p = pick[i % pick.length], l = Math.floor(i / pick.length); pts.push(l > 2 ? [p[0] / 10 - 5, 5 - p[1] / 10, 0, 0] : [p[0] / 10 - 5, 5 - p[1] / 10, (l - 1) * step * .085, step * .052]); }
		return pts; };
	const poly = (x, p) => { x.beginPath(); p.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fill(); };
	const dots = LOGO.map((r, i) => [(i % 7) * 1.4286 - 4.286, 4.286 - Math.floor(i / 7) * 1.4286, 0, .69 * r]).filter((p) => p[3]);
	D.icons = {
		play: icon((x) => { x.lineJoin = 'round'; x.lineWidth = 12; x.beginPath(); x.moveTo(27, 17); x.lineTo(83, 50); x.lineTo(27, 83); x.closePath(); x.stroke(); x.fill(); }),
		heart: icon((x) => { x.beginPath(); x.moveTo(50, 90); x.bezierCurveTo(5, 58, 2, 40, 5, 28); x.bezierCurveTo(12, 6, 40, 6, 50, 28); x.bezierCurveTo(60, 6, 88, 6, 95, 28); x.bezierCurveTo(98, 40, 95, 58, 50, 90); x.fill(); }),
		bars: icon((x) => { [[8, 62], [30, 46], [52, 30], [74, 8]].forEach(([a, y]) => x.fillRect(a, y, 17, 92 - y)); }),
		search: icon((x) => { x.lineWidth = 13; x.beginPath(); x.arc(42, 42, 29, 0, 7); x.stroke(); x.lineWidth = 16; x.lineCap = 'round'; x.beginPath(); x.moveTo(66, 66); x.lineTo(87, 87); x.stroke(); }),
		n: Array.from({ length: N }, (_, i) => dots[i % dots.length]), // the balls fuse into the mark's own dots
	};
	// the three company marks as balls: [x, y, r, red]
	const outlines = (d) => { const ls = []; let x = 0, y = 0; for (const [, c, a] of d.matchAll(/([MLHVZ])([^MLHVZ]*)/g)) { const n = (a.match(/-?\d*\.?\d+/g) || []).map(Number); if (c === 'Z') continue; if (c === 'M') ls.push([]); if (c === 'H') [x] = n; else if (c === 'V') [y] = n; else [x, y] = n; ls.at(-1).push([x, y]); }
		const cr = (l, i) => { const [a, b, c] = [-1, 0, 1].map((k) => l[(i + k + l.length) % l.length]); return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); };
		return ls.map((l) => (l.reduce((s, [x, y], i) => { const [q, w] = l[(i + 1) % l.length]; return s + x * w - q * y; }, 0) > 0 ? l.reverse() : l)).map((l) => l.filter((_, i) => cr(l, i) < 0)); }; // counter-clockwise once y points up; the sliver of a notch the flat logo hides behind its dots would look like a crack in the round, so it is closed
	const mark = async (f) => { const doc = new DOMParser().parseFromString(await (await fetch('brand/' + f)).text(), 'image/svg+xml'), o = []; const gy = /translate\(0 ([\d.]+)\)/.exec(doc.querySelector('g')?.getAttribute('transform') || '')?.[1] || 0;
		for (const c of doc.querySelectorAll('circle')) { const a = (k) => +c.getAttribute(k); if (c.getAttribute('fill-opacity')) continue; const red = /^#(E1251B|D81836)/.test(c.getAttribute('fill') || ''); o.push([a('cx') / 10 - 5, 5 - (a('cy') + +gy) / 10, a('r') / 10, red]); }
		for (const p of doc.querySelectorAll('path')) { const red = p.getAttribute('fill') === '#D81836', path = new Path2D(p.getAttribute('d')), c = new OffscreenCanvas(1, 1).getContext('2d'), g = 1.9, r = .12;
			if (!red) { o.solid = eng.solid(outlines(p.getAttribute('d')).map((l) => l.map(([x, y]) => [x / 10 - 5, 5 - (y + +gy) / 10])), .8, .3); continue; } // Printing's finished half: one solid, as deep as the row of balls it meets
			for (let y = g / 2; y < 100; y += g) for (let x = g / 2; x < 100; x += g) if (c.isPointInPath(path, x, y)) o.push([x / 10 - 5, 5 - (y + +gy) / 10, r, red]); }
		return o; };
	D.marks = [await mark('nawora-symbol-on-dark.svg'), await mark('nawora-media-symbol-on-dark.svg'), await mark('nawora-printing-symbol-on-dark.svg')];

	// the site as a wall of balls: page tops sampled to pixels
	D.px = V(192, 96); D.py = V(108, 170);
	D.walls = V(['home', 'services-digital-marketing', 'services-printing', 'solutions-nawora-erp', 'home'].map((n) => D.pages[n]), ['home', 'web', 'marketing', 'printing', 'home'].map((n) => D.mobile[n])).map((p) => { const c = new OffscreenCanvas(D.px, D.py), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; const s = p.w / D.px, w = D.px * s, h = D.py * s; x.drawImage(p.bmp, 0, 0, w, h, 0, 0, D.px, D.py); const d = x.getImageData(0, 0, D.px, D.py).data, o = new Float32Array(D.px * D.py * 3); for (let i = 0; i < D.px * D.py; i++) for (let k = 0; k < 3; k++) o[i * 3 + k] = (d[i * 4 + k] / 255) ** 2.2; return o; });

	// art for the print shader: rgb, cover-fitted to the frame
	const cover = (paint) => { const c = new OffscreenCanvas(V(1920, 1080), V(1080, 1920)), x = c.getContext('2d'); x.fillStyle = '#F5F2ED'; x.fillRect(0, 0, c.width, c.height); paint(x, c.width, c.height); return eng.image(c); };
	const fit = (x, b, w, h, k = 1, ox = .5, oy = .5) => { const s = Math.max(w / b.width, h / b.height) * k; x.drawImage(b, (w - b.width * s) * ox, (h - b.height * s) * oy, b.width * s, b.height * s); };
	const big = (x, w, h, text, col, o) => { const s = Math.min(w * .86 / measure(text, 1, o), h * V(.62, .3) / .7); x.lineJoin = 'round'; x.lineWidth = s * .13; x.fillStyle = x.strokeStyle = '#F5F2ED'; draw(x, text, w / 2, h / 2 + s * .345, s, { ...o, align: .5 }); x.stroke(); x.fillStyle = col; draw(x, text, w / 2, h / 2 + s * .345, s, { ...o, align: .5 }); };
	D.print = {
		press: cover((x, w, h) => { x.filter = 'contrast(1.02) saturate(1.5) brightness(1.18)'; fit(x, D.art.press, w, h, V(1, 1), .22, V(.35, .5)); }),
	};
	[['cards', 'CARDS', 100, '#00A6E0'], ['signage', 'SIGNAGE', 80, '#0B0B0B'], ['packaging', 'PACKAGING', 66, '#E4127C'], ['weddings', 'WEDDINGS', 74, '#E1251B']].forEach(([k, s, wd, col]) => { D.print[k] = cover((x, w, h) => { x.filter = 'saturate(1.5) contrast(1.15)'; fit(x, D.art[k], w, h, V(1.12, 1.15), .5, .62); x.filter = 'none'; big(x, w, h, s, col, { wdth: V(wd, 62) }); }); });
}

// --- helpers for type standing in the scene ---
const say = (text, pos, height, o = {}) => { const w = word(ENG, text, { wdth: o.wdth ?? 112, wght: o.wght ?? 900, track: o.track ?? -.01, halo: o.halo, line: o.line }); ENG.panel({ type: 1, tex: w.tex, col: [...(o.col || PAPER), 1], gain: o.gain ?? 1, top: o.top, m: model(pos, o.rot || [0, 0, 0], [height * w.aspect * (o.sx ?? 1), height]) }); return height * w.aspect; };
/** Height that makes the word `width` wide. */
const sized = (text, width, o = {}) => width / word(ENG, text, { wdth: o.wdth ?? 112, wght: o.wght ?? 900, track: o.track ?? -.01 }).aspect;
/** A word of solid letters. each(i, x) says how letter i stands: { p: position, s: size, rx, ry }, or nothing to leave it out. */
const stand = (text, cap, o, each, col = WHITE) => D.solid(text, cap, o).forEach((l, i) => { const q = l.s && each(i, l.x); if (!q || q.s <= 0) return; const m = model(q.p, [q.rx || 0, q.ry || 0, 0], [q.s, q.s]); for (const k of [8, 9, 10]) m[k] *= q.s; ENG.put(l.s, m, col); });
/** Which company this is, and what it does: stays at the top for the whole chapter. */
const tag = (t0, t1, title, line) => (x, w, h, t) => { const k = outExpo(seg(t, t0 + .1, t0 + .7)) * (1 - inCubic(seg(t, t1 - .25, t1))); if (k <= 0) return;
	const s = V(h * .034, w * .04), o = { wdth: 108, wght: 800, track: .03 }, s2 = s * .82, o2 = { wdth: 102, wght: 500, track: .005 }, tw = Math.max(measure(title, s, o) + s * 1.1, measure(line, s2, o2)), bw = tw + s * 2.4, bh = s * 3.7, y = V(h * .06, h * .115) - (1 - k) * s;
	x.save(); x.globalAlpha = k; x.fillStyle = 'rgba(9,9,10,.9)'; x.beginPath(); x.roundRect(w / 2 - bw / 2, y, bw, bh, s * .95); x.fill(); const t1w = measure(title, s, o) + s * 1.1; x.fillStyle = '#E1251B'; x.beginPath(); x.arc(w / 2 - t1w / 2 + s * .36, y + s * 1.3, s * .34, 0, 7); x.fill(); x.fillStyle = '#FFFFFF'; draw(x, title, w / 2 - t1w / 2 + s * 1.1, y + s * 1.64, s, o); x.fillStyle = '#CFCAC4'; draw(x, line, w / 2, y + s * 2.95, s2, { ...o2, align: .5 }); x.restore(); };
const viewW = (dist, fov) => 2 * dist * Math.tan(fov * Math.PI / 360) * A;

// ---------------------------------------------------------------- 1. a place, on an LED wall
function screen(t, e) {
	const k = io(seg(t, 0.02, 1.02)), w = D.ledW, h = D.ledH, full = h / 2 / Math.tan(20 * Math.PI / 180) * V(1.02, 1);
	const d = Math.exp(mix(Math.log(5), Math.log(full), k));
	const ex = mix(V(-38, -14), 0, k), ey = mix(V(13, 9), 0, k), rad = Math.min(w, d * 1.3 * Math.max(A, .7) + 8);
	for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
		const x = i - w / 2 + .5, y = h / 2 - j - .5; if (Math.abs(x - ex) > rad || Math.abs(y - ey) > rad / A + 6) continue;
		const on = D.led[j * w + i], n = hash(i * 7.3 + j * 131.7 + Math.floor(t * 15) * .77);
		const scan = Math.exp(-(((x - ex + y * .3) - (t * 160 - 60)) ** 2) / 90), v = on * (0.8 + .3 * n) * sm(t, 0, .12) + .035 + scan * .5 * (1 - on);
		const z = -.6 * Math.sin(x * .12 + y * .1 + t * 5) * (1 - k);
		const cr = .16 + .1 * on;
		e.ball(x - .3, y, z, cr, [1, .03, .02], 0, v * 5.2); e.ball(x, y, z, cr, [.05, 1, .08], 0, v * 3.1); e.ball(x + .3, y, z, cr, [.03, .12, 1], 0, v * 6.2);
	}
	return { cam: { eye: [ex + V(3, 1) * (1 - k), ey - 2 * (1 - k), d], at: [ex, ey, 0], fov: 40, aperture: .1 * (1 - k) + .001, focus: d }, post: { bloom: .55, ca: .03, vig: .5, zoom: .05 * (1 - k), flash: .0, wipe: 0, shake: shakeAt(t, 0, .015) } };
}

// the print shader: four plates, four screen angles, inks that multiply on paper
const INKS = { name: 'inks', fs: `in vec2 uv;out vec4 o;uniform sampler2D uT0;uniform vec2 uRes,uJit,uC;uniform float uW,uT,uZoom,uLpi,uRot,uSharp;uniform vec4 uOn;uniform vec4 uOx,uOy;uniform vec3 uPaper;uniform float uFlat;
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float plate(vec2 p,float ang,vec4 pick,out float ton){if(dot(pick,uOn)<.5)return 0.;float c=cos(ang),s=sin(ang);mat2 R=mat2(c,-s,s,c);vec2 g=R*p*uLpi;float best=0.;float aspect=uRes.x/uRes.y;
 float r2=0.;vec2 b=floor(g);
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 cell=b+.5+vec2(i,j);vec2 q=transpose(R)*cell/uLpi;vec2 tuv=vec2(q.x/aspect,q.y)+.5;vec3 rgb=textureLod(uT0,vec2(tuv.x,1.-tuv.y),max(0.,log2(1080./uLpi)-1.5)).rgb;
  rgb=clamp(rgb/vec3(.965,.955,.935),0.,1.);float k=1.-max(rgb.r,max(rgb.g,rgb.b));vec3 cmy=k>.985?vec3(0.):(1.-rgb-k)/(1.-k);k=smoothstep(.22,1.02,k);vec4 v=vec4(cmy*(1.-.15*k),k);float a=clamp(dot(v,pick),0.,1.);
  float r=sqrt(a/3.14159)*1.12+(a>.6?(a-.6)*.42:0.);if(a<.02)r=0.;float e=.55*uLpi/uRes.y/uZoom*1.2;best=max(best,1.-smoothstep(r-e,r+e,length(g-cell)));}
 return best;}
void main(){
 float asp=uRes.x/uRes.y;vec2 p=(uv+uJit/uRes-.5)*vec2(asp,1.);float c=cos(uRot),s=sin(uRot);p=mat2(c,-s,s,c)*p/uZoom+uC;
 float tn;vec4 a;
 a.x=plate(p-vec2(uOx.x,uOy.x),.2618,vec4(1,0,0,0),tn)*uOn.x;a.y=plate(p-vec2(uOx.y,uOy.y),1.309,vec4(0,1,0,0),tn)*uOn.y;
 a.z=plate(p-vec2(uOx.z,uOy.z),0.,vec4(0,0,1,0),tn)*uOn.z;a.w=plate(p-vec2(uOx.w,uOy.w),.7854,vec4(0,0,0,1),tn)*uOn.w;
 float gr=h2(floor(p*900.))*.03;
 vec3 col=uPaper-gr;col*=mix(vec3(1.),lin(vec3(0.,.65,.90)),a.x*.97);col*=mix(vec3(1.),lin(vec3(.91,.08,.48)),a.y*.97);col*=mix(vec3(1.),lin(vec3(1.,.85,.02)),a.z*.97);col*=mix(vec3(1.),vec3(.01),a.w);
 o=vec4(col*uW,uW);}` };
const inks = (tex, u) => ({ ...INKS, u: { uT0: tex, uC: [0, 0], uZoom: 1, uLpi: 60, uRot: 0, uSharp: 1, uOn: [1, 1, 1, 1], uOx: [0, 0, 0, 0], uOy: [0, 0, 0, 0], uPaper: PAPER, uFlat: 0, ...u } });

// ---------------------------------------------------------------- 2. it started with one dot
const DOTR = .686 * .5;
function oneDot(t, e) {
	const u = t - B(AT.dot), W = viewW(12, 40);
	const look = { cam: { eye: [Math.sin(u * 1.1) * .8, .2, 12 - u * .4], at: [0, 0, 0], fov: 40, aperture: .02, focus: 12 }, envLo: [.01, .01, .012], envHi: [.05, .05, .055], post: { bloom: .9, ca: .02, vig: .5, shake: shakeAt(t, B(AT.dot, 4), .016) } };
	if (u < 4 * BEAT) {
		const a = outExpo(seg(u, 0, .35)), o = { wdth: mix(62, 118, outExpo(seg(u, 0, .7))) | 0 };
		if (P) { const h = sized('STARTED', W * .84, { wdth: 100 }), b = outExpo(seg(u, BEAT * 1.5, BEAT * 1.5 + .5)); say('IT', [0, h * 1.24, 0], h, { wdth: 100 }); say('STARTED', [0, 0, mix(2, 0, a)], h, { wdth: 100 }); if (b > 0) say('WITH', [0, -h * 1.24 - (1 - b) * 2, 0], h * (.4 + .6 * b), { wdth: 100 }); }
		else { const h = sized('IT STARTED WITH', W * .88, { wdth: 104 }); say('IT STARTED WITH', [0, 0, mix(3, 0, a)], h, { wdth: 104 }); }
		return look;
	}
	// ONE D(o)T: the O is the dot
	const v = u - 4 * BEAT, s = spring(v, 2.2, 8), o = { wdth: 118, track: 0 }, row = V(2, 2.7);
	const hh = V(sized('ONE D', W * .52, o), sized('ONE', W * .8, o)), gap = hh * .08;
	const fall = v > 1.2 ? (v - 1.2) ** 2 * 85 : 0, dy = -fall * .55;
	const R = hh * .5;
	let dotX = 0, dotY = 0;
	if (P) { const wD = hh * word(ENG, 'D', o).aspect, wT = hh * word(ENG, 'T', o).aspect, tot = wD + wT + 2 * R + 2 * gap; say('ONE', [0, hh * .62, 0], hh, o); say('D', [-tot / 2 + wD / 2, -hh * .62, 0], hh, o); say('T', [tot / 2 - wT / 2, -hh * .62, 0], hh, o); dotX = -tot / 2 + wD + gap + R; dotY = -hh * .62; }
	else { const a = hh * word(ENG, 'ONE D', o).aspect, b = hh * word(ENG, 'T', o).aspect, tot = a + b + 2 * R + 2 * gap; say('ONE D', [-tot / 2 + a / 2, 0, 0], hh, o); say('T', [tot / 2 - b / 2, 0, 0], hh, o); dotX = -tot / 2 + a + gap + R; }
	e.ball(dotX, dotY + dy, 0, R * s, RED, 0, 1.6 + 3 * Math.exp(-v * 9));
	return { ...look, dot: [dotX, dotY + dy, .0, R], dotC: mul(RED, 1.4), glow: .5 + 1.5 * Math.exp(-v * 6) };
}

// ---------------------------------------------------------------- 3–6. the fall, the splash, the name, the island
const HIT = B(AT.splash);
const seaLook = { bgA: [.002, .002, .0025], bgB: [.006, .005, .006], envLo: [.012, .012, .015], envHi: [.13, .13, .145], key: [2.3, 2.25, 2.2], rim: [1.3, 1.3, 1.5], keyDir: [-.5, .75, .35], keyI: .42, aoR: .6, aoI: 2 };
function fall(t, e) {
	const u = seg(t, B(AT.fall), HIT), y = 140 * (1 - u ** 2.1) + .55; // height of the dot
	const cam = { eye: [Math.sin(u * 3) * 2.5, y + mix(3.4, 2.2, u), mix(8.5, 7, u)], at: [0, y - mix(.4, 1.6, u), 0], fov: mix(38, 62, u), aperture: .03, focus: 8.5, up: [Math.sin(u * 5) * .25 * (1 - u), 1, 0] };
	e.ball(0, y, 0, .8, RED, 0, 2.2);
	for (let i = 0; i < 900; i++) { const a = hash(i) * 6.283, r = 2.2 + 16 * hash(i + .5) ** 1.4, yy = hash(i + 9.1) * 150; if (Math.abs(yy - y) < 40) e.ball(Math.cos(a) * r, yy, Math.sin(a) * r, .05 + .17 * hash(i + 3.3) ** 3, WHITE, .1); }
	if (y < 125) sea(e, 0, 0, -1, .999 * sm(125 - y, 0, 95));
	return { ...seaLook, cam, dot: [0, y, 0, .8], dotC: mul(RED, 2.4), glow: .55, fog: .014, post: { bloom: .9, ca: .02 + .05 * u, vig: .6, zoom: .12 * u ** 3 } };
}
/** τ: time since the dot struck; w: how far the name has risen; front: where the dot is as it draws the name. */
function sea(e, tau, w, front, dim, lift = null) {
	const { sx, sz, sp } = D;
	for (let j = 0; j < sz; j++) for (let i = 0; i < sx; i++) {
		const x = (i - sx / 2 + .5) * sp, z = (j - sz / 2 + .5) * sp, d = Math.hypot(x, z);
		let y = .08 * Math.sin(x * .5 + tau * 1.7) * Math.cos(z * .43 - tau * 1.3);
		if (tau > 0) { const c = 13 * tau, q = d - c, amp = 2.6 * Math.exp(-d * .055) * Math.exp(-tau * .55); y += amp * Math.exp(-q * q / 9) * Math.cos(q * .95) + (q < 0 ? amp * .42 * Math.cos(q * 1.25) * Math.exp(q * .05) * Math.min(1, -q / 3) : 0); if (d < 3) y -= 1.9 * Math.exp(-d * d / 2.2) * Math.exp(-tau * 2.2) * Math.min(1, tau * 14); }
		let r = .235, c = WHITE;
		if (w > 0) { const n = w * sm(front - x, -6, 4); r = .235 * mix(1, .34, n); c = mixv(WHITE, [.05, .05, .055], n); } // behind the dot the sea goes quiet, so the name can be read
		if (dim < 1) { const k = Math.exp(-d * d / 420) * dim; if (k < .004) continue; c = mul(c, k); } // seen from the fall: a pool of light
		if (lift && lift(x, y, z, r, c, i, j)) continue;
		e.ball(x, y - .24, z, r, c);
	}
}
function splash(t, e) {
	const u = t - HIT; // slow motion, then released
	const tau = u < 1.3 ? u * .34 + .06 * (1 - Math.exp(-u * 12)) : .502 + (u - 1.3) * .34 + ((u - 1.3) ** 2) * .75;
	sea(e, tau, 0, 0, 1);
	const G = 11;
	for (let j = 0; j < 30; j++) { const a = j / 30 * 6.283 + hash(j) * .12, up = 5.6 + 2.6 * hash(j + 5); for (let i = 0; i < 16; i++) { const f = i / 15, vr = 2.6 + 1.9 * f, vy = up * (.32 + .68 * f), x = 1 + vr * tau, y = vy * tau - G * tau * tau / 2; if (y < -.4) continue; e.ball(Math.cos(a) * x, y, Math.sin(a) * x, mix(.21, .07, f) * (i === 15 ? 2.1 : 1), WHITE); } }
	for (let i = 0; i < 700; i++) { const a = hash(i + .2) * 6.283, vr = 1 + 8 * hash(i + 1.7), vy = 3 + 9 * hash(i + 2.9), y = vy * tau - G * tau * tau / 2; if (y < -.3) continue; e.ball(Math.cos(a) * vr * tau, y, Math.sin(a) * vr * tau, .03 + .13 * hash(i + 8) ** 2, hash(i + 4) < .1 ? RED : WHITE); }
	const by = Math.max(-.2, .1 + 7.4 * Math.max(0, tau - .06) - G * Math.max(0, tau - .06) ** 2 / 2), dy = tau < .06 ? .2 : by + .35;
	e.ball(0, dy, 0, .8, RED, 0, 1.7);
	const k = u / B(2), a = .35 + k * 1.15, R = mix(8.4, 14, sm(k)), cam = { eye: [Math.sin(a) * R, mix(1.5, 5, sm(k, .3, 1)), Math.cos(a) * R], at: [0, mix(1.5, 1.7, k), 0], fov: V(46, 62), aperture: .11, focus: R - .5 };
	return { ...seaLook, cam, dot: [0, dy, 0, .8], dotC: mul(RED, 2.6), glow: .5 + 4 * Math.exp(-u * 7), fog: .016, shadow: { at: [0, 0, 0], r: 16 }, post: { bloom: .8, ca: .02 + .08 * Math.exp(-u * 5), vig: .5, flash: .95 * Math.exp(-u * 13), flashC: [1, .93, .9], shake: shakeAt(t, HIT, .035, 4), zoom: .15 * Math.exp(-u * 6) } };
}
const LEAN = -.8, WORD = { wdth: 104, wght: 900, track: .004 }, wordCap = () => V(6.6, 3.08);
/** The name, standing in the sea and leaning back to face the camera. up(i, x): 0 under water, 1 standing. */
const nameWord = (up, spin = () => 0) => stand('Nawora', wordCap(), WORD, (i, x) => { const k = up(i, x); return k > .001 && { p: [x, mix(-7, 2.4, k), mix(2, .6, k)], s: 1, rx: LEAN * clamp(k), ry: spin(i) }; });
function name(t, e) {
	const u = t - B(AT.name), k = u / B(3), half = V(24, 11), front = mix(-half - 6, half + 9, io(seg(u, -.6, 1.7)));
	sea(e, 2.2 + u * .9, sm(u, 0, .4), front, 1);
	nameWord((i, x) => outBack(clamp((front - x) / 8), 1.1));
	const l = outExpo(seg(u, B(1, 2), B(1, 2) + .8)), h = V(1.15, .72), dn = V(2.1, 1.4) + (1 - l) * 1.5; // under the name, on the same slope
	if (l > 0) say('GROUP OF COMPANIES', [0, 2.4 - dn * Math.cos(LEAN), .6 - dn * Math.sin(LEAN)], h * (.7 + .3 * l), { wdth: 112, wght: 700, track: .05, rot: [LEAN, 0, 0], top: 1, col: mul(PAPER, l) });
	const bk = Math.exp(-Math.max(0, u - 2) * 1.1), bx = mix(-half - 4, V(17, 6.9), io(seg(u, -.6, 1.7))), by = 6.4 + 2.4 * Math.abs(Math.sin(u / BEAT * Math.PI / 2)) * bk, bz = -3.4;
	e.ball(bx, by, bz, .85, RED, 0, 1.8);
	const g = sm(k), cam = { eye: [mix(V(-9, -3.5), V(4, 1.5), g), V(mix(22, 32, g), mix(35, 38, g)), V(mix(33, 27, g), mix(34, 31, g))], at: [0, 0, V(.5, .6)], fov: 46, aperture: .16, focus: V(mix(38, 41, g), 48) };
	return { ...seaLook, cam, dot: [bx, by, bz, .85], dotC: mul(RED, 2.2), glow: .35, shadow: { at: [0, 0, 0], r: 34 }, post: { bloom: .6, ca: .008, vig: .5, flash: .35 * Math.exp(-u * 8), zoom: .05 * Math.exp(-u * 7) } };
}
function island(t, e) {
	const u = t - B(AT.island), k = u / B(2), M = D.map, n = M.length, tot = D.sx * D.sz; let q = 0;
	const step = Math.max(1, Math.floor(tot / n)); const { sx, sz } = D;
	const wash = B(AT.island) + 1.3;
	for (let id = 0; id < n; id++) { const s = (id * step + (id % step)) % tot, i = s % sx, j = (s / sx) | 0, w = D.word[s], x0 = (i - sx / 2 + .5) * .5, z0 = (j - sz / 2 + .5) * .5, y0 = w > .2 ? 1.5 : -.2, m = M[(id * 7919) % n];
		const d0 = Math.hypot(x0, z0), dl = Math.min(.3, d0 * .006) + hash(id) * .04, a = io(seg(u, dl, 1.02 + dl)), sw = Math.sin(a * Math.PI), pinch = 1 - .62 * sw, an = a * 6.283 + sw * 1.5, x = mix(x0, m[0], a) * pinch, z = mix(z0, m[2], a) * pinch, c = Math.cos(an), sn = Math.sin(an);
		const y = mix(y0, m[1], a) + sw * (1 + 15 * ((id * 7919) % n) / n + hash(id + 7)); const dp = Math.hypot(m[0] - D.pin[0], m[2] - D.pin[2]), rip = a >= 1 && t > wash ? .9 * Math.exp(-(((dp - (t - wash) * 17) / 1.6) ** 2)) * Math.exp(-(t - wash) * .8) : 0;
		const hi = clamp(m[1] / 2.6), col = rip > .02 ? mixv(WHITE, RED, clamp(rip * 2)) : mixv([.5, .5, .5], WHITE, clamp(.35 + hi)); e.ball(x * c - z * sn, y + rip, x * sn + z * c, mix(.22, .137 + .02 * hi, a) + sw * .1, col); }
	for (let j = 0; j < sz; j += 1) for (let i = 0; i < sx; i += 1) { const x = (i - sx / 2 + .5) * .5, z = (j - sz / 2 + .5) * .5; const d = Math.hypot(x - D.pin[0], z - D.pin[2]); const rr = t > wash ? .8 * Math.exp(-(((d - (t - wash) * 17) / 2) ** 2)) : 0; e.ball(x, -.75 + .16 * Math.sin(x * .7 + t * 3) * Math.cos(z * .6 - t * 2) + rr, z, .1 + rr * .12, mixv([.03, .03, .034], RED, clamp(rr * 1.3))); }
	nameWord((i) => 1 - 1.02 * inCubic(seg(u, i * .035, .4 + i * .035)));
	const f = seg(t, B(AT.island) + .5, wash), dx = mix(24, D.pin[0], f), dz = mix(-6, D.pin[2], f), dy = .95 + 14 * (4 * f * (1 - f)) * (1 - f * .4) + (t > wash ? 1.6 * Math.abs(Math.sin((t - wash) / BEAT * Math.PI)) * Math.exp(-(t - wash) * 1.2) : 0);
	e.ball(dx, dy, dz, .8, RED, 0, 1.9);
	const a = mix(-.55, .32, sm(k)), R = V(40, 50), tx = V(8.5, 0), cam = { eye: [Math.sin(a) * R * .72 + tx * .4, mix(31, 27, k), Math.cos(a) * R * .72], at: [tx, 0, V(1.6, 12.5)], fov: V(46, 50), aperture: .2, focus: V(39, 46) };
	const st = t - B(AT.island, 3); // the words sit on the water, beside the island
	const ov = st > 0 ? (x, w, h) => { x.fillStyle = '#F5F2ED'; const o = { wdth: V(100, 90) }, s = V(h * .2, w * .15), L = [['BUILT', 0], ['IN SRI', .1], ['LANKA', .2]]; L.forEach(([a, d], i) => { const p = outExpo(seg(st, d, d + .5)); if (p <= 0) return; x.save(); const by = V(h * .37, h * .665) + i * s * .82; x.beginPath(); x.rect(0, by - s * .74, w, s * .78); x.clip(); draw(x, a, V(w * .55, w * .08), by + s * .8 * (1 - p), s, { ...o, track: -.015 }); x.restore(); }); } : null;
	return { ...seaLook, cam, dot: [dx, dy, dz, .8], dotC: mul(RED, 3), glow: .45, shadow: { at: [0, 0, 0], r: 26 }, overlay: ov, post: { bloom: .7, ca: .015, vig: .5, shake: shakeAt(t, wash, .02), wipe: 0 } };
}

// ---------------------------------------------------------------- 7. the news: our website
const URL_ = 'nawora.lk', GO = B(2, 2); // the dot presses Go here
const floor = (e, t, y, amp = .3) => { for (let j = 0; j < 46; j++) for (let i = 0; i < V(100, 60); i++) { const x = (i - V(50, 30)) * .7, z = 8 - j * .8, d = Math.hypot(x, z); e.ball(x, y + amp * Math.sin(d * .8 - t * 3), z, .27, [.03, .03, .034]); } };
function launch(t, e) {
	const u = t - B(AT.launch), W = viewW(20, 46), fy = V(-6.3, -9.5), go = inCubic(seg(u, GO + .12, B(3))), press = Math.max(0, u - GO);
	floor(e, t, fy);
	const k0 = outExpo(seg(u, .1, .9)), k1 = outExpo(seg(u, 2 * BEAT, 2 * BEAT + .7)), kp = outBack(seg(u, B(1) - .1, B(1) + .5), 1.1), py = V(-2.6, -1.9), sc = V(1, W / 10.9);
	const h1 = sized('WEBSITE', W * V(.5, .86), { wdth: 108 }), y0 = V(3, 3.4);
	say('INTRODUCING', [0, y0 + h1 * 1.95, 0], h1 * .38 * (.7 + .3 * k0), { wdth: 112, wght: 700, track: .12, col: mul(PAPER, .85 * k0) });
	if (k1 > 0) { say('OUR', [0, y0 + h1 * .62 - (1 - k1) * 2, 0], h1, { wdth: 108, col: mul(PAPER, k1) }); say('WEBSITE', [0, y0 - h1 * .58 - (1 - k1) * 3, 0], h1, { wdth: 108, col: mul(PAPER, k1) }); }
	if (kp > 0) { const S = sc, m = model([0, mix(fy - 3, py, kp), 0], [mix(-1.2, 0, clamp(kp)), 0, 0], [S, S]); for (const k of [8, 9, 10]) m[k] *= S; e.put(D.pill, m, WHITE); }
	// typed a letter at a time, on the half beat
	const n = clamp(Math.floor((u - B(1, 1)) / (BEAT / 2)) + 1, 0, URL_.length), o = { wdth: 104, wght: 800, desc: true }, full = sc * 5.7, hh = full / word(ENG, URL_, { wdth: 104, wght: 800, track: -.01 }).aspect, x0 = -4 * sc;
	if (n > 0 && kp >= .98) { const s = URL_.slice(0, n), w = hh * word(ENG, s, { wdth: 104, wght: 800, track: -.01 }).aspect; say(s, [x0 + w / 2, py, .46 * sc], hh, { wdth: 104, wght: 800, col: INK }); }
	// the red dot is the Go button
	const roll = io(seg(u, B(1) - .2, B(1) + .6)), dip = press > 0 ? .5 * Math.exp(-press * 9) * Math.cos(press * 18) : 0, R = .74 * sc, bx = mix(0, 3.8 * sc, roll), by = mix(V(-2.4, -1.6), py, roll) + Math.sin(roll * Math.PI) * 2.4 + (1 - roll) * .35 * Math.abs(Math.sin(u / BEAT * Math.PI / 2)), bz = mix(1, .5, roll) * sc - dip * .7;
	e.ball(bx, by, bz, R, RED, 0, 1.5 + 4 * Math.exp(-press * 5) * (press > 0 ? 1 : 0));
	const eye = [mix(Math.sin(u * .7) * 1.4, bx, go), mix(.8, by, go), mix(20, bz + R * 1.35, go)];
	return { ...seaLook, spec: 2.2, bgA: [.003, .002, .003], bgB: [.01, .003, .004], keyI: .7, fog: .012, cam: { eye, at: [bx * go, mix(0, by, go), go * bz], fov: 46, aperture: .05 * (1 - go), focus: Math.max(1, 20 * (1 - go)) }, dot: [bx, by, bz, R], dotC: mul(RED, 1.8), glow: .35 + 1.2 * Math.exp(-press * 4) * (press > 0 ? 1 : 0), shadow: { at: [0, -1, 0], r: 14 }, post: { bloom: .7, ca: .01, vig: .5, zoom: .25 * go, flash: .95 * inExpo(seg(u, B(3) - .4, B(3))), flashC: [.88, .14, .1] } };
}

// ---------------------------------------------------------------- 10. Nawora Innovations: the tunnel
const TECH = [['NAWORA', 0, 1, 112], ['INNOVATIONS', 1, 2, 74], ['WEBSITES', 3, 2, 88], ['APPS', 5, 2, 125], ['ERP', 7, 1, 125], ['CRM', 8, 1, 125], ['HRM', 9, 1, 125], ['POS', 10, 1, 125], ['AI', 11, 2, 125], ['SECURITY', 13, 3, 88]];
function ringR(a, s) { const c = Math.abs(Math.cos(a)), n = Math.abs(Math.sin(a)); const sq = 1 / Math.max(c, n), dm = 1 / (c + n); return s < 1 ? mix(1, sq * .92, sm(s)) : s < 2 ? mix(sq * .92, dm * 1.25, sm(s - 1)) : mix(dm * 1.25, 1, sm(s - 2)); }
function tunnel(t, e) {
	const u = t - B(AT.tunnel), z0 = -(u * 17 + 2.2 * Math.floor(u / BEAT + 1e-6) + 2.2 * outExpo((u / BEAT + 1e-6) % 1)); // surges on each beat
	const bend = (z) => [Math.sin(z * .045) * 2.2 - Math.sin(z0 * .045) * 2.2, Math.cos(z * .037) * 1.6 - Math.cos(z0 * .037) * 1.6];
	const n = 60, dz = .52, z1 = Math.ceil(z0 / dz) * dz, sh = u / BAR, roll = u * .35;
	for (let r = -2; r < 170; r++) { const z = z1 - r * dz, id = Math.round(-z / dz), far = -(z - z0), [bx, by] = bend(z), s = sh + far * .012, R = V(4.6, 4.1) * (1 + .12 * Math.sin(z * .4 + t * 8)), lit = id % 12 === 0, wave = Math.exp(-(((far - ((t / BEAT) % 1) * 60) / 3) ** 2));
		for (let i = 0; i < n; i++) { const a = i / n * 6.283 + (id % 2) * .052 + roll + z * .02, k = R * ringR(a - roll, s % 3); const x = bx + Math.cos(a) * k, y = by + Math.sin(a) * k, big = hash(i * 3.1 + id * 17.7);
			if (lit) e.ball(x, y, z, .15, RED, 0, 1.3 + 3 * wave); else e.ball(x, y, z, .19 + (big > .93 ? .22 : 0) + .06 * wave, big > .93 ? WHITE : [.035, .035, .04], big > .93 ? 0 : .35); } }
	// screens on the walls
	const names = ['solutions-nawora-erp', 'services-web-development', 'solutions-pos-inventory', 'solutions', 'cybersecurity-solutions', 'home']; 
	for (let i = 0; i < 34; i++) { const z = -16 - i * 7.5; if (z > z0 - .4 || z < z0 - 75) continue; const p = D.pages[names[i % 6]], side = i % 2 ? 1 : -1, [bx, by] = bend(z), y0 = (i % 6) === 5 ? 0 : [.0, .0, 0, 0, 0][i % 5]; const h = p.w * .5625 / p.h; e.panel({ tex: p.tex, uv: [0, y0, 1, y0 + h], aspect: 16 / 9, round: .03, gain: 1, m: model([bx + side * V(3.3, 2.1), by + Math.sin(i * 2.1) * V(1.2, 2.6), z], [0, -side * .75, side * .06], [3.4, 1.9]) }); }
	const bt = u / BEAT + 1e-6; let w = TECH.find(([, a, l]) => bt >= a && bt < a + l);
	if (w) { const [s, a, l, wd] = w, k = (bt - a) / l, d = k < .72 ? mix(17, 8.4, outExpo(k / .5)) - k * .8 : mix(7.8, 3.4, inCubic((k - .72) / .28)); const z = z0 - d, [bx, by] = bend(z), W = Math.min(viewW(8.4, 62) * V(.62, .86), 11); const wdp = V(wd, Math.max(62, wd - 30)), h = Math.min(sized(s, W, { wdth: wdp }), V(3.2, 3.4)); const at = [bx * .3, by * .3, z], o = { wdth: wdp, rot: [0, 0, -.05 + .1 * k], top: 1 };
		if (!P) say(s, at, h, o); else { const e2 = { ...o, halo: .06 }; say(s, at, h * 1.1, { ...e2, line: true, col: INK }); say(s, at, h * 1.1, e2); } } // on a tall screen the pages sit right behind the words: outline them
	const [ax, ay] = bend(z0 - 9);
	const p = beatPulse(t), last = seg(u, 6.1, 6.4);
	return { bgA: [.03, .003, .002], bgB: [.03, .003, .002], envLo: [.03, .01, .012], envHi: [.12, .1, .11], key: [1.2, 1.1, 1.1], rim: [2.4, .35, .25], keyDir: [.1, .6, .6], keyI: .2, fog: .021, aoR: .5, aoI: 1.5, cam: { eye: [0, 0, z0], at: [ax * .5, ay * .5, z0 - 9], fov: 62 + 14 * p, up: [Math.sin(u * 1.3) * .35, 1, 0], aperture: .012, focus: 9 }, dot: [...bend(z0 - 70), z0 - 70, 1.6], dotC: mul(RED, 4), glow: 1.1, overlay: (x, w, h) => tag(B(AT.tunnel), B(AT.media), 'NAWORA INNOVATIONS', 'Websites, business software and security')(x, w, h, t), post: { bloom: .75, ca: .03 + .04 * p, vig: .45, zoom: .1 * p + .4 * inCubic(last), shake: shakeAt(t, B(AT.tunnel), .02), flash: .8 * Math.exp(-u * 12), flashC: [.88, .14, .1] } };
}

// ---------------------------------------------------------------- 11. Nawora Media: the red room
const MEDIA = [['play', 'NAWORA MEDIA'], ['heart', 'SOCIAL'], ['bars', 'ADS'], ['search', 'SEO'], ['n', 'BRANDING']];
function media(t, e) {
	const u = t - B(AT.media), bt = u / BEAT, i = Math.min(4, Math.floor(bt / 2 + 1e-6)), f = (bt - i * 2) * BEAT, cur = D.icons[MEDIA[i][0]], prev = D.icons[MEDIA[Math.max(0, i - 1)][0]];
	const gx = V(76, 44), gy = V(44, 76), sp = .62, burst = f * 15;
	for (let j = 0; j < gy; j++) for (let q = 0; q < gx; q++) { const x = (q - gx / 2 + .5) * sp, y = (j - gy / 2 + .5) * sp, d = Math.hypot(x, y); const w = 1.5 * Math.exp(-(((d - burst) / 1.7) ** 2)) * Math.exp(-f * 1.6) + .22 * Math.sin(d * .9 - t * 9); e.ball(x, y, -4.2 + w, .33, RED); }
	const S = V(i === 1 || i === 2 || i === 4 ? .6 : .88, i === 4 ? .43 : .5) * (1 + .1 * beatPulse(t)), ang = .55 * Math.sin(u * 2.1) + (1 - outExpo(seg(f, 0, .6))) * 3.14, c = Math.cos(ang), s = Math.sin(ang), ix = 0, low = !P && (i === 1 || i === 2 || i === 4), iy = V(low ? 2.1 * outExpo(seg(f, 0, .4)) : 0, .65);
	for (let n = 0; n < D.icoN; n++) { const a = i === 0 ? outBack(seg(f, hash(n) * .1, .45 + hash(n) * .1), 1.2) : outBack(seg(f, hash(n) * .08, .36 + hash(n) * .1), 1.4), p = prev[n], q = cur[n]; const r0 = i === 0 ? 0 : p[3]; const sc = Math.sin(clamp(a) * Math.PI), h1 = hash(n + .3) * 6.28;
		const src = i === 0 ? [Math.cos(h1) * 12, Math.sin(h1) * 12, 6] : p; let x = mix(src[0], q[0], a) + Math.cos(h1) * sc * 1.6, y = mix(src[1], q[1], a) + Math.sin(h1) * sc * 1.6, z = mix(src[2], q[2], a) + sc * 2.2 * hash(n + 6); x *= S; y *= S; z *= S;
		e.ball(ix + x * c + z * s, iy + y, -x * s + z * c, mix(r0, q[3], clamp(a)) * S * 1.02, i === 4 && q[0] > 3.6 && q[1] > 3.6 ? RED : WHITE); }
	const txt = MEDIA[i][1], W = viewW(16.4, 46), k = outExpo(seg(f, 0, .3)); // the word is behind the icon, on a slab of its own
	if (P) { const h = Math.min(sized(txt, W * .8, { wdth: 100 }), 2.6); say(txt, [0, -3.5 + (1 - k) * -3, .2], h, { wdth: 100, col: PAPER }); }
	else if (i === 0) { const h = sized('NAWORA', W * .31, { wdth: 112 }); say('NAWORA', [-W * .29 - (1 - k) * 6, 0, -1.9], h, { col: INK }); say('MEDIA', [W * .3 + (1 - k) * 6, 0, -1.9], h, { col: INK }); }
	else { const wd = { SOCIAL: 104, ADS: 125, SEO: 125, BRANDING: 74 }[txt], h = Math.min(sized(txt, W * (low ? .76 : .88), { wdth: wd }), low ? 3.9 : 8.6); say(txt, [(1 - k) * (i % 2 ? 14 : -14), low ? -3.7 : 0, low ? .6 : -1.9], h, { wdth: wd, col: low ? PAPER : INK }); }
	const cx = Math.sin(u * 1.4) * V(2.4, 1);
	return { bgA: RED, bgB: RED, envLo: mul(RED, .5), envHi: [1.0, .5, .45], key: [2.4, 2.3, 2.2], rim: [1.8, 1.6, 1.5], keyDir: [-.45, .7, .8], keyI: .55, aoR: .8, aoI: 1.7, shadow: { at: [0, 0, -2], r: 15 }, cam: { eye: [cx, .6 + Math.sin(u * 2) * .7, 14.5 - .7 * beatPulse(t, 5)], at: [cx * .1, 0, 0], fov: 46, up: [Math.sin(u * 1.7) * .06, 1, 0], aperture: .05, focus: 14.5 }, overlay: (x, w, h) => tag(B(AT.media), B(AT.ink), 'NAWORA MEDIA', 'Social media, advertising and branding')(x, w, h, t), post: { bloom: .15, ca: .016 + .03 * beatPulse(t), vig: .3, thr: 1.4, grain: .018, shake: shakeAt(t, B(AT.media) + i * 2 * BEAT, .014), zoom: .1 * Math.exp(-f * 9), wipe: u > 4.4 ? .95 * inCubic(seg(u, 4.4, 4.8)) + .02 : 0, wipeN: 13, wipeC: [.961, .949, .929], flash: .5 * Math.exp(-u * 14), flashC: [1, 1, 1] } };
}

// ---------------------------------------------------------------- 12. Nawora Printing: ink on paper
const printTag = (t) => (x, w, h) => tag(B(AT.ink), B(AT.trio), 'NAWORA PRINTING', 'Cards, signage, packaging and invitations')(x, w, h, t);
const inkCols = [CY, MG, YE, K0];
function inkRoom(t, e) {
	const u = t - B(AT.ink), pull = io(seg(u, .95, 1.6));
	for (let i = 0; i < 5200; i++) { const c = i % 4, g = hash(i), a0 = c * 1.5708 + u * 1.9, th = hash(i + .31) * 6.283, ph = Math.acos(2 * hash(i + .77) - 1), rr = 1.8 * Math.cbrt(hash(i + .11));
		const R = mix(12, 4.6, outExpo(seg(u, 0, .75))) * (1 + .16 * Math.sin(u * 4 + c)) * (1 - pull), sw = th + u * (3 + 2 * g); const spread = 1 + .3 * sm(u, .3, 1.1) + pull * 5;
		const x = Math.cos(a0) * R * V(1.9, .62) + rr * spread * Math.sin(ph) * Math.cos(sw), y = Math.sin(a0) * R * V(.98, 1.55) + rr * spread * Math.cos(ph), z = rr * spread * Math.sin(ph) * Math.sin(sw) + pull * 9 * g; e.ball(x, y, z, (.09 + .34 * hash(i + 5) ** 5) * (1 + pull), inkCols[c]); }
	const W = viewW(18, 46), k = outExpo(seg(u, .1, .5)), o = { wdth: V(112, 100), col: INK };
	if (P) { const h = sized('PRINTING', W * .74, o); say('NAWORA', [0, h * .7, -3], h, o); say('PRINTING', [0, -h * .7, -3], h, o); } else { const h = sized('PRINTING', W * .56, o); say('NAWORA', [-W * .5 * (1 - k), h * .62, -4], h, o); say('PRINTING', [W * .5 * (1 - k), -h * .62, -4], h, o); }
	return { bgA: PAPER, bgB: PAPER, envLo: [.62, .6, .58], envHi: [1, 1, 1], key: [1.5, 1.5, 1.5], rim: [1, 1, 1], spec: 1.6, keyI: .35, keyDir: [-.4, .8, .5], aoR: .5, aoI: 1.2, shadow: { at: [0, 0, 0], r: 11 }, cam: { eye: [Math.sin(u * 1.6) * V(3, 1.2), 1, 14], at: [0, 0, 0], fov: 46, aperture: .07, focus: 14 }, overlay: printTag(t), post: { exp: 1, con: 0, bloom: 0, vig: .12, ca: .01, grain: .015, shake: shakeAt(t, B(AT.ink), .012) } };
}
function plates(t) {
	const u = t - B(AT.plates), n = u / BEAT, on = [0, 1, 2, 3].map((i) => (n >= i ? 1 : 0)), sl = [0, 1, 2, 3].map((i) => 1 - outExpo(seg(u, i * BEAT, i * BEAT + .3))), z = Math.exp(mix(Math.log(V(9, 4.5)), 0, io(seg(u, .5, 1.6))));
	return { shader: inks(D.print.press, { uOn: on, uZoom: z, uC: [mix(V(-.27, .119), 0, sm(u, .5, 1.6)), mix(V(.2, .079), 0, sm(u, .5, 1.6))], uRot: .35 * (1 - io(seg(u, .4, 1.6))), uLpi: V(96, 150), uOx: [sl[0] * .5 / z + .004, -sl[1] * .5 / z - .003, 0, sl[3] * .5 / z], uOy: [0, .003, sl[2] * .4 / z, -sl[3] * .2 / z] }), overlay: printTag(t), post: { exp: 1, con: 0, bloom: 0, vig: .15, ca: .004, grain: .015, shake: shakeAt(t, B(AT.plates) + Math.floor(n) * BEAT, .01) } };
}
function jobs(t) {
	const u = t - B(AT.jobs), i = Math.min(3, Math.floor(u / (2 * BEAT) + 1e-6)), f = u - i * 2 * BEAT, k = 1 - outExpo(seg(f, 0, .32)), s = i % 2 ? -1 : 1;
	return { shader: inks(D.print[['cards', 'signage', 'packaging', 'weddings'][i]], { uZoom: 1 + .5 * k + f * .1, uRot: s * (.16 * k + .02), uLpi: V(110, 170), uOx: [.07 * k * s + .0025, -.06 * k * s - .002, 0, 0], uOy: [.02 * k, .05 * k, -.06 * k, 0] }), overlay: printTag(t), post: { exp: 1, con: 0, bloom: 0, vig: .12, ca: .004, grain: .015, shake: shakeAt(t, B(AT.jobs) + i * 2 * BEAT, .014), wipe: u > 2.8 ? inCubic(seg(u, 2.8, 3.2)) * .95 + .02 : 0, wipeN: 12, wipeC: [.02, .02, .022] } };
}

// ---------------------------------------------------------------- 13. three companies, one group
function trio(t, e) {
	const u = t - B(AT.trio), merge = inExpo(seg(u, 2.3, 3.15)), sp = V(9.4, 0), sy = V(0, 6.2); const names = ['INNOVATIONS', 'MEDIA', 'PRINTING'];
	D.marks.forEach((m, i) => { const st = i * BEAT, v = u - st; if (v < 0) return; const ox = (i - 1) * sp * (1 - merge), oy = (1 - i) * sy * (1 - merge) + V(1, 2.2), turn = (1 - outExpo(seg(v, 0, 1))) * 4.2 + (m.solid ? V(.2, .5) + .12 * Math.sin(u * 1.7 - 1) : .32 * Math.sin(u * 1.7 + i)) + merge * 6, c = Math.cos(turn), s = Math.sin(turn), S = V(.72, .47) * (1 - merge * .9) * (1 + .05 * beatPulse(t));
		m.forEach(([x, y, r, red], n) => { const a = spring(v - hash(n + i * 50) * .16, 1.5, 6.5), h = hash(n * 3 + i) * 6.28, x1 = (x * a + Math.cos(h) * 9 * (1 - a)) * S, y1 = (y * a + Math.sin(h) * 9 * (1 - a)) * S, z1 = (1 - a) * 8 * hash(n + 2); e.ball(ox + x1 * c + z1 * s, oy + y1, -x1 * s + z1 * c, r * S * clamp(a * 1.4), red ? RED : WHITE, 0, red ? 1.5 : 0); });
		if (m.solid) { const p = io(seg(v, .02, .62)), cut = mix(-5, .1, p); if (p > 0) e.put(m.solid, [S * c, 0, -S * s, 0, 0, S, 0, 0, S * s, 0, S * c, 0, ox, oy, 0, 1], WHITE, p < 1 ? cut : 1e3, [...RED, 3]); } // it prints upwards until it meets the dots
		if (merge < .02) { const k = outExpo(seg(v, .15, .55)); const h = .78; say(names[i], [ox, oy - V(5.1, 3.1) - (1 - k) * 1, .5], h * k + .001, { wdth: 112, wght: 700, track: .06, col: mul(PAPER, .9) }); } });
	if (u > 2.3) e.ball(0, V(1, 2.2), 0, 1.0 * sm(u, 2.6, 3.15), RED, 0, 3);
	for (let j = 0; j < 46; j++) for (let i = 0; i < V(100, 60); i++) { const x = (i - V(50, 30)) * .7, z = 8 - j * .8, d = Math.hypot(x, z); e.ball(x, V(-6.3, -13) + .3 * Math.sin(d * .8 - t * 7) + .5 * Math.exp(-(((d - ((t / BEAT) % 1) * 22) / 1.5) ** 2)), z, .27, [.03, .03, .034]); }
	return { ...seaLook, spec: 2.2, bgB: [.014, .002, .002], fog: .014, cam: { eye: [Math.sin(u * .8) * 2, 1.4, V(21, 30) - u * .6], at: [0, V(0, 0), 0], fov: 46, aperture: .06, focus: V(21, 27) }, dot: [0, V(1, 2.2), 1, .5 + merge], dotC: mul(RED, 1.5 + merge * 9), glow: .15 + merge * 3, shadow: { at: [0, 0, 0], r: 18 }, post: { bloom: .8, ca: .014 + .05 * merge, vig: .5, shake: shakeAt(t, B(AT.trio) + Math.min(2, Math.floor(u / BEAT)) * BEAT, .012), flash: .9 * inExpo(seg(u, 2.9, 3.2)), zoom: .25 * merge } };
}

// ---------------------------------------------------------------- 8–9. the website: every pixel a ball, then the real page, then the phone it is on
const WALLSW = [0, 3.2, 4.4, 5.4, 6.4]; // beats on which a new page washes across the wall
function wall(t, e) {
	const u = t - B(AT.wall), bt = u / BEAT, w = D.px, h = D.py, pull = io(seg(u, .05, 1.7)), flat = sm(u, 2.75, 3.2), full = h / 2 / Math.tan(20 * Math.PI / 180) * V(1.12, 1.1);
	const d = Math.exp(mix(Math.log(7), Math.log(full), pull)), tilt = Math.sin(u * 1.3) * .5 * (1 - flat * .9);
	const ex = mix(V(52, 22), 0, pull), ey = mix(V(36, 60), 0, pull), rad = d * 1.5 * Math.max(A, .8) + 12;
	for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = i - w / 2 + .5, y = h / 2 - j - .5; if (pull < .7 && (Math.abs(x - ex) > rad || Math.abs(y - ey) > rad)) continue; const n = j * w + i, dg = (i / w + j / h * .6) / 1.6; let pg = 0, wv = 0;
		for (let s = 1; s < 5; s++) { const q = (bt - WALLSW[s]) / 1.1 * 1.25 - dg; if (q > 0) pg = s; wv += Math.exp(-((q / .07) ** 2)); }
		const D0 = D.walls[pg], r = D0[n * 3], g = D0[n * 3 + 1], b = D0[n * 3 + 2], l = r * .3 + g * .6 + b * .1; const z = (l * 2.6 + wv * 7 + .5 * Math.sin(x * .11 + t * 4) * (1 - pull)) * (1 - flat); const rr = (.4 + .12 * Math.min(1, l * 1.4) + .1 * wv) * (1 + flat * .4);
		if (pull < .35 && l < .02) e.ball(x, y, z, .36, [.03, .028, .03], .2); else e.ball(x, y, z, rr, [r + .012, g + .012, b + .012], 0, wv > .3 ? 1.5 : 0); }
	if (flat > 0) { const p = V(D.pages, D.mobile).home, uh = V(720, p.w * h / w) / p.h, uw = V(720 * w / h / p.w, 1); e.panel({ tex: p.tex, uv: [.5 - uw / 2, 0, .5 + uw / 2, uh], aspect: w / h, round: .012, gain: 1, m: model([0, 0, mix(-3, 1.6, flat)], [0, 0, 0], [w, h]) }); }
	return { ...seaLook, envLo: [.06, .06, .065], envHi: [.5, .5, .5], key: [1.6, 1.6, 1.6], keyI: 1.5, spec: 2.4, keyDir: [-.4, .5, .85], aoR: 1, aoI: 1.4, cam: { eye: [ex + Math.sin(tilt) * d * .75, ey + d * .12 * Math.sin(u * 1.1) * (1 - flat), Math.cos(tilt) * d], at: [ex, ey, 0], fov: 40, aperture: .13 + 1.1 * pull * (1 - flat), focus: d }, shadow: pull > .3 ? { at: [0, 0, 0], r: V(112, 100) } : { at: [ex, ey, 0], r: 26 + 40 * pull }, post: { bloom: .35, ca: .014, vig: .4, flash: .9 * Math.exp(-u * 10), flashC: [.88, .14, .1] } };
}
const PH = { w: 7.4, h: 15.4 };
function phone(t, e) {
	const u = t - B(AT.phone), k = io(seg(u, .1, 1.5)), p = D.mobile.home, barH = PH.w * .13, view = PH.h - barH, uv = view / PH.w * p.w / p.h, U = (px) => px * 2 / p.h; // px: css pixels down the page
	const off = mix(0, U(860), io(seg(u, 1.15, 2.1))) + U(1780) * io(seg(u, 2.55, 3.5)) + U(430) * io(seg(u, 3.75, 4.6)), ry = k * (.34 * Math.cos(u * .75) - .05), rx = -.1 * k, m = (x, y, z, w, h) => { const b = model([0, 0, 0], [rx, ry, 0], [1, 1]), at = [0, 1, 2].map((i) => b[i] * x + b[4 + i] * y + b[8 + i] * z), o = model([at[0], at[1] + V(0, -3.4) * k, at[2]], [rx, ry, 0], [w, h]); return o; };
	e.put(D.phone, m(0, 0, 0, 1, 1), [.05, .05, .055]);
	e.panel({ tex: p.tex, uv: [0, off, 1, off + uv], aspect: PH.w / view, round: .004, gain: 1, m: m(0, -barH / 2, .44, PH.w, view) });
	e.panel({ tex: D.bar, aspect: PH.w / barH, round: .02, gain: 1, m: m(0, view / 2, .445, PH.w, barH) });
	floor(e, t, V(-9, -12.6)); const a = u * 1.1 + 2.4, dx = Math.cos(a) * V(8, 6.4), dz = Math.sin(a) * 6, dy = V(0, -2) + 2.5 * Math.sin(u * .9); e.ball(dx, dy, dz, .75, RED, 0, 1.8);
	for (let i = 0; i < 260; i++) { const a = hash(i) * 6.283 + u * .12, r = 7 + 13 * hash(i + 2.2); e.ball(Math.cos(a) * r, 26 * hash(i + 4) - 13 + Math.sin(u + i) * .3, -3 - 14 * hash(i + 6.6), .05 + .2 * hash(i + 9) ** 3, WHITE); }
	const near = PH.h * .5 / Math.tan(20 * Math.PI / 180) * V(1.02, .97) + .4, d = mix(near, V(27, 33), k);
	const L = [['EVERYTHING', B(0, 3)], ['WE DO.', B(0, 3.5)], ['IN ONE', B(1, 3)], ['PLACE.', B(1, 3.5)]], second = u >= B(1, 3);
	return { ...seaLook, spec: 2.2, bgA: [.004, .003, .004], bgB: [.02, .006, .007], envHi: [.2, .2, .21], keyI: .8, fog: .008, cam: { eye: [Math.sin(u * .5) * 1.4 * k, 1.2 * k, d], at: [0, 0, 0], fov: 40, aperture: .1 * k, focus: d - .5 }, dot: [dx, dy, dz, .75], dotC: mul(RED, 2.2), glow: .35 * k, overlay: (x, w, h) => { L.slice(second ? 2 : 0, second ? 4 : 2).forEach(([a, t0], i) => { const g = outExpo(seg(u, t0, t0 + .5)); if (g <= 0) return; const o = { wdth: 104, track: -.01 }, s = V(h * .11, w * .82 / measure('EVERYTHING', 1, o)), y = V(h * .45, h * .165) + i * s * .84; x.save(); x.beginPath(); x.rect(0, y - s * .76, w, s * .8); x.clip(); x.fillStyle = '#F5F2ED'; draw(x, a, V(w * .06, w / 2), y + s * .8 * (1 - g), s, { ...o, align: V(0, .5) }); x.restore(); }); }, post: { bloom: .4, ca: .008, vig: .4 } };
}

// ---------------------------------------------------------------- 14. every page of it
const GAL = ['home', 'services-printing', 'solutions-nawora-erp', 'services-digital-marketing', 'services-branding', 'solutions-pos-inventory', 'about', 'services-web-development', 'cybersecurity-solutions', 'careers', 'solutions', 'industries', 'services', 'contacts'];
const GX = 11, GY = 5;
function gallery(t, e) {
	const u = t - B(AT.gallery), suck = inCubic(seg(t, B(AT.gallery + 2), B(AT.gallery + 2, 2.6))); // a curved wall of pages that keeps scrolling
	const fly = io(seg(u, 0, 1.7)), R = 46, dotS = seg(t, B(AT.gallery + 2), B(AT.gallery + 2, 3));
	for (let i = 0; i < GX; i++) for (let j = 0; j < GY; j++) { const c = i - 5, r = j - 2, home = c === 0 && r === 0, p = home ? D.pages.home : D.pages[GAL[(i * 5 + j * 3 + 1) % 14 || 1]]; const a = c * .4; const span = 1280 / 1.6 / p.h, off = home ? 0 : clamp((hash(i * 7 + j) * .4 + u * .07 * (i % 2 ? 1 : 1.6)) % (1 - span), 0, 1); const app = home ? 1 : outExpo(seg(u, .05 + .06 * Math.hypot(c, r), .7 + .06 * Math.hypot(c, r)));
		const q = clamp(suck * 1.7 - .12 * Math.hypot(c, r)); const spin = q * 5; let x = Math.sin(a) * R, y = r * 11.2 + (home ? 0 : Math.sin(i * 1.3 + u * .8) * 1.3), z = R - Math.cos(a) * R - (1 - app) * 60; const cs = Math.cos(spin), sn = Math.sin(spin); const x1 = (x * cs - y * sn) * (1 - q), y1 = (x * sn + y * cs) * (1 - q); if (q > .985) continue; const S = (1 - q) * (.0 + 1);
		e.panel({ tex: p.tex, uv: [0, off, 1, off + span], aspect: 1.6, round: .035, gain: home ? 1 : .82, m: model([x1, y1, z * (1 - q) + q * 2], [0, -a * (1 - q), spin * .6], [16.6 * S, 10.4 * S]) }); }
	for (let i = 0; i < 1500; i++) { const a = hash(i) * 6.283 + suck * 7, r = (6 + 44 * hash(i + 2.2)) * (1 - suck * .995), z = -10 + 34 * hash(i + 5.5); e.ball(Math.cos(a) * r * 1.3, Math.sin(a) * r * .8, z * (1 - suck), (.05 + .22 * hash(i + 9) ** 4) * (1 - .6 * suck), hash(i + 1) < .12 ? RED : WHITE, 0, hash(i + 1) < .12 ? 1.4 : 0); }
	const dr = suck > 0 ? 1.5 * sm(dotS, 0, .6) * (1 - .72 * inCubic(seg(dotS, .75, 1))) : 0; if (dr > 0) e.ball(0, 0, 2.5, dr, RED, 0, 2.4);
	const ds = mix(V(13.4, 29), V(33, 44), fly) - 8 * suck, a = Math.sin(u * 1.1) * .3 * fly * (1 - suck);
	let ov = null; const w0 = t - B(AT.gallery + 1); if (w0 > 0 && suck < .35) ov = (x, w, h) => { const k = outExpo(seg(w0, 0, .5)), out = inCubic(seg(suck, 0, .34)); x.fillStyle = `rgba(11,11,11,${.7 * k * (1 - out)})`; x.fillRect(0, 0, w, h); x.fillStyle = '#F5F2ED'; const S = 'nawora.lk', o = { wdth: mix(62, V(118, 88), k), track: -.02 }, full = w * V(.86, .88) / measure(S, 1, { ...o, wdth: V(118, 88) }), s = full * (1 - out * .9); x.save(); draw(x, S, w / 2, h / 2 + s * .27, s, { ...o, align: .5 }); const o2 = { wdth: 112, wght: 700, track: .02 }, s2 = V(h * .05, w * .05); if (out <= 0) draw(x, 'Three companies. One website.', w / 2, h / 2 + full * .27 + s2 * 2.3, s2 * (.6 + .4 * k), { ...o2, align: .5 }); x.restore(); };
	return { bgA: [.006, .005, .006], bgB: [.02, .006, .007], envLo: [.02, .02, .022], envHi: [.25, .25, .26], key: [1.6, 1.6, 1.6], rim: [1.2, 1.2, 1.2], fog: .006, keyI: .8, cam: { eye: [Math.sin(a) * ds, 2.2 * Math.sin(u * 1.4) * fly * (1 - suck), Math.cos(a) * ds], at: [0, 0, 0], fov: 44, up: [.09 * Math.sin(u * 1.5) * fly * (1 - suck), 1, 0], aperture: .22 * (1 - suck), focus: ds }, dot: dr > 0 ? [0, 0, 2.5, dr] : [0, 0, 0, 0], dotC: mul(RED, 2.4), glow: dr > 0 ? .7 : 0, overlay: ov, post: { bloom: .5, ca: .014 + .07 * suck * (1 - dotS), vig: .45, zoom: .3 * suck * (1 - dotS) + .12 * Math.exp(-Math.max(0, w0) * 6) * (w0 > 0 ? 1 : 0), shake: shakeAt(t, B(AT.gallery + 1), .012), flash: w0 > 0 ? .35 * Math.exp(-w0 * 10) : 0 } };
}

// ---------------------------------------------------------------- 15. the mark, the name, the address
const WM = { wdth: 104, wght: 900, track: -.012 };
function finale(t, e) {
	const u = t - B(AT.finale), S = V(.62, .62), P1 = B(1); // the mark locks at once, then steps aside for the name
	const side = io(seg(u, P1 - .15, P1 + .45)), pulse = beatPulse(t / 2, 4) * .5 * (u < 6 ? 1 : 0);
	const W = viewW(18, 40), cap = V(2.6, .98), ww = measure('Nawora', cap / .686, WM), mk = 10 * S * V(mix(1, .6, side), mix(1, .66, side)), gapp = V(.85, 0), tot = mk + gapp + ww;
	const mx = V(mix(0, -tot / 2 + mk / 2, side), 0), my = V(mix(0, .85, side), mix(0, 3.25, side)), sc = mk / 10, rot = (1 - outExpo(seg(u, 0, 1.3))) * 1.5 + .12 * Math.sin(u * .9) * (1 - side * .6), c = Math.cos(rot), s = Math.sin(rot);
	let dp = [mx, my, 0];
	// at the end the red dot crouches, then leaves the mark as a rocket, and the camera goes with it
	const go = u - B(4), up = go > 0 ? 62 * inCubic(seg(go, BEAT * 1.4, B(1))) - .3 * Math.sin(Math.PI * seg(go, 0, BEAT * 1.5)) : 0, follow = sm(go, BEAT * 1.2, B(1)), charge = sm(go, 0, BEAT * 1.4);
	for (let i = 0; i < 49; i++) { const gx = (i % 7) * 1.4286 - 4.286, gy = 4.286 - Math.floor(i / 7) * 1.4286, r = LOGO[i], red = i === 6; const h = hash(i + 3), v = u - (red ? 0 : .02 + h * .2), a = red ? 1 : spring(v, 1.35, 6), an = hash(i + 40) * 6.283, far = 1 - a; const x = (gx + Math.cos(an) * 26 * far) * sc, y = (gy + Math.sin(an) * 17 * far) * sc, z = 16 * far * (h > .5 ? 1 : -1.4) * sc; const X = mx + x * c + z * s, Y = my + y, Z = -x * s + z * c; if (red) { const k = outExpo(seg(u, 0, .5)); dp = [mix(0, X, k) + .05 * charge * Math.sin(go * 95) * (1 - follow), mix(0, Y, k) + up, mix(0, Z, k)]; e.ball(...dp, .68 * sc * (1 + .5 * Math.exp(-u * 6) + .1 * pulse), RED, 0, 1.45 + .8 * pulse + 5 * Math.exp(-u * 7) + 2.5 * charge); } else if (v > 0) e.ball(X, Y, Z, (r ? .679 * r : .143) * sc * Math.min(1, v * 9), r ? WHITE : [.2, .2, .2]); }
	if (up > .5) {
		for (let i = 0; i < 500; i++) { const a = hash(i) * 6.283, q = 2.5 + 12 * hash(i + .5), y = 9 + 70 * hash(i + 9.1); if (Math.abs(y - dp[1]) < 26) e.ball(dp[0] + Math.cos(a) * q, y, Math.sin(a) * q - 3, .03 + .1 * hash(i + 3.3) ** 3, WHITE, .1); }
		for (let i = 0; i < 420; i++) { const q = hash(i + .3) ** 1.4, l = q * Math.min(up, 7); e.ball(dp[0] + (hash(i) - .5) * (.45 + q * 1.3), dp[1] - .35 - l, dp[2] + (hash(i + 7) - .5) * (.45 + q), .062 * (1 - q) + .014, mixv(GOLD, RED, q), 0, 2.4 * (1 - q) + .4); }
	}
	// the floor of dots, still moving from the hit
	for (let j = 0; j < 60; j++) for (let i = 0; i < V(130, 70); i++) { const x = (i - V(65, 35)) * .8, z = 9 - j * .9, d = Math.hypot(x - dp[0] * .5, z); const q = d - u * 17; e.ball(x, V(-6.4, -11) + 2.4 * Math.exp(-d * .03) * Math.exp(-u * .8) * Math.exp(-q * q / 12) * Math.cos(q * .8) + .22 * Math.sin(d * .5 - u * 2.4 - 1.41) + .5 * pulse * Math.exp(-(((d - 4) / 3) ** 2)), z, .3, [.032, .032, .036]); }
	const wk = outExpo(seg(u, P1 + .05, P1 + .75));
	if (wk > 0) { const y = V(1.25, .3), x1 = V(-tot / 2 + mk + gapp + ww / 2, 0); // solid letters, one after another
		stand('Nawora', cap, WM, (i, x) => { const g = outExpo(seg(u, P1 + .05 + i * .07, P1 + .95 + i * .07)); return { p: [x1 + x, y - cap / 2 - (1 - g) * 2.4, (1 - g) * -5], s: g, rx: (1 - g) * -1.2, ry: .1 * Math.sin(u * .9 - .6) }; });
		const g = outExpo(seg(u, P1 + .8, P1 + 1.6)), h = V(.62, .37); if (g > 0) say('GROUP OF COMPANIES', [x1, y - cap / 2 - V(.75, .52), 0], Math.min(h, sized('GROUP OF COMPANIES', ww * .98, { wdth: 112, wght: 700, track: .08 })), { wdth: 112, wght: 700, track: .08, col: mul(PAPER, .85 * g) }); }
	const l1 = u - B(2), l2 = u - B(3);
	const cx = follow * dp[0], cy = up > 0 ? up + follow * (dp[1] - up - 1.2) : 0;
	const ov = l1 > 0 && cy < 14 ? (x, w, h) => {
		x.save(); x.translate(0, h * cy / 12.6);
		const gk = sm(l1, 0, .5), gr = x.createLinearGradient(0, h * .55, 0, h); gr.addColorStop(0, 'rgba(5,4,5,0)'); gr.addColorStop(.6, `rgba(5,4,5,${.72 * gk})`); gr.addColorStop(1, `rgba(5,4,5,${.86 * gk})`); x.fillStyle = gr; x.fillRect(0, h * .55, w, h * .45);
		const s1 = V(h * .088, w * .102), y1 = V(h * .755, h * .737), txt = 'nawora.lk', n = clamp(Math.floor((l1 - .22) / .055) + 1, 0, txt.length), o = { wdth: 112, wght: 700, track: 0 }; // typed, then underlined by the dot's red
		const tw = measure(txt, s1, o), px = s1 * .55, py = s1 * .42, bx = w / 2 - tw / 2 - px, bw = tw + px * 2, bh = s1 * .75 + py * 2, k = outExpo(seg(l1, 0, .45)); x.fillStyle = '#E1251B'; const cw = bh + (bw - bh) * k; x.beginPath(); x.roundRect(w / 2 - cw / 2, y1 - s1 * .62 - py + s1 * .03, cw, bh, bh / 2); x.fill();
		x.fillStyle = '#FFFFFF'; draw(x, txt.slice(0, n), w / 2 - tw / 2, y1, s1, o);
		{ const k4 = outExpo(seg(l1, 0, .6)), o4 = { wdth: 112, wght: 700, track: .08, align: .5 }; x.globalAlpha = k4; x.fillStyle = '#F5F2ED'; draw(x, 'OUR WEBSITE IS LIVE', w / 2, y1 - s1 * V(1.5, 1.45) + (1 - k4) * s1 * .3, V(h * .036, w * .046), o4); x.globalAlpha = 1; }
		if (l2 > 0) { const o3 = { wdth: 108, wght: 500, track: .005 }, s3 = V(h * .046, w * .052), k3 = outExpo(seg(l2, 0, .6)); x.globalAlpha = k3; x.fillStyle = '#F5F2ED'; draw(x, 'Behind every better business.', w / 2, V(h * .9, h * .815) + (1 - k3) * s3, s3, { ...o3, align: .5 }); x.globalAlpha = 1; }
		x.restore();
	} : null;
	const push = seg(u, 0, 8);
	return { ...seaLook, spec: 2.2, bgA: [.003, .002, .003], bgB: [.008, .004, .005], key: [2.5, 2.45, 2.4], envHi: [.16, .16, .175], keyI: .85, fog: .011, cam: { eye: [mix(3.5, 0, outCubic(seg(u, 0, 2.2))) + .5 * Math.sin(u * .6) + cx, mix(-1.5, .5, outCubic(seg(u, 0, 2))) + cy, mix(13, 18, outExpo(seg(u, 0, 1.4))) - push * .8], at: [cx, V(-.4, 0) + cy, 0], fov: 40, aperture: .05, focus: 17.6 }, dot: [...dp, .68 * sc], dotC: mul(RED, 2.6 + 1.2 * pulse), glow: .5 + .35 * pulse + 5 * Math.exp(-u * 6) + .8 * charge, shadow: { at: [0, 0, 0], r: 15 }, overlay: ov, post: { bloom: .8, ca: .012 + .08 * Math.exp(-u * 5), vig: .45, flash: .95 * Math.exp(-u * 11), flashC: [1, .95, .93], shake: shakeAt(t, B(AT.finale), .022, 4.5), zoom: .2 * Math.exp(-u * 6) + .1 * follow, exp: 1.3 } };
}

// ---------------------------------------------------------------- 16. the wish: the rocket bursts, and it is a new year
const YEAR = '2027';
// beat, x, y, z, reach, sparks, colour, second colour
const SHELLS = [[0, 0, 5, -9, 9.5, 620, RED, GOLD], [2, 0, 9, -15, 12, 560, GOLD, WHITE], [4, -5, 8.6, -13, 6.5, 330, WHITE, RED], [5, 5, 7.4, -14, 6.5, 330, RED, RED], [7, -3.2, 7.2, -14, 6, 300, GOLD, GOLD], [8, 3.2, 9.2, -13, 7.5, 380, WHITE, GOLD], [10, -5, 8.4, -14, 6.5, 330, RED, GOLD], [11, 1, 9.4, -14, 6.5, 330, GOLD, WHITE], [12, 5, 7.6, -14, 6.5, 330, WHITE, RED], [13.5, -2.6, 8.8, -13, 7, 340, RED, GOLD]];
function wish(t, e) {
	const u = t - B(AT.wish), W = viewW(18, 40), spread = V(1.7, 1); let lit = [0, 5, -9], glow = 0, tint = RED;
	SHELLS.forEach(([bt, sx, sy, sz, reach, n, c1, c2], q) => {
		const v = u - bt * BEAT, X = sx * spread;
		if (v < 0) { const k = 1 + v / (BEAT * 1.6); if (q > 1 && k > 0) for (let i = 0; i < 16; i++) { const y = mix(-9, sy, outCubic(k)) - i * .22 * (1.15 - k); e.ball(X + Math.sin(k * 9 + q) * .12 * (1 - k), y, sz, .1 * (1 - i / 17), GOLD, 0, 3 * (1 - i / 16)); } return; } // the rocket on its way up
		if (v > 2.5) return;
		const g = Math.exp(-v * 3.2) * reach / 9; if (g > glow) { glow = g; lit = [X, sy, sz]; tint = c1; }
		for (let i = 0; i < n; i++) { const id = i + q * 1000, cz = 1 - 2 * (i + .5) / n, a = i * 2.39996 + q, rr = Math.sqrt(1 - cz * cz), far = reach * (i % 3 ? 1 : .55) * (.88 + .24 * hash(id)), life = 1.25 + .95 * hash(id + .7);
			for (let j = 0; j < 5; j++) { const w = v - j * .05; if (w <= 0 || w > life) break; const d = far * (1 - Math.exp(-3.1 * w)), l = 1 - w / life, tw = w > .8 ? .45 + .9 * hash(id + Math.floor(t * 22)) : 1;
				const y = sy + cz * d - 1.25 * w * w, z = sz + Math.sin(a) * rr * d * .8, hush = mix(1, mix(.22, 1, sm(y * 18.6 / (18.6 - z), 2.6, 4.6)), sm(u, BEAT * .6, BEAT * 1.4)); // sparks dim as they fall behind the words
				e.ball(X + Math.cos(a) * rr * d, y, z, .1 * Math.sqrt(l) * (1 - .17 * j), i % 3 ? c1 : c2, 0, (2.8 * l * tw * (1 - .75 * Math.exp(-w * 9)) + .1) * (1 - .17 * j) * hush); } }
	});
	for (let i = 0; i < 150; i++) { const v = u - .5 - hash(i) * 1.5; if (v <= 0) continue; const z = -6 + 5 * hash(i + .2), y = 8.5 - ((v * (1.1 + .9 * hash(i + .4))) % 18); e.ball((hash(i + .6) - .5) * V(26, 13) + .5 * Math.sin(v * 1.7 + i), y, z, .035 + .045 * hash(i + .8), [WHITE, GOLD, RED][i % 3], .2, i % 3 ? .5 : 0); } // confetti, of dots
	floor(e, t, V(-6.4, -11), .3 + .5 * glow);
	const o = { wdth: V(104, 100), wght: 900, track: -.01 }, slamIn = (at) => outExpo(seg(u, at, at + .55));
	const L = P ? [['HAPPY', 2.75, BEAT], ['NEW YEAR', 1.52, BEAT * 1.5]] : [['HAPPY NEW YEAR', 2.4, BEAT]], th = sized(P ? 'NEW YEAR' : L[0][0], W * V(.56, .84), o);
	for (const [s, y, at] of L) { const k = slamIn(at); if (k > 0) for (const q of [{ line: true, col: INK }, { col: PAPER }]) say(s, [0, y, mix(5, 0, k) + (q.line ? 0 : .04)], th * 1.1, { ...o, halo: .06, ...q }); }
	const so = { wdth: 104, wght: 900, track: .01 }, cap = W * V(.5, .84) / measure(YEAR, 1 / .686, so), y0 = V(-.3, -.65);
	stand(YEAR, cap, so, (i, x) => { const at = BEAT * 2 + i * .06, g = outBack(seg(u, at, at + .5), 1.3); return { p: [x, y0 - cap / 2 - (1 - g) * 2.5, (1 - g) * -4], s: u > at ? Math.max(0, g) : 0, rx: (1 - clamp(g)) * -1.3, ry: .13 * Math.sin(u * .9 - .5) }; });
	const l1 = u - B(1), l2 = u - B(1, 2);
	const ov = l1 > 0 ? (x, w, h) => {
		const k = outExpo(seg(l1, 0, .6)), s = V(h * .044, w * .053), y = V(h * .735, h * .69); x.globalAlpha = k; x.fillStyle = '#F5F2ED'; draw(x, 'From all of us at Nawora', w / 2, y + (1 - k) * s, s, { wdth: 108, wght: 600, track: .005, align: .5 }); x.globalAlpha = 1;
		if (l2 <= 0) return; const s1 = V(h * .07, w * .088), y1 = V(h * .855, h * .772), q = { wdth: 112, wght: 700, track: 0 }, tw = measure('nawora.lk', s1, q), p = outBack(seg(l2, 0, .45), 1.3), bw = (tw + s1 * 1.1) * p, bh = s1 * 1.59 * p, cy = y1 - s1 * .245; // the address, once more
		x.fillStyle = '#E1251B'; x.beginPath(); x.roundRect(w / 2 - bw / 2, cy - bh / 2, bw, bh, bh / 2); x.fill(); x.save(); x.translate(w / 2, cy); x.scale(p, p); x.fillStyle = '#FFFFFF'; draw(x, 'nawora.lk', -tw / 2, s1 * .245, s1, q); x.restore();
	} : null;
	const rise = 7 * (1 - outExpo(seg(u, 0, 1.3))), dim = 1 - inCubic(seg(t, END0 - .7, END0 - .04));
	return { ...seaLook, spec: 2.2, bgA: [.003, .002, .004], bgB: [.012, .004, .006], key: [2.5, 2.45, 2.4], envHi: [.16, .16, .175], keyI: .85, fog: .006, cam: { eye: [.6 * Math.sin(u * .5), .4 - rise, 18.6 - u * .12], at: [0, -rise, 0], fov: 40, aperture: .02, focus: 18 }, dot: [...lit, .7], dotC: mul(tint, 5 * glow), glow: 1.6 * glow, shadow: { at: [0, 0, 0], r: 15 }, overlay: ov, post: { bloom: 1, ca: .012 + .05 * Math.exp(-u * 5), vig: .45, flash: .95 * Math.exp(-u * 10) + .16 * Math.exp(-Math.max(0, u - 2 * BEAT) * 9) * (u >= 2 * BEAT), flashC: [1, .93, .86], shake: shakeAt(t, u < 2 * BEAT ? B(AT.wish) : B(AT.wish, 2), .02, 5), zoom: .2 * Math.exp(-u * 6), exp: 1.25 * dim } };
}

// ---------------------------------------------------------------- the cut
export const CUT = [['screen', screen, 8], ['dot', oneDot, 10], ['fall', fall, 14], ['splash', splash, 12], ['name', name, 10], ['island', island, 10], ['launch', launch, 10], ['wall', wall, 8], ['phone', phone, 10], ['tunnel', tunnel, 14], ['media', media, 9], ['ink', inkRoom, 14], ['plates', plates, 4], ['jobs', jobs, 4], ['trio', trio, 10], ['gallery', gallery, 12], ['finale', finale, 10], ['wish', wish, 10]].map(([k, f, n]) => [B(AT[k]), f, n]);
export function shot(t) { let c = CUT[0]; for (const x of CUT) if (t >= x[0] - 1e-6) c = x; return c; }
