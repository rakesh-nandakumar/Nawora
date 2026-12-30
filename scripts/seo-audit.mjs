// Post-build SEO audit of the static output.
// Checks titles, descriptions, canonicals, Open Graph, JSON-LD, headings, alt text,
// internal links and images (including srcset and empty files), leftover "ants" branding,
// orphan pages, FAQ data against the visible FAQ, target keywords and sitemap coverage.
// Keywords: scripts/seo-keywords.json, one main keyword per page with its average monthly
// Google searches in Sri Lanka (Google Ads data, December 2026).
import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import { SITE } from '../src/config/site.ts';

const DIST = path.resolve('dist/client');
const errors = [];
const warnings = [];

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]
  );
}

const files = walk(DIST);
const htmlFiles = files.filter((f) => f.endsWith('.html'));
const fileSet = new Set(files.map((f) => '/' + path.relative(DIST, f).split(path.sep).join('/')));

const routeOf = (file) => {
  const rel = path.relative(DIST, file).split(path.sep).join('/');
  if (rel === 'index.html') return '/';
  if (rel.endsWith('/index.html')) return '/' + rel.slice(0, -'index.html'.length);
  return '/' + rel;
};

const routes = new Set(htmlFiles.map(routeOf));
const titles = new Map();
const descriptions = new Map();
const indexable = [];
const linkedFrom = new Map(); // page -> number of other pages that link to it
const keywords = new Map(
  JSON.parse(fs.readFileSync(new URL('./seo-keywords.json', import.meta.url), 'utf8')).map((k) => [k.path, k.keyword])
);

/** Words that carry the meaning, in one spelling: "E-commerce Developers" -> ecommerc, developer. */
const words = (text) =>
  new Set(
    (text.toLowerCase().replace(/e-commerce/g, 'ecommerce').replace(/cybersecurity/g, 'cyber security').replace(/lankan/g, 'lanka').match(/[a-z0-9]+/g) ?? [])
      .map((w) => (w.length > 3 ? w.replace(/s$/, '') : w))
  );
const missingWords = (keyword, text) => {
  const have = words(text);
  return [...words(keyword)].filter((w) => !['in', 'a', 'an', 'is', 'the'].includes(w) && !have.has(w));
};
/** Checks that a file of the site exists and is not empty. */
const checkImage = (label, src) => {
  if (!src.startsWith('/') || src.startsWith('//')) return;
  const p = decodeURI(src.split(/[?#]/)[0]);
  if (!fileSet.has(p)) errors.push(`${label}: missing image ${p}`);
  else if (!fs.statSync(path.join(DIST, p)).size) errors.push(`${label}: empty image file ${p}`);
};

const leftover = /\bAnts\b|\bANTS\b|\bVero\b|ants\.lk|ants-|ants_|Ants Creation|ISO 9001|RoyalCert/;

for (const file of htmlFiles) {
  const rel = routeOf(file);
  // The presentations are unlisted and noindex on purpose; /embed/ holds the tools for other websites.
  if (rel.startsWith('/slide/') || rel.startsWith('/embed/')) continue;
  const html = fs.readFileSync(file, 'utf8');
  // The RSS feed is served as /feed/index.html; it is XML, not a page.
  if (!/<html[\s>]/i.test(html.slice(0, 1000))) continue;
  const $ = cheerio.load(html);
  const label = rel;
  const robots = $('meta[name="robots"]').attr('content') ?? '';
  const noindex = /noindex/.test(robots);
  if (!noindex) indexable.push(rel);

  const title = $('title').first().text().trim();
  if (!title) errors.push(`${label}: missing title`);
  else {
    if (title.length > 65) warnings.push(`${label}: title ${title.length} chars: ${title}`);
    if (title.length < 15) warnings.push(`${label}: short title: ${title}`);
    if (titles.has(title)) errors.push(`${label}: duplicate title with ${titles.get(title)}`);
    titles.set(title, label);
  }

  const desc = $('meta[name="description"]').attr('content')?.trim() ?? '';
  if (!desc) errors.push(`${label}: missing description`);
  else {
    if (desc.length > 175) warnings.push(`${label}: description ${desc.length} chars`);
    if (desc.length < 50) warnings.push(`${label}: short description (${desc.length})`);
    if (descriptions.has(desc)) errors.push(`${label}: duplicate description with ${descriptions.get(desc)}`);
    descriptions.set(desc, label);
  }

  const canonicals = $('link[rel="canonical"]');
  if (canonicals.length !== 1) errors.push(`${label}: ${canonicals.length} canonical tags`);
  else if (!noindex) {
    const href = canonicals.attr('href') ?? '';
    const expected = SITE.url + rel;
    if (href !== expected) errors.push(`${label}: canonical ${href} != ${expected}`);
  }

  const h1 = $('h1');
  if (h1.length !== 1) errors.push(`${label}: ${h1.length} h1 elements`);
  else if (!h1.text().trim()) errors.push(`${label}: empty h1`);

  const ogImage = $('meta[property="og:image"]').attr('content');
  if (!ogImage) errors.push(`${label}: missing og:image`);
  else if (!/^https:\/\//.test(ogImage)) errors.push(`${label}: og:image is not absolute: ${ogImage}`);

  const ogUrl = $('meta[property="og:url"]').attr('content');
  if (ogUrl && canonicals.length === 1 && ogUrl !== canonicals.attr('href')) {
    errors.push(`${label}: og:url != canonical`);
  }
  if (!$('meta[name="twitter:card"]').attr('content')) errors.push(`${label}: missing twitter:card`);

  if ($('html').attr('lang') !== 'en') warnings.push(`${label}: html lang is ${$('html').attr('lang')}`);

  // JSON-LD
  let graphs = 0;
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const data = JSON.parse($(el).text());
      graphs++;
      if (!data['@context']) errors.push(`${label}: JSON-LD without @context`);
      const nodes = data['@graph'] ?? [data];
      if (!nodes.some((n) => [n['@type'] ?? []].flat().includes('Organization'))) {
        warnings.push(`${label}: JSON-LD has no Organization node`);
      }
    } catch (e) {
      errors.push(`${label}: JSON-LD does not parse (${e.message})`);
    }
  });
  if (!graphs) errors.push(`${label}: no JSON-LD`);

  // Images: alt attribute and resolvable local src
  $('img').each((_, el) => {
    const $img = $(el);
    if ($img.attr('alt') == null) errors.push(`${label}: img without alt: ${$img.attr('src')}`);
    checkImage(label, $img.attr('src') ?? '');
    for (const part of ($img.attr('srcset') ?? '').split(',')) checkImage(label, part.trim().split(/\s+/)[0] ?? '');
    if (!$img.attr('width') || !$img.attr('height')) warnings.push(`${label}: img without width and height: ${$img.attr('src')}`);
  });

  // Links
  $('a[href]').each((_, el) => {
    let href = $(el).attr('href') ?? '';
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) return;
    if (/^(https?:)?\/\//.test(href) || href.startsWith('data:')) return;
    const url = new URL(href, SITE.url + rel);
    const p = decodeURIComponent(url.pathname);
    if (!fileSet.has(p) && !routes.has(p)) errors.push(`${label}: broken link ${href}`);
    else if (p !== rel) linkedFrom.set(p, (linkedFrom.get(p) ?? new Set()).add(rel));
  });

  // Target keyword: its words belong in the title, the description, the H1 and the opening text
  const keyword = keywords.get(rel);
  if (keyword) {
    const main = $('main').clone();
    main.find('script,style,svg').remove();
    const h1Text = h1.text();
    const opening = main.text().replace(/\s+/g, ' ').slice(0, rel === '/' ? undefined : 2500); // the home page opens with its film
    for (const [where, text, list] of [['title', title, errors], ['description', desc, errors], ['opening text', opening, errors], ['H1', h1Text, warnings]]) {
      const gone = missingWords(keyword, text);
      if (gone.length) list.push(`${label}: "${keyword}" is missing "${gone.join(' ')}" in the ${where}`);
    }
  }

  // FAQ data must repeat the visible questions and answers
  const visible = $('main').text().replace(/\s+/g, '');
  for (const script of $('script[type="application/ld+json"]').toArray()) {
    for (const node of JSON.parse($(script).text())['@graph'] ?? []) {
      if (node['@type'] !== 'FAQPage') continue;
      for (const q of node.mainEntity) {
        if (!visible.includes(q.name.replace(/\s+/g, '')) || !visible.includes(q.acceptedAnswer.text.replace(/\s+/g, ''))) {
          errors.push(`${label}: FAQ data differs from the page: ${q.name}`);
        }
      }
    }
  }

  // Leftover branding (image filenames are allowed to keep their old names)
  const m = html.replace(/\/images\/[^"'\s\\]+/g, '').match(leftover);
  if (m) errors.push(`${label}: leftover branding "${m[0]}"`);
}

for (const rel of indexable) if (rel !== '/' && !linkedFrom.has(rel)) errors.push(`${rel}: orphan page, nothing links to it`);
for (const rel of keywords.keys()) if (!routes.has(rel)) errors.push(`seo-keywords.json: no page ${rel}`);

// Sitemap coverage
const sitemapFile = path.join(DIST, 'sitemap-0.xml');
if (fs.existsSync(sitemapFile)) {
  const xml = fs.readFileSync(sitemapFile, 'utf8');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  const inSitemap = new Set(locs);
  for (const rel of indexable) if (!inSitemap.has(rel)) errors.push(`sitemap: missing ${rel}`);
  if (inSitemap.size !== locs.length) errors.push('sitemap: duplicate URLs');
  for (const loc of locs) if (!indexable.includes(loc)) errors.push(`sitemap: ${loc} is not indexable`);
  for (const loc of locs) if (!routes.has(loc)) errors.push(`sitemap: ${loc} has no page`);
  console.log(`sitemap: ${locs.length} URLs, ${indexable.length} indexable pages`);
} else {
  errors.push('sitemap-0.xml not found');
}
for (const m of fs.readFileSync(path.join(DIST, 'sitemap-images.xml'), 'utf8').matchAll(/<image:loc>([^<]+)</g)) {
  checkImage('sitemap-images', m[1].replace(SITE.url, ''));
}

console.log(`\n${htmlFiles.length} HTML pages checked`);
console.log(`errors: ${errors.length}, warnings: ${warnings.length}`);
for (const e of errors) console.log('ERROR', e);
for (const w of warnings.slice(0, 30)) console.log('WARN ', w);
if (warnings.length > 30) console.log(`… and ${warnings.length - 30} more warnings`);
if (errors.length) process.exitCode = 1;
