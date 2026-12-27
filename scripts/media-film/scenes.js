// Scenes 1 to 5: the feed that stops, the second, the plan, the layers, the audience.
import { p, E, set, say, rnd, clamp, lerp, el } from './engine.js';
import { put, chip, post, phone, reelUI, ic, play, img } from './parts.js';
const ROLL = ['d1', 'chat45', 'd4', 'print45', 'd2', 'talk45', 'd8', 'd6', 'flat45', 'd3', 'd7', 'd5'];
const drift = (t, s, a = 10) => [Math.sin(t * 1.1 + s * 2.1) * a, Math.cos(t * .9 + s * 1.7) * a];
/** Pops in at a, leaves at b, floating meanwhile. */
export const float = (n, x, y, a, b = 1e9, { rz = 0, s = 1, from = [0, 60], seed = 1, amp = 9 } = {}) => (t, m = {}) => {
	const k = p(t, a, .7, E.spring), o = p(t, a, .16), q = p(t, b, .3, E.in), [dx, dy] = drift(t, seed, amp);
	set(n, { x: x + dx + from[0] * (1 - k) + (m.x ?? 0), y: y + dy + from[1] * (1 - k) - q * 50 + (m.y ?? 0), s: s * (.5 + .5 * k) * (1 - q * .25), rz: rz + dx * .18, o: o * (1 - q), b: q * 10 });
};

/* 1. Every thumb keeps scrolling. Yours just stopped. (0 to 4) */
const SLAM = 3;
const feed = {
	a: 0, b: 4, from: [540, 1180], look: (t) => ({ energy: t < SLAM ? 0 : 1.6 * Math.exp(-(t - SLAM) * 2.4) }),
	build(root, { w }) {
		const wall = el('<div class="c" style="left:540px;top:1080px;perspective:1700px"><div class="c"></div></div>', root), tilt = wall.firstElementChild;
		const ROWS = 6, PH = 790, cards = [];
		for (let c = -1; c <= 1; c++) for (let r = 0; r < ROWS; r++) { if (c === 0 && r === 0) continue; cards.push({ c, r, n: put(tilt, post(ROLL[(r * 3 + (c + 1) * 5) % 12], true)) }); }
		const hero = put(tilt, post('hero45', false)), neon = el('<div class="neon" style="left:-14px;top:-14px;width:488px;height:772px;border-radius:48px"></div>', hero.firstElementChild);
		const flash = el('<div class="a" style="width:1080px;height:1920px;background:radial-gradient(circle at 50% 60%,rgba(255,120,130,.95),rgba(216,24,54,.4) 45%,transparent 75%)"></div>', root);
		el('<div class="a" style="width:1080px;height:900px;background:linear-gradient(180deg,rgba(5,9,20,.94) 20%,rgba(5,9,20,.80) 60%,transparent)"></div>', root);
		const thumb = put(root, '<div style="width:128px;height:128px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.55),rgba(255,255,255,.18) 60%,rgba(255,255,255,.06));border:3px solid rgba(255,255,255,.75)"></div>');
		const l1 = say(root, { rows: [['Every', 'thumb'], ['keeps', 'scrolling.']], times: w('scroll'), y: 410, size: 134, tone: 'ink', out: 2.16 });
		const l2 = say(root, { rows: [['Yours', 'just'], ['stopped.']], times: w('stopped'), y: 390, size: 134, tone: 'ink', pill: [2, 2], pillAt: SLAM });
		const likes = [chip(root, 'white', ic('heart', 34, '#D81836', 2, '#D81836'), ''), chip(root, 'white', ic('save', 32, '#0A1424', 2.4), 'Saved'), chip(root, 'white', ic('send', 32, '#0A1424', 2.2), 'Shared')];
		const fl = [float(likes[0], 150, 870, 3.12, 9, { rz: -8, seed: 1 }), float(likes[1], 900, 1010, 3.2, 9, { rz: 5, seed: 2 }), float(likes[2], 178, 1500, 3.28, 9, { rz: -4, seed: 3 })];
		return (t) => {
			const left = SLAM - t, go = left > 0, tau = t - SLAM;
			const pos = go ? -(2500 * left) + 150 * Math.sin(2 * Math.PI * left / .6) : 70 * Math.exp(-7 * tau) * Math.sin(20 * tau);
			const v = go ? 2500 - 150 * 2 * Math.PI / .6 * Math.cos(2 * Math.PI * left / .6) : 0;
			const k = p(t, SLAM, .8, E.spring), push = p(t, SLAM + .15, 2, E.out);
			set(tilt, { rx: lerp(30, 0, k), rz: lerp(-13, 0, k), ry: lerp(-10, 0, k), s: lerp(1.02, 1.2, k) + push * .05 });
			const by = go ? clamp(v / 120, 0, 30) : 0;
			const L = ROWS * PH, wrap = (y) => ((y % L) + L * 1.5) % L - L / 2;
			for (const { c, r, n } of cards) { const y = wrap(-r * PH + (c ? 395 * c + 180 : 0) - pos * (c ? .92 : 1)); set(n, { x: c * (500 + k * 60), y, o: Math.abs(y) > 1650 ? 0 : lerp(.95, .30, k), by }); }
			const hy = wrap(-pos); set(hero, { y: go ? hy : -pos, z: 1, o: Math.abs(hy) > 1650 ? 0 : 1, by });
			set(neon, { o: go ? 0 : p(t, SLAM, .1) * (.85 + .15 * Math.sin(tau * 9)) });
			set(flash, { o: go ? 0 : .75 * Math.exp(-tau * 7) });
			const f = ((SLAM - t) / .6 + 100) % 1, ph = 1 - f; // the thumb flicks up with each surge
			set(thumb, { x: 800 + 30 * Math.sin(ph * 5), y: lerp(1560, 1130, E.io(clamp(ph * 1.6))), o: go ? clamp(ph * 8) * clamp((1 - ph) * 3) * .9 : 0 });
			l1(t); l2(t); fl.forEach((q) => q(t));
		};
	},
};

/* 2. That's no accident. One good second, earns the next. (4 to 8) */
const second = {
	a: 4, b: 8, from: [540, 1300],
	build(root, { w }) {
		const disc = put(root, '<div style="width:900px;height:900px;border-radius:50%;background:linear-gradient(160deg,#FF4A60,#D81836 55%,#A60C28)"></div>');
		const ph = phone(root); ph.screen.innerHTML = img('hero916', 440, 952, 'position:absolute') + reelUI();
		const pic = ph.screen.querySelector('img'), pr = ph.screen.querySelector('.pr'), hrt = ph.screen.querySelector('.hrt');
		const l1 = say(root, { rows: [["That’s", 'no'], ['accident.']], times: w('accident'), y: 370, size: 132, tone: 'paper', pill: [2, 2], pillAt: 4.8, out: 5.5 });
		const l2 = say(root, { rows: [['One', 'good', 'second,'], ['earns', 'the', 'next.']], times: w('second'), y: 340, size: 116, tone: 'paper', pill: [3, 5], pillAt: 7.0 });
		const thumbs = ['hero45', 'hands', 'flatbox', 'laptop'].map((n, i) => put(root, `<div style="padding:7px;background:#fff;border-radius:26px;box-shadow:0 16px 40px rgba(120,20,40,.25)">${img(n === 'hero45' ? 't_hero45' : 't_' + n, 150, 150, 'border-radius:20px')}</div>`));
		const bar = put(root, `<div class="white" style="width:930px;height:142px;border-radius:71px;display:flex;align-items:center;padding:0 54px;gap:38px"><svg width="40" height="48"><rect width="13" height="48" rx="5" fill="#0A1424"/><rect x="26" width="13" height="48" rx="5" fill="#0A1424"/></svg>
			<div style="position:relative;flex:1;height:14px;border-radius:7px;background:#EFE3E2"><div class="fill" style="position:absolute;height:14px;border-radius:7px;background:#D81836"></div><div class="hot" style="position:absolute;top:-6px;height:26px;border-radius:13px;background:linear-gradient(90deg,#FF7585,#D81836);box-shadow:0 0 26px rgba(255,60,90,.9)"></div><div class="knob" style="position:absolute;top:-17px;width:48px;height:48px;margin-left:-24px;border-radius:50%;background:#fff;border:7px solid #D81836;box-shadow:0 6px 18px rgba(160,20,50,.4)"></div></div></div>`);
		const [fill, hot, knob] = ['.fill', '.hot', '.knob'].map((q) => bar.querySelector(q));
		const timer = put(root, '<div class="chip dark" style="height:82px;font-size:38px;font-variant-numeric:tabular-nums;font-weight:600"><svg width="36" height="36" viewBox="0 0 36 36"><circle cx="18" cy="18" r="14" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="5"/><circle class="ar" cx="18" cy="18" r="14" fill="none" stroke="#FF5C70" stroke-width="5" stroke-linecap="round" pathLength="1" transform="rotate(-90 18 18)"/></svg><b style="font-weight:600">0:00</b></div>');
		const num = timer.querySelector('b'), ar = timer.querySelector('.ar');
		const bits = [chip(root, 'white', ic('heart', 34, '#D81836', 2, '#D81836'), ''), chip(root, 'white', ic('comment', 32, '#0A1424', 2.2), 'Where can I buy this?', 'font-size:27px;'), chip(root, 'white', ic('save', 32, '#0A1424', 2.4), 'Saved'), chip(root, 'red', play(28), 'Watching')];
		const fl = [float(bits[0], 152, 960, 4.55, 5.55, { rz: -9, seed: 1 }), float(bits[1], 812, 860, 4.75, 5.55, { rz: 4, seed: 2 }), float(bits[2], 176, 1420, 4.95, 9, { rz: -5, seed: 3 }), float(bits[3], 892, 1500, 5.1, 9, { rz: 5, seed: 4 })];
		return (t) => {
			const k = p(t, 3.95, 1.1, E.outX), z = p(t, 5.55, .8, E.io), out = p(t, 7.6, .5, E.in);
			set(disc, { x: 540 + 40 * (1 - k), y: 1190 + z * 160, s: .2 + .8 * p(t, 4.05, .8, E.back) });
			set(ph.at, { x: 540, y: 1210 + (1 - k) * 1100 + z * 190 });
			ph.turn(lerp(18, 5, k) + z * 6 + Math.sin(t) * 1.5, lerp(-62, -17, k) + z * 13 + Math.sin(t * .8) * 3, lerp(9, 2, k) - z * 2, 1.03 + z * .1 + out * .1);
			pic.style.transform = `scale(${1.12 - .02 * (t - 4)})`;
			const beat = Math.floor((t - 6.1) / .5), q = clamp((t - 5.95) / 2.2) * .82;
			pr.style.width = `${clamp((t - 4) / 5) * 388}px`; hrt.style.transform = `scale(${1 + .35 * Math.exp(-((t - 5.0) % 9) * 6) * (t > 5)})`;
			const bk = p(t, 5.7, .75, E.spring);
			set(bar, { x: 540, y: 850 + (1 - bk) * 260, s: .6 + .4 * bk, o: p(t, 5.7, .15), rx: (1 - bk) * 40 });
			const px = q * 100; fill.style.width = `${px}%`; knob.style.left = `${px}%`;
			hot.style.width = `${Math.min(px, 34)}%`; hot.style.opacity = p(t, 6.25, .2);
			set(timer, { x: 860, y: 640 + (1 - p(t, 5.85, .6, E.spring)) * 60, o: p(t, 5.85, .15), rz: 3 });
			const sec = clamp((t - 6.2) / .55, 0, 2.99); num.textContent = `0:0${Math.floor(sec)}`; ar.setAttribute('stroke-dasharray', `${sec % 1 || .001} 2`);
			thumbs.forEach((n, i) => { const a = [6.3, 6.85, 7.1, 7.35][i], g = p(t, a, .55, E.spring); set(n, { x: 230 + i * 150 - (i > 2 ? 0 : 0), y: 660 + (1 - g) * 160, s: .4 + .6 * g, rz: [-6, 4, -3, 5][i], o: p(t, a, .1) }); });
			l1(t); l2(t); fl.forEach((f) => f(t));
		};
	},
};

/* 3. You don't need more posts. You need a plan. (8 to 12) */
const SNAP = 10.5;
const plan = {
	a: 8, b: 12, from: [540, 1160], look: (t) => ({ energy: t > SNAP ? Math.exp(-(t - SNAP) * 3) : 0 }),
	build(root, { w }) {
		const cal = put(root, `<div class="glass" style="width:960px;height:986px;border-radius:52px;padding:34px 39px"><div style="display:flex;align-items:center;gap:18px;color:#fff;height:62px">${ic('cal', 40, '#fff', 2)}<b style="font:640 41px Archivo;letter-spacing:-.03em">Content plan</b><span style="margin-left:auto;font-size:27px;opacity:.8;font-weight:500">This month</span></div>
			<div style="display:flex;color:rgba(255,255,255,.66);font-size:23px;font-weight:560;margin-top:18px">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => `<div style="width:126px;text-align:center">${d}</div>`).join('')}</div>
			${Array.from({ length: 35 }, (_, i) => `<div class="a" style="left:${39 + (i % 7) * 126 + 5}px;top:${166 + Math.floor(i / 7) * 157}px;width:116px;height:147px;border-radius:22px;background:rgba(255,255,255,.085);color:rgba(255,255,255,.62);font-size:20px;font-weight:560;padding:4px 12px">${i < 31 ? i + 1 : ''}</div>`).join('')}</div>`);
		const CX = 540, CY = 1160, cell = (i) => [CX - 480 + 39 + (i % 7) * 126 + 63, CY - 493 + 166 + Math.floor(i / 7) * 157 + 87];
		const days = [0, 2, 4, 5, 8, 9, 11, 13, 15, 16, 18, 20, 21, 23, 25, 27, 29], names = ['hero45', 'd1', 'flatbox', 'd8', 'chatface', 'd2', 'hands', 'd6', 'd4', 'laptop', 'd5', 'flat45', 'd9', 'print45', 'd7', 'face', 'd3'];
		const r = rnd(21), all = [...names, ...['talk45', 'd1', 'printsq', 'd4', 'chatdesk', 'd2', 'flatred', 'd8', 'd9', 'd5']];
		const tiles = all.map((n, i) => {
			const node = put(root, `<div style="width:108px;height:108px;border-radius:20px;overflow:hidden;box-shadow:0 14px 34px rgba(60,0,15,.4)">${img('t_' + n, 108, 108)}</div>`);
			const ck = i < days.length ? el(`<div class="a" style="left:22px;top:-66px;width:46px;height:46px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center">${ic('check', 28, '#D81836', 3.4)}</div>`, node) : 0;
			const gx = (i % 5) / 4, gy = Math.floor(i / 5) / 5;
			return { node, ck, i, x: 70 + gx * 940 + (r() - .5) * 170, y: 820 + gy * 860 + (r() - .5) * 150, rz: (r() - .5) * 90, s: 1.25 + r() * 1.15, w: r() * 6 };
		});
		const l1 = say(root, { rows: [['You', "don’t", 'need'], ['more', 'posts.']], times: w('posts'), y: 320, size: 118, tone: 'red', strike: [3, 4], strikeAt: 9.42, dim: 9.75, dimTo: .5 });
		const l2 = say(root, { rows: [['You', 'need', 'a', 'plan.']], times: w('plan'), y: 545, size: 118, tone: 'red', pill: [3, 3], pillAt: SNAP });
		return (t) => {
			const c = p(t, SNAP - .28, .7, E.spring), z = p(t, SNAP, 2, E.out);
			set(cal, { x: CX, y: CY + (1 - c) * 120, s: .86 + .14 * c, o: p(t, SNAP - .28, .25) });
			for (const q of tiles) {
				const inn = p(t, 8.02 + q.i * .032, .6, E.spring), keep = q.i < days.length, k = p(t, SNAP - .18 + q.i * .014, keep ? .62 : .4, keep ? E.back : E.in), [dx, dy] = drift(t * 1.5, q.w, 26);
				const sx = q.x + dx, sy = q.y + dy + (1 - inn) * 900, rz = q.rz + (t - 8) * (q.i % 2 ? 9 : -9);
				if (keep) { const [x, y] = cell(days[q.i]), arc = Math.sin(Math.PI * clamp(k)) * -70; set(q.node, { x: lerp(sx, x, k), y: lerp(sy, y, k) + arc, rz: lerp(rz, 0, k), s: lerp(q.s, 1, k) * (1 + .12 * Math.exp(-Math.pow((t - 11.12 - q.i * .03) * 9, 2))), o: 1 }); const g = p(t, 11.1 + q.i * .03, .3, E.back); q.ck.style.transform = `scale(${g})`; }
				else set(q.node, { x: sx, y: sy + k * 1000, rz: rz + k * 120, s: q.s, o: 1 - k * .6 });
			}
			l1(t); l2(t);
		};
	},
};

/* 4. Behind every post that works, there's work you never see. (12 to 16.5) */
const layers = {
	a: 12, b: 16.5, from: [540, 820], look: (t) => ({ arc: p(t, 12, 1), arcY: lerp(640, 560, p(t, 12, 4)), energy: .25 }),
	build(root, { w }) {
		const persp = el('<div class="c" style="left:540px;top:790px;perspective:3000px"><div class="c d3"></div></div>', root), rig = persp.firstElementChild;
		const pl = (h, st = '') => `<div class="k card" style="width:540px;height:675px;border:2px solid rgba(255,255,255,.34);background:linear-gradient(150deg,rgba(70,84,128,.80),rgba(22,30,58,.86));color:#fff;padding:44px;${st}">${h}</div>`;
		const line = (W, o = .5, h = 18) => `<div class="bar" style="width:${W}px;height:${h}px;opacity:${o};margin-bottom:24px"></div>`;
		const html = [
			pl(`<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:26px">${Array.from({ length: 9 }, (_, i) => `<div style="height:170px;border-radius:26px;background:${i === 4 ? '#D81836' : 'rgba(255,255,255,.14)'};display:flex;align-items:center;justify-content:center">${ic('user', 84, '#fff', 1.6)}</div>`).join('')}</div>`),
			pl(`${line(210, .5)}<div style="font:760 132px/.92 Archivo;letter-spacing:-.05em;margin:26px 0 44px">Stop<br>them<br>first.</div>${line(400, .3)}${line(300, .3)}`),
			pl(`<div style="font:760 190px/1 Archivo;letter-spacing:-.05em">Aa</div><div style="display:flex;gap:18px;margin:38px 0 46px">${['#D81836', '#FF8A78', '#F6F1E9', '#0B1431', '#8D93A1'].map((c) => `<div style="width:74px;height:74px;border-radius:50%;background:${c};border:3px solid rgba(255,255,255,.55)"></div>`).join('')}</div><div style="display:grid;grid-template-columns:2fr 1fr;gap:20px"><div style="height:170px;border-radius:22px;background:rgba(255,255,255,.18)"></div><div style="height:170px;border-radius:22px;background:#D81836"></div></div>`),
			pl(`<div style="display:flex;gap:16px;align-items:center;margin-bottom:46px">${ic('pen', 56, '#fff', 2)}${line(170, .6, 22).replace('margin-bottom:24px', '')}</div>${[440, 410, 440, 260].map((x) => line(x, .55, 22)).join('')}<div style="height:26px"></div>${[440, 350].map((x) => line(x, .35, 22)).join('')}<div style="display:flex;gap:18px;margin-top:30px"><div style="width:150px;height:56px;border-radius:30px;background:#D81836"></div><div style="width:120px;height:56px;border-radius:30px;background:rgba(255,255,255,.2)"></div></div>`),
			`<div class="k" style="width:540px;height:675px">${img('hero45', 540, 675, 'border-radius:40px')}<div class="neon" style="inset:-7px;border-radius:46px"></div><div class="a" style="left:40px;top:auto;bottom:38px;color:#fff;font:700 62px/1 Archivo;letter-spacing:-.04em;text-shadow:0 2px 20px rgba(0,0,0,.6)">Packed<br>with love.</div></div>`,
		];
		const plates = html.map((h) => el(`<div class="c d3">${h}<div class="c an" style="transform:translate3d(270px,-120px,0)"></div><div class="c an" style="transform:translate3d(-270px,120px,0)"></div></div>`, rig));
		const NAMES = [['user', 'Audience'], ['bolt', 'Hook'], ['drop', 'Design'], ['pen', 'Caption'], ['image', 'The post']];
		const tags = NAMES.map(([i, n], k) => chip(root, k === 4 ? 'red' : 'white', ic(i, 32, k === 4 ? '#fff' : '#D81836', 2.2), n, 'height:74px;font-size:31px;'));
		const wires = el('<svg class="a" width="1080" height="1920" fill="none" stroke="#fff" stroke-width="2.500" opacity=".6">' + '<path/>'.repeat(5) + '</svg>', root), wp = [...wires.children]; root.insertBefore(wires, tags[0]);
		const l1 = say(root, { rows: [['Behind', 'every', 'post'], ['that', 'works,']], times: w('behind'), y: 1420, size: 112, tone: 'ink', out: 14.02 });
		const l2 = say(root, { rows: [["there’s", 'work'], ['you', 'never', 'see.']], times: w('never'), y: 1452, size: 112, tone: 'ink', pill: [3, 4], pillAt: 15.05 });
		return (t) => {
			const inn = p(t, 11.95, .9, E.outX), k = p(t, 14.05, 1.35, E.io), spin = (t - 12) * 2.2;
			rig.style.transform = `translateY(${k * 260 - k * 0}px) rotateX(${lerp(4, 61, k)}deg) rotateZ(${lerp(0, -40, k) + spin * k * 1.1}deg) rotateY(${lerp(-9 + spin, 0, k)}deg) scale(${(.72 + .28 * inn) * lerp(1.3, .93, k) + .02 * (t - 12)})`;
			rig.style.opacity = inn;
			plates.forEach((n, i) => { n.style.transform = `translateZ(${lerp(-(4 - i) * 6, i * 212, p(t, 14.05 + (4 - i) * .05, 1.3, E.io))}px)`; n.style.visibility = i === 4 || k > .01 ? 'visible' : 'hidden'; });
			tags.forEach((n, i) => {
				const a = 14.85 + (4 - i) * .13, g = p(t, a, .55, E.spring), side = i % 2, b = plates[i].querySelectorAll('.an')[side].getBoundingClientRect();
				const x = side ? 150 : 926, y = b.top + (side ? -40 : -30); set(n, { x: x + (side ? -60 : 60) * (1 - g), y, s: .6 + .4 * g, o: p(t, a, .12) });
				wp[i].setAttribute('d', `M${b.left} ${b.top}L${lerp(b.left, x, g)} ${lerp(b.top, y, g)}`); wp[i].setAttribute('opacity', p(t, a, .2));
			});
			l1(t); l2(t);
		};
	},
};

/* 5. Who you're talking to. What they care about. And when they're listening. (16.5 to 22) */
const who = {
	a: 16.5, b: 22, from: [540, 1200],
	build(root, { w }) {
		const disc = put(root, '<div style="width:960px;height:960px;border-radius:50%;background:linear-gradient(160deg,#FF4A60,#D81836 55%,#A60C28)"></div>');
		const persp = el('<div class="c" style="perspective:2000px"><div class="c d3"></div></div>', root), rig = persp.firstElementChild;
		const face = (title, icon, body) => el(`<div class="k white" style="width:760px;height:800px;border-radius:56px;padding:46px 50px"><div style="display:flex;align-items:center;gap:18px;font:640 38px Archivo;letter-spacing:-.03em">${ic(icon, 40, '#D81836', 2.4)}${title}<div style="margin-left:auto;width:16px;height:16px;border-radius:50%;background:#D81836"></div></div>${body}</div>`, rig);
		const tag = (s, on) => `<div class="tg" style="padding:0 30px;height:72px;border-radius:40px;display:flex;align-items:center;font-size:31px;font-weight:560;letter-spacing:-.015em;${on ? 'background:#D81836;color:#fff' : 'background:#F6ECEA'}">${s}</div>`;
		const f1 = face('Audience', 'user', `<div style="position:relative;width:300px;height:300px;margin:34px auto 0"><svg class="a" width="300" height="300" viewBox="0 0 300 300"><circle cx="150" cy="150" r="143" fill="none" stroke="#F6DDDD" stroke-width="8"/><circle class="rg" cx="150" cy="150" r="143" fill="none" stroke="#D81836" stroke-width="8" stroke-linecap="round" pathLength="1" transform="rotate(-90 150 150)"/></svg>${img('chatface', 262, 262, 'position:absolute;left:19px;top:19px;border-radius:50%')}</div><div style="text-align:center;font:660 52px Archivo;letter-spacing:-.04em;margin-top:28px">Your customer</div><div style="display:flex;flex-wrap:wrap;gap:16px;justify-content:center;margin-top:28px">${tag('Shops by phone', 1)}${tag('Lives nearby')}${tag('Saves ideas')}${tag('Loves small shops', 1)}</div>`);
		const f2 = face('What matters to them', 'heart', `<div style="margin-top:44px">${[['Who made it', .94, 1], ['How it looks', .72], ['When it arrives', .55], ['The price', .43]].map(([n, v, on]) => `<div style="margin-bottom:36px"><div style="font-size:36px;font-weight:580;letter-spacing:-.02em;color:${on ? '#D81836' : '#0A1424'}">${n}</div><div style="height:30px;border-radius:15px;background:#F6ECEA;margin-top:15px"><div class="br" data-v="${v}" style="height:30px;border-radius:15px;background:${on ? 'linear-gradient(90deg,#FF7585,#D81836)' : '#0A1424'}"></div></div></div>`).join('')}</div>`);
		const heat = (d, h) => clamp(.10 + .95 * Math.exp(-(((h - 6.2) / 1.25) ** 2)) * (d > 4 ? 1 : .72) + .42 * Math.exp(-(((h - 2.6) / .8) ** 2)) * (d < 5 ? .8 : .4) + ((d * 7 + h * 3) % 5) * .022);
		const f3 = face('Best time to post', 'clock', `<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:11px;margin-top:40px">${Array.from({ length: 63 }, (_, i) => `<div class="ht" data-v="${heat(i % 7, Math.floor(i / 7))}" style="height:55px;border-radius:15px"></div>`).join('')}</div><div style="display:flex;justify-content:space-around;margin-top:16px;font-size:25px;font-weight:560;opacity:.6">${'MTWTFSS'.split('').map((d) => `<span>${d}</span>`).join('')}</div>`);
		const faces = [f1, f2, f3], rg = f1.querySelector('.rg'), brs = [...f2.querySelectorAll('.br')], hts = [...f3.querySelectorAll('.ht')], tgs = [...f1.querySelectorAll('.tg')];
		const y0 = 300, L = [['who', [["Who", "you’re", 'talking', 'to.']], [2, 3], 17.05, 18.05], ['what', [['What', 'they', 'care', 'about.']], [2, 3], 18.72, 19.65], ['when', [['And', 'when', "they’re", 'listening.']], [3, 3], 20.47, 1e9]]
			.map(([id, rows, pill, pillAt, dim], i) => say(root, { rows, times: w(id), y: y0 + i * 112, size: 83, tone: 'paper', pill, pillAt, pillOut: dim, dim }));
		const best = chip(root, 'dark', ic('clock', 34, '#FF8A98', 2.4), '7:30 pm', 'height:88px;font-size:38px;font-weight:600;');
		const a1 = chip(root, 'white', `<div style="display:flex">${['chatface', 'face', 'printsq'].map((n, i) => img(n, 50, 50, `border-radius:50%;border:4px solid #fff;margin-left:${i ? -16 : 0}px`)).join('')}</div>`, 'More like them', 'height:78px;'), a2 = chip(root, 'white', ic('heart', 34, '#D81836', 2, '#D81836'), '');
		const fl = [float(best, 810, 1330, 20.55, 1e9, { rz: 4, seed: 5, s: 1.05 }), float(a1, 262, 1650, 17.35, 18.1, { rz: -4, seed: 2 }), float(a2, 962, 880, 17.2, 1e9, { rz: 8, seed: 1 })];
		return (t) => {
			const k = p(t, 16.45, 1, E.outX);
			set(disc, { x: 620, y: 1290, s: .2 + .8 * p(t, 16.5, .8, E.back) });
			set(persp, { x: 540, y: 1220 + (1 - k) * 700 });
			const turn = p(t, 17.95, .7, E.io) + p(t, 19.5, .7, E.io), a = turn * 180, side = Math.round(turn);
			const ry = lerp(-58, -13, k) + Math.sin((t - 16.5) * .9) * 6;
			rig.style.transform = `rotateX(${6 + 2 * Math.sin(t)}deg) rotateY(${ry + a}deg) scale3d(${1 - .08 * Math.sin(Math.PI * (turn % 1))},${1 - .08 * Math.sin(Math.PI * (turn % 1))},1)`;
			faces.forEach((n, i) => { n.style.display = i === side ? 'block' : 'none'; n.style.transform = `translate(-50%,-50%) rotateY(${side * 180}deg)`; });
			rg.setAttribute('stroke-dasharray', `${p(t, 16.9, 1.1, E.io)} 2`); tgs.forEach((n, i) => { const g = p(t, 17 + i * .1, .5, E.spring); n.style.transform = `scale(${g})`; });
			brs.forEach((n, i) => { n.style.width = `${n.dataset.v * p(t, 18.4 + i * .09, .9, E.outX) * 100}%`; });
			hts.forEach((n, i) => { const v = n.dataset.v * p(t, 19.95 + (Math.floor(i / 7) * .05) + (i % 7) * .025, .5), pk = v > .8 ? .5 + .5 * Math.sin(t * 6) : 0; n.style.background = `rgb(${Math.round(lerp(246, 216, v))},${Math.round(lerp(236, 24, v))},${Math.round(lerp(234, 54, v))})`; n.style.boxShadow = v > .8 ? `0 0 ${14 + pk * 16}px rgba(255,60,90,.75)` : ''; });
			L.forEach((f) => f(t)); fl.forEach((f) => f(t));
		};
	},
};
export const SCENES = [feed, second, plan, layers, who];
