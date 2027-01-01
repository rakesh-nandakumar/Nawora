// The Nawora HRIS reel. One field of dots (the dots of the Nawora mark) runs through the whole film and
// takes each scene's shape; captions and interface panels sit over it. Everything is a pure function of
// time: window.seek(t) draws the frame at t seconds, so render.mjs can draw frames in any order.
const LANG = new URLSearchParams(location.search).get('lang') || '';
const T = await (await fetch(LANG ? `timing.${LANG}.json` : 'timing.json')).json();
document.documentElement.lang = LANG || 'si';
const L = Object.fromEntries(T.lines.map((l) => [l.id, l]));
const END = T.duration, W = 1080, H = 1920, CX = 540;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
// when word i of a line is said; i counts the Sinhala words, and other languages map it to their own (cues)
const w = (id, i) => L[id].words[L[id].cues?.[i] ?? i];
const end = (id) => L[id].t + L[id].len;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const io = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2), out = (x) => 1 - (1 - x) ** 4;
const rnd = ((s) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5 | 0) >>> 0) / 4294967296)(77);
const tl = gsap.timeline({ paused: true });
const ticks = [];                                    // things worked out per frame rather than tweened
const I = {
	cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
	fp: '<path d="M12 11c0 4-1 7-2.5 9M8 19c1-2 1.500-5 1.500-8a2.500 2.500 0 0 1 5 0c0 3-.4 6-1.500 9M5.500 16c.7-2 .9-3.500.9-5a5.600 5.600 0 0 1 11.200 0c0 2.500-.2 5-.8 7.500M4 11a8 8 0 0 1 14-5.300"/>',
	pin: '<path d="M12 21s-7-6.200-7-11.500a7 7 0 0 1 14 0C19 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>', face: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M9 10v.5M15 10v.5M9 15c1.800 1.400 4.200 1.400 6 0"/>',
	doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h8"/>', check: '<path d="M4 12.500l5 5L20 6.500"/>', bank: '<path d="M3 10l9-6 9 6zM5 10v8M10 10v8M14 10v8M19 10v8M3 21h18"/>',
	cloud: '<path d="M7 18a4.500 4.500 0 0 1-.5-9A6 6 0 0 1 18 10a4 4 0 0 1 0 8z"/>', srv: '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.500h.01M7 16.500h.01"/>',
	chat: '<path d="M21 12a8.500 8.500 0 0 1-12.500 7.500L3 21l1.500-5A8.500 8.500 0 1 1 21 12z"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.5-4 4-6 8-6s7.500 2 8 6"/>', lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', over: '<path d="M12 5v14M5 12h14"/>',
};
const ic = (n) => `<svg viewBox="0 0 24 24">${I[n]}</svg>`;
const chip = (n, t, st = '', cls = '') => `<div class="abs glass chip ${cls}" style="${st}">${ic(n)}<span>${t}</span></div>`;
const symbol = await (await fetch('/public/brand/nawora-symbol-on-dark.svg')).text();
const sym = (px) => symbol.replace(/width="100" height="100"/, `width="${px}" height="${px}"`);
const lock = (id, s, f) => `<div id="${id}" class="abs row" style="left:0;right:0;justify-content:center;gap:${s * 0.24}px"><div class="lsym" style="width:${s}px;height:${s}px">${sym(s)}</div><div class="lword" style="font-size:${f}px;line-height:.95;font-weight:800;letter-spacing:-.045em;text-align:left">Nawora<br><span style="color:var(--hot);text-shadow:0 0 50px rgba(255,60,45,.8)">HRIS</span></div></div>`;

/* ---- captions: each word comes into focus as it is said --------------------------------------- */
const caps = $('#caps');
const GROUPS = [['a1', 'a2'], ['b1'], ['b2'], ['b3'], ['b4'], ['b5'], ['c1'], ['c2'], ['d1'], ['d2'], ['d3'], ['d4'], ['e1'], ['f1'], ['f2'], ['g1'], ['g2'], ['h1'], ['h2'], ['i1'], ['i2'], ['j1'], ['j2'], ['k1'], ['k2']];
const MID = { b5: 1 }, SKIP = { c1: L.c1.skip || [2, 3] };   // words the picture shows instead
GROUPS.forEach((g, gi) => {
	const el = document.createElement('div');
	const n = g.reduce((a, id) => a + L[id].show.length, 0);
	el.className = 'cap' + (MID[g[0]] ? ' mid' : '') + (n > 36 ? ' long' : '');
	el.innerHTML = g.map((id) => L[id].show.split(' ').map((x, i) => ({ x, i })).filter(({ i }) => !SKIP[id]?.includes(i))
		.map(({ x, i }) => `<span class="w${x[0] === '*' ? ' a' : ''}" data-t="${L[id].words[i]}">${x.replace(/\*/g, '')}</span>`).join(' ')).join('<br>');
	caps.append(el);
	$$('.w', el).forEach((s) => tl.fromTo(s, { opacity: 0, y: 46, scale: 1.12, filter: 'blur(20px)' }, { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 0.42, ease: 'power3.out' }, Math.max(0, +s.dataset.t - 0.12)));
	const last = g.at(-1), next = GROUPS[gi + 1]?.[0];
	const gone = next ? Math.min(L[next].t - 0.14, end(last) + 0.6) : end('k2') + 0.25;
	tl.to(el, { opacity: 0, y: -40, filter: 'blur(16px)', duration: 0.26, ease: 'power2.in' }, gone - 0.2);
});

/* ---- scenes --------------------------------------------------------------------------------- */
const scenes = $('#scenes');
function scene(id, html, a, b, { inn = 0.6, outt = 0.4 } = {}) {
	const el = document.createElement('div'); el.className = 'scene'; el.id = id; el.innerHTML = html; scenes.append(el);
	tl.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: inn * 0.5, ease: 'none' }, a);
	if (b) tl.to(el, { autoAlpha: 0, scale: 1.14, filter: 'blur(14px)', duration: outt, ease: 'power2.in' }, b - outt);
	return el;
}
const pop = (s, t, v = {}) => tl.from(s, { opacity: 0, scale: 0.6, y: 60, filter: 'blur(12px)', duration: 0.6, ease: 'back.out(1.7)', ...v }, t);
const tap = (sel, t) => { tl.fromTo(sel, { opacity: 0, scale: 2 }, { opacity: 1, scale: 1, duration: 0.4, ease: 'power3.out' }, t - 0.5).to(sel, { scale: 0.7, duration: 0.1 }, t - 0.05).to(sel, { scale: 1.5, opacity: 0, duration: 0.35 }, t + 0.08); };
const flash = (t, a = 0.5) => tl.fromTo('#flash', { opacity: 0 }, { opacity: a, duration: 0.07, ease: 'none' }, t).to('#flash', { opacity: 0, duration: 0.7, ease: 'power2.out' }, t + 0.07);
const sweep = (t) => tl.fromTo('#sweep', { x: 0 }, { x: 2600, duration: 0.95, ease: 'power1.inOut' }, t);
const S = { chaos: L.b1.t - 0.2, logo: L.c1.t - 0.25, map: L.d1.t - 0.35, finger: L.d2.t - 0.3, shift: L.e1.t - 0.35, leave: L.f1.t - 0.35, pay: L.g1.t - 0.35, stat: L.h1.t - 0.35, self: L.i1.t - 0.35, secure: L.j1.t - 0.35, cta: L.k1.t - 0.35 };

// hook: the clock at month end
scene('hook', `<div class="abs c3" id="clk" style="left:0;right:0;top:760px;text-align:center">
 <div class="mono" style="font-size:34px;color:var(--gold)" id="hd">MONTH END · PAYROLL</div>
 <div class="big" style="font-size:290px;line-height:1.1;text-shadow:0 0 90px rgba(225,37,27,.5)"><span id="hh">11</span><span id="col" style="color:var(--hot)">:</span><span id="mm">47</span></div>
 <div class="mute" style="font-size:44px">PM</div></div>`, 0, S.chaos + 0.1);
tl.from('#clk', { z: -900, rotationX: 34, duration: 1.3, ease: 'power3.out' }, 0).to('#clk', { z: 170, rotationX: -5, duration: S.chaos, ease: 'none' }, 0.6);
ticks.push((t) => { const m = Math.min(59, 47 + Math.floor((t / S.chaos) * 13)); $('#mm').textContent = String(m); $('#col').style.opacity = t % 1 < 0.6 ? 1 : 0.25; });

// chaos: the pile of sources
const cells = Array.from({ length: 35 }, (_, i) => `<div style="border:1px solid #cfd8cf;height:46px;font:400 20px Mono;padding:10px;color:${i % 7 === 3 ? '#C9190F' : '#333'};background:${i % 7 === 3 ? '#fde7e4' : '#fff'}">${i < 5 ? 'ABCDE'[i] : i % 7 === 3 ? '#REF!' : (7 + (i * 7) % 3) + ':' + String((i * 13) % 60).padStart(2, '0')}</div>`).join('');
scene('chaos', `
<div class="abs c3 it" id="x1" style="left:80px;top:570px;width:760px"><div class="win"><div class="bar" style="background:#17603a"><b style="margin:0">attendance_final_v7.xlsx</b></div><div style="display:grid;grid-template-columns:repeat(5,1fr)">${cells}</div></div></div>
<div class="abs glass it" id="x2" style="left:330px;top:930px;width:660px;padding:34px"><div class="row" style="gap:18px;margin-bottom:22px"><div class="ic">${ic('chat')}</div><b style="font-size:34px">HR Group</b><span class="mute" style="margin-left:auto;font-size:26px">48 unread</span></div>
 ${(LANG ? ['Sir, I need leave tomorrow 🙏', 'Is my leave approved?', 'How many days do I have left?'] : ['Sir, හෙට leave එකක් ඕන 🙏', 'මගේ leave එක approve ද?', 'Balance කීයද තියෙන්නෙ?']).map((x) => `<div class="msg" style="background:rgba(255,255,255,.1);border-radius:8px 24px 24px 24px;padding:18px 24px;font-size:31px;font-weight:550;margin-top:14px;width:fit-content">${x}</div>`).join('')}</div>
<div class="abs it" id="x3" style="left:120px;top:1290px;width:520px;background:#F6E7A8;color:#2a2410;padding:40px;font-size:37px;line-height:1.55;box-shadow:0 40px 80px rgba(0,0,0,.6);font-weight:600"><b style="color:#B3121F">OT - December</b><br>Nimal &nbsp; 4½ h<br><s>Kasun 6 h</s> &nbsp;8 h ??<br>Dilani &nbsp; 3 h</div>
<div class="abs big" id="q" style="right:120px;top:1270px;font-size:360px;color:var(--hot);text-shadow:0 0 80px rgba(255,60,45,.8)">?</div>`, S.chaos, end('b5') + 0.7, { outt: 0.12 });
[['#x1', L.b1.t, -13, 17, -7], ['#x2', L.b2.t, 11, -16, 4], ['#x3', L.b3.t, -8, 14, -6]].forEach(([s, t, rx, ry, rz], i) => {
	tl.from(s, { z: 900, y: -520, rotationX: 70, rotationY: ry * 4, rotationZ: rz * 6, opacity: 0, filter: 'blur(18px)', duration: 0.75, ease: 'power3.out' }, t - 0.15)
		.fromTo(s, { rotationX: rx, rotationY: ry, rotationZ: rz }, { rotationX: -rx * 0.4, rotationY: -ry * 0.35, rotationZ: rz * 0.35, duration: L.b5.t - t - 0.6, ease: 'sine.inOut', immediateRender: false }, t + 0.6);
});
pop('#q', w('b4', 3), { scale: 3, rotation: 40 });
tl.to('#q', { opacity: 0, scale: 0.4, duration: 0.3 }, L.b5.t);
tl.to(['#x1', '#x2', '#x3'], { opacity: 0.38, duration: 0.3 }, L.b5.t - 0.15);
const boom = end('b5') + 0.22;                         // everything is pulled into the red dot, then the mark is born
['#x1', '#x2', '#x3'].forEach((s, i) => tl.to(s, { x: [80, -120, 160][i], y: [180, -170, -540][i], scale: 0, rotationZ: 200 - i * 170, filter: 'blur(9px)', duration: boom - w('b5', 2) + 0.05, ease: 'power3.in' }, w('b5', 2) - 0.05 + i * 0.03));

// logo and dashboard
const dash = `<div class="win" style="width:900px"><div class="bar"><i></i><i></i><i></i><b>Nawora HRIS</b><span>December</span></div>
<div style="padding:30px;display:grid;grid-template-columns:repeat(3,1fr);gap:20px">${[['Employees', 248], ['Present today', 231], ['On leave', 12]].map(([a, b]) => `<div class="cardw" style="padding:24px"><div style="font-size:23px;opacity:.6;font-weight:600">${a}</div><div class="big cnt" data-n="${b}" style="font-size:66px">${b}</div></div>`).join('')}
<div class="cardw" style="grid-column:span 2;height:290px;display:flex;align-items:flex-end;gap:15px">${[62, 78, 70, 88, 81, 95, 74, 90, 84, 98].map((h, i) => `<div class="bar1" style="flex:1;height:${h}%;border-radius:9px;transform-origin:bottom;background:${i === 9 ? 'linear-gradient(#FF4B3E,#C9190F)' : '#1b1516'}"></div>`).join('')}</div>
<div class="cardw" style="display:grid;place-items:center"><svg width="200" height="200" viewBox="0 0 100 100"><circle cx="50" cy="50" r="38" fill="none" stroke="#ECE7DF" stroke-width="15"/><circle id="ring" cx="50" cy="50" r="38" fill="none" stroke="#E1251B" stroke-width="15" stroke-linecap="round" pathLength="100" stroke-dasharray="93 100" transform="rotate(-90 50 50)"/><text x="50" y="57" text-anchor="middle" font-size="21" font-weight="800">93%</text></svg></div></div></div>`;
scene('logo', `${lock('lk1', 225, 150).replace('class="abs row"', 'class="abs row" data-y').replace('style="', 'style="top:560px;')}<div class="abs c3" id="dash" style="left:90px;top:960px">${dash}<div class="sample">SAMPLE DATA</div></div>`, boom, S.map + 0.25);
tl.from('#lk1 .lsym', { opacity: 0, duration: 0.5, ease: 'none' }, boom + 0.75).from('#lk1 .lword', { opacity: 0, x: -90, filter: 'blur(20px)', duration: 0.6, ease: 'power3.out' }, w('c1', 2) - 0.1);
tl.from('#dash', { y: 900, rotationX: -65, opacity: 0, duration: 1.1, ease: 'power3.out' }, L.c2.t - 0.15).fromTo('#dash', { rotationY: -15, rotationZ: 3 }, { rotationY: 11, rotationZ: -1.5, duration: S.map - L.c2.t + 0.4, ease: 'sine.inOut' }, L.c2.t - 0.15);
tl.from('#dash .bar1', { scaleY: 0, duration: 0.7, stagger: 0.05, ease: 'back.out(1.5)' }, L.c2.t + 0.5);
$$('#dash .cnt').forEach((e) => ticks.push((t) => { e.textContent = Math.round(+e.dataset.n * out(clamp((t - L.c2.t - 0.3) / 1.2))); }));
flash(boom, 0.95); sweep(w('c1', 2));

// map of Sri Lanka: branches send attendance to head office
const svg = new DOMParser().parseFromString(await (await fetch('assets/sri-lanka.svg')).text(), 'image/svg+xml');
const paths = $$('path', svg).map((p) => ({ id: (p.getAttribute('id') || '').toLowerCase(), d: p.getAttribute('d'), p: new Path2D(p.getAttribute('d')) }));
const MS = 1.32, MX = CX - 225 * MS, MY = 575;          // the map's place on the frame
const holder = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); holder.style.cssText = 'position:absolute;opacity:0'; document.body.append(holder);
const centre = (id) => { const q = document.createElementNS(holder.namespaceURI, 'path'); q.setAttribute('d', paths.find((p) => p.id === id).d); holder.append(q); const b = q.getBBox(); q.remove(); return [MX + (b.x + b.width / 2) * MS, MY + (b.y + b.height / 2) * MS]; };
const HQ = centre('colombo');
const CITY = [['Jaffna', 'jaffna'], ['Anuradhapura', 'anuradhapura'], ['Trincomalee', 'trincomalee'], ['Kurunegala', 'kurunegala'], ['Kandy', 'kandy'], ['Batticaloa', 'batticaloa'], ['Galle', 'galle'], ['Badulla', 'badulla']].map(([n, id]) => ({ n, xy: centre(id) }));
const arc = ([x, y]) => `M${x} ${y} Q${(x + HQ[0]) / 2 - (y - HQ[1]) * 0.22} ${(y + HQ[1]) / 2 - Math.abs(x - HQ[0]) * 0.3 - 30} ${HQ[0]} ${HQ[1]}`;
scene('map', `<div class="abs c3" id="mp" style="inset:0;transform-origin:540px 1060px"><svg class="abs" width="1080" height="1920" style="left:0;top:0;overflow:visible">
 ${paths.map((p) => `<path class="dist" d="${p.d}" transform="translate(${MX} ${MY}) scale(${MS})" fill="rgba(225,37,27,.07)" stroke="rgba(255,110,95,.5)" stroke-width="1"/>`).join('')}
 ${CITY.map((c) => `<path class="arc" d="${arc(c.xy)}" fill="none" stroke="#FF6A5C" stroke-width="3.500" pathLength="1" stroke-dasharray="1 1"/>`).join('')}
 ${CITY.map((c) => `<circle class="pk" r="8" fill="#fff" style="filter:drop-shadow(0 0 10px #ff5040) drop-shadow(0 0 20px #ff5040)"/>`).join('')}
 <circle class="hqr" cx="${HQ[0]}" cy="${HQ[1]}" r="60" fill="none" stroke="#FF4B3E" stroke-width="4"/></svg>
 ${CITY.map((c) => `<div class="abs pin row" style="left:${c.xy[0] - 11}px;top:${c.xy[1] - 20}px;gap:10px;height:40px"><i style="width:22px;height:22px;border-radius:50%;background:#fff;border:6px solid var(--red);box-shadow:0 0 26px rgba(255,75,62,.9)"></i><span style="font-size:27px;font-weight:650;text-shadow:0 2px 12px #000,0 0 5px #000">${c.n}</span></div>`).join('')}
 <div class="abs btn" id="hq" style="left:${HQ[0] - 235}px;top:${HQ[1] - 32}px;font-size:28px;padding:14px 24px">Head Office</div></div>
 ${chip('check', 'All branches · one system', 'left:0;right:0;margin:auto;width:fit-content;top:1630px', 'mapc')}`, S.map, S.finger + 0.3);
tl.fromTo('#mp', { rotationX: 48, rotationZ: -9, scale: 0.8, y: 60 }, { rotationX: 14, rotationZ: 0, scale: 1, y: 0, duration: 1.6, ease: 'power3.out' }, S.map);
tl.from('.dist', { opacity: 0, duration: 0.5, stagger: { each: 0.025, from: 'random' } }, S.map + 0.4);
pop('#hq', w('d1', 1)); tl.from('.pin', { opacity: 0, y: -80, scale: 0.3, duration: 0.5, stagger: 0.07, ease: 'back.out(2)' }, w('d1', 2) - 0.1);
tl.fromTo('.arc', { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.7, stagger: 0.06, ease: 'power2.inOut' }, w('d1', 2) + 0.25); pop('.mapc', w('d1', 4));
const arcs = $$('#map .arc'), pks = $$('#map .pk');
ticks.push((t) => { const t0 = w('d1', 2) + 0.7; if (t < S.map - 0.2 || t > S.finger + 0.6) return; arcs.forEach((a, i) => { const k = (t - t0) * 1.15 - i * 0.13, on = k > 0; const n = a.getTotalLength(), p = a.getPointAtLength(n * io(k - Math.floor(k))); pks[i].setAttribute('cx', p.x); pks[i].setAttribute('cy', p.y); pks[i].style.opacity = on ? 1 : 0; }); const k = (t * 1.3) % 1, r = $('.hqr'); r.setAttribute('r', 20 + 100 * k); r.style.opacity = 1 - k; });

// fingerprint: touch, scan, recorded
scene('finger', `<div class="abs" id="scan" style="left:200px;width:680px;height:7px;border-radius:9px;background:#fff;box-shadow:0 0 24px 6px #FF4B3E,0 0 110px 34px rgba(225,37,27,.65)"></div>
 <div class="abs glass row" id="rec" style="left:150px;width:780px;top:1320px;padding:32px 36px;gap:28px"><div class="av" style="width:96px;height:96px;background:linear-gradient(#F2392D,#A81109);font-size:36px">NP</div><div><div style="font-size:40px">Nimal Perera</div><div class="mute" style="font-size:29px;margin-top:4px">Kandy branch</div></div><div style="margin-left:auto;text-align:right"><div class="big" style="font-size:54px">08:02</div><div style="font-size:27px;color:#ff8a7e">✓ Recorded</div></div></div>
 ${chip('face', 'Face recognition', 'left:120px;top:1540px', 'f1')}${chip('pin', 'GPS location', 'left:585px;top:1540px', 'f2')}`, S.finger, S.shift + 0.25);
const touch = w('d2', 4);
tl.fromTo('#scan', { top: 640, opacity: 0 }, { top: 1220, opacity: 1, duration: 0.7, ease: 'sine.inOut' }, touch - 0.75).to('#scan', { top: 640, duration: 0.7, ease: 'sine.inOut' }, touch - 0.05).to('#scan', { opacity: 0, duration: 0.2 }, touch + 0.6);
flash(w('d3', 1), 0.28); pop('#rec', w('d3', 1) - 0.05, { scale: 0.8, y: 170 }); pop('.f1', w('d4', 0) - 0.05); pop('.f2', w('d4', 2) - 0.05);

// shifts: the roster fills itself in
const PEOPLE = [['NP', 'N. Perera', '#8B0D1A'], ['KS', 'K. Silva', '#2a2224'], ['DF', 'D. Fernando', '#7A5F0A'], ['AR', 'A. Rajan', '#5a1c24'], ['SJ', 'S. Jayasuriya', '#403638'], ['MF', 'M. Farook', '#B3121F']];
const ST = { P: ['#1b1516', '#fff'], L: ['#E0B84A', '#2a2000'], O: ['#E1251B', '#fff'], V: ['#ddd5ca', '#6b6259'] };
const grid = ['PPLPOPV', 'PPPPPOV', 'PVPPPLV', 'OPPPLPV', 'PPOPPPV', 'PLPPPOV'];
scene('shift', `<div class="abs c3" id="ros" style="left:75px;top:640px"><div class="win" style="width:930px"><div class="bar"><i></i><i></i><i></i><b>Attendance</b><span>Week 50</span></div><div style="padding:26px 30px 34px">
 <div class="row" style="font-size:23px;opacity:.55;font-weight:650"><span style="width:290px">Employee</span>${'MTWTFSS'.split('').map((d) => `<span style="width:83px;text-align:center">${d}</span>`).join('')}</div>
 ${PEOPLE.map(([a, n, c], r) => `<div class="row" style="margin-top:18px"><div class="row" style="width:290px;gap:16px"><div class="av" style="background:${c}">${a}</div><span style="font-size:27px">${n}</span></div>${[...grid[r]].map((k) => `<div style="width:83px;padding:0 6px"><div class="cell" style="height:62px;border-radius:15px;display:grid;place-items:center;font-size:23px;background:${ST[k][0]};color:${ST[k][1]}">${{ P: '✓', L: 'Late', O: 'OT', V: '–' }[k]}</div></div>`).join('')}</div>`).join('')}</div></div><div class="sample">SAMPLE DATA</div></div>
 ${chip('cal', 'Shift', 'left:85px;top:1420px', 's1')}${chip('clock', 'Late', 'left:330px;top:1420px', 's2')}${chip('over', 'Overtime', 'left:560px;top:1420px', 's3')}`, S.shift, S.leave + 0.25);
tl.fromTo('#ros', { rotationY: 38, rotationX: 16, z: -500, opacity: 0 }, { rotationY: 10, rotationX: 5, z: 0, opacity: 1, duration: 1, ease: 'power3.out' }, S.shift).to('#ros', { rotationY: -10, rotationX: 2, duration: S.leave - S.shift - 0.8, ease: 'sine.inOut' }, S.shift + 1);
tl.from('#ros .cell', { scale: 0, opacity: 0, duration: 0.4, stagger: { each: 0.035, grid: [6, 7], from: 'start', axis: null }, ease: 'back.out(2)' }, S.shift + 0.5);
['.s1', '.s2', '.s3'].forEach((s, i) => pop(s, w('e1', i) - 0.05));

// leave: request, approval, balance
scene('leave', `<div class="abs c3" id="lv" style="left:150px;top:640px;width:780px"><div class="glass" style="padding:44px"><div class="row" style="gap:24px"><div class="av" style="width:92px;height:92px;font-size:34px;background:linear-gradient(#F2392D,#A81109)">DF</div><div><div style="font-size:42px">Dilani Fernando</div><div class="mute" style="font-size:29px">Leave request</div></div></div>
 <div style="background:rgba(255,255,255,.08);border-radius:22px;padding:28px 32px;margin:32px 0" class="row sp"><div><div class="mute" style="font-size:26px">Annual leave</div><div style="font-size:42px;margin-top:6px">22 – 24 Dec</div></div><div class="big" style="font-size:58px">3 days</div></div>
 <div class="row" style="gap:22px"><div style="flex:1;border:2px solid rgba(255,255,255,.22);border-radius:22px;text-align:center;padding:28px;font-size:36px" class="mute">Decline</div><div id="ap" class="btn" style="flex:1.5;padding:28px;font-size:38px;position:relative"><span id="ap1">Approve</span><span id="ap2" class="abs" style="inset:0;padding:28px">✓ Approved</span></div></div></div></div>
 <div class="abs cursor" id="cu" style="left:690px;top:1080px"></div>
 <div class="abs glass" id="bal" style="left:110px;top:1270px;width:410px;padding:34px"><div class="mute" style="font-size:28px">Leave balance</div><div class="row" style="gap:16px;align-items:baseline"><span class="big" id="bn" style="font-size:110px">14</span><span class="mute" style="font-size:32px">days</span></div><div style="height:14px;border-radius:9px;background:rgba(255,255,255,.14)"><div id="bb" style="height:14px;border-radius:9px;background:var(--hot);width:100%"></div></div></div>
 <div class="abs glass" id="pyl" style="left:560px;top:1270px;width:410px;padding:34px;height:240px"><div class="mute" style="font-size:28px">December payroll</div><div style="font-size:50px;margin-top:26px">Updated</div><div style="font-size:29px;color:#ff8a7e;margin-top:10px">✓ Automatic</div></div>`, S.leave, S.pay + 0.25);
const ok = w('f2', 1) + 0.2;
tl.fromTo('#lv', { rotationX: -50, y: 340, opacity: 0 }, { rotationX: 0, y: 0, opacity: 1, duration: 0.9, ease: 'power3.out' }, S.leave).fromTo('#lv', { rotationY: 12 }, { rotationY: -9, duration: S.pay - S.leave, ease: 'sine.inOut' }, S.leave);
tap('#cu', ok); tl.set('#ap1', { opacity: 0 }, ok).fromTo('#ap2', { opacity: 0 }, { opacity: 1, duration: 0.01 }, ok).to('#ap', { scale: 0.93, duration: 0.08 }, ok - 0.04).to('#ap', { scale: 1, duration: 0.5, ease: 'elastic.out(1.2,.5)' }, ok + 0.05);
pop('#bal', w('f2', 3) - 0.15, { y: 150 }); pop('#pyl', w('f2', 6) - 0.1, { y: 150 });
ticks.push((t) => { const k = io(clamp((t - w('f2', 4) - 0.1) / 0.8)); $('#bn').textContent = Math.round(14 - 3 * k); $('#bb').style.width = 100 - 21.4 * k + '%'; });

// payroll: run it
const RUN = w('g1', 3);
scene('pay', `<div class="abs c3" id="pr" style="left:90px;top:620px;width:900px"><div class="glass" style="padding:48px"><div class="row sp"><div class="mute" style="font-size:32px">Payroll · December</div><div style="font-size:27px;color:#ff8a7e" id="stt">Ready</div></div>
 <div class="big" style="font-size:106px;margin:10px 0 6px;white-space:nowrap"><span style="font-size:52px;color:var(--gold);letter-spacing:0">LKR</span> <span id="tot">0</span></div>
 <div style="height:18px;border-radius:9px;background:rgba(255,255,255,.12);overflow:hidden;margin:20px 0 34px"><div id="pg" style="height:18px;border-radius:9px;background:linear-gradient(90deg,#8B0D1A,#FF4B3E);box-shadow:0 0 30px #ff4b3e"></div></div>
 <div class="btn" id="rb" style="padding:34px;font-size:44px">Run payroll</div></div></div>
 <div class="abs cursor" id="cu2" style="left:620px;top:985px"></div>
 ${[['Allowances', '+ 1,240,000', 0], ['Deductions', '– 862,400', 1], ['Overtime', '+ 415,800', 2]].map(([a, b, i]) => `<div class="abs glass row sp pi" id="pi${i}" style="left:130px;width:820px;top:${1160 + i * 132}px;padding:28px 38px;font-size:38px"><span class="row" style="gap:20px"><span style="color:var(--hot)">✓</span>${a}</span><span class="big" style="letter-spacing:0">${b}</span></div>`).join('')}<div class="abs" style="left:0;right:0;top:1580px"><div class="sample" style="bottom:auto">SAMPLE DATA</div></div>`, S.pay, S.stat + 0.25);
tl.fromTo('#pr', { rotationY: -55, x: -300, opacity: 0 }, { rotationY: 0, x: 0, opacity: 1, duration: 0.9, ease: 'power3.out' }, S.pay).fromTo('#pr', { rotationX: 9 }, { rotationX: -4, duration: S.stat - S.pay }, S.pay);
tap('#cu2', RUN); tl.to('#rb', { scale: 0.94, duration: 0.08 }, RUN - 0.04).to('#rb', { scale: 1, duration: 0.5, ease: 'elastic.out(1.2,.5)' }, RUN + 0.05); flash(RUN, 0.25);
[0, 1, 2].forEach((i) => tl.from('#pi' + i, { rotationX: -80, y: 120, opacity: 0, duration: 0.6, ease: 'back.out(1.4)' }, w('g2', i) - 0.08));
ticks.push((t) => { const k = clamp((t - RUN) / (w('g2', 4) + 0.4 - RUN)); $('#tot').textContent = Math.round(18640250 * out(k)).toLocaleString('en-US'); $('#pg').style.width = out(k) * 100 + '%'; $('#stt').textContent = k <= 0 ? 'Ready' : k < 1 ? 'Calculating…' : '✓ Complete'; });

// statutory
const doc = (t, s, i) => `<div class="abs c3 dc" id="dc${i}" style="left:${90 + i * 310}px;top:1090px;width:280px"><div style="background:#FAF8F5;color:#0B0B0B;border-radius:18px;height:380px;padding:28px;box-shadow:0 40px 80px rgba(0,0,0,.65)"><div style="font-size:36px;line-height:1.1">${t}</div><div style="font-size:21px;opacity:.6;font-weight:600;margin:8px 0 20px">${s}</div>${[90, 70, 82, 60, 88, 74].map((x, j) => `<div class="row sp" style="margin-top:17px"><i style="height:10px;width:${x * 0.55}%;background:#cfc7bb;border-radius:5px"></i><i style="height:10px;width:22%;background:${j === 5 ? '#E1251B' : '#1b1516'};border-radius:5px"></i></div>`).join('')}</div></div>`;
scene('stat', `${[['EPF', '8% + 12%', 'Employee + employer'], ['ETF', '3%', 'Employer'], ['APIT', 'Auto', 'By tax table']].map(([a, b, c], i) => `<div class="abs c3 st" id="st${i}" style="left:${75 + i * 318}px;top:640px;width:294px"><div class="glass" style="padding:34px 26px;text-align:center;height:360px"><div class="ic" style="margin:0 auto 20px">${ic(['user', 'bank', 'doc'][i])}</div><div style="font-size:66px;line-height:1">${a}</div><div style="font-size:42px;color:var(--hot);margin-top:20px;white-space:nowrap">${b}</div><div class="mute" style="font-size:24px;margin-top:8px">${c}</div></div></div>`).join('')}
 ${doc('C-Form', 'EPF return', 0)}${doc('Form II', 'ETF return', 1)}${doc('Bank file', 'Salary transfer', 2)}`, S.stat, S.self + 0.25);
[0, 1, 2].forEach((i) => { tl.from('#st' + i, { rotationY: 180, z: -500, opacity: 0, duration: 0.85, ease: 'back.out(1.3)' }, w('h1', i) - 0.12); tl.fromTo('#st' + i, { y: 0 }, { y: -14, duration: 1.2, yoyo: true, repeat: 5, ease: 'sine.inOut', immediateRender: false }, w('h1', i) + 0.8 + i * 0.1);
	tl.from('#dc' + i, { y: -330, rotationX: 88, opacity: 0, duration: 0.75, ease: 'power3.out' }, w('h2', [0, 1, 3][i]) - 0.12); tl.fromTo('#dc' + i, { rotationZ: (i - 1) * 7 }, { rotationZ: (i - 1) * 2, duration: 2.6, ease: 'sine.out' }, w('h2', [0, 1, 3][i])); });
sweep(w('h2', 5));

// self-service: the phone
scene('self', `<div class="abs c3" id="ph" style="left:260px;top:560px"><div class="phone"><div class="scr"><div class="isl"></div><div style="padding:84px 30px 0">
 <div style="font-size:25px;opacity:.55;font-weight:600">Nawora HRIS</div><div style="font-size:42px;margin-bottom:24px">My payslip</div>
 <div class="cardw" style="background:linear-gradient(140deg,#231a1b,#0f0b0c);color:#fff"><div style="font-size:23px;opacity:.65">Net salary · December</div><div class="big" style="font-size:62px;margin-top:6px"><span style="font-size:28px;color:var(--gold);letter-spacing:0">LKR</span> <span id="net">0</span></div></div>
 <div class="cardw" style="margin-top:20px">${[['Basic', '95,000'], ['Allowances', '18,500'], ['Overtime', '9,400'], ['EPF (8%)', '– 7,600']].map(([a, b]) => `<div class="row sp pl" style="font-size:27px;padding:11px 0;border-bottom:1.500px solid #eee7dd"><span style="opacity:.65;font-weight:600">${a}</span><span>${b}</span></div>`).join('')}</div>
 <div class="cardw row sp" id="lb" style="margin-top:20px;padding:24px 28px"><div><div style="font-size:23px;opacity:.6;font-weight:600">Leave balance</div><div style="font-size:42px">11 days</div></div><div class="btn" style="font-size:25px;padding:18px 22px;border-radius:16px">Request leave</div></div></div></div></div></div>
 ${chip('doc', 'Payslip', 'left:60px;top:860px', 'p1')}${chip('cal', 'Leave balance', 'left:650px;top:1180px', 'p2')}${chip('check', 'Online', 'left:110px;top:1400px', 'p3')}`, S.self, S.secure + 0.25);
tl.fromTo('#ph', { rotationY: 200, z: -700, y: 300, opacity: 0 }, { rotationY: 17, z: 0, y: 0, opacity: 1, duration: 1.25, ease: 'power3.out' }, S.self).to('#ph', { rotationY: -15, duration: S.secure - S.self - 1.1, ease: 'sine.inOut' }, S.self + 1.25);
tl.from('#self .pl', { opacity: 0, x: 60, duration: 0.4, stagger: 0.1 }, L.i2.t); pop('.p1', w('i2', 1) - 0.05); pop('.p2', w('i2', 3) - 0.05); pop('.p3', w('i2', 6) - 0.05);
ticks.push((t) => { $('#net').textContent = Math.round(115300 * out(clamp((t - L.i1.t - 0.4) / 1.3))).toLocaleString('en-US'); });

// security
scene('secure', `${chip('user', 'Payroll team &nbsp;<b style="color:var(--hot)">✓</b>', 'left:70px;top:680px', 'r1')}${chip('user', 'HR manager &nbsp;<b style="color:var(--hot)">✓</b>', 'left:655px;top:760px', 'r2')}${chip('lock', '<span class="mute">Other staff</span>', 'left:80px;top:1130px', 'r3')}
 <div class="abs glass" id="lg" style="left:110px;width:860px;top:1290px;padding:32px 40px"><div class="mute" style="font-size:26px;margin-bottom:8px">Change log</div>${[['09:14', 'Allowance updated', 'HR manager'], ['09:20', 'Leave approved', 'Team lead'], ['10:02', 'Payroll run', 'Payroll team']].map(([a, b, c]) => `<div class="row lr" style="font-size:32px;padding:13px 0;gap:26px"><span class="mono" style="color:#ff8a7e;font-size:29px">${a}</span><span>${b}</span><span class="mute" style="margin-left:auto;font-size:27px">${c}</span></div>`).join('')}</div>`, S.secure, S.cta + 0.25);
pop('.r1', w('j1', 4) - 0.1); pop('.r2', w('j1', 4) + 0.15); pop('.r3', w('j1', 7) - 0.1); pop('#lg', L.j2.t - 0.1, { scale: 0.85, y: 160 }); tl.from('.lr', { opacity: 0, x: -70, duration: 0.45, stagger: 0.2, ease: 'power3.out' }, L.j2.t + 0.2);

// call to action
scene('cta', `<div class="abs c3" id="xl" style="left:160px;top:640px;width:760px"><div class="win"><div class="bar" style="background:#17603a"><b style="margin:0">attendance_final_v8.xlsx</b></div><div style="display:grid;grid-template-columns:repeat(5,1fr)">${cells}</div></div><svg class="abs" viewBox="0 0 760 400" style="inset:0;width:760px;height:400px;overflow:visible;filter:drop-shadow(0 0 22px #ff4b3e)"><path class="xx" d="M60 30L700 370M700 30L60 370" stroke="#FF3B2E" stroke-width="22" stroke-linecap="round" pathLength="1" stroke-dasharray="1 1" fill="none"/></svg></div>
 <div class="abs c3" id="cb" style="left:140px;top:800px;width:800px"><div class="btn row" style="padding:52px 40px;font-size:62px;justify-content:center;gap:26px;border-radius:40px"><svg viewBox="0 0 24 24" width="66" height="66" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${I.cal}</svg>Book a free demo</div></div>
 <div class="abs row" id="ops" style="left:0;right:0;top:1060px;justify-content:center;gap:24px"><div class="glass chip">${ic('cloud')}Cloud</div><div class="glass chip">${ic('srv')}On-premise</div></div>
 <div class="abs cursor" id="cu3" style="left:720px;top:890px"></div>`, S.cta, L.k3.t + 0.05);
tl.fromTo('#xl', { rotationX: 60, rotationY: -30, y: 400, opacity: 0, filter: 'blur(14px)' }, { rotationX: 8, rotationY: 12, y: 0, opacity: 1, filter: 'blur(0px)', duration: 0.8, ease: 'power3.out' }, L.k1.t).fromTo('.xx', { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.45, ease: 'power2.inOut' }, w('k1', 4))
	.to('#xl', { rotationX: -75, rotationZ: 24, y: 1100, scale: 0.6, opacity: 0, duration: 0.6, ease: 'power2.in' }, L.k2.t - 0.5);
tl.fromTo('#cb', { rotationX: 85, y: 260, opacity: 0 }, { rotationX: 0, y: 0, opacity: 1, duration: 0.9, ease: 'back.out(1.5)' }, L.k2.t - 0.1).from('#ops', { opacity: 0, y: 70, filter: 'blur(10px)', duration: 0.6 }, w('k2', 1)); tap('#cu3', w('k2', 5) + 0.25);
tl.to('#cb', { scale: 0.94, duration: 0.08 }, w('k2', 5) + 0.2).to('#cb', { scale: 1.03, duration: 0.5, ease: 'elastic.out(1.2,.5)' }, w('k2', 5) + 0.3);
const fin = L.k3.t - 0.1;
scene('fin', `${lock('lk2', 235, 157).replace('style="', 'style="top:680px;')}<div class="abs" id="url" style="left:0;right:0;top:1080px;text-align:center;font-size:92px;font-weight:800;letter-spacing:-.03em">nawora.lk</div><div class="abs" id="ul" style="left:340px;width:400px;top:1200px;height:7px;border-radius:5px;background:var(--hot);box-shadow:0 0 30px #ff4b3e"></div><div class="abs mute" id="slo" style="left:0;right:0;top:1250px;text-align:center;font-size:38px">Behind Every Better Business.</div>`, fin, 0);
tl.from('#lk2 .lsym', { opacity: 0, duration: 0.5 }, fin + 1.05).from('#lk2 .lword', { opacity: 0, x: -90, filter: 'blur(20px)', duration: 0.7, ease: 'power3.out' }, L.k4.t - 0.35);
tl.from('#url', { opacity: 0, y: 80, scale: 1.3, filter: 'blur(22px)', duration: 0.6, ease: 'power3.out' }, fin).from('#ul', { scaleX: 0, duration: 0.8, ease: 'power3.inOut' }, fin + 0.3).from('#slo', { opacity: 0, y: 30, duration: 0.8 }, end('k4') + 0.1);
flash(L.k4.t - 0.05, 0.4); sweep(L.k4.t + 0.3);

/* ---- the dots -------------------------------------------------------------------------------- */
const N = 1500, cv = $('#dots'), g = cv.getContext('2d'), bl = $('#bloom').getContext('2d');
const off = document.createElement('canvas'); off.width = W; off.height = H; const og = off.getContext('2d', { willReadFrequently: true });
const pick = (pts) => { const a = pts.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return Array.from({ length: N }, (_, i) => { const p = a[i % a.length]; return i < a.length ? p : { ...p, r: 0 }; }); };
const every = (step, draw, r, red = () => 0) => { og.clearRect(0, 0, W, H); og.fillStyle = og.strokeStyle = '#fff'; draw(og); const d = og.getImageData(0, 0, W, H).data, a = []; for (let y = step / 2; y < H; y += step) for (let x = step / 2; x < W; x += step) if (d[(Math.floor(y) * W + Math.floor(x)) * 4 + 3] > 120) a.push({ x: x - CX, y: y - 960, z: 0, r, c: red(x, y) }); return a; };
const scatter = (r, zr = 900) => Array.from({ length: N }, () => ({ x: (rnd() - 0.5) * 1500, y: (rnd() - 0.5) * 2300, z: (rnd() - 0.5) * zr, r: r * (0.4 + rnd()), c: rnd() < 0.16 ? 1 : 0 }));
const circles = [...symbol.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)" fill="([^"]+)"/g)].map((m) => ({ x: +m[1], y: +m[2], r: +m[3], c: m[4] === '#E1251B' ? 1 : 0 })).filter((c) => c.r > 2);
const mark = (x, y, s) => { const a = []; circles.forEach((c) => { const n = c.c ? 30 : 30; for (let i = 0; i < n; i++) { const q = Math.sqrt((i + 0.5) / n) * c.r * 0.82, h = i * 2.39996; a.push({ x: x - CX + ((c.x + q * Math.cos(h)) * s) / 100, y: y - 960 + ((c.y + q * Math.sin(h)) * s) / 100, z: 0, r: s * 0.0125, c: c.c }); } }); return a; };
const lockX = (id) => { const e = $(`#${id} .lsym`); let x = 0, y = 0, n = e; while (n && n.id !== 'stage') { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } return [x, y, e.offsetWidth]; };
await document.fonts.load('800 80px Archivo'); await document.fonts.load('800 80px Si', 'ම'); await document.fonts.ready;
const mapPts = every(20, (c) => { c.save(); c.translate(MX, MY); c.scale(MS, MS); paths.forEach((p) => c.fill(p.p)); c.restore(); }, 4.6, (x, y) => (Math.hypot(x - HQ[0], y - HQ[1]) < 60 ? 1 : 0));
const finger = (() => { const a = []; for (let k = 0; k < 13; k++) { const R = 20 + k * 21, n = Math.max(8, Math.round((R * 5.6) / 13)); for (let i = 0; i < n; i++) { const h = (i / n) * Math.PI * 2; const gap = Math.sin(h * 2 + k * 1.9) > 0.93 || (h > 1.2 + 0.1 * k * 0.5 && h < 1.5 + 0.03 * k && k % 3 === 1); if (gap) continue; const wob = 1 + 0.05 * Math.sin(h * 3 + k * 0.45); a.push({ x: R * Math.cos(h) * 0.92 * wob, y: R * Math.sin(h) * 1.17 * wob + Math.sin(h) * 14 - 30, z: -k * k * 0.9 + 60, r: 5.4, c: k % 4 === 2 ? 1 : 0 }); } } return a; })();
const ring = (R, y, n, z = 0) => Array.from({ length: n }, (_, i) => { const h = rnd() * Math.PI * 2, q = R + (rnd() - 0.5) * 150 * rnd(); return { x: Math.cos(h) * q, y: y + (rnd() - 0.5) * 60, z: Math.sin(h) * q + z, r: 2 + rnd() * 4.500, c: rnd() < 0.25 ? 1 : 0 }; });
const wave = Array.from({ length: N }, (_, i) => { const c = i % 50, r = Math.floor(i / 50); return { x: (c - 24.5) * 46, y: 640, z: (r - 8) * 70, r: 5, c: (c + r) % 11 === 0 ? 1 : 0, wv: 1 }; });
const shield = every(17, (c) => { c.lineWidth = 34; c.lineJoin = 'round'; c.beginPath(); c.moveTo(540, 620); c.lineTo(760, 700); c.lineTo(760, 900); c.quadraticCurveTo(750, 1100, 540, 1210); c.quadraticCurveTo(330, 1100, 320, 900); c.lineTo(320, 700); c.closePath(); c.stroke(); c.beginPath(); c.roundRect(455, 885, 170, 140, 22); c.fill(); c.lineWidth = 28; c.beginPath(); c.arc(540, 880, 56, Math.PI, 0); c.stroke(); }, 5.600, (x, y) => (x > 440 && x < 640 && y > 800 && y < 1040 ? 1 : 0));
const burst = Array.from({ length: N }, () => { const h = rnd() * 6.283, q = 300 + rnd() * 900; return { x: Math.cos(h) * q, y: Math.sin(h) * q * 1.3, z: (rnd() - 0.3) * 900, r: 5 * rnd() + 2, c: rnd() < 0.5 ? 1 : 0 }; });
const point = Array.from({ length: N }, () => ({ x: (rnd() - 0.5) * 18, y: -20 + (rnd() - 0.5) * 18, z: 0, r: 9, c: 1 }));
const K = [ // [starts at, takes, the shape, swirl, brightness, sway]
	[-9, 1, scatter(4.200), 0, 0.55, 0.25], [S.chaos, 1.2, scatter(5, 1300), 120, 0.45, 0.4], [w('b5', 2) - 0.05, boom - w('b5', 2) - 0.02, point, 420, 1, 0], [boom, 0.45, burst, 0, 1, 0.1],
	[boom + 0.45, 0.75, pick(mark(...lockX('lk1'))), 160, 1, 0], [L.c2.t - 0.3, 1.2, ring(560, 330, N, 0), 80, 0.8, 0.8], [S.map, 1.2, pick(mapPts), 200, 1, 0], [S.finger, 0.95, pick(finger), 260, 1, 0.12],
	[S.shift, 1.1, wave, 120, 0.8, 0], [S.pay, 1.1, ring(620, 20, N, 0), 200, 0.8, 0.9], [S.stat, 1.1, scatter(4), 160, 0.4, 0.3], [S.self, 1.1, ring(520, 100, N, 0), 200, 1, 1.1], [S.secure, 1, pick(shield), 260, 1, 0.12],
	[S.cta, 1.1, wave, 200, 0.85, 0], [fin, 1.05, pick(mark(...lockX('lk2'))), 300, 1, 0]];
const jit = Array.from({ length: N }, () => ({ d: rnd() * 0.35, h: rnd() * 6.283, s: 0.5 + rnd() }));
const FL = 1500;
const still = [[boom + 1.25, L.c2.t - 0.3], [fin + 1.55, 1e9]];   // while the drawn mark is up, the dots under it rest
function place(shape, i, t, sway) {
	const p = shape[i], j = jit[i]; let { x, y, z } = p;
	if (p.wv) y += Math.sin(x * 0.006 + t * 1.6) * 60 + Math.cos(z * 0.008 + t * 1.2) * 50;
	if (sway) { const a = sway >= 0.8 ? t * 0.45 * sway : Math.sin(t * 0.5) * sway, c = Math.cos(a), s = Math.sin(a); [x, z] = [x * c + z * s, z * c - x * s]; if (sway >= 0.8) y += x * 0.22; }
	if (sway && sway < 0.8 && sway > 0.15) { x += Math.sin(t * 0.6 * j.s + j.h) * 26; y += Math.cos(t * 0.5 * j.s + j.h) * 26; }
	return [x, y, z, p.r, p.c];
}
function drawDots(t) {
	let k = K.length - 1; while (k > 0 && t < K[k][0]) k--;
	const [t0, dur, shape, sw, br, sway] = K[k], prev = K[k - 1];
	g.clearRect(0, 0, W, H);
	let dim = 1; for (const [a, b] of still) if (t > a && t < b) dim = 1 - clamp((t - a) / 0.4);
	const buf = [];
	for (let i = 0; i < N; i++) {
		const j = jit[i], q = clamp((t - t0) / dur * 1.35 - j.d), m = shape === point ? q * q * q : shape === burst ? out(q) : io(q);
		let a = place(shape, i, t, sway), al = br;
		if (prev && m < 1) { const b = place(prev[2], i, t, prev[5]); const sn = Math.sin(m * Math.PI) * sw; a = a.map((v, n) => (n < 4 ? b[n] + (v - b[n]) * m : m > 0.5 ? v : b[n])); a[0] += Math.cos(j.h + m * 3) * sn * j.s; a[1] += Math.sin(j.h + m * 3) * sn * j.s; a[2] += Math.sin(j.h * 2) * sn; al = prev[4] + (br - prev[4]) * m; }
		const f = FL / (FL + a[2]); if (f <= 0.05 || f > 5 || a[3] < 0.2) continue;
		buf.push([540 + a[0] * f, 960 + a[1] * f, Math.min(26, a[3] * f), a[4], al * clamp(1.35 - Math.abs(f - 1) * 0.9, 0.18), a[2]]);
	}
	buf.sort((a, b) => b[5] - a[5]);
	const inA = clamp(t / 0.8) * dim;
	for (const [x, y, r, c, a] of buf) { g.globalAlpha = a * inA; g.fillStyle = c ? '#F03A2C' : '#EFE9E1'; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); }
	g.globalAlpha = 1;
	bl.clearRect(0, 0, 270, 480); bl.filter = 'blur(5px) saturate(1.5)'; bl.drawImage(cv, 0, 0, 270, 480); bl.filter = 'none';
	const imp = clamp((t - w('b5', 2)) / (boom - w('b5', 2))) * (t < boom ? 1 : clamp(1 - (t - boom) / 0.5));
	if (imp > 0) { const R = 60 + 380 * imp ** 3, gr = g.createRadialGradient(540, 940, 0, 540, 940, R); gr.addColorStop(0, `rgba(255,235,230,${imp})`); gr.addColorStop(0.12, `rgba(255,75,62,${imp})`); gr.addColorStop(1, 'rgba(225,37,27,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
}
const grain = document.createElement('canvas'); grain.width = grain.height = 256; { const c = grain.getContext('2d'), d = c.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = rnd() * 255; d.data[i + 3] = 255; } c.putImageData(d, 0, 0); }
$('#grain').style.backgroundImage = `url(${grain.toDataURL()})`;
tl.to({}, { duration: 0.01 }, END - 0.01);
window.seek = (t) => {
	tl.seek(t, false); ticks.forEach((f) => f(t)); drawDots(t);
	const a = 540 + Math.sin(t * 0.31) * 330, b = 900 + Math.cos(t * 0.23) * 480;
	$('#glow').style.background = `radial-gradient(900px 900px at ${a + 300}px ${b + 300}px,rgba(150,18,22,.42),transparent 70%),radial-gradient(800px 700px at ${1380 - a + 300}px ${2050 - b + 300}px,rgba(110,60,20,.22),transparent 70%)`;
	const f = Math.floor(t * 30); $('#grain').style.backgroundPosition = `${(f * 97) % 256}px ${(f * 61) % 256}px`;
	const o = clamp((END - t) / 0.7); $('#stage').style.opacity = o;
};
const film_ = { duration: END, marks: S, boom, fin, cues: { touch, ok, run: RUN, demo: w('k2', 5) + 0.25, rec: w('d3', 1), k4: L.k4.t }, pops: [L.b1.t, L.b2.t, L.b3.t, w('d1', 1), w('d1', 2), w('d4', 0), w('d4', 2), w('e1', 0), w('e1', 1), w('e1', 2), w('f2', 3), w('f2', 6), w('g2', 0), w('g2', 1), w('g2', 2), w('h1', 0), w('h1', 1), w('h1', 2), w('h2', 0), w('h2', 1), w('h2', 3), w('i2', 1), w('i2', 3), w('i2', 6), w('j1', 4), L.j2.t, L.k2.t] };
window.film = film_;
window.seek(+new URLSearchParams(location.search).get('t') || 0);
window.ready = true;
