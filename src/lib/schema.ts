import { SITE, ADDRESS_ONE_LINE, MAP_URL } from '../config/site';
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
const PLACE = `${SITE.url}/#place`;
const WEBSITE = `${SITE.url}/#website`;
const LOGO = `${SITE.url}/#logo`;

const address = {
  '@type': 'PostalAddress',
  streetAddress: SITE.address.streetAddress,
  addressLocality: SITE.address.locality,
  addressRegion: SITE.address.region,
  postalCode: SITE.address.postalCode,
  addressCountry: SITE.address.country,
};

const geo = {
  '@type': 'GeoCoordinates',
  latitude: SITE.geo.latitude,
  longitude: SITE.geo.longitude,
};

function organization() {
  return {
    '@type': ['Organization', 'ProfessionalService'],
    '@id': ORG,
    name: SITE.legalName,
    legalName: SITE.legalName,
    alternateName: SITE.name,
    url: `${SITE.url}/`,
    identifier: {
      '@type': 'PropertyValue',
      propertyID: 'Sri Lanka Company Registration',
      value: SITE.regNo,
    },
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
    address,
    location: { '@id': PLACE },
    geo,
    hasMap: MAP_URL,
    telephone: SITE.telephone,
    email: SITE.email,
    contactPoint: [
      ...SITE.departments.map((d) => ({
        '@type': 'ContactPoint',
        contactType: 'sales',
        name: d.label,
        telephone: d.tel,
        ...(d.key === 'web' ? { email: SITE.email } : {}),
        areaServed: SITE.region,
        availableLanguage: ['English', 'Sinhala'],
      })),
      {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        telephone: SITE.office.tel,
      },
    ],
    sameAs: [...SITE.sameAs],
    openingHoursSpecification: SITE.openingHours.map((h) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: [...h.days],
      opens: h.opens,
      closes: h.closes,
    })),
    award: [...SITE.awards],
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

function place() {
  return {
    '@type': 'Place',
    '@id': PLACE,
    name: `${SITE.name} head office and print shop`,
    address,
    hasMap: MAP_URL,
    geo,
    openingHours: SITE.openingHours.map((h) => {
      const days = h.days.map((d) => d.slice(0, 2)).join(',');
      return `${days.replace('Mo,Tu,We,Th,Fr', 'Mo-Fr')} ${h.opens}-${h.closes}`;
    }),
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
    ['/blog/', '/case-studies/', '/services/', '/solutions/', '/industries/'].includes(path) ||
    path.startsWith('/blog/page/') ||
    path.startsWith('/category/') ||
    path === '/portfolio/'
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

/** One @graph per page: organisation, place, website, page, breadcrumb, extras. */
export function buildGraph(input: PageSchemaInput): { '@context': string; '@graph': unknown[] } {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      organization(),
      place(),
      website(),
      webPage(input),
      breadcrumb(input),
      ...(input.extra ?? []),
    ].filter(Boolean),
  };
}

export { ADDRESS_ONE_LINE };
