import { SITE } from '../config/site';
import { COMPANIES, COMPANY_LIST, companyForPath, type Company, type CompanyKey } from '../config/companies';
import { absolute, ogImage, pageId } from './urls';

export type PageSchemaInput = {
  path: string;
  title: string;
  description: string;
  published?: string;
  modified?: string;
  breadcrumbs?: Array<{ name: string; path: string }>;
  /** Page-specific nodes kept from the original JSON-LD. */
  extra?: unknown[];
};

const ORG = `${SITE.url}/#organization`;
const WEBSITE = `${SITE.url}/#website`;
const LOGO = `${SITE.url}/#logo`;
export const FOUNDER = `${SITE.url}/#founder`;
/** @id of a company's node; the group keeps /#organization. */
export const companyId = (key: CompanyKey) => `${SITE.url}/#${key}`;

function organization() {
  return {
    '@type': 'Organization',
    '@id': ORG,
    name: SITE.fullName,
    alternateName: [SITE.name, SITE.shortName],
    url: `${SITE.url}/`,
    slogan: SITE.slogan,
    description: `${SITE.fullName} is a Sri Lankan group delivering technology through ${COMPANIES.innovations.name}, marketing and communications through ${COMPANIES.media.name}, and commercial print through ${COMPANIES.printing.name}.`,
    subOrganization: COMPANY_LIST.map((c) => ({ '@id': companyId(c.key) })),
    logo: {
      '@type': 'ImageObject',
      '@id': LOGO,
      url: absolute(SITE.brand.logoSchema),
      contentUrl: absolute(SITE.brand.logoSchema),
      width: 1200,
      height: 222,
    },
    image: { '@id': LOGO },
    telephone: SITE.telephone,
    email: SITE.email,
    contactPoint: [
      {
        '@type': 'ContactPoint',
        contactType: 'customer service',
        telephone: SITE.phone.tel,
        email: SITE.email,
        areaServed: SITE.region,
        availableLanguage: ['English', 'Sinhala'],
      },
    ],
    ...(SITE.certifications.length
      ? {
          hasCredential: SITE.certifications.map((c) => ({
            '@type': 'EducationalOccupationalCredential',
            credentialCategory: 'certification',
            name: c.name,
            recognizedBy: { '@type': 'Organization', name: c.issuer },
          })),
        }
      : {}),
    areaServed: SITE.areaServed.map((name) => ({ '@type': 'Country', name })),
    knowsLanguage: [...SITE.knowsLanguage],
    address: { '@type': 'PostalAddress', addressCountry: SITE.region },
    founder: { '@id': FOUNDER },
  };
}

function founder() {
  return {
    '@type': 'Person',
    '@id': FOUNDER,
    name: 'Rakesh Nandakumar',
    jobTitle: 'Founder, Managing Director & CEO',
    url: `${SITE.url}/about/`,
    worksFor: { '@id': ORG },
  };
}

/** One of the three companies, with its own email and only its own social profiles. */
function company(c: Company) {
  const sameAs = Object.values(c.socials).filter((href): href is string => Boolean(href));
  return {
    '@type': 'Organization',
    '@id': companyId(c.key),
    name: c.name,
    ...(c.legalName ? { legalName: c.legalName } : {}),
    ...(c.key === 'innovations' ? { foundingDate: SITE.foundingDate } : {}),
    description: c.summary,
    url: absolute(c.href),
    logo: absolute(c.logo.schema),
    parentOrganization: { '@id': ORG },
    telephone: SITE.phone.tel,
    ...(c.email ? { email: c.email } : {}),
    ...(sameAs.length ? { sameAs } : {}),
  };
}

/** Services and offers on a company's page are provided by that company, not by the group. */
function ownedBy(extra: unknown[], path: string): unknown[] {
  const owner = companyForPath(path);
  if (!owner) return extra;
  return JSON.parse(JSON.stringify(extra).replaceAll('{{SITE_URL}}/#organization', companyId(owner.key)));
}

function website() {
  return {
    '@type': 'WebSite',
    '@id': WEBSITE,
    url: `${SITE.url}/`,
    name: SITE.name,
    alternateName: [SITE.shortName, SITE.fullName],
    inLanguage: SITE.language,
    publisher: { '@id': ORG },
    description: SITE.description,
  };
}

function webPageType(path: string): string {
  if (path === '/') return 'WebPage';
  if (path === '/about/') return 'AboutPage';
  if (path === '/contacts/') return 'ContactPage';
  if (
    ['/blog/', '/services/', '/solutions/', '/industries/'].includes(path) ||
    path.startsWith('/blog/page/') ||
    path.startsWith('/category/')
  ) {
    return 'CollectionPage';
  }
  return 'WebPage';
}

function webPage(input: PageSchemaInput) {
  const url = absolute(input.path);
  return {
    '@type': webPageType(input.path),
    '@id': pageId(input.path, 'webpage'),
    url,
    name: input.title,
    description: input.description,
    isPartOf: { '@id': WEBSITE },
    inLanguage: SITE.language,
    ...(input.published ? { datePublished: input.published } : {}),
    ...(input.modified ? { dateModified: input.modified } : {}),
    ...(input.breadcrumbs && input.breadcrumbs.length > 1
      ? { breadcrumb: { '@id': pageId(input.path, 'breadcrumb') } }
      : {}),
    primaryImageOfPage: {
      '@type': 'ImageObject',
      url: absolute(ogImage(input.path)),
      width: 1200,
      height: 630,
    },
  };
}

function breadcrumb(input: PageSchemaInput) {
  if (!input.breadcrumbs || input.breadcrumbs.length < 2) return null;
  return {
    '@type': 'BreadcrumbList',
    '@id': pageId(input.path, 'breadcrumb'),
    itemListElement: input.breadcrumbs.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: absolute(item.path),
    })),
  };
}

/** One @graph per page: organisation, website, page, breadcrumb, extras. */
export function buildGraph(input: PageSchemaInput): { '@context': string; '@graph': unknown[] } {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      organization(),
      founder(),
      ...COMPANY_LIST.map(company),
      website(),
      webPage(input),
      breadcrumb(input),
      ...ownedBy(input.extra ?? [], input.path),
    ].filter(Boolean),
  };
}
