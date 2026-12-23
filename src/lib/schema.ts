import { SITE } from '../config/site';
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

function organization() {
  return {
    '@type': 'Organization',
    '@id': ORG,
    name: SITE.legalName,
    legalName: SITE.legalName,
    alternateName: SITE.name,
    url: `${SITE.url}/`,
    slogan: SITE.slogan,
    description: `${SITE.legalName} is a Sri Lankan business-transformation company, founded in ${SITE.foundingDate}, providing websites and custom software, the ${SITE.productName} business platforms, digital marketing, branding, AI and data, cybersecurity, managed IT, consultancy and commercial printing.`,
    foundingDate: SITE.foundingDate,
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
    sameAs: [...SITE.sameAs],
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
    priceRange: '$$',
  };
}
function website() {
  return {
    '@type': 'WebSite',
    '@id': WEBSITE,
    url: `${SITE.url}/`,
    name: SITE.name,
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
      website(),
      webPage(input),
      breadcrumb(input),
      ...(input.extra ?? []),
    ].filter(Boolean),
  };
}
