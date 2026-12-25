import * as cheerio from 'cheerio';
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { imageVersion } from '../lib/images';
import { absolute, isDuplicate } from '../lib/urls';

/** Image sitemap: every content page with the images it shows. */
export const GET: APIRoute = async () => {
  const [pages, posts, solutions] = await Promise.all([
    getCollection('pages'),
    getCollection('posts'),
    getCollection('solutions'),
  ]);

  const urls: string[] = [];
  for (const entry of [...pages, ...posts, ...solutions]) {
    if (isDuplicate(entry.data.path)) continue;
    const $ = cheerio.load(entry.data.main);
    const images = new Set<string>();
    $('img[src]').each((_, img) => {
      const src = $(img).attr('src') ?? '';
      if (src && !src.startsWith('data:')) images.add(absolute(imageVersion(src)));
    });
    if (!images.size) continue;
    urls.push(
      [
        '<url>',
        `<loc>${absolute(entry.data.path)}</loc>`,
        ...[...images].map(
          (image) => `<image:image><image:loc>${image}</image:loc></image:image>`
        ),
        '</url>',
      ].join('')
    );
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.join('\n')}
</urlset>
`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};

export const prerender = true;
