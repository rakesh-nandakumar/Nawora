import fs from 'node:fs';
import path from 'node:path';

function walk(d) {
  return fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]
  );
}
const files = ['src/content/pages', 'src/content/solutions'].flatMap(walk).filter((f) => f.endsWith('.json'));
const terms = ['award', 'Shopify', 'print shop', 'gift', 'walk', 'copies', 'laminat', 'binding', 'photo print', 'one-day'];
for (const f of files) {
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  const strings = [];
  (function rec(v) {
    if (typeof v === 'string') strings.push(v);
    else if (Array.isArray(v)) v.forEach(rec);
    else if (v && typeof v === 'object') Object.values(v).forEach(rec);
  })(j);
  const s = strings.join('\n');
  const found = terms.filter((t) => s.toLowerCase().includes(t.toLowerCase()));
  if (!found.length) continue;
  console.log('\n######## ' + f.replace(/\\/g, '/').replace('src/content/', '') + ' :: ' + found.join(', '));
  for (const t of found) {
    let i = 0;
    let n = 0;
    while ((i = s.toLowerCase().indexOf(t.toLowerCase(), i)) >= 0 && n < 3) {
      console.log('  [' + t + '] …' + s.slice(Math.max(0, i - 110), i + 160).replace(/\s+/g, ' ') + '…');
      i += t.length;
      n++;
    }
  }
}
