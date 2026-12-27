// A tiny static server for the film page (ES modules do not load from file://).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
export const repo = resolve(fileURLToPath(import.meta.url), '../../..');
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };
export const serve = () => new Promise((done) => {
	const s = createServer(async (q, r) => { const f = resolve(repo, '.' + decodeURIComponent(q.url.split('?')[0])); try { if (!f.startsWith(repo)) throw 0; const body = await readFile(f); r.writeHead(200, { 'content-type': TYPE[extname(f)] ?? 'application/octet-stream' }).end(body); } catch { r.writeHead(404).end(); } });
	s.listen(0, '127.0.0.1', () => done({ url: `http://127.0.0.1:${s.address().port}/scripts/media-film/film.html`, close: () => s.close() }));
});
export async function open(browser, url) {
	const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
	page.on('pageerror', (e) => { console.error('page error:', e.message); process.exitCode = 1; });
	page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('favicon')) console.error('missing', r.url()); });
	await page.goto(url); await page.waitForFunction('window.ready', null, { timeout: 45000 });
	return page;
}
