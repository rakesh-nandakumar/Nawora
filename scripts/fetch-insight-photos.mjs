#!/usr/bin/env node
/**
 * Insight thumbnails: real photos.
 *
 * Reads scripts/insight-photos.json (post slug -> Pexels photo id), downloads each
 * photo from the Pexels CDN, crops it to 16:9 (the card ratio; the single-post header
 * crops that to 2:1 with CSS) and writes public/images/insights/<slug>.webp (1200 wide)
 * plus -768 and -400 variants for srcset.
 *
 * Run:  node scripts/fetch-insight-photos.mjs                       (all)
 *       node scripts/fetch-insight-photos.mjs what-is-an-erp-system (one or more slugs)
 *       node scripts/fetch-insight-photos.mjs --sheet=<file.png>    (also write a contact sheet to review them)
 *
 * To add an Insight: find a free photo on pexels.com, add a row to scripts/insight-photos.json
 * (key = the post's file name without .html), run `npm run thumbs:insights`, then add the card
 * to the blog list pages (see "Add a blog post" in src/content/README.md).
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const OUT = 'public/images/insights';
const W = 1200;
const H = 675;
const SIZES = [
  ['', 1200],
  ['-768', 768],
  ['-400', 400],
];

const args = process.argv.slice(2);
const sheetArg = args.find((a) => a.startsWith('--sheet='));
const only = args.filter((a) => !a.startsWith('--'));

const { photos } = JSON.parse(fs.readFileSync('scripts/insight-photos.json', 'utf8'));
const slugs = only.length ? only : Object.keys(photos);

/** Newer Pexels ids use pexels-photo-<id>.jpeg; some older uploads only answer to pexels-photo.jpg. */
async function download(id) {
  const names = [`pexels-photo-${id}.jpeg`, 'pexels-photo.jpg'];
  let status = 0;
  for (const name of names) {
    const url = `https://images.pexels.com/photos/${id}/${name}?auto=compress&cs=tinysrgb&w=1600`;
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (res.ok) return Buffer.from(await res.arrayBuffer());
    status = res.status;
  }
  throw new Error(`Pexels ${id}: HTTP ${status}`);
}

fs.mkdirSync(OUT, { recursive: true });
const done = [];
for (const slug of slugs) {
  const row = photos[slug];
  if (!row) throw new Error(`No photo listed for "${slug}" in scripts/insight-photos.json`);
  const src = await download(row.id);
  const base = await sharp(src)
    .rotate()
    .resize(W, H, { fit: 'cover', position: row.position || sharp.strategy.attention })
    .toBuffer();
  for (const [suffix, width] of SIZES) {
    const file = path.join(OUT, `${slug}${suffix}.webp`);
    const buf = await sharp(base).resize(width, Math.round((width * H) / W)).webp({ quality: 78, effort: 5 }).toBuffer();
    fs.writeFileSync(file, buf);
  }
  done.push(slug);
  console.log(`✓ ${slug}  (pexels ${row.id})`);
}

if (sheetArg) {
  const cols = 3;
  const tw = 400;
  const th = 225;
  const comps = await Promise.all(
    done.map(async (slug, i) => ({
      input: await sharp(path.join(OUT, `${slug}-400.webp`)).resize(tw, th).toBuffer(),
      left: (i % cols) * (tw + 6),
      top: Math.floor(i / cols) * (th + 6),
    })),
  );
  await sharp({
    create: { width: cols * (tw + 6), height: Math.ceil(done.length / cols) * (th + 6), channels: 3, background: '#222' },
  })
    .composite(comps)
    .png()
    .toFile(sheetArg.slice('--sheet='.length));
}
console.log(`${done.length} thumbnail set(s) written to ${OUT}/`);
