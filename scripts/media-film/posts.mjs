// Draws the example posts that fill the feed, the calendar and the phone, and cuts the photo crops.
// Writes .build/img/*.jpg.   node posts.mjs   (needs the two enlarged photos, see README.md)
import { launch } from './browser.mjs';
import sharp from 'sharp';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), repo = resolve(here, '../..');
const out = resolve(here, '.build/img'); mkdirSync(out, { recursive: true });
const up = (n) => resolve(repo, 'public/images/uploads/2026/10', n);
const big = (n, fallback) => { const f = resolve(here, '.build/photos', n); return existsSync(f) ? f : up(fallback); };
const SRC = {
	pack: big('pack.jpg', 'online-store-order-packing.webp'),
	chat: big('chat.jpg', 'customer-chat-agent-messaging.webp'),
	flat: up('branded-packaging-and-stationery.webp'),
	print: up('value-quality-inspection.webp'),
	talk: up('value-client-collaboration.webp'),
};
// name: [photo, left, top, width, height as fractions of the photo, output width, output height]
const CROPS = {
	hero45: ['pack', .17, 0, .447, 1, 1080, 1350], hero916: ['pack', .2, 0, .3142, 1, 1080, 1920], wide: ['pack', 0, 0, 1, 1, 1280, 716],
	hands: ['pack', .28, .5, .38, .5, 960, 706], laptop: ['pack', .62, .34, .38, .5, 960, 706], face: ['pack', .28, 0, .24, .43, 720, 720],
	flat45: ['flat', .0, 0, .533, 1, 1000, 1250], flat916: ['flat', .3, 0, .375, 1, 1080, 1920], flatbox: ['flat', .02, 0, .32, .48, 720, 720], flatred: ['flat', .58, .55, .3, .45, 720, 720],
	chat45: ['chat', .36, 0, .447, 1, 1080, 1350], chat916: ['chat', .42, 0, .314, 1, 1080, 1920], chatface: ['chat', .5, .03, .28, .5, 720, 720], chatdesk: ['chat', .08, .42, .38, .5, 960, 706],
	print45: ['print', .1, 0, .8, 1, 1000, 1250], printsq: ['print', .25, .52, .6, .48, 720, 576], talk45: ['talk', .1, 0, .8, 1, 1000, 1250],
};
await Promise.all(Object.entries(CROPS).map(async ([name, [src, l, t, w, h, W, H]]) => {
	const m = await sharp(SRC[src]).metadata();
	const left = Math.round(l * m.width), top = Math.round(t * m.height);
	await sharp(SRC[src]).extract({ left, top, width: Math.min(m.width - left, Math.round(w * m.width)), height: Math.min(m.height - top, Math.round(h * m.height)) })
		.resize(W, H, { fit: 'cover' }).modulate({ saturation: 1.06 }).sharpen({ sigma: .6 }).jpeg({ quality: 93 }).toFile(resolve(out, `${name}.jpg`));
}));

// the designed posts, 720 × 900 (4:5); the square tiles are cut from their middle
const b64 = (f, type) => `data:${type};base64,${readFileSync(f).toString('base64')}`;
const img = (n) => b64(resolve(out, `${n}.jpg`), 'image/jpeg');
const INK = '#0A1424', RED = '#D81836', PAPER = '#F6F1E9';
const dots = (c, n = 9, m = 14, f = (x, y) => 1 - Math.hypot(x - .5, y - .5) * 1.3) => { let s = ''; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const r = 34 * Math.max(0, Math.min(1, f(i / (n - 1), j / (m - 1)))); if (r > 2) s += `<circle cx="${40 + i * 80}" cy="${10 + j * 68}" r="${r}" fill="${c}"/>`; } return `<svg class="full" viewBox="0 0 720 900">${s}</svg>`; };
const POSTS = {
	d1: [RED, `<h1 style="top:250px;font-size:176px">Made<br>by<br>hand.</h1>`],
	d2: [PAPER, `${dots(RED, 9, 13, (x, y) => 1.05 - y * 1.25)}<h1 style="color:${INK};bottom:70px;font-size:150px">New in.</h1>`],
	d3: [INK, `<img src="${img('flatred')}" style="left:70px;top:70px;width:580px;height:520px;border-radius:26px"><h1 style="bottom:64px;font-size:112px">Restock<br>Friday.</h1>`],
	d4: ['#111C33', `<svg class="full" viewBox="0 0 720 900"><circle cx="360" cy="450" r="265" fill="${RED}"/><path d="M300 330L500 450L300 570Z" fill="#fff" stroke="#fff" stroke-width="34" stroke-linejoin="round"/></svg>`],
	d5: ['#EADFD0', `<h1 style="color:${RED};top:180px;font-size:270px;line-height:.8">1<br>of 1</h1><p style="color:${INK}">Every order, packed by us.</p>`],
	d6: [RED, `<img class="full" src="${img('flat45')}" style="mix-blend-mode:multiply;filter:grayscale(1) contrast(1.15)"><h1 style="bottom:60px;font-size:130px">Behind<br>the box.</h1>`],
	d7: [INK, `${dots('#fff', 9, 13, (x, y) => .95 - Math.hypot(x - .85, y - .12) * .95)}<h1 style="bottom:60px;font-size:134px;color:#fff">Small<br>batch.</h1>`],
	d8: ['#fff', `<svg class="full" viewBox="0 0 720 900"><path d="M0 640C160 600 230 420 360 420S600 260 720 120V900H0Z" fill="${RED}"/><path d="M0 760C180 720 260 600 400 600S620 470 720 400V900H0Z" fill="${INK}"/></svg><h1 style="color:${INK};top:70px;font-size:118px">Thank<br>you.</h1>`],
	d9: ['#C9142F', `<svg class="full" viewBox="0 0 720 900"><path d="M360 700C120 530 110 400 110 350a125 125 0 0 1 250-50 125 125 0 0 1 250 50c0 50-10 180-250 350Z" fill="#fff"/></svg>`],
};
const font = b64(resolve(repo, 'scripts/brand/fonts/Archivo-Variable.ttf'), 'font/ttf');
const browser = await launch(); const page = await browser.newPage({ viewport: { width: 720, height: 900 } });
await page.setContent(`<style>@font-face{font-family:A;src:url(${font});font-weight:100 900;font-stretch:62% 125%}*{margin:0}.p{position:relative;width:720px;height:900px;overflow:hidden}
.p>*{position:absolute}.full{inset:0;width:720px;height:900px;object-fit:cover}img{object-fit:cover}h1{left:64px;color:#fff;font:800 100px/.92 A;letter-spacing:-.045em}p{left:70px;bottom:70px;font:600 38px A;letter-spacing:-.01em}</style>` + Object.entries(POSTS).map(([k, [bg, h]]) => `<div class="p" id="${k}" style="background:${bg}">${h}</div>`).join(''));
await page.evaluate(() => document.fonts.load('800 100px A'));
for (const k of Object.keys(POSTS)) await page.locator(`#${k}`).screenshot({ path: resolve(out, `${k}.jpg`), type: 'jpeg', quality: 94 });
await browser.close();
// small tiles: colour, and dimmed for the feed nobody stops for
const ALL = ['hero45', 'flat45', 'chat45', 'print45', 'talk45', ...Object.keys(POSTS)];
await Promise.all(ALL.flatMap((n) => [
	sharp(resolve(out, `${n}.jpg`)).resize(480, 600).jpeg({ quality: 92 }).toFile(resolve(out, `m_${n}.jpg`)),
	sharp(resolve(out, `${n}.jpg`)).resize(300, 300, { position: { d2: 'bottom', d3: 'bottom', d6: 'bottom', d7: 'bottom', d5: 'top', d8: 'top', hero45: 'top', chat45: 'top', talk45: 'bottom' }[n] ?? 'centre' }).jpeg({ quality: 92 }).toFile(resolve(out, `t_${n}.jpg`)),
	sharp(resolve(out, `${n}.jpg`)).resize(480, 600).modulate({ saturation: .22, brightness: .62 }).tint({ r: 150, g: 160, b: 196 }).jpeg({ quality: 88 }).toFile(resolve(out, `g_${n}.jpg`)),
]));
await Promise.all(['hands', 'laptop', 'face', 'flatbox', 'flatred', 'chatface', 'chatdesk', 'printsq'].map((n) => sharp(resolve(out, `${n}.jpg`)).resize(300, 300).jpeg({ quality: 92 }).toFile(resolve(out, `t_${n}.jpg`))));
console.log('posts and crops written');
