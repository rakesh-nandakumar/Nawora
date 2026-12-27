// The objects in the film: icons, post cards, the phone, and how to place them by their centre.
import { el } from './engine.js';
const P = {
	heart: 'M12 20.6C5.4 15.9 2.6 12.6 2.6 8.9 2.6 6.1 4.8 4 7.4 4 9.300 4 11 5 12 6.700 13 5 14.700 4 16.600 4 19.200 4 21.400 6.100 21.400 8.900 21.400 12.600 18.600 15.900 12 20.600Z',
	comment: 'M20.7 20.700L19.500 16.900A9 9 0 1 0 16.300 19.900Z', send: 'M21.500 3L10.500 13.500M21.500 3L14.800 21.300 10.500 13.500 2.500 9.800Z', save: 'M5.500 3.500H18.500V21L12 15.800 5.500 21Z',
	check: 'M5 12.600L10 17.500 19.500 7', cal: 'M4 6.500H20V20H4ZM4 10.500H20M8.500 3.500V7M15.500 3.500V7', user: 'M12 12.300A4.200 4.200 0 1 0 12 3.900 4.200 4.200 0 0 0 12 12.300M4 20.500C4.600 16.800 7.800 15 12 15S19.400 16.800 20 20.500',
	clock: 'M12 21A9 9 0 1 0 12 3 9 9 0 0 0 12 21M12 7V12.300L15.500 14.200', pen: 'M4 20L5 15.500 16.500 4 20 7.500 8.500 19Z', drop: 'M12 3.500C16 8 18.500 11 18.500 14.500A6.500 6.500 0 0 1 5.500 14.500C5.500 11 8 8 12 3.500Z',
	chart: 'M4 20H20.500M6 16L10.500 10.500 14 13.500 20 6M20 6H15.800M20 6V10.200', image: 'M4 4.500H20V19.500H4ZM4 16L9 11.500 13 15 15.500 13 20 16.500M15.500 9.500A1 1 0 1 0 15.500 9.400', cut: 'M8 8.500L20 18M8 15.500L20 6M6 9.800A2.800 2.800 0 1 0 6 4.200 2.800 2.800 0 0 0 6 9.800M6 19.800A2.800 2.800 0 1 0 6 14.200 2.800 2.800 0 0 0 6 19.800', type: 'M5 7.500V5H19V7.500M12 5V19.500M9 19.500H15',
	up: 'M12 19V5M6 11L12 5 18 11', plus: 'M12 5V19M5 12H19', bolt: 'M13 3L5 14H11L10 21 19 9.500H13Z',
};
export const ic = (n, s = 34, c = 'currentColor', w = 2, fill = 'none') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="${fill}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"><path d="${P[n]}"/></svg>`;
export const play = (s, c = '#fff') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><path d="M7.500 5L18.500 12 7.500 19Z" fill="${c}" stroke="${c}" stroke-width="3" stroke-linejoin="round"/></svg>`;
export const src = (n) => `/scripts/media-film/.build/img/${n}.jpg`;
export const img = (n, w, h, st = '') => `<img src="${src(n)}" style="width:${w}px;height:${h}px;${st}">`;
/** Puts html in the parent, placed by its centre; returns the node to move. */
export const put = (parent, html, cls = '') => el(`<div class="c ${cls}"><div class="k">${html}</div></div>`, parent);
/** A small icon chip. */
export const chip = (parent, kind, icon, text, extra = '') => put(parent, `<div class="chip ${kind}" style="${text ? '' : 'width:74px;height:74px;padding:0;justify-content:center;'}${extra}">${icon}${text ? `<span>${text}</span>` : ''}</div>`);
/** A post in a feed: 460 px wide. dim uses the grey picture. */
export const post = (name, dim) => `<div class="card" style="width:460px;height:744px;background:${dim ? '#121b31' : '#fff'};border-radius:36px;color:${dim ? 'rgba(255,255,255,.42)' : '#0A1424'}">
	<div style="display:flex;align-items:center;gap:16px;height:86px;padding:0 24px"><div style="width:46px;height:46px;border-radius:50%;background:${dim ? '#2a3654' : 'linear-gradient(135deg,#D81836,#FF7A6B)'}"></div><div><div class="bar" style="width:150px;height:13px;opacity:${dim ? .6 : .85}"></div><div class="bar" style="width:92px;height:10px;opacity:.28;margin-top:9px"></div></div></div>
	${img((dim ? 'g_' : 'm_') + name, 460, 575)}
	<div style="display:flex;gap:20px;align-items:center;height:83px;padding:0 24px">${ic('heart', 38, dim ? 'currentColor' : '#D81836', 2, dim ? 'none' : '#D81836')}${ic('comment', 36)}${ic('send', 35)}<div style="margin-left:auto">${ic('save', 36)}</div></div></div>`;
/** A phone with real thickness. Returns { at: move/fade it, body: turn it, screen }. W is the width; the screen is 440 × 952 before scaling. */
export function phone(parent, { disc, shadow = 'rgba(150,20,50,.35)' } = {}) {
	const W = 472, H = 984, R = 78;
	const at = el(`<div class="c" style="perspective:2100px"><div class="k d3" style="width:${W}px;height:${H}px"></div></div>`, parent);
	const body = at.firstElementChild;
	const sides = Array.from({ length: 14 }, (_, i) => `<div class="a" style="width:${W}px;height:${H}px;border-radius:${R}px;transform:translateZ(${-i * 3}px);background:${i === 0 || i === 13 ? '#2a2f3b' : i % 13 < 2 || i > 11 ? '#8d93a1' : '#4b5160'}"></div>`).join('');
	body.innerHTML = `<div class="a" style="width:${W}px;height:${H}px;border-radius:90px;transform:translate3d(20px,70px,-90px);background:${shadow};filter:blur(60px)"></div>${sides}
		<div class="a" style="width:${W}px;height:${H}px;border-radius:${R}px;transform:translateZ(1px);background:linear-gradient(120deg,#d7dae2,#5b6170 22%,#30343f 50%,#777d8c 80%,#e1e4ea);"></div>
		<div class="a" style="width:${W - 8}px;height:${H - 8}px;border-radius:${R - 4}px;transform:translate3d(4px,4px,1.500px);background:#05070c"></div>
		<div class="a scr" style="width:440px;height:952px;border-radius:62px;overflow:hidden;transform:translate3d(16px,16px,2px);background:#0A1424"></div>
		<div class="a" style="width:122px;height:35px;border-radius:20px;background:#000;transform:translate3d(${W / 2 - 61}px,34px,3px)"></div>
		<div class="a gl" style="width:440px;height:952px;border-radius:62px;transform:translate3d(16px,16px,3.500px);background:linear-gradient(112deg,rgba(255,255,255,.26),rgba(255,255,255,.05) 26%,transparent 27%,transparent 72%,rgba(255,255,255,.07))"></div>`;
	return { at, body, screen: body.querySelector('.scr'), turn: (rx, ry, rz = 0, s = 1, z = 0) => { body.style.transform = `translate(-50%,-50%) translateZ(${z}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) scale3d(${s},${s},${s})`; } };
}
/** What sits on top of a reel: icons, name, progress. */
export const reelUI = () => `<div class="a" style="inset:0;background:linear-gradient(180deg,rgba(0,0,0,.28),transparent 18%,transparent 62%,rgba(5,9,20,.78))"></div>
	<div class="a" style="right:20px;left:auto;top:auto;bottom:150px;display:flex;flex-direction:column;gap:32px;color:#fff"><div class="hrt">${ic('heart', 44, '#fff', 2)}</div>${ic('comment', 41, '#fff', 2)}${ic('send', 40, '#fff', 2)}${ic('save', 40, '#fff', 2)}</div>
	<div class="a" style="left:26px;top:auto;bottom:62px;color:#fff"><div style="display:flex;align-items:center;gap:14px;font-size:25px;font-weight:600"><div style="width:46px;height:46px;border-radius:50%;background:linear-gradient(135deg,#D81836,#FF7A6B);border:2.500px solid #fff"></div>yourbrand</div><div class="bar" style="width:240px;height:11px;margin-top:18px;opacity:.75"></div></div>
	<div class="a" style="left:26px;top:auto;bottom:34px;width:388px;height:5px;border-radius:3px;background:rgba(255,255,255,.3)"><div class="pr" style="height:5px;border-radius:3px;background:#fff;width:0"></div></div>`;
