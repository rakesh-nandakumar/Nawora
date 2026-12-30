// @ts-check
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';
import { parse } from 'yaml';
import { pathOf } from './src/content-kit/loader.ts';
import { SITE } from './src/config/site.ts';

/** path -> lastmod, read straight from the settings at the top of each content file. */
function lastmods() {
  const map = new Map();
  const root = 'src/content';
  for (const [collection, prefix] of [['pages', '/'], ['posts', '/'], ['solutions', '/solutions/']]) {
    const dir = path.join(root, collection);
    if (!fs.existsSync(dir)) continue;
    /** @param {string} dir @returns {string[]} */
    const walk = (dir) =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]
      );
    for (const file of walk(dir).filter((f) => f.endsWith('.html'))) {
      const settings = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/.exec(fs.readFileSync(file, 'utf8'))?.[1];
      const data = settings ? parse(settings) : {};
      const date = data.modified ?? data.published;
      if (date) map.set(data.path ?? pathOf(path.relative(dir, file), prefix), date);
    }
  }
  // Vacancies: the file name is the slug; the newest posting dates the lists.
  const jobs = 'src/content/vacancies';
  if (fs.existsSync(jobs)) {
    let newest = '';
    for (const file of fs.readdirSync(jobs).filter((f) => f.endsWith('.json'))) {
      const data = JSON.parse(fs.readFileSync(path.join(jobs, file), 'utf8').replace(/^\uFEFF/, ''));
      if (!data.posted) continue;
      map.set(`/careers/vacancies/${file.replace(/\.json$/, '')}/`, data.posted);
      if (data.posted > newest) newest = data.posted;
    }
    if (newest) {
      map.set('/careers/', newest);
      map.set('/careers/vacancies/', newest);
    }
  }
  return map;
}

const dates = lastmods();

// https://astro.build/config
export default defineConfig({
  site: SITE.url,
  trailingSlash: 'always',
  redirects: {
    '/solutions/travel-crm/': '/solutions/',
  },
  compressHTML: true,
  build: {
    format: 'directory',
    inlineStylesheets: 'auto',
  },
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'viewport',
  },
  adapter: vercel(),
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/404') && !page.endsWith('/feed/') && !page.endsWith('/careers/apply/') && !page.includes('/category/') && !page.includes('/slide/') && !page.includes('/embed/'),
      serialize(item) {
        const pathname = new URL(item.url).pathname;
        const lastmod = dates.get(pathname);
        return lastmod ? { ...item, lastmod: new Date(lastmod).toISOString() } : item;
      },
    }),
  ],
});
