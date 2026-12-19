// Theme preview generator: screenshots the real site (astro dev on :4321) with
// each candidate palette applied, without touching any project file.
//
// Every colour literal in the served HTML (which carries the inlined CSS) and in
// /brand/*.svg is classified into a family (brand red, navy ink, warm paper,
// gold) and remapped onto the theme's anchors, keeping each colour's relative
// hue, saturation and lightness. Greens, white, black and greys stay.
//
// Usage: astro dev --background, then node .theme-preview/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import sharp from 'sharp';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(ROOT, 'shots');
const ORIGIN = 'http://localhost:4321';
fs.mkdirSync(OUT, { recursive: true });

const ALL = JSON.parse(fs.readFileSync(path.join(ROOT, 'themes.json'), 'utf8'));
export const THEMES = process.env.ONLY ? ALL.filter((t) => process.env.ONLY.split(",").includes(t.id)) : ALL;

const VIEWS_ALL = [
	{ id: 'home', url: '/', width: 1440, height: 900, scale: 1, outW: 1200 },
	{ id: 'service', url: '/services/web-development/', width: 1440, height: 900, scale: 1, outW: 1200 },
	{ id: 'contact', url: '/contacts/', width: 1440, height: 900, scale: 1, outW: 1200 },
	{ id: 'mobile', url: '/', width: 390, height: 844, scale: 2, outW: 600, ext: 'jpg' },
];
const VIEWS = process.env.VIEWS ? VIEWS_ALL.filter((v) => process.env.VIEWS.split(',').includes(v.id)) : VIEWS_ALL;

// ---------- colour maths ----------
const hex2rgb = (h) => {
	h = h.replace('#', '');
	if (h.length === 3) h = [...h].map((c) => c + c).join('');
	return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
};
const rgb2hex = (r) => '#' + r.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
function rgb2hsl([r, g, b]) {
	r /= 255; g /= 255; b /= 255;
	const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
	if (mx === mn) return [0, 0, l];
	const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
	const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
	return [h * 60, s, l];
}
function hsl2rgb([h, s, l]) {
	h = ((h % 360) + 360) % 360 / 360;
	if (!s) return [l * 255, l * 255, l * 255];
	const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
	const f = (t) => {
		t = (t + 1) % 1;
		return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p;
	};
	return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}
// Piecewise map of v in [0,1] sending a to b while keeping 0 and 1 fixed.
const pw = (v, a, b) => (v <= a ? (a ? (v * b) / a : b) : 1 - ((1 - v) * (1 - b)) / (1 - a || 1));

function family(rgb) {
	const [h, s, l] = rgb2hsl(rgb);
	if (s >= 0.45 && (h <= 28 || h >= 350) && l > 0.25) return 'accent';
	if (s >= 0.5 && h >= 36 && h <= 54) return 'gold';
	if (l < 0.2 && h >= 200 && h <= 240) return 'ink';
	if (s < 0.4 && l > 0.75 && h >= 25 && h <= 50) return 'paper';
	return null;
}
const OLD = { accent: '#E1251B', gold: '#C9A227', ink: '#081120', paper: '#FAF8F5' };
const EXACT = { '#c42116': 'deep', '#ff6a3d': 'glow', '#ff4d36': 'ondark1', '#ff8a5c': 'ondark2', '#f2c9c4': 'tint' };

function mapColor(rgb, t) {
	const fam = family(rgb);
	if (!fam || t.id === 'current') return null;
	const hx = rgb2hex(rgb);
	if (EXACT[hx]) return hex2rgb(t[EXACT[hx]]);
	const [h, s, l] = rgb2hsl(rgb);
	const [h0, s0, l0] = rgb2hsl(hex2rgb(OLD[fam]));
	const [h1, s1, l1] = rgb2hsl(hex2rgb(t[fam]));
	return hsl2rgb([h1 + (h - h0), pw(s, s0, s1), pw(l, l0, l1)]);
}

function recolor(text, t) {
	if (t.id === 'current') return text;
	text = text.replace(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g, (m) => {
		const out = mapColor(hex2rgb(m), t);
		return out ? rgb2hex(out) : m;
	});
	return text.replace(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(,\s*[\d.]+\s*)?\)/g, (m, r, g, b, a) => {
		const out = mapColor([+r, +g, +b], t);
		if (!out) return m;
		const [R, G, B] = out.map(Math.round);
		return a ? `rgba(${R}, ${G}, ${B}${a.replace(/\s+/g, ' ')})` : `rgb(${R}, ${G}, ${B})`;
	});
}

// ---------- capture ----------
const browser = await chromium.launch();
for (const t of THEMES) {
	for (const v of VIEWS) {
		const ctx = await browser.newContext({ viewport: { width: v.width, height: v.height }, deviceScaleFactor: v.scale });
		await ctx.addCookies([{ name: 'nw_consent', value: 'denied', url: ORIGIN }]);
		const page = await ctx.newPage();
		await page.route('**/*', async (route) => {
			const req = route.request();
			const url = new URL(req.url());
			const isDoc = req.resourceType() === 'document';
			const isBrandSvg = url.pathname.startsWith('/brand/') && url.pathname.endsWith('.svg');
			const isCss = url.pathname.endsWith('.css');
			if (url.origin !== ORIGIN || !(isDoc || isBrandSvg || isCss)) return route.continue();
			const res = await route.fetch();
			const body = recolor(await res.text(), t);
			return route.fulfill({ response: res, body });
		});
		await page.goto(ORIGIN + v.url, { waitUntil: 'networkidle' });
		await page.addStyleTag({ content: 'astro-dev-toolbar{display:none!important} .nw-consent{display:none!important} *{transition:none!important}' });
		await page.evaluate(async () => {
			document.documentElement.style.scrollBehavior = 'auto';
			for (let y = 0; y < document.body.scrollHeight; y += 400) {
				window.scrollTo(0, y);
				await new Promise((r) => setTimeout(r, 60));
			}
			window.scrollTo(0, 0);
		});
		await page.waitForTimeout(700);
		await page.evaluate(() => document.querySelector('.nw-header')?.classList.remove('is-hidden'));
		const png = await page.screenshot({ fullPage: true });
		const file = path.join(OUT, `${t.id}-${v.id}.${v.ext || 'webp'}`);
		const img = sharp(png, { limitInputPixels: false }).resize({ width: v.outW });
		await (v.ext === 'jpg' ? img.jpeg({ quality: 72, mozjpeg: true }) : img.webp({ quality: 72 })).toFile(file);
		console.log(file, Math.round(fs.statSync(file).size / 1024) + 'KB');
		await ctx.close();
	}
}
await browser.close();
