// Scenes 6 to 11: the edit, the month, the story, the crowd, the handover, the logo.
import { p, E, set, say, rnd, clamp, lerp, el } from './engine.js';
import { put, chip, post, phone, reelUI, ic, play, img, src } from './parts.js';
import { float } from './scenes.js';
const RED = '#D81836';

/* 6. Then, we make it. Every cut, every colour, every caption. (22 to 28) */
const GRADE = 25.5;
const edit = {
	a: 22, b: 28, from: [540, 1000], look: (t) => ({ arc: .8, arcY: 760, energy: t > 24.5 ? .7 * Math.exp(-((t * 2) % 1) * 3) : 0 }),
	build(root, { w }) {
		const V = 330, CUTS = [22, 24.5, 24.75, 25, 25.5, 26.5, 28.4], CLIPS = ['hero45', 'flatbox', 'chat45', 'hands', 'hero45', 'flat45'];
		const mon = put(root, `<div style="position:relative;width:600px;height:750px;border-radius:46px;overflow:hidden;background:#0A1424">
			<div class="raw a" style="width:600px;height:750px;filter:grayscale(.92) contrast(.78) brightness(1.02)"></div><div class="gr a" style="width:600px;height:750px"></div>
			<div class="wl a" style="width:7px;height:900px;top:-75px;background:#fff;box-shadow:0 0 30px 8px rgba(255,190,190,.9)"></div><div class="fl a" style="width:600px;height:750px;background:#fff"></div>
			<div class="a cap" style="left:0;top:auto;bottom:70px;width:600px;display:flex;justify-content:center;gap:16px;font:780 66px/1 Archivo;letter-spacing:-.045em;color:#fff">${['Packed', 'with', 'love.'].map((x, i) => `<span style="display:inline-block;padding:10px ${i === 2 ? 20 : 4}px 14px;border-radius:18px;${i === 2 ? `background:${RED}` : 'text-shadow:0 3px 22px rgba(0,0,0,.75)'}">${x}</span>`).join('')}</div></div><div class="neon" style="inset:-7px;border-radius:52px"></div>`);
		const names = [...new Set(CLIPS)], raw = mon.querySelector('.raw'), gr = mon.querySelector('.gr'), wl = mon.querySelector('.wl'), flash = mon.querySelector('.fl'), caps = [...mon.querySelectorAll('.cap span')], neon = mon.querySelector('.neon');
		for (const h of [raw, gr]) h.innerHTML = names.map((n) => img(n, 600, 750, 'position:absolute')).join('');
		const tl = put(root, `<div style="position:relative;width:1080px;height:400px"><div class="a" style="width:1080px;height:400px;background:linear-gradient(180deg,rgba(255,255,255,.12),rgba(255,255,255,.045));border:solid rgba(255,255,255,.2);border-width:2px 0"></div><div class="a in" style="height:400px"></div><div class="a" style="left:537px;top:-26px;width:6px;height:452px;border-radius:3px;background:#fff;box-shadow:0 0 22px rgba(255,255,255,.8)"></div><div class="a" style="left:526px;top:-44px;width:28px;height:28px;border-radius:50%;background:#fff;box-shadow:0 0 26px #fff"></div></div>`);
		const inn = tl.querySelector('.in'), X = (t) => (t - 22) * V, r = rnd(9);
		inn.innerHTML = Array.from({ length: 34 }, (_, i) => `<div class="a" style="left:${i * V / 4 - 600}px;top:16px;font-size:22px;font-weight:540;color:rgba(255,255,255,.62);width:80px;text-align:center;margin-left:-40px">${i % 2 ? '·' : `0:${String(Math.floor(i / 2)).padStart(2, '0')}`}</div>`).join('')
			+ CLIPS.map((n, i) => { const W = X(CUTS[i + 1]) - X(CUTS[i]) + (i ? 0 : 600) + (i === 5 ? 600 : 0), l = X(CUTS[i]) - (i ? 0 : 600), f = Math.max(1, Math.round(W / 118)); return `<div class="a cl" data-i="${i}" style="left:${l + 4}px;top:62px;width:${W - 8}px;height:142px;border-radius:18px;overflow:hidden;display:flex;border:3px solid rgba(255,255,255,.0)">${Array.from({ length: f }, () => `<div style="flex:1;height:142px;background:url(${src('m_' + (n === 'hands' || n === 'flatbox' ? 'flat45' : n))}) center 30%/cover;${n === 'hands' ? `background-image:url(${src('hands')})` : n === 'flatbox' ? `background-image:url(${src('flatbox')})` : ''}"></div>`).join('')}</div>`; }).join('')
			+ [['Then, we make it', 22.1, 24.2], ['cut', 24.35, 24.98], ['colour', 25.4, 26.1], ['caption', 26.4, 27.2]].map(([n, a, b], i) => `<div class="a tg" data-a="${a}" style="left:${X(a)}px;top:222px;width:${X(b) - X(a)}px;height:50px;border-radius:25px;font-size:26px;font-weight:580;display:flex;align-items:center;justify-content:center;white-space:nowrap">${n}</div>`).join('')
			+ `<svg class="a" style="left:-600px;top:288px" width="3000" height="96">${Array.from({ length: 200 }, (_, i) => { const h = 10 + 76 * Math.pow(r(), 1.4) * (.45 + .55 * Math.abs(Math.sin(i * .21))); return `<rect x="${i * 15}" y="${48 - h / 2}" width="7" height="${h}" rx="3.500" fill="#fff" class="wv"/>`; }).join('')}</svg>`;
		const wv = [...inn.querySelectorAll('.wv')], tg = [...inn.querySelectorAll('.tg')], cl = [...inn.querySelectorAll('.cl')];
		const l0 = say(root, { rows: [['Then,', 'we'], ['make', 'it.']], times: w('make'), y: 325, size: 134, tone: 'ink', pill: [2, 3], pillAt: 22.7, out: 23.85 });
		const l1 = say(root, { rows: [['Every', 'cut,']], times: w('cut'), y: 250, size: 104, tone: 'red', pill: [1, 1], pillAt: 24.5, pillOut: 25.3, dim: 25.3, dimTo: .62 });
		const l2 = say(root, { rows: [['every', 'colour,']], times: w('colour'), y: 362, size: 104, tone: 'red', pill: [1, 1], pillAt: 25.5, pillOut: 26.3, dim: 26.3, dimTo: .62 });
		const l3 = say(root, { rows: [['every', 'caption.']], times: w('caption'), y: 474, size: 104, tone: 'red', pill: [1, 1], pillAt: 26.5 });
		const tools = [chip(root, 'white', ic('cut', 38, RED, 2.2), '', 'width:92px;height:92px;'), put(root, `<div class="chip white" style="height:86px;gap:12px;padding:0 24px">${['#0B1431', RED, '#FF8A78', '#F3E3D0'].map((c) => `<div style="width:42px;height:42px;border-radius:50%;background:${c};box-shadow:inset 0 0 0 2px rgba(10,20,36,.1)"></div>`).join('')}</div>`), chip(root, 'white', ic('type', 38, RED, 2.4), '', 'width:92px;height:92px;')];
		const fl = [float(tools[0], 152, 700, 24.5, 1e9, { rz: -10, seed: 1 }), float(tools[1], 896, 900, 25.55, 1e9, { rz: 6, seed: 2 }), float(tools[2], 166, 1110, 26.5, 1e9, { rz: 7, seed: 3 })];
		return (t) => {
			const k = p(t, 21.95, 1, E.outX); let c = 0; while (c + 1 < CLIPS.length && t >= CUTS[c + 1]) c++;
			const since = t - CUTS[c], hit = c ? Math.exp(-since * 11) : 0;
			set(mon, { x: 540, y: 930 + (1 - k) * 900 - 30 * (1 - p(t, 23.9, .6, E.io)) + 0, s: (.8 + .2 * k) * (1 + .035 * hit), rz: hit * (c % 2 ? 1.6 : -1.6) });
			for (const h of [raw, gr]) [...h.children].forEach((n, i) => { const on = names[i] === CLIPS[c]; n.style.display = on ? 'block' : 'none'; if (on) n.style.transform = `scale(${1.05 + since * .05 + .1 * hit})`; });
			const g = p(t, GRADE, .55, E.io); gr.style.clipPath = `polygon(0 0,${g * 130}% 0,${g * 130 - 30}% 100%,0 100%)`; gr.style.display = g > 0 ? 'block' : 'none';
			wl.style.transform = `translateX(${(g * 1.3 - .15) * 600}px) rotate(13.500deg)`; wl.style.display = g > 0 && g < 1 ? 'block' : 'none';
			flash.style.opacity = c && c < 4 ? .55 * Math.exp(-since * 14) : 0; neon.style.opacity = .55 + .45 * hit;
			caps.forEach((n, i) => { const q = p(t, 26.5 + i * .2, .45, E.spring); n.style.transform = `translateY(${(1 - q) * 40}px) scale(${q}) rotate(${i === 2 ? -3 : 0}deg)`; });
			set(tl, { x: 540, y: 1545 + (1 - p(t, 22.15, .9, E.outX)) * 520, o: 1 }); inn.style.transform = `translateX(${540 - X(t)}px)`;
			wv.forEach((n, i) => { n.setAttribute('opacity', i * 15 - 600 < X(t) ? .95 : .36); });
			tg.forEach((n) => { const on = t >= +n.dataset.a + .1; n.style.background = on ? '#fff' : 'rgba(255,255,255,.18)'; n.style.color = on ? '#0A1424' : '#fff'; });
			cl.forEach((n, i) => { n.style.borderColor = i === c ? '#fff' : 'transparent'; n.style.filter = t < GRADE ? 'grayscale(.85) brightness(.9)' : ''; n.style.transform = `scaleY(${i === c ? 1 + .1 * hit : 1})`; });
			l0(t); l1(t); l2(t); l3(t); fl.forEach((f) => f(t));
		};
	},
};

/* 7. A month of ideas, on one small screen. (28 to 32) */
const month = {
	a: 28, b: 32, from: [540, 1220], look: (t) => ({ arc: p(t, 28, 1), arcY: lerp(1040, 700, p(t, 29.4, 1.2, E.io)), energy: .3 + .7 * p(t, 29.7, .8) * (1 - p(t, 30.8, .8)) }),
	build(root, { w }) {
		const ph = phone(root, { shadow: 'rgba(228,22,60,.55)' });
		ph.screen.innerHTML = `<div style="position:absolute;inset:0;background:#fff"></div><div class="mv a" style="width:440px"><div style="height:250px;padding:92px 26px 0;display:flex;gap:22px;align-items:center"><div style="width:104px;height:104px;border-radius:50%;padding:5px;background:linear-gradient(135deg,#FF8A6B,${RED})">${img('face', 94, 94, 'border-radius:50%;border:4px solid #fff')}</div><div><div style="font:680 34px Archivo;letter-spacing:-.03em">yourbrand</div><div class="bar" style="width:190px;height:11px;opacity:.25;margin-top:14px"></div><div class="bar" style="width:140px;height:11px;opacity:.18;margin-top:10px"></div></div></div><div class="gd" style="position:relative"></div></div>`;
		const T = ['hero45', 'd1', 'flatbox', 'd2', 'chatface', 'd8', 'hands', 'd6', 'd4', 'laptop', 'd5', 'flat45', 'd9', 'print45', 'd7', 'face', 'd3', 'talk45', 'flatred', 'd1', 'printsq', 'd2', 'chatdesk', 'd8', 'chat45', 'd6', 'd4', 'hero45', 'd7', 'd5'];
		const gd = ph.screen.querySelector('.gd'), mv = ph.screen.querySelector('.mv');
		const cells = T.map((n, i) => el(`<div class="a" style="left:${(i % 3) * 147}px;top:${Math.floor(i / 3) * 147}px">${img('t_' + n, 145, 145)}</div>`, gd));
		const tiles = [...T].reverse().map((n, i) => { const g = Math.PI * (3 - Math.sqrt(5)), y = 1 - (i + .5) / 15; return { n: put(root, `<div style="border-radius:26px;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,.5)">${img('t_' + n, 170, 170)}</div>`), y, r: Math.sqrt(1 - y * y), a: i * g }; });
		const halo = el('<div class="a" style="width:1080px;height:1920px;background:radial-gradient(ellipse 560px 300px at 540px 930px,rgba(5,9,20,.88) 35%,rgba(5,9,20,.55) 65%,transparent)"></div>', root);
		const l1 = say(root, { rows: [['A', 'month'], ['of', 'ideas,']], times: w('month'), y: 930, size: 150, tone: 'ink', out: 29.48 });
		const l2 = say(root, { rows: [['on', 'one'], ['small', 'screen.']], times: w('screen'), y: 345, size: 134, tone: 'ink', pill: [2, 3], pillAt: 30.2 });
		const boxes = tiles.map((q) => q.n.firstElementChild.firstElementChild);
		return (t) => {
			const k = p(t, 29.45, .9, E.spring); set(ph.at, { x: 540, y: 1190 + (1 - k) * 1100, o: t > 29.45 ? 1 : 0 }); ph.turn(5 + Math.sin(t) * 2, lerp(38, -9, p(t, 29.45, 1.3)) + Math.sin(t * .9) * 4, lerp(-6, 1, k), 1.12 + .05 * p(t, 30.6, 1.4));
			halo.style.opacity = p(t, 28.1, .4) * (1 - p(t, 29.45, .3));
			tiles.forEach((q, i) => {
				const inn = p(t, 27.9 + i * .018, .8, E.outX), a = q.a + (t - 28) * .85, z = Math.cos(a) * q.r, x = Math.sin(a) * q.r, d = 2.5 / (2.5 - z), R = 620 * inn;
				const at = 29.5 + (29 - i) * .031, g = p(t, at, .52, E.in), sx = 540 + x * R * d * .92, sy = 930 + q.y * 740 * inn * d;
				const ang = (1 - g) * 1.2 * g, slot = 29 - i, tx = 540 + (slot % 3 - 1) * 163, ty = 1010 + Math.floor(slot / 3) * 163;
				set(q.n, { x: lerp(sx, tx, g) + Math.sin(ang * 5) * 160, y: lerp(sy, Math.min(ty, 1560), g), s: lerp(d * .98 * (.3 + .7 * inn), .85, g), rz: (1 - g) * x * 10 + ang * 90, o: g >= 1 ? 0 : clamp(inn * 2) * lerp(.35, 1, clamp((z + 1) / 1.3)) });
				q.n.style.zIndex = Math.round((z + (g > 0 ? 2 : 0)) * 100) + (z > .1 && t < 29.4 ? 0 : 0); boxes[i].style.boxShadow = `0 0 0 4px rgba(255,255,255,${z > .2 ? .9 : .3}),0 24px 60px rgba(0,0,0,.55)`;
				const c = p(t, at + .5, .3, E.back); cells[slot].style.transform = `scale(${c})`;
			});
			halo.style.zIndex = 50; mv.style.transform = `translateY(${-p(t, 30.85, 1.3, E.io) * 640}px)`;
			l1.z ??= [...root.querySelectorAll('.say')].forEach((n) => { n.style.zIndex = 400; }) ?? 1; ph.at.style.zIndex = t > 29.4 ? 60 : 0;
			l1(t); l2(t);
		};
	},
};

/* 8. People don't follow businesses. They follow stories. So we tell yours. (32 to 38) */
const story = {
	a: 32, b: 38, from: [540, 1250],
	build(root, { w }) {
		const disc = put(root, '<div style="width:940px;height:940px;border-radius:50%;background:linear-gradient(160deg,#FF4A60,#D81836 55%,#A60C28)"></div>');
		const pops = [['flatbox', 172, 900, -9], ['chatface', 912, 960, 8], ['laptop', 900, 1520, -6], ['hands', 180, 1480, 7]].map(([n, x, y, rz], i) => { const e = put(root, `<div style="padding:9px;background:#fff;border-radius:34px;box-shadow:0 24px 60px rgba(120,15,40,.30)">${img(n, 236, 236, 'border-radius:27px')}</div>`); return float(e, x, y, 34.98 + i * .11, 36.7, { rz, seed: i + 1, amp: 14, from: [(540 - x) * .9, 80] }); });
		const ph = phone(root), S = ['hero916', 'flat916', 'chat916'];
		ph.screen.innerHTML = `<div class="dull a" style="inset:0;background:#EDEFF3;color:#9AA1AE"><div style="padding:140px 40px 0"><div style="width:120px;height:120px;border-radius:28px;background:#C9CED8;margin:0 auto"></div><div class="bar" style="width:220px;height:22px;margin:34px auto 0"></div><div class="bar" style="width:150px;height:14px;margin:18px auto 0;opacity:.6"></div></div><div style="padding:56px 40px;display:grid;gap:22px">${['Our services', 'Our prices', 'Our office'].map((x) => `<div style="height:104px;border-radius:26px;background:#fff;display:flex;align-items:center;padding:0 30px;font-size:31px;font-weight:560">${x}</div>`).join('')}</div></div>
			<div class="st a" style="inset:0">${S.map((n) => img(n, 440, 952, 'position:absolute')).join('')}<div class="a" style="inset:0;background:linear-gradient(180deg,rgba(0,0,0,.45),transparent 25%,transparent 60%,rgba(5,9,20,.8))"></div>
			<div class="a" style="left:24px;top:84px;width:392px;display:flex;gap:9px">${S.map(() => '<div style="flex:1;height:7px;border-radius:4px;background:rgba(255,255,255,.35)"><div class="sg" style="height:7px;border-radius:4px;background:#fff"></div></div>').join('')}</div>
			<div class="a" style="left:24px;top:110px;display:flex;align-items:center;gap:14px;color:#fff;font-size:26px;font-weight:600"><div style="width:58px;height:58px;border-radius:50%;padding:4px;background:linear-gradient(135deg,#FF8A6B,${RED})">${img('face', 50, 50, 'border-radius:50%')}</div>yourbrand</div>
			${['It started at<br>one small table.', 'Then came the<br>first box.', 'Now they order<br>from everywhere.'].map((x) => `<div class="cp a" style="left:30px;top:auto;bottom:96px;color:#fff;font:720 50px/1.04 Archivo;letter-spacing:-.04em">${x}</div>`).join('')}</div>`;
		const q = (s) => [...ph.screen.querySelectorAll(s)], st = q('.st')[0], im = q('.st>img'), sg = q('.sg'), cp = q('.cp'), dull = q('.dull')[0];
		const hearts = Array.from({ length: 12 }, (_, i) => put(root, ic('heart', 58 + (i * 13) % 44, RED, 1, i % 3 ? RED : '#FF7585')));
		const l1 = say(root, { rows: [['People', 'don’t'], ['follow', 'businesses.']], times: w('people'), y: 350, size: 112, tone: 'paper', strike: [3, 3], strikeAt: 33.55, out: 34.12 });
		const l2 = say(root, { rows: [['They', 'follow'], ['stories.']], times: w('stories'), y: 350, size: 140, tone: 'paper', pill: [2, 2], pillAt: 35, out: 36.18 });
		const l3 = say(root, { rows: [['So', 'we', 'tell'], ['yours.']], times: w('yours'), y: 350, size: 140, tone: 'paper', pill: [3, 3], pillAt: 37 });
		return (t) => {
			const k = p(t, 31.95, 1, E.outX), z = p(t, 34.75, .8, E.spring), f = p(t, 36.4, .9, E.io), hit = Math.exp(-Math.max(0, t - 37) * 5) * (t > 37);
			set(disc, { x: 540, y: 1230, s: (.2 + .62 * p(t, 32.05, .8, E.back)) + .2 * z + .06 * hit });
			set(ph.at, { x: 540, y: 1220 + (1 - k) * 1100 });
			ph.turn(lerp(12, 4, k) + Math.sin(t) * 2, lerp(lerp(48, 17, k), -15, z) * (1 - f) + Math.sin(t * .9) * 3, lerp(lerp(-8, -3, k), 3, z) * (1 - f), .98 + .08 * z + .07 * f + .03 * hit);
			const o = p(t, 34.72, .3, E.io); st.style.clipPath = `circle(${o * 120}% at 50% 40%)`; st.style.display = o > 0 ? 'block' : 'none'; dull.style.filter = `blur(${o * 8}px)`;
			const T0 = [34.72, 35.5, 36.4, 99]; let c = 0; while (t >= T0[c + 1]) c++;
			im.forEach((n, i) => { n.style.display = i === c ? 'block' : 'none'; n.style.transform = `scale(${1.04 + (t - T0[i]) * .04})`; });
			sg.forEach((n, i) => { n.style.width = `${clamp((t - T0[i]) / ((i === 2 ? 38.2 : T0[i + 1]) - T0[i])) * 100}%`; });
			cp.forEach((n, i) => { const a = p(t, T0[i] + .1, .4); n.style.display = i === c ? 'block' : 'none'; n.style.opacity = a; n.style.transform = `translateY(${(1 - a) * 30}px)`; });
			hearts.forEach((n, i) => { const a = 36.95 + i * .055, u = clamp((t - a) / 1.5), ang = -Math.PI * (.12 + .76 * ((i * 5) % 12) / 11); set(n, { x: 540 + Math.cos(ang) * 560 * E.out(u) + Math.sin(u * 6 + i) * 24, y: 1560 + Math.sin(ang) * 520 * E.out(u) - u * 300, s: p(t, a, .3, E.back) * (1 - u * .3), rz: Math.sin(u * 5 + i) * 20, o: t > a ? 1 - E.in(u) : 0 }); });
			pops.forEach((g) => g(t)); l1(t); l2(t); l3(t);
		};
	},
};

/* 9. Anyone can post. Few get remembered. (38 to 42) */
const few = {
	a: 38, b: 42, from: [540, 1220], look: (t) => ({ arc: .9, arcY: 700, energy: .2 }),
	build(root, { w }) {
		const bar = (s, W = 620) => `<div class="glass" style="width:${W}px;height:112px;border-radius:56px;display:flex;align-items:center;gap:22px;padding:0 16px 0 34px;color:#fff;font-size:35px;font-weight:500;background:linear-gradient(160deg,rgba(255,255,255,.26),rgba(255,255,255,.11))">${ic('plus', 36, '#fff', 2.2)}<span class="tx" style="white-space:nowrap">${s}</span><i class="cur" style="width:4px;height:44px;border-radius:2px;background:#fff;margin-left:-12px"></i><div style="margin-left:auto;width:80px;height:80px;border-radius:50%;background:rgba(255,255,255,.9);display:flex;align-items:center;justify-content:center">${ic('up', 40, RED, 2.8)}</div></div>`;
		const r = rnd(4), MSG = ['Happy Monday!', 'Big sale today', 'Check us out', 'New post', 'Follow for more', 'DM to order', 'Link in bio'];
		const copies = Array.from({ length: 24 }, (_, i) => ({ n: put(root, bar(MSG[i % 7])), x: 130 + (i % 3) * 410 + (r() - .5) * 150, y: 640 + Math.floor(i / 3) * 158 + (r() - .5) * 60, s: .44 + r() * .28, w: r() * 6, d: r() * .55 }));
		const main = put(root, bar('', 860).replace('background:linear-gradient(160deg,rgba(255,255,255,.26),rgba(255,255,255,.11))', 'background:#fff;box-shadow:0 30px 80px rgba(80,0,18,.5),0 0 60px rgba(255,220,215,.5);height:128px;border-radius:64px;font-size:42px;color:#0A1424').replace('stroke="#fff"', 'stroke="#D81836"').replace('height:44px;border-radius:2px;background:#fff', 'height:50px;border-radius:2px;background:#D81836').replace('background:rgba(255,255,255,.9)', 'background:#F8E4E3;margin-right:8px')), tx = main.querySelector('.tx'), cur = main.querySelector('.cur'), MAIN = 'Post something, anything';
		const ray = el(`<div class="c"><div class="k" style="width:1500px;height:1500px;background:radial-gradient(circle,rgba(255,225,220,.85),rgba(255,120,130,.35) 35%,transparent 66%)"></div></div>`, root);
		const star = put(root, `<div style="padding:16px;background:#fff;border-radius:60px;box-shadow:0 0 90px rgba(255,220,215,.75),0 50px 120px rgba(70,0,15,.55)"><div style="position:relative">${img('hero45', 610, 762, 'border-radius:46px')}<div class="a" style="inset:0;border-radius:46px;background:linear-gradient(180deg,transparent 55%,rgba(5,9,20,.72))"></div><div class="a" style="left:40px;top:auto;bottom:40px;color:#fff;font:720 66px/1 Archivo;letter-spacing:-.045em">Packed<br>with love.</div><div class="a gls" style="inset:0;border-radius:46px;overflow:hidden"><div style="position:absolute;top:-200px;width:150px;height:1300px;background:rgba(255,255,255,.4);filter:blur(24px)"></div></div></div></div>`);
		const sheen = star.querySelector('.gls div'), sv = chip(root, 'white', ic('save', 40, RED, 2, RED), 'Saved', 'height:88px;font-size:36px;'), sh = chip(root, 'white', ic('heart', 44, RED, 2, RED), '', 'width:98px;height:98px;'), cm = chip(root, 'dark', ic('comment', 36, '#fff', 2.2), 'I remember this one', 'height:82px;font-size:32px;');
		const fl = [float(sv, 890, 960, 40.95, 1e9, { rz: 6, seed: 1 }), float(sh, 172, 1080, 41.05, 1e9, { rz: -9, seed: 2 }), float(cm, 780, 1596, 41.15, 1e9, { rz: -4, seed: 3 })];
		const l1 = say(root, { rows: [['Anyone'], ['can', 'post.']], times: w('anyone'), y: 360, size: 144, tone: 'red', out: 39.78 });
		const l2 = say(root, { rows: [['Few', 'get'], ['remembered.']], times: w('few'), y: 360, size: 144, tone: 'red', pill: [2, 2], pillAt: 40.62 });
		return (t) => {
			const k = p(t, 38.02, .7, E.spring), q = p(t, 39.75, .5, E.in), s = p(t, 40.42, .85, E.spring);
			set(main, { x: 540, y: 1140 + (1 - k) * 200, s: (.7 + .3 * k) * (1 - q * .2), o: p(t, 38.02, .15) * (1 - q) });
			tx.textContent = MAIN.slice(0, Math.floor(clamp((t - 38.25) / .95) * MAIN.length)); cur.style.opacity = (t * 3) % 1 < .6 ? 1 : 0;
			for (const c of copies) { const a = p(t, 38.62 + c.d, .5, E.spring), f = p(t, 40.05 + c.d * .5, .6, E.io); set(c.n, { x: c.x + Math.sin(t + c.w) * 16, y: c.y + (1 - a) * 50 + f * 40, s: c.s * (.4 + .6 * a), o: clamp((t - 38.62 - c.d) / .12) * lerp(.95, .16, f), b: f * 5 }); }
			set(ray, { x: 540, y: 1180, s: .3 + .7 * s + .04 * Math.sin(t * 4), o: p(t, 40.42, .3) });
			set(star, { x: 540, y: 1190 + (1 - s) * 260, s: .4 + .6 * s + .03 * (t - 40.4), rz: lerp(-10, -1.5, s) + Math.sin(t * 1.2), o: p(t, 40.42, .12) }); sheen.style.transform = `translateX(${lerp(-300, 900, p(t, 40.8, .9, E.io))}px) rotate(20deg)`;
			fl.forEach((f) => f(t)); l1(t); l2(t);
		};
	},
};

/* 10. So hand it over. Planned. Designed. Posted. Measured. (42 to 48) */
const hand = {
	a: 42, b: 48, from: [540, 1100],
	build(root, { w }) {
		const rows = [
			['Planned.', 44, `<div style="display:grid;grid-template-columns:repeat(5,30px);gap:9px">${Array.from({ length: 15 }, (_, i) => `<div class="m" style="width:30px;height:30px;border-radius:8px;background:${[1, 4, 6, 8, 12].includes(i) ? RED : '#F3E4E2'}"></div>`).join('')}</div>`],
			['Designed.', 45, `<div style="display:flex">${['#0B1431', RED, '#FF8A78', '#F3E3D0'].map((c, i) => `<div class="m" style="width:74px;height:74px;border-radius:50%;background:${c};border:5px solid #fff;margin-left:${i ? -22 : 0}px"></div>`).join('')}</div>`],
			['Posted.', 46, `<div style="display:flex;gap:12px">${['hero45', 'd1', 'flatbox'].map((n) => `<div class="m">${img('t_' + n, 84, 84, 'border-radius:20px')}</div>`).join('')}</div>`],
			['Measured.', 47, `<div style="display:flex;gap:12px;align-items:flex-end;height:96px">${[34, 48, 44, 66, 96].map((h, i) => `<div class="m" style="width:30px;height:${h}px;border-radius:9px;background:${i === 4 ? RED : '#0A1424'};transform-origin:50% 100%"></div>`).join('')}</div>`],
		].map(([n, at, mini], i) => {
			const wrap = el(`<div class="c" style="perspective:1600px"></div>`, root);
			const c = el(`<div class="k white" style="width:930px;height:196px;border-radius:56px;display:flex;align-items:center;padding:0 48px 0 40px;gap:36px"><div style="position:relative;width:104px;height:104px"><div class="a" style="width:104px;height:104px;border-radius:50%;border:7px solid #F1DEDD"></div><div class="ck a" style="width:104px;height:104px;border-radius:50%;background:linear-gradient(150deg,#FF5C70,${RED});display:flex;align-items:center;justify-content:center;box-shadow:0 12px 34px rgba(216,24,54,.5)"><svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path pathLength="1" d="M5 12.600L10 17.500 19.500 7"/></svg></div></div><div class="nm" style="font:660 88px Archivo;letter-spacing:-.045em">${n}</div><div style="margin-left:auto">${mini}</div></div>`, wrap);
			const ring = el('<div class="a" style="left:-8px;top:-8px;width:120px;height:120px;border-radius:50%;border:6px solid #D81836"></div>', c.querySelector('div'));
			return { wrap, c, at, i, ck: c.querySelector('.ck'), pa: c.querySelector('path'), nm: c.querySelector('.nm'), ms: [...c.querySelectorAll('.m')], ring };
		});
		const l1 = say(root, { rows: [['So', 'hand'], ['it', 'over.']], times: w('hand'), y: 370, size: 150, tone: 'paper', pill: [2, 3], pillAt: 42.92 });
		const disc = put(root, '<div style="width:1100px;height:1100px;border-radius:50%;background:linear-gradient(160deg,#FF4A60,#D81836 55%,#A60C28)"></div>'); root.prepend(disc);
		return (t) => {
			set(disc, { x: 1000, y: 1700, s: .1 + .9 * p(t, 42.3, 1.2, E.outX) });
			for (const r of rows) {
				const inn = p(t, 42.75 + r.i * .1, .9, E.outX), h = p(t, r.at, .5, E.spring), on = t >= r.at, hit = on ? Math.exp(-(t - r.at) * 6) : 0, y = 780 + r.i * 226;
				set(r.wrap, { x: 540 + hit * 0, y: y + (1 - inn) * 900, o: inn > .01 ? 1 : 0 });
				r.c.style.transform = `translate(-50%,-50%) rotateX(${(1 - inn) * -50 + hit * 8}deg) rotateY(${Math.sin(t * .8 + r.i) * 2.5}deg) scale(${(on ? 1 : .955) + .055 * hit + .0 * h})`;
				r.nm.style.color = on ? '#0A1424' : '#C9B9BA'; r.ck.style.transform = `scale(${on ? h : 0})`; r.pa.setAttribute('stroke-dasharray', `${p(t, r.at + .08, .28)} 2`);
				r.ring.style.transform = `scale(${1 + 1.5 * p(t, r.at, .6)})`; r.ring.style.opacity = on ? 1 - p(t, r.at, .6) : 0;
				r.ms.forEach((m, k) => { const g = p(t, r.at + .04 + k * .035, .5, E.spring); m.style.transform = r.i === 3 ? `scaleY(${.12 + .88 * g})` : `scale(${.55 + .45 * g})`; m.style.opacity = .22 + .78 * clamp(g); });
			}
			l1(t);
		};
	},
};

/* 11. You run the business. We'll run the feed. Nawora Media. Worth stopping for. (48 to 58) */
const HIT = 52, GATHER = 50.98;
const finale = {
	a: 48, b: 99, look: (t) => ({ arc: p(t, HIT, .6) * .9, arcY: 1140, energy: t < HIT ? .25 + .9 * p(t, GATHER, 1, E.in) : .25 + 2.4 * Math.exp(-(t - HIT) * 2.6) }),
	build(root, { w }) {
		const wall = el('<div class="c" style="left:540px;top:1080px;perspective:1700px"><div class="c"></div></div>', root), tilt = wall.firstElementChild;
		const MINE = ['d1', 'flat45', 'd4', 'print45', 'd2', 'd8', 'chat45', 'd6', 'd3', 'd7', 'talk45', 'd5'], ROWS = 6, PH = 790, cards = [];
		for (let c = -1; c <= 1; c++) for (let r = 0; r < ROWS; r++) if (c || r) cards.push({ c, r, n: put(tilt, post(MINE[(r * 3 + (c + 1) * 5) % 12], false)) });
		const hero = put(tilt, post('hero45', false)), neon = el('<div class="neon" style="left:-14px;top:-14px;width:488px;height:772px;border-radius:48px"></div>', hero.firstElementChild);
		const scrim = el('<div class="a" style="width:1080px;height:940px;background:linear-gradient(180deg,rgba(5,9,20,.95) 25%,rgba(5,9,20,.80) 62%,transparent)"></div>', root);
		const l1 = say(root, { rows: [['You', 'run'], ['the', 'business.']], times: w('run'), y: 370, size: 134, tone: 'ink', out: 49.6 });
		const l2 = say(root, { rows: [['We’ll', 'run'], ['the', 'feed.']], times: w('feed'), y: 370, size: 134, tone: 'ink', pill: [3, 3], pillAt: 50.4, out: 51.05 });
		// the logo itself, from the brand files: its dots are flown in one by one
		const field = el('<canvas width="1080" height="1920"></canvas>', root), fg = field.getContext('2d');
		const box = el('<div class="a" style="left:130px;top:505px;width:820px"></div>', root), req = new XMLHttpRequest(); req.open('GET', '/public/brand/nawora-media-stacked-on-dark.svg', false); req.send(); box.innerHTML = req.responseText;
		const svg = box.querySelector('svg'); svg.setAttribute('width', 820); svg.setAttribute('height', 820 * 293.99 / 407.97);
		const K = 820 / 407.97, sym = svg.querySelector('g'), [, gx, gy] = sym.getAttribute('transform').match(/translate\(([-\d.]+) ([-\d.]+)\)/).map(Number);
		const at = (x, y) => [130 + (gx + x + .8) * K, 505 + (gy + y + 251.6) * K], r = rnd(33);
		const dots = [...sym.querySelectorAll('circle')].map((c, i) => { const [x, y] = at(+c.getAttribute('cx'), +c.getAttribute('cy')), R = +c.getAttribute('r') * K; return { n: put(root, `<div style="width:${R * 2}px;height:${R * 2}px;border-radius:50%;background:#fff"></div>`), x, y, R, sx: 90 + r() * 900, sy: 260 + r() * 1500, d: r() * .22, w: r() * 6.28 }; });
		const tri = sym.querySelector('path'), tb = tri.getBBox(), [px, py] = at(tb.x + tb.width / 2, tb.y + tb.height / 2);
		const btn = put(root, `<svg width="${tb.width * K}" height="${tb.height * K}" viewBox="${tb.x} ${tb.y} ${tb.width} ${tb.height}" style="filter:drop-shadow(0 0 26px rgba(255,40,75,.95))">${tri.outerHTML}</svg>`); sym.remove();
		const word = [...svg.children].filter((n) => n.tagName !== 'title'), name = word.slice(0, 2), media = word.slice(2);
		const flash = el('<div class="a" style="width:1080px;height:1920px;background:radial-gradient(circle at 50% 38%,rgba(255,150,155,1),rgba(216,24,54,.55) 40%,transparent 78%)"></div>', root);
		const l3 = say(root, { rows: [['Worth', 'stopping', 'for.']], times: w('worth'), y: 1262, size: 100, tone: 'ink', pill: [1, 1], pillAt: 54.62 });
		const url = put(root, `<div class="chip white" style="height:104px;padding:0 50px;font-size:44px;font-weight:600;letter-spacing:-.02em;gap:20px;box-shadow:0 0 70px rgba(255,60,90,.45)">${play(34, RED)}nawora.lk</div>`);
		return (t) => {
			// the wall
			if (t < HIT) {
				const zoom = p(t, 49.55, 1.05, E.io), inn = p(t, 47.9, .9, E.outX), pos = 230 * Math.max(0, t - 49.8) + 420 * Math.max(0, t - 49.8) ** 2 * .5, L = ROWS * PH, wrap = (y) => ((y % L) + L * 1.5) % L - L / 2, q = p(t, GATHER, .5, E.in);
				wall.style.display = ''; set(tilt, { rx: lerp(0, 24, zoom), rz: lerp(0, 11, zoom), ry: lerp(0, 8, zoom), s: lerp(1.42, .98, zoom) * (.85 + .15 * inn), y: lerp(90, 40, zoom) + (1 - inn) * 900 });
				for (const { c, r, n } of cards) { const y = wrap(-r * PH + (c ? 395 * c + 180 : 0) - pos * (c ? 1.12 : 1)); set(n, { x: c * 500, y, s: 1 - q, o: Math.abs(y) > 1700 ? 0 : p(t, 49.45, .5), by: clamp((t - 49.8) * 4, 0, 6) }); }
				set(hero, { y: wrap(-pos), s: 1 - q, z: 1 }); neon.style.opacity = 1 - .55 * zoom; scrim.style.opacity = 1 - q;
			} else wall.style.display = 'none';
			l1(t); l2(t);
			// posts become dots, dots become the N
			for (const d of dots) {
				const b = p(t, GATHER + d.d * .6, .3, E.back), g = p(t, GATHER + .22 + d.d, .72, E.io), sw = Math.sin(Math.PI * g) * 190, wob = t > HIT ? Math.exp(-(t - HIT) * 5) * Math.sin((t - HIT) * 30) : 0;
				const dx = d.x - px, dy = d.y - py, len = Math.hypot(dx, dy) || 1;
				set(d.n, { x: lerp(d.sx, d.x, g) + Math.cos(d.w) * sw + dx / len * wob * 26, y: lerp(d.sy, d.y, g) + Math.sin(d.w) * sw + dy / len * wob * 26, s: b * lerp(60 / d.R / 1.6, 1, g), o: t > GATHER ? 1 : 0 });
			}
			const h = p(t, HIT - .2, .2, E.in), beat = t > HIT ? .10 * Math.exp(-((t - HIT) % 1) * 7) : 0;
			set(btn, { x: px, y: py, s: lerp(9, 1, h) + beat, o: p(t, HIT - .2, .1), b: (1 - h) * 14 });
			set(flash, { o: t > HIT ? .9 * Math.exp(-(t - HIT) * 6) : 0 });
			// a halftone ripple runs out from the play button on every bar
			fg.clearRect(0, 0, 1080, 1920);
			if (t > HIT) { const C = 54; for (let X = C / 2; X < 1080; X += C) for (let Y = C / 2; Y < 1920; Y += C) { const d = Math.hypot(X - px, Y - py); let a = 0; for (const [s, A] of [[0, 1], [2, .5], [4, .42]]) { const f = (t - HIT - s) * 900 - d; if (t > HIT + s) a += A * Math.exp(-((f / 130) ** 2)) * Math.exp(-(t - HIT - s) * .55); } if (a > .03) { const u = Math.min(1, a); fg.fillStyle = `rgba(${lerp(216, 255, u * .5)},${lerp(24, 90, u)},${lerp(54, 105, u)},${.75 * u})`; fg.beginPath(); fg.arc(X, Y, 3 + 15 * u, 0, 7); fg.fill(); } } }
			const n = p(t, 52.42, .7, E.outX), m = p(t, 52.92, .6, E.outX), e = p(t, HIT, 6, E.lin);
			svg.style.display = t > 52.35 ? 'block' : 'none';
			name.forEach((q) => { q.style.transform = `translateY(${(1 - n) * 60}px)`; q.style.opacity = n; q.style.clipPath = ''; }); media.forEach((q) => { q.style.transform = `translateY(${(1 - m) * 24}px)`; q.style.opacity = m; });
			l3(t); const u = p(t, 55.5, .7, E.spring); set(url, { x: 540, y: 1470 + (1 - u) * 80, s: (.6 + .4 * u) * (1 + .02 * Math.sin((t - 55.5) * Math.PI * 2)), o: p(t, 55.5, .15) });
			root.style.transform = t > HIT ? `scale(${1 + .012 * e}) translate(${Math.sin(t * 60) * 9 * Math.exp(-(t - HIT) * 9)}px,${Math.cos(t * 53) * 9 * Math.exp(-(t - HIT) * 9)}px)` : '';
		};
	},
};
export const LATE = [edit, month, story, few, hand, finale];
