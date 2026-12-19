import fs from 'node:fs';
import * as cheerio from 'cheerio';

const file = process.argv[2];
const j = JSON.parse(fs.readFileSync(file, 'utf8'));
const $ = cheerio.load(j.main, null, false);
const out = [];
$('h1,h2,h3,h4,p,li,dt,dd,figcaption,span.nw-eyebrow,span.nw-label,a.nw-link,summary').each((_, el) => {
  const $el = $(el);
  if ($el.find('p,h1,h2,h3,h4,li,details').length) return;
  const t = $el.text().replace(/\s+/g, ' ').trim();
  if (!t) return;
  const cls = (el.attribs?.class || '').split(' ').slice(0, 2).join('.');
  out.push(`${el.tagName}${cls ? '.' + cls : ''}: ${t}`);
});
console.log(out.join('\n'));
