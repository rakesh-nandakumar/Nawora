import fs from 'node:fs';
import path from 'node:path';

function walk(d) {
  return fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]
  );
}
const files = walk('dist').filter((f) => f.endsWith('.html'));
const terms = ['@nawora.example', '2023', 'Printing &amp; Gifts', 'Printing & Gifts', 'award', 'seven markets', 'seven countries', 'Clients in seven', 'print-gifts-awards', 'customised-gift', 'Shopify'];
const counts = {};
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8');
  for (const t of terms) {
    let i = 0;
    while ((i = s.indexOf(t, i)) >= 0) {
      counts[t] ??= [];
      counts[t].push(f.replace(/\\/g, '/').replace('dist/', '') + ' :: …' + s.slice(Math.max(0, i - 80), i + 110).replace(/\s+/g, ' ') + '…');
      i += t.length;
    }
  }
}
for (const t of terms) {
  const hits = counts[t] ?? [];
  console.log(`\n### ${t}: ${hits.length}`);
  for (const h of hits.slice(0, 10)) console.log('  ' + h);
}
