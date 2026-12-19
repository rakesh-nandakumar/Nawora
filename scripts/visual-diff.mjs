// Visual regression: the HTTrack mirror (design/) against the Astro site.
//
// Serves design/ on :4322 with the same directory-index semantics as the real
// site, screenshots both versions with Playwright at desktop and mobile widths,
// compares the pixels, and compares the vertical layout of the main landmarks.
//
// Usage: start the Astro dev server first (astro dev --background), then
//   node scripts/visual-diff.mjs
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';
import sharp from 'sharp';

const DESIGN = path.resolve('design');
const OUT = path.resolve('.visual');
const ORIGIN = 'http://localhost:4322';
const TARGET = 'http://localhost:4321';

const SAMPLES = [
  '/',
  '/about/',
  '/services/web-development/',
  '/how-long-does-it-take-to-build-a-website-in-sri-lanka/',
  '/contacts/',
  '/portfolio/colombo-international-book-fair-ticketing-system/',
  '/solutions/vero-erp/',
  '/blog/',
  '/case-studies/',
  '/terms/',
];
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.xml': 'application/xml',
  '.txt': 'text/plain',
};

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, ORIGIN).pathname);
  let file = path.join(DESIGN, url);
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file) && fs.existsSync(file + '.html')) file += '.html';
  if (!fs.existsSync(file)) {
    res.writeHead(404).end('not found');
    return;
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

await new Promise((resolve) => server.listen(4322, resolve));
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();

async function capture(url, viewport) {
  const page = await browser.newPage({ viewport });
  await page.goto(url, { waitUntil: 'networkidle' });
  // Settle reveal animations: scroll through the page once, then back to the top.
  await page.evaluate(async () => {
    document.documentElement.style.scrollBehavior = 'auto';
    for (let y = 0; y < document.body.scrollHeight; y += 500) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 60));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(500);
  const metrics = await page.evaluate(() => {
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top + scrollY), height: Math.round(r.height) };
    };
    return {
      height: document.body.scrollHeight,
      sectionCount: document.querySelectorAll('main > * > *').length,
      header: box('header'),
      main: box('main'),
      footer: box('footer'),
      h1: box('h1'),
      sections: [...document.querySelectorAll('main > * > *')].slice(0, 200).map((el) => {
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top + scrollY), height: Math.round(r.height) };
      }),
    };
  });
  const shot = await page.screenshot({ fullPage: true });
  await page.close();
  return { metrics, shot };
}

async function pixelDiff(a, b) {
  const ia = sharp(a).removeAlpha().raw();
  const ib = sharp(b).removeAlpha().raw();
  const [da, db] = await Promise.all([ia.toBuffer({ resolveWithObject: true }), ib.toBuffer({ resolveWithObject: true })]);
  const width = Math.min(da.info.width, db.info.width);
  const height = Math.min(da.info.height, db.info.height);
  let different = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * da.info.width + x) * 3;
      const j = (y * db.info.width + x) * 3;
      if (
        Math.abs(da.data[i] - db.data[j]) > 24 ||
        Math.abs(da.data[i + 1] - db.data[j + 1]) > 24 ||
        Math.abs(da.data[i + 2] - db.data[j + 2]) > 24
      ) {
        different++;
      }
    }
  }
  return (different / (width * height)) * 100;
}

let failures = 0;
const filter = process.argv[2] ? new RegExp(process.argv[2]) : null;
for (const sample of SAMPLES) {
  for (const viewport of VIEWPORTS) {
    const slug = sample === '/' ? 'home' : sample.replace(/^\/|\/$/g, '').replaceAll('/', '-');
    const name = `${slug}-${viewport.width}`;
    if (filter && !filter.test(name)) continue;
    const orig = await capture(ORIGIN + sample, viewport);
    const next = await capture(TARGET + sample, viewport);
    fs.writeFileSync(path.join(OUT, `${name}-original.png`), orig.shot);
    fs.writeFileSync(path.join(OUT, `${name}-astro.png`), next.shot);
    const diff = await pixelDiff(orig.shot, next.shot);

    const dh = next.metrics.height - orig.metrics.height;
    const shifted = [];
    for (const key of ['header', 'main', 'footer', 'h1']) {
      const a = orig.metrics[key];
      const b = next.metrics[key];
      if (!a || !b) {
        shifted.push(`${key}: missing (${!!a}/${!!b})`);
        continue;
      }
      if (Math.abs(a.top - b.top) > 2 || Math.abs(a.height - b.height) > 4) {
        shifted.push(`${key}: ${a.top}/${a.height} -> ${b.top}/${b.height}`);
      }
    }
    if (Math.abs(dh) > 8) shifted.push(`page height ${orig.metrics.height} -> ${next.metrics.height}`);

    const sectionDiffs = [];
    const count = Math.min(orig.metrics.sections.length, next.metrics.sections.length);
    for (let i = 0; i < count; i++) {
      const a = orig.metrics.sections[i];
      const b = next.metrics.sections[i];
      if (Math.abs(a.top - b.top) > 2 || Math.abs(a.height - b.height) > 4) {
        sectionDiffs.push(`#${i} ${a.top}/${a.height} -> ${b.top}/${b.height}`);
      }
    }
    if (sectionDiffs.length) shifted.push(`sections: ${sectionDiffs.slice(0, 10).join(', ')}`);
    if (orig.metrics.sectionCount !== next.metrics.sectionCount) {
      shifted.push(`section count ${orig.metrics.sectionCount} -> ${next.metrics.sectionCount}`);
    }

    const flag = shifted.length ? 'CHECK' : 'ok   ';
    if (shifted.length) failures++;
    console.log(
      `${flag} ${name.padEnd(48)} pixels ${diff.toFixed(2).padStart(6)}%  ${shifted.slice(0, 6).join(' | ')}`
    );
  }
}

await browser.close();
server.close();
console.log(`\nscreenshots in ${path.relative(process.cwd(), OUT)}`);
if (failures) process.exitCode = 1;
