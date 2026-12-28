// Photographs the pictures in screens.html for the films.
//   node scripts/deck-film/capture.mjs <output folder> [name name …]
import { chromium } from 'playwright';
import { mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [out, ...only] = process.argv.slice(2);
const FRAMES = 180, SECONDS = 6;
const page0 = pathToFileURL(resolve(import.meta.dirname, 'screens.html')).href;
const browser = await chromium.launch();
const list = await (async () => {
	const p = await browser.newPage();
	await p.goto(page0);
	const l = await p.$$eval('[data-s]', (e) => e.map((s) => ({ name: s.dataset.s, live: 'live' in s.dataset, scale: Number(s.dataset.scale) || 1 })));
	await p.close();
	return l.filter((s) => !only.length || only.includes(s.name));
})();

async function take({ name, live, scale }) {
	const page = await browser.newPage({ viewport: { width: 1700, height: 1800 }, deviceScaleFactor: scale });
	await page.goto(page0);
	const el = page.locator(`[data-s="${name}"]`);
	await el.evaluate((s) => { s.classList.add('on'); return document.fonts.ready; });
	await page.waitForLoadState('networkidle');
	const seek = (t) => page.evaluate((ms) => { for (const a of document.getAnimations()) { a.pause(); a.currentTime = ms; } }, t * 1000);
	if (!live) {
		await seek(4);
		await el.screenshot({ path: join(out, `${name}.png`) });
	} else {
		const dir = join(out, name);
		rmSync(dir, { recursive: true, force: true });
		mkdirSync(dir, { recursive: true });
		for (let f = 0; f < FRAMES; f++) {
			await seek((f / FRAMES) * SECONDS);
			await el.screenshot({ path: join(dir, `${String(f + 1).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 95 });
		}
	}
	await page.close();
	console.log(name);
}
mkdirSync(out, { recursive: true });
const queue = [...list];
await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) await take(queue.shift()); }));
await browser.close();
