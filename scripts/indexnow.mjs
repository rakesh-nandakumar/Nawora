// Pings IndexNow (Bing, Yandex, Seznam, Naver) with every URL of the built site.
//
//   node scripts/indexnow.mjs
//
// Needs SITE.indexnow.key in src/config/site.ts and a build in dist/client/.
// The key file is served at /<key>.txt by src/pages/[indexnowKey].txt.ts.
import fs from 'node:fs';
import path from 'node:path';
import { SITE } from '../src/config/site.ts';

const key = SITE.indexnow.key;
if (!key) {
  console.error('Set SITE.indexnow.key in src/config/site.ts first.');
  process.exit(1);
}

const host = new URL(SITE.url).hostname;
const sitemap = path.resolve('dist/client/sitemap-0.xml');

let urls;
if (fs.existsSync(sitemap)) {
  urls = [...fs.readFileSync(sitemap, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
} else {
  const content = path.resolve('src/content');
  const walk = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]
    );
  urls = walk(content)
    .filter((f) => f.endsWith('.html'))
    .map((f) => {
      // src/content/pages/about.html is /about/; solutions sit under /solutions/.
      const [kind, ...rest] = path.relative(content, f).replaceAll('\\', '/').replace(/\.html$/, '').split('/');
      const id = rest.join('/');
      return id === 'home' ? '/' : `${kind === 'solutions' ? '/solutions/' : '/'}${id}/`;
    })
    .filter(Boolean)
    .map((p) => new URL(p, SITE.url).href);
}

const payload = {
  host,
  key,
  keyLocation: `${SITE.url}/${key}.txt`,
  urlList: urls,
};

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify(payload),
});

console.log(`IndexNow: ${res.status} ${res.statusText} for ${urls.length} URLs on ${host}`);
if (!res.ok) {
  console.error(await res.text());
  process.exitCode = 1;
}
