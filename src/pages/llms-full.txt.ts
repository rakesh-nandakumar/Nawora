import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { SITE } from '../config/site';
import { brand } from '../lib/brand';
import { htmlToText } from '../lib/text';
import { absolute } from '../lib/urls';

const sections = [
  { collection: 'pages', title: 'Pages' },
  { collection: 'posts', title: 'Insights' },
  { collection: 'solutions', title: 'Solutions' },
] as const;

export const GET: APIRoute = async () => {
  const lines = [`# ${SITE.fullName}`, '', `> ${SITE.description}`, `- Website: ${SITE.url}/`, ''];

  for (const section of sections) {
    const entries = (await getCollection(section.collection)).sort((a, b) =>
      a.data.path.localeCompare(b.data.path)
    );
    lines.push(`# ${section.title}`, '');
    for (const entry of entries) {
      const d = entry.data;
      lines.push(`## ${brand(d.title, d.path)}`, '', `${absolute(d.path)}`, '');
      if (d.description) lines.push(brand(d.description, d.path), '');
      lines.push(htmlToText(brand(d.main, d.path)), '');
    }
  }

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
