// Draws chosen moments, to look at while working:   node stills.mjs out/folder 0.5 3.2 12 ...
import { mkdirSync } from 'node:fs';
import { launch } from './browser.mjs';
import { serve, open } from './serve.mjs';
const [dir, ...ts] = process.argv.slice(2); mkdirSync(dir, { recursive: true });
const s = await serve(), b = await launch(), N = Math.min(3, ts.length);
await Promise.all(Array.from({ length: N }, async (_, k) => { const page = await open(b, s.url); for (let i = k; i < ts.length; i += N) { const t0 = Date.now(); await page.evaluate((t) => window.render(t), Number(ts[i])); await page.screenshot({ path: `${dir}/${String(i).padStart(3, '0')}.jpg`, type: 'jpeg', quality: 90 }); if (process.env.TIME) console.log(ts[i], Date.now() - t0, 'ms'); } }));
await b.close(); s.close();
