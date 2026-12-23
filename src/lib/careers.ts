import { getCollection, type CollectionEntry } from 'astro:content';
import { SITE } from '../config/site';
import { companyForDepartment } from '../config/companies';
import { companyId } from './schema';
import { absolute } from './urls';

export type Vacancy = CollectionEntry<'vacancies'>;

export const CAREERS_PATH = '/careers/';
export const VACANCIES_PATH = '/careers/vacancies/';

/** The company that is hiring for a role. */
export const companyOf = (v: Vacancy) => companyForDepartment(v.data.department);

export const vacancyPath = (v: Vacancy) => `${VACANCIES_PATH}${v.id}/`;

/** WhatsApp line for hiring questions: the site's main WhatsApp number. */
export const CAREERS_WHATSAPP = SITE.phone.whatsapp;

/** Today as YYYY-MM-DD, at build time. */
const today = () => new Date().toISOString().slice(0, 10);

/**
 * Roles that are open and not past their closing date, newest first.
 * The site is static, so a closing date takes effect at the next build.
 */
export async function openVacancies(): Promise<Vacancy[]> {
  const now = today();
  return (await getCollection('vacancies'))
    .filter((v) => v.data.open && (!v.data.closes || v.data.closes >= now))
    .sort((a, b) => b.data.posted.localeCompare(a.data.posted) || a.data.title.localeCompare(b.data.title));
}

/** Departments in a fixed order, keeping only those with open roles. */
export const DEPARTMENTS = [
  'Engineering',
  'Product & design',
  'Implementation & support',
  'Printing & design',
  'Marketing',
  'Sales',
] as const;

export function departmentsOf(list: Vacancy[]): string[] {
  return DEPARTMENTS.filter((d) => list.some((v) => v.data.department === d));
}

export const slugify = (s: string) =>
  s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** '31 January 2027' */
export function longDate(iso?: string): string | undefined {
  if (!iso) return undefined;
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** The application form. With a role, the form opens with that role already chosen. */
export const APPLY_PATH = '/careers/apply/';
export const applyPath = (v?: Vacancy) => (v ? `${APPLY_PATH}?role=${v.id}` : APPLY_PATH);

/**
 * wa.me link for a quick question. Applications themselves go through the form, which
 * ends in WhatsApp too (see src/scripts/apply.ts).
 */
export function askWhatsApp(v?: Vacancy): string {
  const text = v
    ? `Hello ${companyOf(v).name}, I have a question about the ${v.data.title} role (${v.data.ref}).`
    : 'Hello Nawora Group, I have a question about careers at Nawora.';
  return `https://wa.me/${CAREERS_WHATSAPP}?text=${encodeURIComponent(text)}`;
}

const EMPLOYMENT_TYPE: Record<Vacancy['data']['type'], string> = {
  'Full-time': 'FULL_TIME',
  'Part-time': 'PART_TIME',
  Contract: 'CONTRACTOR',
  Internship: 'INTERN',
};

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const list = (items: string[]) => `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`;

/** schema.org JobPosting for Google for Jobs. */
export function jobPostingLd(v: Vacancy) {
  const d = v.data;
  const description = [
    `<p>${esc(d.summary)}</p>`,
    `<h3>What you will do</h3>${list(d.responsibilities)}`,
    `<h3>What we are looking for</h3>${list(d.requirements)}`,
    d.niceToHave.length ? `<h3>Nice to have</h3>${list(d.niceToHave)}` : '',
  ].join('');

  return {
    '@type': 'JobPosting',
    '@id': `${absolute(vacancyPath(v))}#job`,
    title: d.title,
    description,
    identifier: { '@type': 'PropertyValue', name: companyOf(v).name, value: d.ref },
    datePosted: d.posted,
    ...(d.closes ? { validThrough: `${d.closes}T23:59:59+05:30` } : {}),
    employmentType: EMPLOYMENT_TYPE[d.type],
    hiringOrganization: {
      '@type': 'Organization',
      '@id': companyId(companyOf(v).key),
      name: companyOf(v).legalName ?? companyOf(v).name,
      sameAs: `${SITE.url}/`,
      logo: absolute(companyOf(v).logo.schema),
    },
    ...(d.workplace === 'Remote'
      ? {
          jobLocationType: 'TELECOMMUTE',
          applicantLocationRequirements: { '@type': 'Country', name: 'Sri Lanka' },
        }
      : {
          // Google needs a place for on-site and hybrid roles; the country is the part we publish.
          jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', addressCountry: 'LK' } },
        }),
    directApply: false,
    url: absolute(vacancyPath(v)),
  };
}
