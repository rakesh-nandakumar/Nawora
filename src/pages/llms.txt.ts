import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { SITE } from '../config/site';
import { brand } from '../lib/brand';
import { absolute } from '../lib/urls';
import { CAREERS_PATH, VACANCIES_PATH, openVacancies, vacancyPath } from '../lib/careers';

const sections = [
  { collection: 'pages', title: 'Pages' },
  { collection: 'posts', title: 'Insights' },
  { collection: 'solutions', title: 'Solutions' },
] as const;

export const GET: APIRoute = async () => {
  const lines = [
    `# ${SITE.name}`,
    '',
    `> ${SITE.description}`,
    '',
    `- Website: ${SITE.url}/`,
    `- Slogan: ${SITE.slogan}`,
    `- Location: ${SITE.address.streetAddress}, ${SITE.address.locality} ${SITE.address.postalCode}, ${SITE.address.countryName}`,
    `- Contact: ${SITE.email} · ${SITE.departments.map((d) => `${d.label} ${d.display}`).join(' · ')}`,
    '',
  ];

  for (const section of sections) {
    const entries = (await getCollection(section.collection)).sort((a, b) =>
      a.data.path.localeCompare(b.data.path)
    );
    lines.push(`## ${section.title}`, '');
    for (const entry of entries) {
      const d = entry.data;
      lines.push(`- [${brand(d.title)}](${absolute(d.path)}): ${brand(d.description)}`);
    }
    lines.push('');
  }

  lines.push(
    '## Careers',
    '',
    `- [Careers at ${SITE.name}](${absolute(CAREERS_PATH)}): Why work at ${SITE.name}, the teams, how hiring works and FAQs.`,
    `- [Open vacancies](${absolute(VACANCIES_PATH)}): Every open role, filterable by team.`
  );
  for (const v of await openVacancies()) {
    lines.push(`- [${v.data.title}](${absolute(vacancyPath(v))}): ${v.data.type}, ${v.data.workplace}, ${v.data.location}. ${v.data.summary}`);
  }
  lines.push('');

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
