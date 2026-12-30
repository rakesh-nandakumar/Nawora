import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { SITE } from '../config/site';
import { COMPANY_LIST, NETWORK_NAMES, type Network } from '../config/companies';
import { brand } from '../lib/brand';
import { absolute, isDuplicate } from '../lib/urls';
import { TOOLS, toolPath } from '../lib/tools';
import { CAREERS_PATH, VACANCIES_PATH, openVacancies, vacancyPath } from '../lib/careers';

const sections = [
  { collection: 'pages', title: 'Pages' },
  { collection: 'posts', title: 'Insights' },
  { collection: 'solutions', title: 'Solutions' },
] as const;

export const GET: APIRoute = async () => {
  const lines = [
    `# ${SITE.fullName}`,
    '',
    `> ${SITE.description}`,
    '',
    `- Website: ${SITE.url}/`,
    `- Slogan: ${SITE.slogan}`,
    '- Service area: Sri Lanka and international markets',
    `- Contact: ${SITE.email} · ${SITE.phone.display}`,
    '',
    '## The companies',
    '',
    ...COMPANY_LIST.map((c) => {
      const social = Object.entries(c.socials).filter(([, href]) => href).map(([n, href]) => `${NETWORK_NAMES[n as Network]} ${href}`);
      return `- [${c.name}](${absolute(c.href)}): ${c.role}. ${c.summary}${c.email ? ` Email: ${c.email}.` : ''}${social.length ? ` ${social.join(' · ')}` : ''}`;
    }),
    '',
  ];

  for (const section of sections) {
    const entries = (await getCollection(section.collection)).filter((e) => !isDuplicate(e.data.path)).sort((a, b) =>
      a.data.path.localeCompare(b.data.path)
    );
    lines.push(`## ${section.title}`, '');
    for (const entry of entries) {
      const d = entry.data;
      lines.push(`- [${brand(d.title, d.path)}](${absolute(d.path)}): ${brand(d.description, d.path)}`);
    }
    lines.push('');
  }

  lines.push(
    '## Free tools',
    '',
    ...TOOLS.map((t) => `- [${t.name}](${absolute(toolPath(t))}): ${t.description}`),
    '',
    '## Press',
    '',
    `- [Press and brand assets](${absolute('/press/')}): Facts, descriptions and logo files.`,
    ''
  );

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
