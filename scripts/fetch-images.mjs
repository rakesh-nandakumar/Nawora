// Finds asset paths referenced by the migrated content that are not in public/,
// and downloads them from the live ants.lk site.
import fs from 'node:fs';
import path from 'node:path';

const PUBLIC = path.resolve('public');
const CONTENT = path.resolve('src/content');
const ORIGIN = 'https://ants.lk';

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]
  );
}

const refs = new Set();
for (const file of walk(CONTENT).filter((f) => f.endsWith('.json'))) {
  const text = fs.readFileSync(file, 'utf8');
  for (const m of text.matchAll(/\/images\/([^"'\s\\?#]+)/g)) refs.add(m[1]);
}

const missing = [...refs].filter((rel) => !fs.existsSync(path.join(PUBLIC, 'images', rel)));
console.log(`${refs.size} image references, ${missing.length} missing`);

let failed = 0;
for (const rel of missing) {
  const isUpload = rel.startsWith('uploads/');
  const url = isUpload
    ? `${ORIGIN}/wp-content/uploads/${rel.slice('uploads/'.length)}`
    : `${ORIGIN}/wp-content/themes/ants-theme/assets/img/${rel}`;
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) {
    console.error(`FAIL ${res.status} ${url}`);
    failed++;
    continue;
  }
  const body = Buffer.from(await res.arrayBuffer());
  const dest = path.join(PUBLIC, 'images', rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, body);
  console.log(`ok ${rel} (${body.length} bytes)`);
}

if (failed) process.exitCode = 1;
